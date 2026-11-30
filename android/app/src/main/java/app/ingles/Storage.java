package app.ingles;

import android.content.Context;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;

/** Armazenamento chave → texto em arquivos privados do app. Escrita atômica e com trava única. */
public final class Storage {
    private static final Object LOCK = new Object();

    private Storage() {
    }

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "dados");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    public static String fileName(String key) {
        StringBuilder sb = new StringBuilder();
        for (char ch : key.toCharArray()) sb.append(Character.isLetterOrDigit(ch) || ch == '-' || ch == '.' ? ch : '_');
        return sb + ".dat";
    }

    public static String get(Context c, String key) throws IOException {
        synchronized (LOCK) {
            File f = new File(dir(c), fileName(key));
            if (!f.exists()) return null;
            try (FileInputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[(int) f.length()];
                int off = 0;
                while (off < buf.length) {
                    int n = in.read(buf, off, buf.length - off);
                    if (n < 0) break;
                    off += n;
                }
                return new String(buf, 0, off, StandardCharsets.UTF_8);
            }
        }
    }

    public static void set(Context c, String key, String value) throws IOException {
        synchronized (LOCK) {
            File f = new File(dir(c), fileName(key));
            File tmp = new File(dir(c), fileName(key) + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write((value == null ? "" : value).getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            }
            if (!tmp.renameTo(f)) {
                f.delete();
                if (!tmp.renameTo(f)) throw new IOException("Não consegui gravar " + key);
            }
        }
    }

    /** Grava sessões de streaming no documento (vence a versão mais nova de cada sessão). */
    public static void upsertSessions(Context c, List<JSONObject> sessions) throws Exception {
        synchronized (LOCK) {
            String raw = get(c, "doc");
            JSONObject doc = raw == null || raw.isEmpty() ? new JSONObject() : new JSONObject(raw);
            mergeSessions(doc, sessions);
            set(c, "doc", doc.toString());
        }
    }

    static void mergeSessions(JSONObject doc, List<JSONObject> sessions) throws Exception {
        if (!doc.has("schema")) doc.put("schema", 1);
        for (String col : new String[]{"phrases", "texts", "sessions", "tiles", "settings"}) if (!doc.has(col)) doc.put(col, new JSONObject());
        JSONObject map = doc.getJSONObject("sessions");
        for (JSONObject s : sessions) {
            JSONObject old = map.optJSONObject(s.getString("id"));
            if (old == null || old.optLong("updatedAt") <= s.optLong("updatedAt")) map.put(s.getString("id"), s);
        }
    }

    /** Ajustes sincronizados (doc.settings[chave].v). */
    public static JSONObject settings(Context c) {
        JSONObject out = new JSONObject();
        try {
            String raw = get(c, "doc");
            if (raw == null) return out;
            JSONObject s = new JSONObject(raw).optJSONObject("settings");
            if (s == null) return out;
            for (Iterator<String> it = s.keys(); it.hasNext(); ) {
                String k = it.next();
                JSONObject v = s.optJSONObject(k);
                if (v != null && v.has("v")) out.put(k, v.get("v"));
            }
        } catch (Exception ignored) {
        }
        return out;
    }
}
