package app.ingles;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** Armazenamento chave → texto em arquivos (%APPDATA%\Ingles\dados). Escrita atômica. */
public final class Storage {
    private final Path dir;

    public Storage(Path dir) {
        this.dir = dir;
        try {
            Files.createDirectories(dir);
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }

    public static Path defaultDir() {
        String appData = System.getenv("APPDATA");
        Path base = appData != null ? Path.of(appData) : Path.of(System.getProperty("user.home"), ".config");
        return base.resolve("Ingles").resolve("dados");
    }

    static String fileName(String key) {
        StringBuilder sb = new StringBuilder();
        for (char c : key.toCharArray()) sb.append(Character.isLetterOrDigit(c) || c == '-' || c == '.' ? c : '_');
        return sb + ".dat";
    }

    public synchronized String get(String key) throws IOException {
        Path f = dir.resolve(fileName(key));
        return Files.exists(f) ? Files.readString(f, StandardCharsets.UTF_8) : null;
    }

    public synchronized void set(String key, String value) throws IOException {
        Path f = dir.resolve(fileName(key));
        Path tmp = dir.resolve(fileName(key) + ".tmp");
        Files.writeString(tmp, value == null ? "" : value, StandardCharsets.UTF_8);
        try {
            Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING);
        }
    }
}
