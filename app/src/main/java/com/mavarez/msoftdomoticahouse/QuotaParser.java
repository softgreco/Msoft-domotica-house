package com.mavarez.msoftdomoticahouse;

import java.util.Locale;
import java.util.Map;

/**
 * Maps the DELTA Pro "quota/all" data object to the small snapshot the UI needs.
 * Units (DELTA Pro): inv.invOutVol in mV, mppt.inWatts in 0.1 W, remain times in minutes.
 */
public final class QuotaParser {
    private QuotaParser() {}

    public static final class Snapshot {
        public double soc = -1, inW = -1, outW = -1, acOutW = -1, acVolt = -1, acHz = -1, tempC = -1, solarW = -1;
        public int remainMin = -1;
        public boolean charging, acOn, dcOn, hasAc, hasDc;

        public String toJson() {
            return String.format(Locale.US,
                "{\"soc\":%s,\"inW\":%s,\"outW\":%s,\"acOutW\":%s,\"acVolt\":%s,\"acHz\":%s,\"tempC\":%s,\"solarW\":%s,"
                    + "\"remainMin\":%d,\"charging\":%b,\"acOn\":%s,\"dcOn\":%s}",
                n(soc), n(inW), n(outW), n(acOutW), n(acVolt), n(acHz), n(tempC), n(solarW), remainMin, charging,
                hasAc ? String.valueOf(acOn) : "null", hasDc ? String.valueOf(dcOn) : "null");
        }

        private static String n(double v) { return v < 0 ? "null" : String.format(Locale.US, "%.1f", v); }
    }

    static Double num(Map<String, Object> d, String... keys) {
        for (String k : keys) {
            Object v = d.get(k);
            if (v == null) continue;
            if (v instanceof Number) return ((Number) v).doubleValue();
            try { return Double.parseDouble(String.valueOf(v)); } catch (NumberFormatException ignored) { }
        }
        return null;
    }

    public static Snapshot parse(Map<String, Object> d) {
        Snapshot s = new Snapshot();
        Double v;
        if ((v = num(d, "pd.soc", "bmsMaster.f32ShowSoc", "bmsMaster.soc", "ems.lcdShowSoc")) != null) s.soc = Math.max(0, Math.min(100, v));
        if ((v = num(d, "pd.wattsInSum", "inv.inputWatts")) != null) s.inW = Math.max(0, v);
        if ((v = num(d, "pd.wattsOutSum", "inv.outputWatts")) != null) s.outW = Math.max(0, v);
        if ((v = num(d, "inv.outputWatts")) != null) s.acOutW = Math.max(0, v);
        if ((v = num(d, "inv.invOutVol")) != null) s.acVolt = v > 1000 ? v / 1000.0 : v;
        if ((v = num(d, "inv.invOutFreq")) != null) s.acHz = v;
        if ((v = num(d, "bmsMaster.temp", "inv.outTemp")) != null) s.tempC = v;
        if ((v = num(d, "mppt.inWatts")) != null) s.solarW = v / 10.0;
        s.charging = s.inW > 0 && s.inW > s.outW;
        Double chg = num(d, "ems.chgRemainTime"), dsg = num(d, "ems.dsgRemainTime"), pd = num(d, "pd.remainTime");
        Double pick = s.charging ? chg : dsg;
        if (pick == null || pick >= 5999 || pick <= 0) pick = pd != null ? Math.abs(pd) : null;
        if (pick != null && pick > 0 && pick < 143999) s.remainMin = (int) Math.round(pick);
        if ((v = num(d, "inv.cfgAcEnabled")) != null) { s.hasAc = true; s.acOn = v >= 1; }
        if ((v = num(d, "mppt.carState")) != null) { s.hasDc = true; s.dcOn = v >= 1; }
        return s;
    }
}
