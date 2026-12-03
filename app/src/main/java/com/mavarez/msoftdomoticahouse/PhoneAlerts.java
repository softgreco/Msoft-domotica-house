package com.mavarez.msoftdomoticahouse;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Phone alerts from the tablet, plain HttpURLConnection (no OkHttp, no Google Play Services).
 * Primary: WhatsApp via CallMeBot / TextMeBot / custom webhook URL.
 * Optional secondary (OFF by default): Telegram Bot API + ntfy topic, used for critical alerts when
 * WhatsApp fails (e.g. CallMeBot rate limit). Keys/tokens come from private prefs and are never logged.
 */
public final class PhoneAlerts {
    private PhoneAlerts() {}

    static String buildWhatsAppUrl(String provider, String phone, String key, String custom, String text) throws Exception {
        String t = URLEncoder.encode(text, "UTF-8");
        String ph = URLEncoder.encode(phone == null ? "" : phone.replace(" ", ""), "UTF-8");
        String k = URLEncoder.encode(key == null ? "" : key, "UTF-8");
        if ("textmebot".equals(provider))
            return "https://api.textmebot.com/send.php?recipient=" + ph + "&apikey=" + k + "&text=" + t;
        if ("custom".equals(provider))
            return custom == null ? "" : custom.replace("{text}", t).replace("{phone}", ph);
        return "https://api.callmebot.com/whatsapp.php?phone=" + ph + "&text=" + t + "&apikey=" + k;
    }

    /** critical = outage / grid return / threshold breach (may use secondary fallback). */
    public static String send(Prefs p, String text, boolean critical) {
        String provider = p.get("waProvider", "callmebot");
        String phone = p.get("waPhone", ""), key = p.get("waKey", ""), custom = p.get("waCustomUrl", "");
        boolean waConfigured = "custom".equals(provider) ? !custom.isEmpty() : (!phone.isEmpty() && !key.isEmpty());
        StringBuilder res = new StringBuilder();
        boolean waOk = false;
        if (waConfigured) {
            try {
                int code = get(buildWhatsAppUrl(provider, phone, key, custom, text));
                waOk = code < 300;
                res.append(waOk ? "WhatsApp OK" : "WhatsApp HTTP " + code);
            } catch (Exception e) { res.append("WhatsApp error"); }
        }
        boolean fallback = p.getBool("fbEnabled", false);
        if (fallback && (!waOk) && (critical || !waConfigured)) {
            String token = p.get("tgToken", ""), chat = p.get("tgChat", ""), ntfy = p.get("ntfyUrl", "");
            if (!token.isEmpty() && !chat.isEmpty()) {
                try {
                    JSONObject body = new JSONObject();
                    body.put("chat_id", chat); body.put("text", text); body.put("disable_web_page_preview", true);
                    int code = post("https://api.telegram.org/bot" + token + "/sendMessage", "application/json", body.toString(), null);
                    sep(res).append(code < 300 ? "Telegram OK" : "Telegram HTTP " + code);
                } catch (Exception e) { sep(res).append("Telegram error"); }
            }
            if (!ntfy.isEmpty()) {
                try {
                    int code = post(ntfy, "text/plain; charset=utf-8", text, p.deviceName());
                    sep(res).append(code < 300 ? "ntfy OK" : "ntfy HTTP " + code);
                } catch (Exception e) { sep(res).append("ntfy error"); }
            }
        }
        return res.length() == 0 ? "sin-config" : res.toString();
    }

    private static StringBuilder sep(StringBuilder sb) { if (sb.length() > 0) sb.append(" · "); return sb; }

    private static int get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(10000); c.setReadTimeout(15000);
            return c.getResponseCode();
        } finally { c.disconnect(); }
    }

    private static int post(String url, String type, String body, String title) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setRequestMethod("POST");
            c.setConnectTimeout(8000); c.setReadTimeout(10000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", type);
            if (title != null) c.setRequestProperty("Title", "Msoft-domotica-house - " + title);
            OutputStream os = c.getOutputStream();
            os.write(body.getBytes(StandardCharsets.UTF_8));
            os.close();
            return c.getResponseCode();
        } finally { c.disconnect(); }
    }
}
