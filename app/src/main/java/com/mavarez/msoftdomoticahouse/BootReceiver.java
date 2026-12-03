package com.mavarez.msoftdomoticahouse;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Optional start-on-boot (toggle in Ajustes). Best effort: newer Fire OS may restrict background starts. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!new Prefs(context).bootStart()) return;
        Intent i = new Intent(context, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { context.startActivity(i); } catch (Exception ignored) { }
    }
}
