package app.ingles.clone;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

import app.ingles.InglesApp;

/** Executa pedidos do app principal dentro do Espaço Inglês (clonar, abrir, enviar texto, idioma). */
public class ProfileProxyActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            handle(getIntent());
        } catch (Exception e) {
            Toast.makeText(this, "Espaço Inglês: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void handle(Intent in) throws Exception {
        if (!InglesApp.isProfileOwner(this) || in == null) return;
        String op = in.getStringExtra("op");
        String pkg = in.getStringExtra("pkg");
        String url = in.getStringExtra("url");
        String text = in.getStringExtra("text");
        DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(DEVICE_POLICY_SERVICE);
        if (op == null) return;
        switch (op) {
            case "install": {
                boolean ok = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && dpm.installExistingPackage(CloneManager.admin(this), pkg);
                if (!ok) {
                    // app que não está no perfil principal: abre a Play Store do Espaço Inglês
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                }
                Toast.makeText(this, ok ? "Clonado no Espaço Inglês ✓" : "Instale pela Play Store do Espaço Inglês", Toast.LENGTH_SHORT).show();
                break;
            }
            case "launch": {
                Intent li = getPackageManager().getLaunchIntentForPackage(pkg);
                if (li != null) startActivity(li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                break;
            }
            case "view": {
                Intent v = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (pkg != null && !pkg.isEmpty() && getPackageManager().getLaunchIntentForPackage(pkg) != null) v.setPackage(pkg);
                startActivity(v);
                break;
            }
            case "send": {
                Intent s = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (s.resolveActivity(getPackageManager()) != null) startActivity(s);
                else if (url != null) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                break;
            }
            case "locale": {
                Intent l = Build.VERSION.SDK_INT >= 33
                        ? new Intent(Settings.ACTION_APP_LOCALE_SETTINGS, Uri.parse("package:" + pkg))
                        : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
                startActivity(l.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                Toast.makeText(this, "Escolha English (United States)", Toast.LENGTH_LONG).show();
                break;
            }
            default:
                break;
        }
    }
}
