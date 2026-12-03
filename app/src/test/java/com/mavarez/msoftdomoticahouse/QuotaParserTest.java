package com.mavarez.msoftdomoticahouse;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.HashMap;
import java.util.Map;

public class QuotaParserTest {
    @Test public void parsesDeltaProDischarging() {
        Map<String, Object> d = new HashMap<String, Object>();
        d.put("pd.soc", 50); d.put("pd.wattsInSum", 0); d.put("pd.wattsOutSum", 133);
        d.put("inv.outputWatts", 133); d.put("inv.invOutVol", 120150); d.put("inv.invOutFreq", 60);
        d.put("bmsMaster.temp", 29); d.put("mppt.inWatts", 0); d.put("ems.dsgRemainTime", 660);
        d.put("ems.chgRemainTime", 5999); d.put("inv.cfgAcEnabled", 1); d.put("mppt.carState", 0);
        QuotaParser.Snapshot s = QuotaParser.parse(d);
        assertEquals(50, s.soc, 0.01); assertEquals(133, s.outW, 0.01); assertEquals(0, s.inW, 0.01);
        assertEquals(120.15, s.acVolt, 0.001); assertEquals(60, s.acHz, 0.01); assertEquals(29, s.tempC, 0.01);
        assertEquals(660, s.remainMin); assertFalse(s.charging); assertTrue(s.acOn); assertFalse(s.dcOn);
        assertTrue(s.toJson().contains("\"remainMin\":660"));
    }

    @Test public void parsesStringsChargingAndSolarUnits() {
        Map<String, Object> d = new HashMap<String, Object>();
        d.put("bmsMaster.soc", "80"); d.put("inv.inputWatts", "900"); d.put("inv.outputWatts", "100");
        d.put("mppt.inWatts", "4500"); d.put("ems.chgRemainTime", "95"); d.put("ems.dsgRemainTime", "5999");
        QuotaParser.Snapshot s = QuotaParser.parse(d);
        assertEquals(80, s.soc, 0.01); assertTrue(s.charging); assertEquals(450, s.solarW, 0.01);
        assertEquals(95, s.remainMin);
        assertTrue(s.toJson().contains("\"acOn\":null"));
    }

    @Test public void fallsBackToPdRemainTime() {
        Map<String, Object> d = new HashMap<String, Object>();
        d.put("pd.soc", 40); d.put("pd.wattsOutSum", 200); d.put("pd.remainTime", -720);
        assertEquals(720, QuotaParser.parse(d).remainMin);
    }
}
