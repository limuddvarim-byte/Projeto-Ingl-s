package app.ingles;

import java.awt.Desktop;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.stream.Stream;

/**
 * O instalador do PC traz a extensão junto. Ela é copiada para %LOCALAPPDATA%\Ingles\Extensao,
 * uma pasta fixa: carregada uma vez no Chrome de estudos, ela se atualiza junto com o app.
 */
public final class ExtensionFolder {
    static Path bundled() {
        try {
            Path jar = Path.of(ExtensionFolder.class.getProtectionDomain().getCodeSource().getLocation().toURI());
            Path dir = jar.getParent().resolve("extensao");
            return Files.isDirectory(dir) ? dir : null;
        } catch (Exception e) {
            return null;
        }
    }

    static Path target() {
        return StudyChrome.profileDir().getParent().resolve("Extensao");
    }

    static void refresh() {
        Path src = bundled();
        if (src == null) return;
        Path dst = target();
        try (Stream<Path> walk = Files.walk(src)) {
            for (Path p : (Iterable<Path>) walk::iterator) {
                Path t = dst.resolve(src.relativize(p).toString());
                if (Files.isDirectory(p)) Files.createDirectories(t);
                else Files.copy(p, t, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (Exception e) {
            System.err.println("[extensão] " + e.getMessage());
        }
    }

    /** Abre a pasta da extensão e a página de extensões do Chrome de estudos. */
    static String openForInstall() throws Exception {
        refresh();
        Path dst = target();
        if (Files.isDirectory(dst) && Desktop.isDesktopSupported()) Desktop.getDesktop().open(dst.toFile());
        String browser = StudyChrome.findBrowser();
        if (browser != null) {
            Files.createDirectories(StudyChrome.profileDir());
            new ProcessBuilder(StudyChrome.command(browser, StudyChrome.profileDir(), List.of("chrome://extensions/"))).start();
        }
        return dst.toString();
    }
}
