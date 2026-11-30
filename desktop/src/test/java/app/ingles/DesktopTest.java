package app.ingles;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DesktopTest {
    @TempDir
    Path tmp;

    @Test
    void storageGravaELeComChavesEstranhas() throws Exception {
        Storage s = new Storage(tmp);
        assertNull(s.get("doc"));
        s.set("doc", "{\"a\":\"ção ✨\"}");
        s.set("blob:a_1/../x", "AAA");
        assertEquals("{\"a\":\"ção ✨\"}", s.get("doc"));
        assertEquals("AAA", s.get("blob:a_1/../x"));
        assertFalse(Storage.fileName("blob:a/../b").contains("/"));
    }

    @Test
    void chromeDeEstudosUsaPerfilSeparadoEAbas() {
        List<String> cmd = StudyChrome.command("chrome.exe", Path.of("C:/x/ChromeEstudos"), List.of("https://a.com", "https://b.com"));
        assertEquals("chrome.exe", cmd.get(0));
        assertTrue(cmd.get(1).startsWith("--user-data-dir="));
        assertTrue(cmd.contains("https://a.com") && cmd.contains("https://b.com"));
        assertFalse(cmd.contains("--new-window"), "links abrem em abas, não em janelas novas");
    }

    @Test
    void comandosDoRegistroParaIniciarComOWindows() {
        List<String> add = Autostart.addCommand("C:\\Users\\x\\AppData\\Local\\Inglês\\Inglês.exe");
        assertEquals("reg", add.get(0));
        assertTrue(add.contains("HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run"));
        assertTrue(add.get(add.indexOf("/d") + 1).endsWith("Inglês.exe\" --autostart"));
        assertTrue(Autostart.deleteCommand().contains("/f"));
    }

    @Test
    void atualizacaoSoDeEnderecoConfiavel() {
        assertThrows(IllegalArgumentException.class, () -> Updater.install(null, "https://evil.example.com/x.exe", "1"));
    }
}
