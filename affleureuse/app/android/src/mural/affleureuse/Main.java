package mural.affleureuse;

import android.app.Activity;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Plein écran, toujours allumé, autour de la page rangée dans l'application. */
public final class Main extends Activity {
    private WebView page;
    private ConnectivityManager networks;
    private ConnectivityManager.NetworkCallback wifi;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getAttributes().layoutInDisplayCutoutMode = 1; // sous l'encoche, sur les petits côtés
        stayOnWifi();
        page = new WebView(this);
        page.setBackgroundColor(Color.rgb(24, 34, 45));
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // rien d'autre que la page de l'application
        page.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        setContentView(page);
        page.loadUrl("file:///android_asset/index.html");
    }

    /** Passe toujours par le Wi-Fi, même sans internet : sinon Android préfère la 4G, et la carte est introuvable. */
    private void stayOnWifi() {
        networks = getSystemService(ConnectivityManager.class);
        wifi = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                networks.bindProcessToNetwork(network);
            }

            @Override
            public void onLost(Network network) {
                if (network.equals(networks.getBoundNetworkForProcess())) networks.bindProcessToNetwork(null);
            }
        };
        networks.registerNetworkCallback(new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), wifi);
    }

    @Override
    @SuppressWarnings("deprecation") // la même méthode pour tous les Android, depuis le 8
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) page.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    protected void onPause() {
        super.onPause();
        page.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        page.onResume();
    }

    @Override
    protected void onDestroy() {
        networks.unregisterNetworkCallback(wifi);
        page.destroy();
        super.onDestroy();
    }
}
