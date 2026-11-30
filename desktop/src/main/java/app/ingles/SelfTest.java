package app.ingles;

import javafx.animation.PauseTransition;
import javafx.application.Platform;
import javafx.embed.swing.SwingFXUtils;
import javafx.scene.image.WritableImage;
import javafx.scene.web.WebEngine;
import javafx.stage.Stage;
import javafx.util.Duration;

import javax.imageio.ImageIO;
import java.io.File;

/** Autoteste (usado no CI e no desenvolvimento): INGLES_SELFTEST=arquivo.png tira uma foto da janela e verifica a interface. */
final class SelfTest {
    static void maybeRun(App app, WebEngine engine, Stage stage) {
        String out = System.getenv("INGLES_SELFTEST");
        if (out == null) return;
        String hash = System.getenv().getOrDefault("INGLES_SELFTEST_PAGE", "home");
        PauseTransition nav = new PauseTransition(Duration.seconds(3));
        nav.setOnFinished(e -> engine.executeScript("(document.querySelector('[data-testid=nav-" + hash + "]')||{click:function(){}}).click()"));
        nav.play();
        PauseTransition p = new PauseTransition(Duration.seconds(7));
        p.setOnFinished(e -> {
            try {
                Object report = engine.executeScript(
                        "JSON.stringify({bridge: !!window.NativeBridge, app: !!document.querySelector('.shell'), tiles: document.querySelectorAll('[data-testid=tile]').length," +
                        " poppins: document.fonts ? document.fonts.check('16px Poppins') : null, platform: window.__platform && window.__platform.kind, boot: !!document.getElementById('boot'), html: document.getElementById('app').innerHTML.slice(0, 400), errs: window.__errs || []})");
                System.out.println("SELFTEST " + report);
                WritableImage img = stage.getScene().snapshot(null);
                ImageIO.write(SwingFXUtils.fromFXImage(img, null), "png", new File(out));
            } catch (Exception ex) {
                System.out.println("SELFTEST erro " + ex);
            }
            Platform.exit();
        });
        p.play();
    }
}
