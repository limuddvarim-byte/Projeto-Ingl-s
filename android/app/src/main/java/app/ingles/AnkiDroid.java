package app.ingles;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.util.Base64;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/** Envia flashcards para o AnkiDroid pela API oficial (content provider), com áudio. */
public final class AnkiDroid {
    static final String PKG = "com.ichi2.anki";
    static final String AUTH = "com.ichi2.anki.flashcards";
    public static final String PERMISSION = "com.ichi2.anki.permission.READ_WRITE_DATABASE";
    static final Uri DECKS = Uri.parse("content://" + AUTH + "/decks");
    static final Uri MODELS = Uri.parse("content://" + AUTH + "/models");
    static final Uri NOTES = Uri.parse("content://" + AUTH + "/notes");
    static final Uri MEDIA = Uri.parse("content://" + AUTH + "/media");
    static final String MODEL = "Inglês (Tríade)";
    static final String SEP = "\u001f";
    static final String CSS = ".card{font-family:sans-serif;font-size:26px;text-align:center;color:#111;background:#fff;padding:24px;line-height:1.5}"
            + ".nightMode .card,.night_mode .card{color:#fff;background:#000}.back{font-size:20px;text-align:left;margin-top:12px}"
            + "hr#answer{border:none;height:2px;background:linear-gradient(90deg,#19d8c8,#7c5cff,#ff4fa3);margin:18px 0}";
    static final String FRONT = "<div class=\"front\">{{Front}}</div>{{Audio}}";
    static final String BACK = "{{FrontSide}}<hr id=\"answer\"><div class=\"back\">{{Back}}</div>";

    private AnkiDroid() {
    }

    static boolean installed(Context c) {
        try {
            c.getPackageManager().getPackageInfo(PKG, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    static void check(Context c) {
        if (!installed(c)) throw new IllegalStateException("Instale o AnkiDroid para enviar flashcards");
        if (c.checkSelfPermission(PERMISSION) != PackageManager.PERMISSION_GRANTED)
            throw new IllegalStateException("Permita o acesso ao AnkiDroid em Ajustes → AnkiDroid");
    }

    static List<String> decks(Context c) {
        check(c);
        List<String> out = new ArrayList<>();
        try (Cursor cur = c.getContentResolver().query(DECKS, new String[]{"deck_id", "deck_name"}, null, null, null)) {
            if (cur != null) while (cur.moveToNext()) out.add(cur.getString(cur.getColumnIndexOrThrow("deck_name")));
        }
        return out;
    }

    static long deckId(Context c, String name) {
        ContentResolver r = c.getContentResolver();
        try (Cursor cur = r.query(DECKS, new String[]{"deck_id", "deck_name"}, null, null, null)) {
            if (cur != null) while (cur.moveToNext()) {
                if (name.equals(cur.getString(cur.getColumnIndexOrThrow("deck_name")))) return cur.getLong(cur.getColumnIndexOrThrow("deck_id"));
            }
        }
        ContentValues v = new ContentValues();
        v.put("deck_name", name);
        Uri u = r.insert(DECKS, v);
        if (u == null) throw new IllegalStateException("Não consegui criar o baralho");
        return Long.parseLong(u.getLastPathSegment());
    }

    static long modelId(Context c, long deckId) {
        ContentResolver r = c.getContentResolver();
        try (Cursor cur = r.query(MODELS, new String[]{"_id", "name"}, null, null, null)) {
            if (cur != null) while (cur.moveToNext()) {
                if (MODEL.equals(cur.getString(cur.getColumnIndexOrThrow("name")))) return cur.getLong(cur.getColumnIndexOrThrow("_id"));
            }
        }
        ContentValues mv = new ContentValues();
        mv.put("name", MODEL);
        mv.put("field_names", "Front" + SEP + "Back" + SEP + "Audio");
        mv.put("num_cards", 1);
        mv.put("css", CSS);
        mv.put("deck_id", deckId);
        mv.put("sort_field_index", 0);
        mv.put("type", 0);
        Uri modelUri = r.insert(MODELS, mv);
        if (modelUri == null) throw new IllegalStateException("Não consegui criar o tipo de nota no AnkiDroid");
        ContentValues tv = new ContentValues();
        tv.put("card_template_name", "Card 1");
        tv.put("question_format", FRONT);
        tv.put("answer_format", BACK);
        Uri tUri = Uri.withAppendedPath(Uri.withAppendedPath(modelUri, "templates"), "0");
        if (r.update(tUri, tv, null, null) == 0) r.insert(Uri.withAppendedPath(modelUri, "templates"), tv);
        return Long.parseLong(modelUri.getLastPathSegment());
    }

    static String addAudio(Context c, String base64, String name) throws Exception {
        File dir = new File(c.getCacheDir(), "anki");
        dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(Base64.decode(base64, Base64.DEFAULT));
        }
        Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".files", f);
        c.grantUriPermission(PKG, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        ContentValues v = new ContentValues();
        v.put("file_uri", uri.toString());
        v.put("preferred_name", name.replace(".mp3", "").replace(' ', '_'));
        Uri res = c.getContentResolver().insert(MEDIA, v);
        if (res == null || res.getPath() == null) return "";
        return "[sound:" + new File(res.getPath()).getName() + "]";
    }

    static long addNote(Context c, String deck, String front, String back, String audioB64, String audioName) throws Exception {
        check(c);
        long did = deckId(c, deck);
        long mid = modelId(c, did);
        String audio = audioB64 != null && !audioB64.isEmpty() ? addAudio(c, audioB64, audioName) : "";
        ContentValues nv = new ContentValues();
        nv.put("mid", mid);
        nv.put("flds", (front == null ? "" : front) + SEP + (back == null ? "" : back) + SEP + audio);
        nv.put("tags", "ingles-triade");
        Uri note = c.getContentResolver().insert(NOTES, nv);
        if (note == null) throw new IllegalStateException("O AnkiDroid recusou o card");
        // coloca o card no baralho escolhido
        ContentValues cv = new ContentValues();
        cv.put("deck_id", did);
        c.getContentResolver().update(Uri.withAppendedPath(Uri.withAppendedPath(note, "cards"), "0"), cv, null, null);
        return ContentUris.parseId(note);
    }
}
