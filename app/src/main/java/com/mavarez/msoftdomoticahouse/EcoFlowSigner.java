package com.mavarez.msoftdomoticahouse;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * EcoFlow Developer Open API request signing (HMAC-SHA256).
 * 1) Flatten request params (nested maps -> "a.b", lists -> "a[0]").
 * 2) Sort keys by ASCII and join as k=v with '&'.
 * 3) Append accessKey, nonce, timestamp: "...&accessKey=AK&nonce=N&timestamp=T".
 * 4) sign = lowercase hex(HMAC-SHA256(secretKey, string)).
 * Pure Java so it is unit-testable on the JVM. Never logs keys.
 */
public final class EcoFlowSigner {
    private EcoFlowSigner() {}

    @SuppressWarnings("unchecked")
    public static void flatten(String prefix, Object value, Map<String, String> out) {
        if (value == null) return;
        if (value instanceof Map) {
            for (Map.Entry<String, Object> e : ((Map<String, Object>) value).entrySet()) {
                String k = prefix == null || prefix.isEmpty() ? e.getKey() : prefix + "." + e.getKey();
                flatten(k, e.getValue(), out);
            }
        } else if (value instanceof List) {
            List<Object> l = (List<Object>) value;
            for (int i = 0; i < l.size(); i++) flatten(prefix + "[" + i + "]", l.get(i), out);
        } else {
            out.put(prefix, String.valueOf(value));
        }
    }

    public static String buildSignString(Map<String, String> flatParams, String accessKey, String nonce, String timestamp) {
        StringBuilder sb = new StringBuilder();
        if (flatParams != null) {
            for (Map.Entry<String, String> e : new TreeMap<String, String>(flatParams).entrySet()) {
                if (sb.length() > 0) sb.append('&');
                sb.append(e.getKey()).append('=').append(e.getValue());
            }
        }
        if (sb.length() > 0) sb.append('&');
        sb.append("accessKey=").append(accessKey).append("&nonce=").append(nonce).append("&timestamp=").append(timestamp);
        return sb.toString();
    }

    public static String hmacSha256Hex(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(raw.length * 2);
            for (byte b : raw) hex.append(String.format("%02x", b & 0xff));
            return hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException("HMAC failure", e);
        }
    }

    public static String sign(Map<String, Object> params, String accessKey, String secretKey, String nonce, String timestamp) {
        Map<String, String> flat = new TreeMap<String, String>();
        if (params != null) flatten("", params, flat);
        return hmacSha256Hex(secretKey, buildSignString(flat, accessKey, nonce, timestamp));
    }
}
