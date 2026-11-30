package app.ingles;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Baixa o APK novo das Releases e instala por cima (mesma assinatura = mantém os dados). */
public final class Updater {
    private Updater() {
    }

    static void install(MainActivity act, String url) throws Exception {
        if (!url.startsWith("https://github.com/") && !url.startsWith("https://objects.githubusercontent.com/"))
            throw new IllegalArgumentException("Endereço de atualização não confiável");
        if (!act.getPackageManager().canRequestPackageInstalls()) {
            act.runOnUiThread(() -> act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName()))));
            throw new IllegalStateException("Permita “instalar apps desconhecidos” para o Inglês e toque em Atualizar de novo");
        }
        File dir = new File(act.getCacheDir(), "updates");
        dir.mkdirs();
        File apk = new File(dir, "Ingles.apk");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(20000);
        c.setReadTimeout(120000);
        if (c.getResponseCode() != 200) throw new IllegalStateException("Download falhou (" + c.getResponseCode() + ")");
        try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
        Uri uri = FileProvider.getUriForFile(act, act.getPackageName() + ".files", apk);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        act.runOnUiThread(() -> act.startActivity(i));
    }
}
