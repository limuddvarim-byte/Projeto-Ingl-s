package app.ingles;

import android.app.Application;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;

import app.ingles.clone.ProfileProxyActivity;
import app.ingles.tracker.TrackerEngine;

public class InglesApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        PackageManager pm = getPackageManager();
        boolean profileOwner = isProfileOwner(this);
        // No perfil principal o "proxy" fica desligado: assim o pedido vai direto para o Espaço Inglês.
        pm.setComponentEnabledSetting(new ComponentName(this, ProfileProxyActivity.class),
                profileOwner ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP);
        // Dentro do Espaço Inglês o ícone do app fica escondido (não precisa de dois "Inglês").
        pm.setComponentEnabledSetting(new ComponentName(this, getPackageName() + ".Launcher"),
                profileOwner ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
                PackageManager.DONT_KILL_APP);
        TrackerEngine.get(this);
    }

    public static boolean isProfileOwner(Context c) {
        DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
        return dpm != null && dpm.isProfileOwnerApp(c.getPackageName());
    }
}
