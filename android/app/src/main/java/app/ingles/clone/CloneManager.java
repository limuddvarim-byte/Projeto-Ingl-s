package app.ingles.clone;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.CrossProfileApps;
import android.content.pm.LauncherActivityInfo;
import android.content.pm.LauncherApps;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.UserHandle;

import java.util.ArrayList;
import java.util.List;

/**
 * "Espaço Inglês": perfil de trabalho do Android criado e administrado pelo próprio app.
 * Apps clonados ali têm dados e contas separados do perfil principal (como um "espaço secundário").
 */
public final class CloneManager {
    public static final String ACTION = "app.ingles.CLONE_OP";

    private CloneManager() {
    }

    public static ComponentName admin(Context c) {
        return new ComponentName(c, AdminReceiver.class);
    }

    public static boolean supported(Context c) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MANAGED_USERS);
    }

    /** O perfil onde a nossa cópia do app é dona (profile owner), se existir. */
    public static UserHandle profile(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return null;
        CrossProfileApps cpa = c.getSystemService(CrossProfileApps.class);
        List<UserHandle> t = cpa == null ? null : cpa.getTargetUserProfiles();
        return t == null || t.isEmpty() ? null : t.get(0);
    }

    public static List<String> installedInProfile(Context c) {
        List<String> out = new ArrayList<>();
        UserHandle p = profile(c);
        if (p == null) return out;
        try {
            LauncherApps la = c.getSystemService(LauncherApps.class);
            for (LauncherActivityInfo i : la.getActivityList(null, p)) {
                String pkg = i.getComponentName().getPackageName();
                if (!out.contains(pkg)) out.add(pkg);
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    public static boolean installedInMain(Context c, String pkg) {
        try {
            c.getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    public static Intent provisionIntent(Context c) {
        Intent i = new Intent(DevicePolicyManager.ACTION_PROVISION_MANAGED_PROFILE);
        i.putExtra(DevicePolicyManager.EXTRA_PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME, admin(c));
        i.putExtra(DevicePolicyManager.EXTRA_PROVISIONING_SKIP_ENCRYPTION, true);
        return i;
    }

    /** Envia uma operação para a cópia do app que roda dentro do Espaço Inglês. */
    public static void op(Context c, String op, String pkg, String text, String url) {
        Intent i = new Intent(ACTION);
        i.addCategory(Intent.CATEGORY_DEFAULT);
        i.putExtra("op", op);
        if (pkg != null) i.putExtra("pkg", pkg);
        if (text != null) i.putExtra("text", text);
        if (url != null) i.putExtra("url", url);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
    }

    /** Abre um app clonado direto (sem passar pelo proxy) quando o sistema permite. */
    public static boolean launchInProfile(Context c, String pkg) {
        UserHandle p = profile(c);
        if (p == null) return false;
        try {
            LauncherApps la = c.getSystemService(LauncherApps.class);
            List<LauncherActivityInfo> list = la.getActivityList(pkg, p);
            if (list.isEmpty()) return false;
            la.startMainActivity(list.get(0).getComponentName(), p, null, null);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
