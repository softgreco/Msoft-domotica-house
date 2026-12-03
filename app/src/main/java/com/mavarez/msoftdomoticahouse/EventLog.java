package com.mavarez.msoftdomoticahouse;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Local "Historial": JSON-lines file in app-private storage, capped at MAX entries. */
public final class EventLog {
    static final int MAX = 5000;
    private final File file;
    private final Context ctx;
    private JSONArray cache;

    public EventLog(Context c) {
        ctx = c.getApplicationContext();
        file = new File(ctx.getFilesDir(), "historial.json");
    }

    private synchronized JSONArray load() {
        if (cache != null) return cache;
        try {
            if (file.exists()) cache = new JSONArray(EcoFlowClient.read(new FileInputStream(file)));
        } catch (Exception ignored) { }
        if (cache == null) cache = new JSONArray();
        return cache;
    }

    public synchronized void add(String json) {
        try {
            JSONObject e = new JSONObject(json);
            if (!e.has("t")) e.put("t", System.currentTimeMillis());
            JSONArray a = load();
            a.put(e);
            if (a.length() > MAX) {
                JSONArray n = new JSONArray();
                for (int i = a.length() - MAX; i < a.length(); i++) n.put(a.get(i));
                cache = a = n;
            }
            FileOutputStream fo = new FileOutputStream(file);
            fo.write(a.toString().getBytes(StandardCharsets.UTF_8));
            fo.close();
        } catch (Exception ignored) { }
    }

    public synchronized String all() { return load().toString(); }

    public synchronized void clear() { cache = new JSONArray(); file.delete(); }

    static String csvCell(String s) {
        if (s == null) s = "";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    /** Writes CSV to Downloads (MediaStore on Android 10+, app external dir before). Returns location. */
    public synchronized String exportCsv() throws Exception {
        SimpleDateFormat df = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US);
        StringBuilder sb = new StringBuilder("fecha,dispositivo,accion,origen,resultado\n");
        JSONArray a = load();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.getJSONObject(i);
            sb.append(csvCell(df.format(new Date(e.optLong("t"))))).append(',')
              .append(csvCell(e.optString("device"))).append(',')
              .append(csvCell(e.optString("action"))).append(',')
              .append(csvCell(e.optString("origin"))).append(',')
              .append(csvCell(e.optString("result"))).append('\n');
        }
        String name = "msoft-historial-" + new SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(new Date()) + ".csv";
        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            cv.put(MediaStore.MediaColumns.MIME_TYPE, "text/csv");
            cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
            if (uri == null) throw new Exception("No se pudo crear el archivo");
            OutputStream os = ctx.getContentResolver().openOutputStream(uri);
            os.write(bytes); os.close();
            return "Descargas/" + name;
        }
        File dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = ctx.getFilesDir();
        File f = new File(dir, name);
        FileOutputStream fo = new FileOutputStream(f);
        fo.write(bytes); fo.close();
        return f.getAbsolutePath();
    }
}
