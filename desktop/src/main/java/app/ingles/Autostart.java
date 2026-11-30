package app.ingles;

import java.util.List;

/** Abrir junto com o Windows (chave Run do usuário no Registro). */
public final class Autostart {
    static final String KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    static final String NAME = "Ingles";

    static boolean supported() {
        return isWindows() && exePath() != null;
    }

    static boolean isWindows() {
        return System.getProperty("os.name").toLowerCase().contains("win");
    }

    /** Caminho do Inglês.exe (o lançador do jpackage informa em jpackage.app-path). */
    static String exePath() {
        return System.getProperty("jpackage.app-path");
    }

    static List<String> addCommand(String exe) {
        return List.of("reg", "add", KEY, "/v", NAME, "/t", "REG_SZ", "/d", "\"" + exe + "\" --autostart", "/f");
    }

    static List<String> deleteCommand() {
        return List.of("reg", "delete", KEY, "/v", NAME, "/f");
    }

    static List<String> queryCommand() {
        return List.of("reg", "query", KEY, "/v", NAME);
    }

    static boolean get() {
        if (!supported()) return false;
        return run(queryCommand()) == 0;
    }

    static void set(boolean enabled) {
        if (!supported()) return;
        run(enabled ? addCommand(exePath()) : deleteCommand());
    }

    private static int run(List<String> cmd) {
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            p.getInputStream().readAllBytes();
            return p.waitFor();
        } catch (Exception e) {
            return -1;
        }
    }
}
