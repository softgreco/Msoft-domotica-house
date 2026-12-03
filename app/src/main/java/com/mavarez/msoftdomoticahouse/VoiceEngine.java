package com.mavarez.msoftdomoticahouse;

/**
 * Offline wake-word engine ("Cassandra" + Spanish command) — architecture stub for v1.0.
 *
 * Plan (v1.1): Vosk Android (com.alphacephei:vosk-android) + model vosk-model-small-es-0.42 downloaded
 * on first enable into app storage, grammar-limited to the known device phrases, running in a
 * foreground service with RECORD_AUDIO. Each final transcript that starts with the wake word is handed
 * to the same JS intent parser used by the on-screen "Simular comando" box (window.MSOFT.voiceCommand).
 *
 * v1.0 ships the Spanish intent parser, the simulated command box, TTS confirmation and this interface,
 * so nothing here pretends to listen yet.
 */
public interface VoiceEngine {
    interface Listener { void onCommand(String text); void onState(String state); }
    boolean isAvailable();
    void start(Listener l);
    void stop();

    final class NotInstalled implements VoiceEngine {
        @Override public boolean isAvailable() { return false; }
        @Override public void start(Listener l) { if (l != null) l.onState("unavailable"); }
        @Override public void stop() { }
    }
}
