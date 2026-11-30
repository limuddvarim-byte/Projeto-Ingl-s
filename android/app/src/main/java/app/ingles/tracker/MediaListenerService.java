package app.ingles.tracker;

import android.content.ComponentName;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.service.notification.NotificationListenerService;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Lê o estado (tocando/pausado) dos players de streaming pelas sessões de mídia do Android. */
public class MediaListenerService extends NotificationListenerService implements MediaSessionManager.OnActiveSessionsChangedListener {
    private MediaSessionManager msm;
    private final List<MediaController> controllers = new ArrayList<>();
    private final List<MediaController.Callback> callbacks = new ArrayList<>();
    private final Set<String> known = new HashSet<>();

    @Override
    public void onListenerConnected() {
        msm = getSystemService(MediaSessionManager.class);
        ComponentName cn = new ComponentName(this, MediaListenerService.class);
        try {
            msm.addOnActiveSessionsChangedListener(this, cn);
            onActiveSessionsChanged(msm.getActiveSessions(cn));
        } catch (SecurityException ignored) {
        }
    }

    @Override
    public void onListenerDisconnected() {
        if (msm != null) msm.removeOnActiveSessionsChangedListener(this);
        clear();
    }

    private void clear() {
        for (int i = 0; i < controllers.size(); i++) controllers.get(i).unregisterCallback(callbacks.get(i));
        controllers.clear();
        callbacks.clear();
    }

    @Override
    public void onActiveSessionsChanged(List<MediaController> list) {
        clear();
        TrackerEngine engine = TrackerEngine.get(this);
        Set<String> now = new HashSet<>();
        if (list != null) {
            for (MediaController c : list) {
                final String pkg = c.getPackageName();
                if (!TrackerEngine.isStreaming(pkg)) continue;
                now.add(pkg);
                MediaController.Callback cb = new MediaController.Callback() {
                    @Override
                    public void onPlaybackStateChanged(PlaybackState state) {
                        engine.onMediaState(pkg, state != null && state.getState() == PlaybackState.STATE_PLAYING);
                    }

                    @Override
                    public void onSessionDestroyed() {
                        engine.onMediaState(pkg, null);
                    }
                };
                c.registerCallback(cb);
                controllers.add(c);
                callbacks.add(cb);
                PlaybackState st = c.getPlaybackState();
                engine.onMediaState(pkg, st != null && st.getState() == PlaybackState.STATE_PLAYING);
            }
        }
        for (String pkg : known) if (!now.contains(pkg)) engine.onMediaState(pkg, null);
        known.clear();
        known.addAll(now);
    }
}
