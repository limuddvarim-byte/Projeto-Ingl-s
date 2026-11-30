package app.ingles.tracker;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;

/** Reforço do cronômetro: só observa qual app está na frente (não lê o conteúdo da tela). */
public class FocusAccessibilityService extends AccessibilityService {
    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || event.getPackageName() == null) return;
        TrackerEngine.get(this).onForeground(event.getPackageName().toString());
    }

    @Override
    public void onInterrupt() {
    }
}
