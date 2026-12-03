package com.mavarez.msoftdomoticahouse;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class PhoneAlertsTest {
    @Test public void callMeBotUrl() throws Exception {
        assertEquals("https://api.callmebot.com/whatsapp.php?phone=%2B584140000000&text=Corte+de+luz+%E2%9A%A1&apikey=K1",
            PhoneAlerts.buildWhatsAppUrl("callmebot", "+58 414 0000000", "K1", null, "Corte de luz ⚡"));
    }
    @Test public void textMeBotUrl() throws Exception {
        assertEquals("https://api.textmebot.com/send.php?recipient=%2B584140000000&apikey=K2&text=hola",
            PhoneAlerts.buildWhatsAppUrl("textmebot", "+584140000000", "K2", null, "hola"));
    }
    @Test public void customUrl() throws Exception {
        assertEquals("https://example.local/wa?m=a+b",
            PhoneAlerts.buildWhatsAppUrl("custom", "", "", "https://example.local/wa?m={text}", "a b"));
    }
}
