package com.mavarez.msoftdomoticahouse;

import android.content.Context;
import android.net.wifi.WifiManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/**
 * Broadlink LAN discovery (UDP broadcast "hello" on port 80), same packet layout as python-broadlink.
 * Finds RM Pro / SP3 on the Wi-Fi LAN and returns IP, MAC and device type. Sending IR codes needs the
 * Broadlink AES auth handshake + learned codes and is NOT implemented in v1.0 (use Alexa routine URLs).
 */
public final class BroadlinkDiscovery {
    private BroadlinkDiscovery() {}

    public static String discover(Context ctx, int timeoutMs) {
        JSONArray out = new JSONArray();
        WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        WifiManager.MulticastLock lock = null;
        DatagramSocket sock = null;
        try {
            if (wm != null) { lock = wm.createMulticastLock("msoft-broadlink"); lock.acquire(); }
            sock = new DatagramSocket();
            sock.setBroadcast(true);
            sock.setSoTimeout(400);
            byte[] p = new byte[0x30];
            Calendar now = Calendar.getInstance();
            int tz = TimeZone.getDefault().getRawOffset() / 3600000;
            if (tz < 0) { p[0x08] = (byte) (0xff + tz - 1); p[0x09] = (byte) 0xff; p[0x0a] = (byte) 0xff; p[0x0b] = (byte) 0xff; }
            else { p[0x08] = (byte) tz; }
            int year = now.get(Calendar.YEAR);
            p[0x0c] = (byte) (year & 0xff); p[0x0d] = (byte) (year >> 8);
            p[0x0e] = (byte) now.get(Calendar.MINUTE); p[0x0f] = (byte) now.get(Calendar.HOUR_OF_DAY);
            p[0x10] = (byte) (year % 100); p[0x11] = (byte) now.get(Calendar.DAY_OF_WEEK);
            p[0x12] = (byte) now.get(Calendar.DAY_OF_MONTH); p[0x13] = (byte) (now.get(Calendar.MONTH) + 1);
            int port = sock.getLocalPort();
            p[0x1c] = (byte) (port & 0xff); p[0x1d] = (byte) (port >> 8);
            p[0x26] = 6;
            int cs = 0xbeaf;
            for (byte b : p) cs = (cs + (b & 0xff)) & 0xffff;
            p[0x20] = (byte) (cs & 0xff); p[0x21] = (byte) (cs >> 8);
            sock.send(new DatagramPacket(p, p.length, InetAddress.getByName("255.255.255.255"), 80));
            long end = System.currentTimeMillis() + timeoutMs;
            Set<String> seen = new HashSet<String>();
            byte[] buf = new byte[1024];
            while (System.currentTimeMillis() < end) {
                DatagramPacket r = new DatagramPacket(buf, buf.length);
                try { sock.receive(r); } catch (SocketTimeoutException te) { continue; }
                byte[] d = r.getData();
                if (r.getLength() < 0x40) continue;
                String ip = r.getAddress().getHostAddress();
                if (!seen.add(ip)) continue;
                int devtype = (d[0x34] & 0xff) | ((d[0x35] & 0xff) << 8);
                StringBuilder mac = new StringBuilder();
                for (int i = 0x3f; i >= 0x3a; i--) { mac.append(String.format(Locale.US, "%02X", d[i] & 0xff)); if (i > 0x3a) mac.append(':'); }
                StringBuilder name = new StringBuilder();
                for (int i = 0x40; i < r.getLength() && d[i] != 0; i++) name.append((char) (d[i] & 0xff));
                JSONObject o = new JSONObject();
                o.put("ip", ip); o.put("mac", mac.toString());
                o.put("devtype", String.format(Locale.US, "0x%04x", devtype));
                o.put("name", name.toString().trim());
                out.put(o);
            }
        } catch (Exception e) {
            return "{\"ok\":false,\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}";
        } finally {
            if (sock != null) sock.close();
            if (lock != null && lock.isHeld()) lock.release();
        }
        return "{\"ok\":true,\"devices\":" + out.toString() + "}";
    }
}
