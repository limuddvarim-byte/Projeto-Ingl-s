package app.ingles;

import java.awt.Desktop;
import java.io.File;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * "Chrome de estudos": um perfil separado do Chrome (pasta de usuário própria), isolado do Chrome normal.
 * Vários links abrem como abas na mesma janela — se ele já estiver aberto, as abas entram na janela existente.
 */
public final class StudyChrome {
    static Path profileDir() {
        String local = System.getenv("LOCALAPPDATA");
        Path base = local != null ? Path.of(local) : Path.of(System.getProperty("user.home"), ".local", "share");
        return base.resolve("Ingles").resolve("ChromeEstudos");
    }

    static List<String> candidates() {
        List<String> c = new ArrayList<>();
        for (String env : new String[]{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA", "ProgramW6432"}) {
            String v = System.getenv(env);
            if (v != null) c.add(v + "\\Google\\Chrome\\Application\\chrome.exe");
        }
        String reg = registryChrome();
        if (reg != null) c.add(reg);
        for (String env : new String[]{"ProgramFiles(x86)", "ProgramFiles"}) {
            String v = System.getenv(env);
            if (v != null) c.add(v + "\\Microsoft\\Edge\\Application\\msedge.exe");
        }
        c.add("/usr/bin/google-chrome");
        c.add("/usr/bin/chromium");
        c.add("/usr/bin/chromium-browser");
        c.add("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
        return c;
    }

    private static String registryChrome() {
        if (!Autostart.isWindows()) return null;
        try {
            Process p = new ProcessBuilder("reg", "query", "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe", "/ve").redirectErrorStream(true).start();
            String out = new String(p.getInputStream().readAllBytes());
            p.waitFor();
            int i = out.indexOf("REG_SZ");
            if (i < 0) return null;
            return out.substring(i + 6).trim().replace("\"", "");
        } catch (Exception e) {
            return null;
        }
    }

    static String findBrowser() {
        for (String c : candidates()) if (c != null && new File(c).isFile()) return c;
        return null;
    }

    static List<String> command(String browser, Path profile, List<String> urls) {
        List<String> cmd = new ArrayList<>();
        cmd.add(browser);
        cmd.add("--user-data-dir=" + profile);
        cmd.add("--no-first-run");
        cmd.add("--no-default-browser-check");
        cmd.add("--lang=en-US");
        cmd.addAll(urls);
        return cmd;
    }

    static void open(List<String> urls) throws Exception {
        String browser = findBrowser();
        if (browser == null) {
            for (String u : urls) Desktop.getDesktop().browse(URI.create(u));
            return;
        }
        Path profile = profileDir();
        Files.createDirectories(profile);
        new ProcessBuilder(command(browser, profile, urls)).start();
    }
}
