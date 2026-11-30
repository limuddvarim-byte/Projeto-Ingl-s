package app.ingles;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.google.gson.JsonPrimitive;
import javafx.application.Platform;
import javafx.scene.input.Clipboard;
import javafx.scene.input.ClipboardContent;
import javafx.scene.media.Media;
import javafx.scene.media.MediaPlayer;
import javafx.scene.web.WebEngine;
import javafx.stage.FileChooser;
import javafx.stage.Stage;

import java.awt.Desktop;
import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Callable;

/**
 * Ponte chamada pelo JavaScript: window.NativeBridge.call(método, argsJson, id).
 * A resposta volta por window.__native.resolve(id, resultado, erro).
 */
public class Bridge {
    private static final Gson GSON = new Gson();
    private final App app;
    private final WebEngine engine;
    private final Stage stage;
    private final Storage storage = new Storage(Storage.defaultDir());
    private final ExecutorService pool = Executors.newFixedThreadPool(4, r -> {
        Thread t = new Thread(r, "ponte");
        t.setDaemon(true);
        return t;
    });
    private final HttpClient http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).connectTimeout(Duration.ofSeconds(20)).build();
    private MediaPlayer player;

    Bridge(App app, WebEngine engine, Stage stage) {
        this.app = app;
        this.engine = engine;
        this.stage = stage;
        pool.submit(ExtensionFolder::refresh);
    }

    /** Chamado pelo JavaScript (thread do JavaFX). */
    public void call(String method, String argsJson, String id) {
        JsonObject args = argsJson == null || argsJson.isBlank() ? new JsonObject() : JsonParser.parseString(argsJson).getAsJsonObject();
        pool.submit(() -> {
            try {
                JsonElement result = dispatch(method, args);
                resolve(id, result == null ? JsonNull.INSTANCE : result, null);
            } catch (Throwable e) {
                String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                resolve(id, JsonNull.INSTANCE, msg);
            }
        });
    }

    JsonElement dispatch(String method, JsonObject a) throws Exception {
        switch (method) {
            case "storage.get": {
                String v = storage.get(a.get("key").getAsString());
                return v == null ? JsonNull.INSTANCE : new JsonPrimitive(v);
            }
            case "storage.set":
                storage.set(a.get("key").getAsString(), a.get("value").isJsonNull() ? "" : a.get("value").getAsString());
                return JsonNull.INSTANCE;
            case "http":
                return http(a);
            case "copy": {
                String text = a.get("text").getAsString();
                onFx(() -> {
                    ClipboardContent c = new ClipboardContent();
                    c.putString(text);
                    Clipboard.getSystemClipboard().setContent(c);
                    return null;
                });
                return JsonNull.INSTANCE;
            }
            case "paste": {
                String s = onFx(() -> Clipboard.getSystemClipboard().getString());
                return s == null ? new JsonPrimitive("") : new JsonPrimitive(s);
            }
            case "openUrls": {
                List<String> urls = new ArrayList<>();
                for (JsonElement e : a.getAsJsonArray("urls")) urls.add(e.getAsString());
                if (!urls.isEmpty()) StudyChrome.open(urls);
                return JsonNull.INSTANCE;
            }
            case "playAudio":
                playAudio(a.get("base64").getAsString());
                return JsonNull.INSTANCE;
            case "pickImage":
                return pickImage();
            case "autostart.get":
                return new JsonPrimitive(Autostart.get());
            case "autostart.set":
                Autostart.set(a.get("enabled").getAsBoolean());
                return new JsonPrimitive(Autostart.get());
            case "update.install":
                Updater.install(http, a.get("url").getAsString(), a.has("version") ? a.get("version").getAsString() : "nova");
                return JsonNull.INSTANCE;
            case "extension.install":
                return new JsonPrimitive(ExtensionFolder.openForInstall());
            case "app.minimize":
                onFx(() -> {
                    stage.setIconified(true);
                    return null;
                });
                return JsonNull.INSTANCE;
            case "app.info": {
                JsonObject o = new JsonObject();
                o.addProperty("version", Updater.currentVersion());
                o.addProperty("dataDir", Storage.defaultDir().toString());
                o.addProperty("browser", String.valueOf(StudyChrome.findBrowser()));
                return o;
            }
            default:
                throw new IllegalArgumentException("Função desconhecida: " + method);
        }
    }

    private JsonElement http(JsonObject a) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(a.get("url").getAsString())).timeout(Duration.ofSeconds(90));
        if (a.has("headers") && a.get("headers").isJsonObject()) {
            for (Map.Entry<String, JsonElement> h : a.getAsJsonObject("headers").entrySet()) {
                String k = h.getKey().toLowerCase();
                if (k.equals("host") || k.equals("content-length") || k.equals("connection")) continue;
                b.header(h.getKey(), h.getValue().getAsString());
            }
        }
        String method = a.has("method") ? a.get("method").getAsString().toUpperCase() : "GET";
        String body = a.has("body") && !a.get("body").isJsonNull() ? a.get("body").getAsString() : null;
        b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        HttpResponse<byte[]> res = http.send(b.build(), HttpResponse.BodyHandlers.ofByteArray());
        JsonObject o = new JsonObject();
        o.addProperty("status", res.statusCode());
        boolean b64 = a.has("responseType") && "base64".equals(a.get("responseType").getAsString()) && res.statusCode() == 200;
        if (b64) o.addProperty("base64", Base64.getEncoder().encodeToString(res.body()));
        else o.addProperty("text", new String(res.body(), java.nio.charset.StandardCharsets.UTF_8));
        return o;
    }

    private void playAudio(String base64) throws Exception {
        Path tmp = Files.createTempFile("ingles-audio-", ".mp3");
        Files.write(tmp, Base64.getDecoder().decode(base64));
        tmp.toFile().deleteOnExit();
        onFx(() -> {
            if (player != null) player.dispose();
            player = new MediaPlayer(new Media(tmp.toUri().toString()));
            player.play();
            return null;
        });
    }

    private JsonElement pickImage() throws Exception {
        File f = onFx(() -> {
            FileChooser fc = new FileChooser();
            fc.setTitle("Escolha uma imagem para o ícone");
            fc.getExtensionFilters().add(new FileChooser.ExtensionFilter("Imagens", "*.png", "*.jpg", "*.jpeg", "*.webp", "*.gif", "*.ico"));
            return fc.showOpenDialog(stage);
        });
        if (f == null) return JsonNull.INSTANCE;
        String name = f.getName().toLowerCase();
        String mime = name.endsWith(".jpg") || name.endsWith(".jpeg") ? "image/jpeg" : name.endsWith(".webp") ? "image/webp" : name.endsWith(".gif") ? "image/gif" : name.endsWith(".ico") ? "image/x-icon" : "image/png";
        return new JsonPrimitive("data:" + mime + ";base64," + Base64.getEncoder().encodeToString(Files.readAllBytes(f.toPath())));
    }

    static <T> T onFx(Callable<T> fn) throws Exception {
        if (Platform.isFxApplicationThread()) return fn.call();
        CompletableFuture<T> f = new CompletableFuture<>();
        Platform.runLater(() -> {
            try {
                f.complete(fn.call());
            } catch (Throwable t) {
                f.completeExceptionally(t);
            }
        });
        return f.get();
    }

    private void resolve(String id, JsonElement result, String error) {
        String script = "window.__native&&window.__native.resolve(" + GSON.toJson(id) + "," + GSON.toJson(result) + "," + (error == null ? "null" : GSON.toJson(error)) + ")";
        Platform.runLater(() -> {
            try {
                engine.executeScript(script);
            } catch (Exception e) {
                System.err.println("[ponte] " + e.getMessage());
            }
        });
    }

    void emit(String name, String payloadJson) {
        String script = "window.__native&&window.__native.emit(" + GSON.toJson(name) + "," + payloadJson + ")";
        Platform.runLater(() -> {
            try {
                engine.executeScript(script);
            } catch (Exception ignored) {
            }
        });
    }

    void shutdown() {
        pool.shutdownNow();
    }

    static JsonArray toJsonArray(List<String> list) {
        JsonArray arr = new JsonArray();
        list.forEach(arr::add);
        return arr;
    }

    @SuppressWarnings("unused")
    private static void open(Path p) throws Exception {
        Desktop.getDesktop().open(p.toFile());
    }
}
