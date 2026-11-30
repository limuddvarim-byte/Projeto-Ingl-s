package app.ingles.tracker;

import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;

import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import app.ingles.Storage;

/**
 * Cronômetro de streaming do celular. Recebe "tocando/pausado" das notificações de mídia (principal)
 * e o app em primeiro plano da acessibilidade (reforço para apps sem sessão de mídia).
 */
public final class TrackerEngine {
    public static final Map<String, String> PACKAGES = new HashMap<>();
    static {
        String[][] t = {
                {"com.wbd.stream", "max"}, {"com.hbo.hbonow", "max"}, {"com.hbo.max", "max"},
                {"com.disney.disneyplus", "disney"},
                {"com.crunchyroll.crunchyroid", "crunchyroll"},
                {"com.netflix.mediaclient", "netflix"},
                {"com.apple.atve.androidtv.appletv", "appletv"}, {"com.apple.atve.sony.appletv", "appletv"}, {"com.apple.atve.amazon.appletv", "appletv"},
                {"com.amazon.avod.thirdpartyclient", "prime"}, {"com.amazon.avod", "prime"},
                {"com.google.android.youtube", "youtube"},
        };
        for (String[] r : t) PACKAGES.put(r[0], r[1]);
    }

    static final long TICK_MS = 15000;
    static final long MAX_GAP_MS = 30000;
    private static TrackerEngine instance;
    public static Runnable onChange; // MainActivity avisa a interface

    private final Context app;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, Boolean> media = new HashMap<>();
    private String foreground;
    private final Map<String, Active> active = new HashMap<>();
    private final Runnable tick = this::evaluate;

    static final class Active {
        String id;
        String service;
        long start;
        double seconds;
        long lastTick;
    }

    private TrackerEngine(Context c) {
        app = c.getApplicationContext();
    }

    public static synchronized TrackerEngine get(Context c) {
        if (instance == null) instance = new TrackerEngine(c);
        return instance;
    }

    public static boolean isStreaming(String pkg) {
        return pkg != null && PACKAGES.containsKey(pkg);
    }

    public synchronized void onMediaState(String pkg, Boolean playing) {
        if (!isStreaming(pkg)) return;
        if (playing == null) media.remove(pkg);
        else media.put(pkg, playing);
        handler.post(this::evaluate);
    }

    public synchronized void onForeground(String pkg) {
        if (pkg == null || pkg.equals("com.android.systemui") || pkg.equals(app.getPackageName())) return;
        foreground = pkg;
        handler.post(this::evaluate);
    }

    private boolean screenOn() {
        PowerManager pm = (PowerManager) app.getSystemService(Context.POWER_SERVICE);
        return pm == null || pm.isInteractive();
    }

    synchronized void evaluate() {
        handler.removeCallbacks(tick);
        long now = System.currentTimeMillis();
        JSONObject settings = Storage.settings(app);
        boolean enabled = settings.optBoolean("trackingEnabled", true);
        JSONObject paused = settings.optJSONObject("pausedServices");

        Map<String, Boolean> playing = new HashMap<>();
        for (Map.Entry<String, String> e : PACKAGES.entrySet()) {
            String pkg = e.getKey();
            boolean p = media.containsKey(pkg) ? Boolean.TRUE.equals(media.get(pkg)) : (pkg.equals(foreground) && screenOn() && accessibilityOn(app));
            if (p) playing.put(e.getValue(), true);
        }
        List<JSONObject> upserts = new ArrayList<>();
        // encerra o que parou
        for (String svc : new ArrayList<>(active.keySet())) {
            boolean keep = enabled && playing.containsKey(svc) && (paused == null || !paused.optBoolean(svc));
            if (!keep) {
                Active a = active.remove(svc);
                accumulate(a, now, upserts);
                if (a.seconds >= 1) upserts.add(toJson(a, true, now));
            }
        }
        // inicia/continua o que está tocando
        if (enabled) {
            for (String svc : playing.keySet()) {
                if (paused != null && paused.optBoolean(svc)) continue;
                Active a = active.get(svc);
                if (a == null) {
                    a = new Active();
                    a.id = newId();
                    a.service = svc;
                    a.start = now;
                    a.lastTick = now;
                    active.put(svc, a);
                } else accumulate(a, now, upserts);
                upserts.add(toJson(a, false, now));
            }
        }
        if (!upserts.isEmpty()) {
            try {
                Storage.upsertSessions(app, upserts);
                Runnable r = onChange;
                if (r != null) r.run();
            } catch (Exception ignored) {
            }
        }
        if (!active.isEmpty()) handler.postDelayed(tick, TICK_MS);
    }

    private void accumulate(Active a, long now, List<JSONObject> upserts) {
        long delta = Math.max(0, Math.min(now - a.lastTick, MAX_GAP_MS));
        if (dayOf(a.lastTick) != dayOf(now)) {
            Calendar mid = Calendar.getInstance();
            mid.setTimeInMillis(now);
            mid.set(Calendar.HOUR_OF_DAY, 0);
            mid.set(Calendar.MINUTE, 0);
            mid.set(Calendar.SECOND, 0);
            mid.set(Calendar.MILLISECOND, 0);
            long before = Math.max(0, Math.min(mid.getTimeInMillis() - a.lastTick, delta));
            a.seconds += before / 1000.0;
            upserts.add(toJson(a, true, now));
            a.id = newId();
            a.start = mid.getTimeInMillis();
            a.seconds = (delta - before) / 1000.0;
        } else {
            a.seconds += delta / 1000.0;
        }
        a.lastTick = now;
    }

    static int dayOf(long ts) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ts);
        return c.get(Calendar.YEAR) * 1000 + c.get(Calendar.DAY_OF_YEAR);
    }

    static JSONObject toJson(Active a, boolean ended, long now) {
        JSONObject o = new JSONObject();
        try {
            o.put("id", a.id);
            o.put("service", a.service);
            o.put("start", a.start);
            o.put("seconds", Math.round(a.seconds));
            o.put("source", "android");
            o.put("ended", ended);
            o.put("updatedAt", now);
            o.put("deletedAt", JSONObject.NULL);
        } catch (Exception ignored) {
        }
        return o;
    }

    private static final SecureRandom RNG = new SecureRandom();

    static String newId() {
        StringBuilder sb = new StringBuilder("s_").append(Long.toString(System.currentTimeMillis(), 36));
        String a = "abcdefghijklmnopqrstuvwxyz0123456789";
        for (int i = 0; i < 10; i++) sb.append(a.charAt(RNG.nextInt(a.length())));
        return sb.toString();
    }

    public static boolean accessibilityOn(Context c) {
        String enabled = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (enabled == null) return false;
        String me = new ComponentName(c, FocusAccessibilityService.class).flattenToString();
        String meShort = new ComponentName(c, FocusAccessibilityService.class).flattenToShortString();
        return enabled.contains(me) || enabled.contains(meShort);
    }
}
