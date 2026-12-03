package com.mavarez.msoftdomoticahouse;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.util.Iterator;
import java.util.Map;

/**
 * Private app settings (MODE_PRIVATE, allowBackup=false). Secrets (EcoFlow secret key, trigger URLs)
 * are never returned to the WebView in clear text: only "configured" flags / masked hints.
 */
public final class Prefs {
    static final String FILE = "msoft_domotica_prefs";
    private final SharedPreferences sp;

    public Prefs(Context c) { sp = c.getSharedPreferences(FILE, Context.MODE_PRIVATE); }

    public String get(String k, String def) { return sp.getString(k, def); }
    public boolean getBool(String k, boolean def) { return sp.getBoolean(k, def); }

    public String deviceName() { return get("deviceName", "Cassandra"); }
    public boolean demo() { return !"real".equals(get("mode", "demo")); }
    public boolean bootStart() { return getBool("bootStart", false); }

    public EcoFlowClient ecoflow() {
        return new EcoFlowClient(get("efHost", "api.ecoflow.com"), get("efAk", ""), get("efSk", ""), get("efSn", ""));
    }

    public String triggerUrl(String actionId) { return get("trig." + actionId, ""); }

    static String mask(String s) {
        if (s == null || s.isEmpty()) return "";
        String h = s.replaceFirst("^(POST |GET )", "").replaceFirst("^https?://", "");
        int slash = h.indexOf('/');
        if (slash > 0) h = h.substring(0, slash);
        return h + "/…";
    }

    /** Public settings for the UI (no secrets). */
    public String publicJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("deviceName", deviceName());
            o.put("mode", demo() ? "demo" : "real");
            o.put("efHost", get("efHost", "api.ecoflow.com"));
            String ak = get("efAk", "");
            o.put("efAkHint", ak.length() > 4 ? ak.substring(0, 4) + "…" : (ak.isEmpty() ? "" : "…"));
            o.put("efSkSet", !get("efSk", "").isEmpty());
            o.put("efSn", get("efSn", ""));
            o.put("pollSec", Integer.parseInt(get("pollSec", "30")));
            o.put("bootStart", bootStart());
            o.put("nightAuto", getBool("nightAuto", false));
            o.put("brightness", Float.parseFloat(get("brightness", "-1")));
            o.put("voiceEnabled", getBool("voiceEnabled", false));
            o.put("ttsEnabled", getBool("ttsEnabled", true));
            o.put("kiosk", getBool("kiosk", false));
            o.put("waProvider", get("waProvider", "callmebot"));
            String ph = get("waPhone", "");
            o.put("waPhoneHint", ph.length() > 4 ? "…" + ph.substring(ph.length() - 4) : (ph.isEmpty() ? "" : "…"));
            o.put("waKeySet", !get("waKey", "").isEmpty());
            o.put("waCustomSet", mask(get("waCustomUrl", "")));
            o.put("fbEnabled", getBool("fbEnabled", false));
            o.put("tgTokenSet", !get("tgToken", "").isEmpty());
            o.put("tgChat", get("tgChat", ""));
            o.put("ntfySet", mask(get("ntfyUrl", "")));
            o.put("alertOutage", getBool("alertOutage", true));
            o.put("alertTemp", getBool("alertTemp", true));
            o.put("alertReport", getBool("alertReport", false));
            o.put("roomMax", Double.parseDouble(get("roomMax", "30")));
            o.put("batMax", Double.parseDouble(get("batMax", "45")));
            o.put("reportMin", Integer.parseInt(get("reportMin", "60")));
            JSONObject trig = new JSONObject();
            for (Map.Entry<String, ?> e : sp.getAll().entrySet()) {
                if (e.getKey().startsWith("trig.") && e.getValue() instanceof String && !((String) e.getValue()).isEmpty())
                    trig.put(e.getKey().substring(5), mask((String) e.getValue()));
            }
            o.put("triggers", trig);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    /** Saves settings from the UI. Empty secret/URL field = keep current; "-" = clear. */
    public void save(String json) throws Exception {
        JSONObject o = new JSONObject(json);
        SharedPreferences.Editor ed = sp.edit();
        String[] plain = {"deviceName", "mode", "efHost", "efSn", "pollSec", "brightness", "tgChat", "waProvider", "roomMax", "batMax", "reportMin"};
        for (String k : plain) if (o.has(k)) ed.putString(k, o.optString(k, "").trim());
        String[] bools = {"bootStart", "nightAuto", "voiceEnabled", "ttsEnabled", "kiosk", "alertOutage", "alertTemp", "alertReport", "fbEnabled"};
        for (String k : bools) if (o.has(k)) ed.putBoolean(k, o.optBoolean(k));
        keepOrSet(ed, "efAk", o.optString("efAk", ""));
        keepOrSet(ed, "efSk", o.optString("efSk", ""));
        keepOrSet(ed, "waPhone", o.optString("waPhone", ""));
        keepOrSet(ed, "waKey", o.optString("waKey", ""));
        keepOrSet(ed, "waCustomUrl", o.optString("waCustomUrl", ""));
        keepOrSet(ed, "tgToken", o.optString("tgToken", ""));
        keepOrSet(ed, "ntfyUrl", o.optString("ntfyUrl", ""));
        JSONObject trig = o.optJSONObject("triggers");
        if (trig != null) {
            Iterator<String> it = trig.keys();
            while (it.hasNext()) { String k = it.next(); keepOrSet(ed, "trig." + k, trig.optString(k, "")); }
        }
        ed.apply();
    }

    private static void keepOrSet(SharedPreferences.Editor ed, String key, String v) {
        if (v == null) return;
        v = v.trim();
        if (v.isEmpty()) return;
        if ("-".equals(v)) ed.remove(key); else ed.putString(key, v);
    }
}
