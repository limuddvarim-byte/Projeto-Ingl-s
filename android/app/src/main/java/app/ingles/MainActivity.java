package app.ingles;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.File;
import java.util.function.Consumer;

import app.ingles.clone.ProfileSetup;
import app.ingles.tracker.TrackerEngine;

/** Tela única: WebView com a interface da tríade + ponte para as funções nativas. */
public class MainActivity extends ComponentActivity {
    static final String BASE = "https://appassets.androidplatform.net/assets/web/index.html";
    WebView web;
    Bridge bridge;
    private String pendingShare;
    private boolean loaded;

    // resultados de telas do sistema
    private Consumer<Uri> imageCallback;
    private Consumer<Boolean> boolCallback;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;

    final ActivityResultLauncher<PickVisualMediaRequest> pickImage = registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), uri -> deliverImage(uri));
    final ActivityResultLauncher<Uri> takePhoto = registerForActivityResult(new ActivityResultContracts.TakePicture(), ok -> deliverImage(ok ? cameraUri : null));
    final ActivityResultLauncher<Intent> provision = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> deliverBool(r.getResultCode() == Activity.RESULT_OK));
    final ActivityResultLauncher<String> permission = registerForActivityResult(new ActivityResultContracts.RequestPermission(), this::deliverBool);
    final ActivityResultLauncher<String[]> fileChooser = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
        if (fileCallback != null) fileCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
        fileCallback = null;
    });

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // A cópia do app dentro do Espaço Inglês não mostra interface
        if (InglesApp.isProfileOwner(this)) {
            ProfileSetup.finish(this);
            finish();
            return;
        }
        Window w = getWindow();
        w.setStatusBarColor(Color.BLACK);
        w.setNavigationBarColor(Color.BLACK);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        String version = "1";
        try {
            version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception ignored) {
        }
        s.setUserAgentString(s.getUserAgentString() + " InglesAndroid/" + version);

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                startActivity(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                loaded = true;
                if (pendingShare != null) {
                    String t = pendingShare;
                    pendingShare = null;
                    view.postDelayed(() -> bridge.emit("shareText", JSONObject.quote(t)), 1200);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                fileCallback = cb;
                fileChooser.launch(new String[]{"image/*"});
                return true;
            }
        });

        bridge = new Bridge(this);
        web.addJavascriptInterface(bridge, "NativeBridge");
        TrackerEngine.onChange = () -> bridge.emit("docChanged", "null");

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                bridge.emit("back", "null");
            }
        });

        handleShare(getIntent());
        web.loadUrl(BASE);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShare(intent);
    }

    private void handleShare(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String t = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (t == null || t.trim().isEmpty()) return;
        if (loaded && bridge != null) bridge.emit("shareText", JSONObject.quote(t));
        else pendingShare = t;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bridge != null) bridge.emit("focus", "null");
    }

    @Override
    protected void onDestroy() {
        TrackerEngine.onChange = null;
        if (bridge != null) bridge.shutdown();
        super.onDestroy();
    }

    // ---------------- telas do sistema (chamadas pela ponte) ----------------
    void requestImage(boolean camera, Consumer<Uri> cb) {
        imageCallback = cb;
        runOnUiThread(() -> {
            if (camera) {
                try {
                    File dir = new File(getCacheDir(), "camera");
                    dir.mkdirs();
                    File f = new File(dir, "foto-" + System.currentTimeMillis() + ".jpg");
                    cameraUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
                    takePhoto.launch(cameraUri);
                } catch (Exception e) {
                    deliverImage(null);
                }
            } else {
                pickImage.launch(new PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE).build());
            }
        });
    }

    void requestBool(Consumer<Boolean> cb, Runnable launch) {
        boolCallback = cb;
        runOnUiThread(launch);
    }

    private void deliverImage(Uri uri) {
        Consumer<Uri> cb = imageCallback;
        imageCallback = null;
        if (cb != null) cb.accept(uri);
    }

    private void deliverBool(Boolean ok) {
        Consumer<Boolean> cb = boolCallback;
        boolCallback = null;
        if (cb != null) cb.accept(Boolean.TRUE.equals(ok));
    }

    void applyTheme(boolean dark) {
        runOnUiThread(() -> {
            int c = dark ? Color.BLACK : Color.rgb(243, 245, 251);
            getWindow().setStatusBarColor(c);
            getWindow().setNavigationBarColor(c);
            if (web != null) web.setBackgroundColor(c);
            View d = getWindow().getDecorView();
            int f = d.getSystemUiVisibility();
            if (dark) f &= ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            else f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            d.setSystemUiVisibility(f);
        });
    }
}
