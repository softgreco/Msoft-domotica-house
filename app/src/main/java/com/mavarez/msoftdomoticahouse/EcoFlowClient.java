package com.mavarez.msoftdomoticahouse;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

/** Minimal EcoFlow Open API client (HTTP). Keys come from private prefs; never logged. */
public final class EcoFlowClient {
    private static final SecureRandom RNG = new SecureRandom();
    private final String host, accessKey, secretKey, sn;

    public EcoFlowClient(String host, String accessKey, String secretKey, String sn) {
        String h = host == null || host.trim().isEmpty() ? "api.ecoflow.com" : host.trim();
        h = h.replaceFirst("^https?://", "").replaceAll("/+$", "");
        this.host = h; this.accessKey = accessKey; this.secretKey = secretKey; this.sn = sn;
    }

    public boolean configured() {
        return notEmpty(accessKey) && notEmpty(secretKey) && notEmpty(sn);
    }

    private static boolean notEmpty(String s) { return s != null && !s.trim().isEmpty(); }

    /** GET /iot-open/sign/device/quota/all?sn=SN -> parsed snapshot JSON. */
    public String fetchSnapshotJson() throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("sn", sn);
        String url = "https://" + host + "/iot-open/sign/device/quota/all?sn=" + URLEncoder.encode(sn, "UTF-8");
        JSONObject resp = request("GET", url, params, null);
        JSONObject data = resp.optJSONObject("data");
        if (data == null) throw new Exception("Respuesta sin datos");
        Map<String, Object> m = new HashMap<String, Object>();
        Iterator<String> it = data.keys();
        while (it.hasNext()) { String k = it.next(); m.put(k, data.opt(k)); }
        return QuotaParser.parse(m).toJson();
    }

    /** DELTA Pro set commands: AC out = cmdSet 32 / id 66; 12 V DC (car) out = cmdSet 32 / id 81. */
    public void setOutput(String kind, boolean on) throws Exception {
        Map<String, Object> p = new LinkedHashMap<String, Object>();
        p.put("cmdSet", 32);
        if ("ac".equals(kind)) { p.put("id", 66); p.put("enabled", on ? 1 : 0); }
        else { p.put("id", 81); p.put("enabled", on ? 1 : 0); }
        Map<String, Object> params = new LinkedHashMap<String, Object>();
        params.put("sn", sn);
        params.put("params", p);
        JSONObject body = new JSONObject();
        body.put("sn", sn);
        body.put("params", new JSONObject(p));
        request("PUT", "https://" + host + "/iot-open/sign/device/quota", params, body.toString());
    }

    private JSONObject request(String method, String url, Map<String, Object> signParams, String body) throws Exception {
        String nonce = String.valueOf(100000 + RNG.nextInt(900000));
        String ts = String.valueOf(System.currentTimeMillis());
        String sign = EcoFlowSigner.sign(signParams, accessKey, secretKey, nonce, ts);
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setRequestMethod(method);
            c.setConnectTimeout(8000);
            c.setReadTimeout(10000);
            c.setRequestProperty("accessKey", accessKey);
            c.setRequestProperty("nonce", nonce);
            c.setRequestProperty("timestamp", ts);
            c.setRequestProperty("sign", sign);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json;charset=UTF-8");
                OutputStream os = c.getOutputStream();
                os.write(body.getBytes(StandardCharsets.UTF_8));
                os.close();
            }
            int code = c.getResponseCode();
            InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
            String text = read(is);
            if (code >= 400) throw new Exception("HTTP " + code);
            JSONObject o = new JSONObject(text);
            String apiCode = o.optString("code", "");
            if (!"0".equals(apiCode)) throw new Exception("EcoFlow " + apiCode + ": " + o.optString("message", "error"));
            return o;
        } finally {
            c.disconnect();
        }
    }

    static String read(InputStream is) throws Exception {
        if (is == null) return "";
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
        is.close();
        return new String(bo.toByteArray(), StandardCharsets.UTF_8);
    }
}
