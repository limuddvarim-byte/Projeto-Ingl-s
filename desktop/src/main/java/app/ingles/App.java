package app.ingles;

import javafx.application.Application;
import javafx.application.Platform;
import javafx.concurrent.Worker;
import javafx.scene.Scene;
import javafx.scene.image.Image;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.web.WebEngine;
import javafx.scene.web.WebView;
import javafx.stage.Stage;
import netscape.javascript.JSObject;

import java.util.prefs.Preferences;

/** Janela principal: um WebView com a interface da tríade e a ponte Java ⇄ JavaScript. */
public class App extends Application {
    private static App instance;
    private Stage stage;
    private WebEngine engine;
    private Bridge bridge; // referência forte: o WebView não segura objetos Java sozinho

    static void launchApp(String[] args) {
        Application.launch(App.class, args);
    }

    static void bringToFront() {
        Platform.runLater(() -> {
            if (instance == null || instance.stage == null) return;
            instance.stage.setIconified(false);
            instance.stage.show();
            instance.stage.toFront();
            instance.stage.requestFocus();
        });
    }

    @Override
    public void start(Stage stage) {
        instance = this;
        this.stage = stage;
        Platform.setImplicitExit(true);

        WebView web = new WebView();
        web.setContextMenuEnabled(false);
        web.setPageFill(Color.BLACK);
        engine = web.getEngine();
        bridge = new Bridge(this, engine, stage);

        engine.getLoadWorker().stateProperty().addListener((obs, old, st) -> {
            if (st == Worker.State.SUCCEEDED || st == Worker.State.SCHEDULED || st == Worker.State.RUNNING) injectBridge();
        });
        engine.documentProperty().addListener((obs, old, doc) -> injectBridge());
        engine.setOnError(e -> System.err.println("[WebView] " + e.getMessage()));

        engine.setUserAgent(engine.getUserAgent() + " InglesDesktop/" + Updater.currentVersion());
        String url = App.class.getResource("/web/index.html").toExternalForm();
        engine.load(url);

        Preferences prefs = Preferences.userNodeForPackage(App.class);
        StackPane root = new StackPane(web);
        root.setStyle("-fx-background-color: black;");
        Scene scene = new Scene(root, prefs.getDouble("w", 1320), prefs.getDouble("h", 860), Color.BLACK);
        stage.setScene(scene);
        stage.setTitle("Inglês");
        stage.setMinWidth(420);
        stage.setMinHeight(560);
        stage.getIcons().add(new Image(App.class.getResourceAsStream("/icon.png")));
        if (prefs.getBoolean("max", false)) stage.setMaximized(true);
        stage.focusedProperty().addListener((o, a, focused) -> {
            if (focused) bridge.emit("focus", "null");
        });
        stage.setOnCloseRequest(e -> {
            if (!stage.isMaximized()) {
                prefs.putDouble("w", stage.getWidth());
                prefs.putDouble("h", stage.getHeight());
            }
            prefs.putBoolean("max", stage.isMaximized());
        });
        stage.show();
        SelfTest.maybeRun(this, engine, stage);

        // Primeira execução: liga o "abrir junto com o Windows" (pode ser desligado em Ajustes)
        if (!prefs.getBoolean("autostartConfigured", false) && Autostart.supported()) {
            Autostart.set(true);
            prefs.putBoolean("autostartConfigured", true);
        }
    }

    private void injectBridge() {
        try {
            JSObject window = (JSObject) engine.executeScript("window");
            if (window.getMember("NativeBridge") instanceof JSObject) return;
            window.setMember("NativeBridge", bridge);
            engine.executeScript("window.__errs=window.__errs||[];window.addEventListener('error',function(e){window.__errs.push(String(e.message)+' @'+e.lineno+':'+e.colno)});window.addEventListener('unhandledrejection',function(e){window.__errs.push('rejection '+(e.reason&&e.reason.stack||e.reason))});var ce=console.error;console.error=function(){window.__errs.push([].map.call(arguments,function(a){return a&&a.stack||String(a)}).join(' '));ce&&ce.apply(console,arguments)}");
        } catch (Exception ignored) {
        }
    }

    Stage stage() {
        return stage;
    }

    @Override
    public void stop() {
        bridge.shutdown();
        System.exit(0);
    }
}
