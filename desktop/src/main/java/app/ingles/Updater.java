package app.ingles;

import javafx.application.Platform;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Properties;

/** Baixa o instalador novo das Releases e instala por cima da versão atual. */
public final class Updater {
    static String currentVersion() {
        try (InputStream in = Updater.class.getResourceAsStream("/app.properties")) {
            Properties p = new Properties();
            p.load(in);
            return p.getProperty("version", "0");
        } catch (Exception e) {
            return "0";
        }
    }

    static void install(HttpClient http, String url, String version) throws Exception {
        if (!url.startsWith("https://github.com/") && !url.startsWith("https://objects.githubusercontent.com/")) {
            throw new IllegalArgumentException("Endereço de atualização não confiável");
        }
        Path dir = Files.createTempDirectory("ingles-update-");
        Path exe = dir.resolve("Ingles-Setup-" + version.replaceAll("[^0-9.]", "") + ".exe");
        HttpResponse<InputStream> res = http.send(HttpRequest.newBuilder(URI.create(url)).build(), HttpResponse.BodyHandlers.ofInputStream());
        if (res.statusCode() != 200) throw new IllegalStateException("Download falhou (" + res.statusCode() + ")");
        try (InputStream in = res.body()) {
            Files.copy(in, exe, StandardCopyOption.REPLACE_EXISTING);
        }
        if (!Autostart.isWindows()) throw new IllegalStateException("Instalador baixado em " + exe);
        new ProcessBuilder("cmd", "/c", "start", "", exe.toString()).start();
        Thread.sleep(800);
        Platform.exit();
    }
}
