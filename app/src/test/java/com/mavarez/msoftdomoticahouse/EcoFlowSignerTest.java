package com.mavarez.msoftdomoticahouse;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;

public class EcoFlowSignerTest {
    // Dummy test credentials only (not real keys). Expected values computed independently with Python hmac.
    private static final String AK = "AKTEST123", SK = "SKTEST456", NONCE = "345678", TS = "1700000000000";

    @Test public void signGetQuotaAll() {
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("sn", "DCABZ0000000001");
        assertEquals("04dfc1a1c53ecf36f4f65a219e301c4976db1898da0c403fb0f26e425dbce538",
                EcoFlowSigner.sign(p, AK, SK, NONCE, TS));
    }

    @Test public void signPutNestedParamsSorted() {
        Map<String, Object> inner = new LinkedHashMap<String, Object>();
        inner.put("id", 66); inner.put("enabled", 1); inner.put("cmdSet", 32);
        Map<String, Object> p = new LinkedHashMap<String, Object>();
        p.put("sn", "DCABZ0000000001"); p.put("params", inner);
        assertEquals("80777f8f1426e80dd8bcaed12fa648409b9e1fbbf818b8331b7764bdb7abecea",
                EcoFlowSigner.sign(p, AK, SK, NONCE, TS));
    }

    @Test public void flattenListsAndBuildString() {
        Map<String, Object> inner = new LinkedHashMap<String, Object>();
        inner.put("quotas", Arrays.asList("pd.soc", "inv.outputWatts"));
        Map<String, Object> p = new LinkedHashMap<String, Object>();
        p.put("sn", "X"); p.put("params", inner);
        Map<String, String> flat = new TreeMap<String, String>();
        EcoFlowSigner.flatten("", p, flat);
        assertEquals("params.quotas[0]=pd.soc&params.quotas[1]=inv.outputWatts&sn=X&accessKey=A&nonce=1&timestamp=2",
                EcoFlowSigner.buildSignString(flat, "A", "1", "2"));
    }

    @Test public void emptyParamsOnlyAuthFields() {
        assertEquals("accessKey=A&nonce=1&timestamp=2", EcoFlowSigner.buildSignString(null, "A", "1", "2"));
    }
}
