package app.ingles.clone;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.IntentFilter;
import android.os.Build;

import app.ingles.R;

/** Roda DENTRO do Espaço Inglês logo depois de criado. */
public final class ProfileSetup {
    private ProfileSetup() {
    }

    public static void finish(Context c) {
        DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName admin = CloneManager.admin(c);
        if (dpm == null || !dpm.isProfileOwnerApp(c.getPackageName())) return;
        try {
            dpm.setProfileName(admin, c.getString(R.string.profile_name));
        } catch (Exception ignored) {
        }
        try {
            IntentFilter f = new IntentFilter(CloneManager.ACTION);
            f.addCategory("android.intent.category.DEFAULT");
            dpm.addCrossProfileIntentFilter(admin, f, DevicePolicyManager.FLAG_PARENT_CAN_ACCESS_MANAGED);
        } catch (Exception ignored) {
        }
        // Chrome e Play Store dentro do espaço (para clonar/instalar apps e abrir sites isolados)
        for (String pkg : new String[]{"com.android.chrome", "com.android.vending", "com.google.android.gms"}) {
            try {
                dpm.enableSystemApp(admin, pkg);
            } catch (Exception ignored) {
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                try {
                    dpm.installExistingPackage(admin, pkg);
                } catch (Exception ignored) {
                }
            }
        }
        try {
            dpm.setProfileEnabled(admin);
        } catch (Exception ignored) {
        }
    }
}
