package app.ingles;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.MediaPlayer;
import android.net.Uri;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import androidx.core.app.NotificationManagerCompat;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import app.ingles.clone.CloneManager;
import app.ingles.tracker.TrackerEngine;

/**
 * Ponte chamada pelo JavaScript: NativeBridge.call(método, argsJson, id).
 * Responde com window.__native.resolve(id, resultado, erro).
 */
public class Bridge {
    private final MainActivity act;
    private final Context ctx;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);
    private MediaPlayer player;

    Bridge(MainActivity act) {
        this.act = act;
        this.ctx = act.getApplicationContext();
    }

    @JavascriptInterface
    public void call(String method, String argsJson, String id) {
        pool.submit(() -> {
            try {
                JSONObject a = argsJson == null || argsJson.isEmpty() ? new JSONObject() : new JSONObject(argsJson);
                Object r = dispatch(method, a);
                resolve(id, r, null);
            } catch (Throwable e) {
                resolve(id, null, e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            }
        });
    }

    Object dispatch(String m, JSONObject a) throws Exception {
        switch (m) {
            case "storage.get":
                return Storage.get(ctx, a.getString("key"));
            case "storage.set":
                Storage.set(ctx, a.getString("key"), a.optString("value", ""));
                return null;
            case "http":
                return http(a);
            case "copy": {
                String t = a.getString("text");
                onUi(() -> {
                    ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
                    cm.setPrimaryClip(ClipData.newPlainText("Inglês", t));
                    return null;
                });
                return null;
            }
            case "paste":
                return onUi(() -> {
                    ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
                    ClipData cd = cm.getPrimaryClip();
                    if (cd == null || cd.getItemCount() == 0) return "";
                    CharSequence s = cd.getItemAt(0).coerceToText(ctx);
                    return s == null ? "" : s.toString();
                });
            case "openUrls": {
                JSONArray urls = a.getJSONArray("urls");
                for (int i = 0; i < urls.length(); i++) openUrl(urls.getString(i), null, false);
                return null;
            }
            case "openTile":
                openTile(a);
                return null;
            case "playAudio":
                playAudio(a.getString("base64"));
                return null;
            case "ocr":
                return ocr("camera".equals(a.optString("source")));
            case "anki.decks":
                return new JSONArray(AnkiDroid.decks(ctx));
            case "anki.createDeck":
                return AnkiDroid.deckId(ctx, a.getString("name"));
            case "anki.addNote":
                return AnkiDroid.addNote(ctx, a.getString("deck"), a.optString("front"), a.optString("back"), a.isNull("audioB64") ? null : a.optString("audioB64"), a.optString("audioName", "ingles.mp3"));
            case "anki.permission":
                return requestPermission(AnkiDroid.PERMISSION);
            case "prompt.send":
                sendPrompt(a.getString("pkg"), a.getString("text"), a.optString("url"));
                return null;
            case "clones.status":
                return clonesStatus();
            case "clones.setup":
                return setupClones();
            case "clones.install":
                if (CloneManager.profile(ctx) == null) throw new IllegalStateException("Crie o Espaço Inglês primeiro");
                CloneManager.op(act, "install", a.getString("pkg"), null, null);
                return null;
            case "clones.language":
                CloneManager.op(act, "locale", a.getString("pkg"), null, null);
                return null;
            case "tracker.status": {
                JSONObject o = new JSONObject();
                o.put("notifications", NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.getPackageName()));
                o.put("accessibility", TrackerEngine.accessibilityOn(ctx));
                return o;
            }
            case "tracker.openNotifications":
                start(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                return null;
            case "tracker.openAccessibility":
                start(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
                return null;
            case "update.install":
                Updater.install(act, a.getString("url"));
                return null;
            case "apps.list":
                return listApps();
            case "theme":
                act.applyTheme(a.optBoolean("dark", true));
                return null;
            case "app.minimize":
                act.runOnUiThread(() -> act.moveTaskToBack(true));
                return null;
            default:
                throw new IllegalArgumentException("Função desconhecida: " + m);
        }
    }

    // ---------------- rede ----------------
    private JSONObject http(JSONObject a) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(a.getString("url")).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(90000);
        c.setInstanceFollowRedirects(true);
        c.setRequestMethod(a.optString("method", "GET").toUpperCase());
        JSONObject h = a.optJSONObject("headers");
        if (h != null) for (Iterator<String> it = h.keys(); it.hasNext(); ) {
            String k = it.next();
            c.setRequestProperty(k, h.getString(k));
        }
        if (a.has("body") && !a.isNull("body")) {
            c.setDoOutput(true);
            try (OutputStream out = c.getOutputStream()) {
                out.write(a.getString("body").getBytes(StandardCharsets.UTF_8));
            }
        }
        int status = c.getResponseCode();
        byte[] body;
        try (InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream()) {
            body = in == null ? new byte[0] : readAll(in);
        }
        JSONObject o = new JSONObject();
        o.put("status", status);
        if ("base64".equals(a.optString("responseType")) && status == 200) o.put("base64", Base64.encodeToString(body, Base64.NO_WRAP));
        else o.put("text", new String(body, StandardCharsets.UTF_8));
        return o;
    }

    static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        return bo.toByteArray();
    }

    // ---------------- abrir apps / sites ----------------
    private boolean installed(String pkg) {
        return pkg != null && !pkg.isEmpty() && ctx.getPackageManager().getLaunchIntentForPackage(pkg) != null;
    }

    private void start(Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        act.runOnUiThread(() -> act.startActivity(i));
    }

    private void openUrl(String url, String pkg, boolean inClone) {
        if (inClone && CloneManager.profile(ctx) != null) {
            CloneManager.op(act, "view", pkg == null ? "com.android.chrome" : pkg, null, url);
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        if (pkg != null && installed(pkg)) i.setPackage(pkg);
        else if (installed("com.android.chrome")) i.setPackage("com.android.chrome");
        start(i);
    }

    private void openTile(JSONObject a) throws Exception {
        String pkg = a.optString("pkg");
        boolean clone = a.optBoolean("clone");
        JSONArray urls = a.optJSONArray("urls");
        boolean hasProfile = CloneManager.profile(ctx) != null;
        boolean browser = pkg.isEmpty() || "com.android.chrome".equals(pkg);
        if (clone && hasProfile) {
            List<String> inProfile = CloneManager.installedInProfile(ctx);
            if (browser && urls != null && urls.length() > 0) {
                for (int i = 0; i < urls.length(); i++) CloneManager.op(act, "view", "com.android.chrome", null, urls.getString(i));
                return;
            }
            if (!pkg.isEmpty() && (inProfile.isEmpty() || inProfile.contains(pkg))) {
                if (!CloneManager.launchInProfile(act, pkg)) CloneManager.op(act, "launch", pkg, null, null);
                return;
            }
        }
        if (!browser && installed(pkg)) {
            start(ctx.getPackageManager().getLaunchIntentForPackage(pkg));
            return;
        }
        if (urls != null) for (int i = 0; i < urls.length(); i++) openUrl(urls.getString(i), null, false);
    }

    private void sendPrompt(String pkg, String text, String url) {
        List<String> inProfile = CloneManager.installedInProfile(ctx);
        if (inProfile.contains(pkg)) {
            CloneManager.op(act, "send", pkg, text, url);
            return;
        }
        if (installed(pkg)) {
            Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).setPackage(pkg);
            if (s.resolveActivity(ctx.getPackageManager()) != null) {
                start(s);
                return;
            }
            start(ctx.getPackageManager().getLaunchIntentForPackage(pkg));
            return;
        }
        if (url != null && !url.isEmpty()) openUrl(url, null, false);
    }

    private JSONArray listApps() {
        PackageManager pm = ctx.getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> list = pm.queryIntentActivities(main, 0);
        List<JSONObject> apps = new ArrayList<>();
        for (ResolveInfo r : list) {
            try {
                JSONObject o = new JSONObject();
                o.put("pkg", r.activityInfo.packageName);
                o.put("label", r.loadLabel(pm).toString());
                apps.add(o);
            } catch (Exception ignored) {
            }
        }
        Collections.sort(apps, (x, y) -> x.optString("label").compareToIgnoreCase(y.optString("label")));
        return new JSONArray(apps);
    }

    // ---------------- Espaço Inglês ----------------
    private JSONObject clonesStatus() throws Exception {
        JSONObject o = new JSONObject();
        o.put("supported", CloneManager.supported(ctx));
        o.put("exists", CloneManager.profile(ctx) != null);
        o.put("installed", new JSONArray(CloneManager.installedInProfile(ctx)));
        JSONArray avail = new JSONArray();
        for (String p : new String[]{"com.instagram.android", "com.google.android.youtube", "com.openai.chatgpt", "com.google.android.apps.bard", "com.android.chrome", "com.anthropic.claude"})
            if (CloneManager.installedInMain(ctx, p)) avail.put(p);
        o.put("available", avail);
        return o;
    }

    private boolean setupClones() throws Exception {
        if (!CloneManager.supported(ctx)) throw new IllegalStateException("Este celular não permite o espaço secundário");
        Intent i = CloneManager.provisionIntent(ctx);
        if (i.resolveActivity(ctx.getPackageManager()) == null) throw new IllegalStateException("Este celular não permite criar o perfil de trabalho");
        CompletableFuture<Boolean> f = new CompletableFuture<>();
        act.requestBool(f::complete, () -> act.provision.launch(i));
        return f.get(10, TimeUnit.MINUTES);
    }

    private boolean requestPermission(String perm) throws Exception {
        if (ctx.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED) return true;
        CompletableFuture<Boolean> f = new CompletableFuture<>();
        act.requestBool(f::complete, () -> act.permission.launch(perm));
        return f.get(5, TimeUnit.MINUTES);
    }

    // ---------------- áudio ----------------
    private void playAudio(String b64) throws Exception {
        File f = new File(ctx.getCacheDir(), "audio-" + System.currentTimeMillis() + ".mp3");
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(Base64.decode(b64, Base64.DEFAULT));
        }
        onUi(() -> {
            if (player != null) player.release();
            player = new MediaPlayer();
            player.setDataSource(f.getAbsolutePath());
            player.setOnCompletionListener(mp -> f.delete());
            player.prepare();
            player.start();
            return null;
        });
    }

    // ---------------- OCR (ML Kit) ----------------
    private JSONObject ocr(boolean camera) throws Exception {
        CompletableFuture<Uri> pick = new CompletableFuture<>();
        act.requestImage(camera, pick::complete);
        Uri uri = pick.get(10, TimeUnit.MINUTES);
        JSONObject o = new JSONObject();
        if (uri == null) {
            o.put("cancelled", true);
            return o;
        }
        InputImage img = InputImage.fromFilePath(ctx, uri);
        CompletableFuture<Text> res = new CompletableFuture<>();
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(img)
                .addOnSuccessListener(res::complete)
                .addOnFailureListener(res::completeExceptionally);
        o.put("text", OcrText.format(res.get(2, TimeUnit.MINUTES)));
        return o;
    }

    // ---------------- utilidades ----------------
    interface UiCall<T> {
        T run() throws Exception;
    }

    private <T> T onUi(UiCall<T> fn) throws Exception {
        CompletableFuture<T> f = new CompletableFuture<>();
        act.runOnUiThread(() -> {
            try {
                f.complete(fn.run());
            } catch (Throwable t) {
                f.completeExceptionally(t);
            }
        });
        return f.get(30, TimeUnit.SECONDS);
    }

    private void resolve(String id, Object result, String error) {
        String json;
        if (result == null) json = "null";
        else if (result instanceof String) json = JSONObject.quote((String) result);
        else json = result.toString();
        String js = "window.__native&&window.__native.resolve(" + JSONObject.quote(id) + "," + json + "," + (error == null ? "null" : JSONObject.quote(error)) + ")";
        act.runOnUiThread(() -> {
            if (act.web != null) act.web.evaluateJavascript(js, null);
        });
    }

    void emit(String name, String payloadJson) {
        String js = "window.__native&&window.__native.emit(" + JSONObject.quote(name) + "," + payloadJson + ")";
        act.runOnUiThread(() -> {
            if (act.web != null) act.web.evaluateJavascript(js, null);
        });
    }

    void shutdown() {
        pool.shutdownNow();
        if (player != null) player.release();
    }
}
