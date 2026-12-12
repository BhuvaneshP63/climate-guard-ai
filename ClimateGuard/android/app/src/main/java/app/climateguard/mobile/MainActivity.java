package app.climateguard.mobile;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;

public final class MainActivity extends Activity {
    private static final String HOST = "climateguard-q7az.onrender.com";
    private WebView web;
    private GeolocationPermissions.Callback pending;
    private String origin;

    private boolean trusted(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost())
                && (url.getPort() == -1 || url.getPort() == 443);
    }

    private boolean allowed() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame() || trusted(uri)) return false;
                if (request.hasGesture()) {
                    Intent intent = null;
                    if ("tel:112".equals(uri.toString())) intent = new Intent(Intent.ACTION_DIAL,uri);
                    if ("https".equals(uri.getScheme())) intent = new Intent(Intent.ACTION_VIEW,uri);
                    if (intent != null) try { startActivity(intent); }
                    catch (android.content.ActivityNotFoundException ignored) {
                        Toast.makeText(MainActivity.this,"No compatible app",Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String source, GeolocationPermissions.Callback callback) {
                if (!trusted(Uri.parse(source)) || pending != null) callback.invoke(source,false,false);
                else if (allowed()) callback.invoke(source,true,false);
                else {
                    pending = callback;
                    origin = source;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION},1);
                }
            }
        });
        web.setDownloadListener((url,agent,disposition,mime,length) ->
            Toast.makeText(this,"Open ClimateGuard in Chrome for offline downloads",Toast.LENGTH_LONG).show());
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://"+HOST+"/route");
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == 1 && pending != null) {
            pending.invoke(origin,allowed(),false);
            pending = null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
