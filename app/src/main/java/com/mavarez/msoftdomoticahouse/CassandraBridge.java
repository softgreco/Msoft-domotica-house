package com.mavarez.msoftdomoticahouse;

import android.Manifest;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.BatteryManager;
import android.os.Build;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * JavaScript bridge ("CassandraBridge"). All network I/O runs on a background executor; results are
 * delivered back with window.MSOFT._cb(id, ok, payload). Secrets never cross into JS.
 */
public class CassandraBridge {
    private final MainActivity act;
    private final WebView web;
    private final Prefs prefs;
    private final EventLog log;
    private final ExecutorService io = Executors.newFixedThreadPool(3);
    private TextToSpeech tts;
    private boolean ttsReady;
    private final VoiceEngine voice = new VoiceEngine.NotInstalled();

    CassandraBridge(MainActivity a, WebView w) {
        act = a; web = w; prefs = new Prefs(a); log = new EventLog(a);
        try {
            tts = new TextToSpeech(a.getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override public void onInit(int status) {
                    if (status == TextToSpeech.SUCCESS) {
                        int r = tts.setLanguage(new Locale("es", "US"));
                        if (r < 0) r = tts.setLanguage(new Locale("es"));
                        ttsReady = r >= 0;
                    }
                }
            });
        } catch (Throwable t) { tts = null; }
    }

    void shutdown() { io.shutdownNow(); if (tts != null) tts.shutdown(); voice.stop(); }

    void notifyResume() { js("window.MSOFT && MSOFT.onResume && MSOFT.onResume()"); }

    private void js(final String code) {
        web.post(new Runnable() { @Override public void run() { web.evaluateJavascript(code, null); } });
    }

    private void cb(int id, boolean ok, String payload) {
        js("window.MSOFT && MSOFT._cb(" + id + "," + ok + "," + JSONObject.quote(payload == null ? "" : payload) + ")");
    }

    // ---------- settings ----------
    @JavascriptInterface public String getSettings() { return prefs.publicJson(); }

    @JavascriptInterface public String saveSettings(String json) {
        try { prefs.save(json); return "ok"; } catch (Exception e) { return "error"; }
    }

    @JavascriptInterface public String deviceInfo() {
        try {
            JSONObject o = new JSONObject();
            o.put("manufacturer", Build.MANUFACTURER);
            o.put("model", Build.MODEL);
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("fireOs", "Amazon".equalsIgnoreCase(Build.MANUFACTURER));
            o.put("alexaApp", isInstalled("com.amazon.dee.app"));
            o.put("tts", ttsReady);
            o.put("voiceEngine", voice.isAvailable());
            o.put("micPermission", hasMic());
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    /** Tablet battery % and temperature (BatteryManager.EXTRA_TEMPERATURE, tenths of °C). */
    @JavascriptInterface public String tabletBattery() {
        Intent b = act.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b == null) return "{}";
        int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
        int temp = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
        int plugged = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
        return String.format(Locale.US, "{\"pct\":%d,\"tempC\":%s,\"plugged\":%b}",
                level >= 0 ? Math.round(level * 100f / scale) : -1,
                temp == Integer.MIN_VALUE ? "null" : String.format(Locale.US, "%.1f", temp / 10f), plugged != 0);
    }

    // ---------- EcoFlow ----------
    @JavascriptInterface public void ecoflowFetch(final int id) {
        io.execute(new Runnable() { @Override public void run() {
            try {
                EcoFlowClient c = prefs.ecoflow();
                if (!c.configured()) { cb(id, false, "Faltan Access Key, Secret Key o número de serie"); return; }
                cb(id, true, c.fetchSnapshotJson());
            } catch (Exception e) { cb(id, false, safeMsg(e)); }
        }});
    }

    @JavascriptInterface public void ecoflowSet(final String kind, final boolean on, final int id) {
        io.execute(new Runnable() { @Override public void run() {
            try {
                EcoFlowClient c = prefs.ecoflow();
                if (!c.configured()) { cb(id, false, "EcoFlow no configurada"); return; }
                c.setOutput(kind, on);
                cb(id, true, "ok");
            } catch (Exception e) { cb(id, false, safeMsg(e)); }
        }});
    }

    // ---------- Alexa routine / Wi-Fi webhook triggers ----------
    /** Runs the URL configured for actionId. "{value}" and "{device}" placeholders; "POST " prefix = POST JSON. */
    @JavascriptInterface public void trigger(final String actionId, final String value, final int id) {
        io.execute(new Runnable() { @Override public void run() {
            String url = prefs.triggerUrl(actionId);
            if (url.isEmpty()) { cb(id, false, "sin-url"); return; }
            HttpURLConnection c = null;
            try {
                boolean post = url.startsWith("POST ");
                url = url.replaceFirst("^(POST |GET )", "").trim()
                        .replace("{value}", URLEncoder.encode(value == null ? "" : value, "UTF-8"))
                        .replace("{device}", URLEncoder.encode(prefs.deviceName(), "UTF-8"));
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(6000); c.setReadTimeout(8000);
                c.setRequestProperty("User-Agent", "Msoft-domotica-house/1.0.0 (" + prefs.deviceName() + ")");
                if (post) {
                    c.setRequestMethod("POST"); c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    JSONObject body = new JSONObject();
                    body.put("source", prefs.deviceName()); body.put("action", actionId); body.put("value", value);
                    OutputStream os = c.getOutputStream(); os.write(body.toString().getBytes(StandardCharsets.UTF_8)); os.close();
                }
                int code = c.getResponseCode();
                cb(id, code < 400, "HTTP " + code);
            } catch (Exception e) { cb(id, false, safeMsg(e)); }
            finally { if (c != null) c.disconnect(); }
        }});
    }

    /** Optional Wi-Fi temperature sensor: GET configured URL, take first number in the response as °C. */
    @JavascriptInterface public void readTempSensor(final int id) {
        io.execute(new Runnable() { @Override public void run() {
            String url = prefs.triggerUrl("sensor.temp");
            if (url.isEmpty()) { cb(id, false, "sin-url"); return; }
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url.replaceFirst("^(GET )", "").trim()).openConnection();
                c.setConnectTimeout(5000); c.setReadTimeout(6000);
                String body = EcoFlowClient.read(c.getInputStream());
                Matcher m = Pattern.compile("-?\\d+(?:\\.\\d+)?").matcher(body);
                if (m.find()) cb(id, true, m.group()); else cb(id, false, "sin número");
            } catch (Exception e) { cb(id, false, safeMsg(e)); }
            finally { if (c != null) c.disconnect(); }
        }});
    }

    @JavascriptInterface public void broadlinkDiscover(final int id) {
        io.execute(new Runnable() { @Override public void run() {
            cb(id, true, BroadlinkDiscovery.discover(act, 3000));
        }});
    }

    // ---------- Phone alerts (WhatsApp primary; Telegram / ntfy optional fallback) ----------
    @JavascriptInterface public void sendAlert(final String text, final boolean critical, final int id) {
        io.execute(new Runnable() { @Override public void run() {
            String r = PhoneAlerts.send(prefs, text, critical);
            cb(id, r.contains("OK"), r);
        }});
    }

    // ---------- Historial ----------
    @JavascriptInterface public void logEvent(final String json) {
        io.execute(new Runnable() { @Override public void run() { log.add(json); } });
    }
    @JavascriptInterface public String getLog() { return log.all(); }
    @JavascriptInterface public void clearLog() { log.clear(); }
    @JavascriptInterface public void exportLog(final int id) {
        io.execute(new Runnable() { @Override public void run() {
            try { cb(id, true, log.exportCsv()); } catch (Exception e) { cb(id, false, safeMsg(e)); }
        }});
    }

    // ---------- Device / system ----------
    @JavascriptInterface public boolean openAlexa() {
        try {
            Intent i = act.getPackageManager().getLaunchIntentForPackage("com.amazon.dee.app");
            if (i == null) i = new Intent(Intent.ACTION_VOICE_COMMAND);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
            return true;
        } catch (Exception e) { return false; }
    }

    @JavascriptInterface public void setBrightness(final float v) {
        act.runOnUiThread(new Runnable() { @Override public void run() {
            WindowManager.LayoutParams lp = act.getWindow().getAttributes();
            lp.screenBrightness = v < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.02f, Math.min(1f, v));
            act.getWindow().setAttributes(lp);
        }});
    }

    @JavascriptInterface public void setKiosk(final boolean on) {
        act.runOnUiThread(new Runnable() { @Override public void run() { act.setKiosk(on); } });
    }

    @JavascriptInterface public void speak(String text) {
        if (tts != null && ttsReady && prefs.getBool("ttsEnabled", true))
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "msoft");
    }

    /** Voice: asks RECORD_AUDIO; engine itself is a v1.1 stub (see VoiceEngine). */
    @JavascriptInterface public void requestMic() {
        act.runOnUiThread(new Runnable() { @Override public void run() {
            if (Build.VERSION.SDK_INT >= 23 && !hasMic())
                act.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 42);
            else onPermissionResult(hasMic());
        }});
    }

    void onPermissionResult(boolean granted) {
        js("window.MSOFT && MSOFT.onMic && MSOFT.onMic(" + granted + "," + voice.isAvailable() + ")");
    }

    private boolean hasMic() {
        return Build.VERSION.SDK_INT < 23 || act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isInstalled(String pkg) {
        try { act.getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
    }

    private static String safeMsg(Exception e) {
        String m = e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : "");
        return m.length() > 160 ? m.substring(0, 160) : m;
    }
}
