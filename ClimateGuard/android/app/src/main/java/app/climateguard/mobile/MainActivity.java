package app.climateguard.mobile;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.*;
import android.app.AlertDialog;
import android.app.job.*;
import android.content.ComponentName;
import android.os.Build;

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
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        Button alerts = new Button(this);
        alerts.setText("District alerts / மாவட்ட எச்சரிக்கைகள்");
        alerts.setOnClickListener(v -> chooseDistrict());
        layout.addView(alerts, -1, -2);
        layout.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);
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
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://"+HOST+(getIntent().getBooleanExtra("reports",false)?"/reports":"/route"));
    }

    private String choice;
    private void chooseDistrict() {
        String[] choices = ("Off / நிறுத்து,Ariyalur,Chengalpattu,Chennai,Coimbatore,Cuddalore,Dharmapuri,Dindigul,Erode,Kallakurichi,Kanchipuram,Kanyakumari,Karur,Krishnagiri,Madurai,Mayiladuthurai,Nagapattinam,Namakkal,Nilgiris,Perambalur,Pudukkottai,Ramanathapuram,Ranipet,Salem,Sivaganga,Tenkasi,Thanjavur,Theni,Thoothukudi,Tiruchirappalli,Tirunelveli,Tirupattur,Tiruppur,Tiruvallur,Tiruvannamalai,Tiruvarur,Vellore,Villupuram,Virudhunagar").split(",");
        String current = getSharedPreferences("alerts",0).getString("district",choices[0]);
        new AlertDialog.Builder(this).setTitle("Periodic checks / இடைவெளிச் சோதனை")
            .setSingleChoiceItems(choices,java.util.Arrays.asList(choices).indexOf(current),(dialog,i)->{
                dialog.dismiss();
                choice = i==0 ? null : choices[i];
                if (choice!=null && Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},2);
                else schedule();
            }).show();
    }
    private void schedule() {
        JobScheduler scheduler = getSystemService(JobScheduler.class);
        scheduler.cancel(38);
        getSystemService(android.app.NotificationManager.class).cancel(38);
        getSharedPreferences("alerts",0).edit().clear().apply();
        if (choice==null) return;
        getSharedPreferences("alerts",0).edit().putString("district",choice).apply();
        int result = scheduler.schedule(new JobInfo.Builder(38,new ComponentName(this,DistrictJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30*60*1000L).setPersisted(true).build());
        if (result!=JobScheduler.RESULT_SUCCESS) getSharedPreferences("alerts",0).edit().clear().apply();
        Toast.makeText(this,result==JobScheduler.RESULT_SUCCESS ? "Scheduled / திட்டமிடப்பட்டது" : "Unavailable / கிடைக்கவில்லை",Toast.LENGTH_LONG).show();
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code==2 && choice!=null && results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED) schedule();
        if (code == 1 && pending != null) {
            pending.invoke(origin,allowed(),false);
            pending = null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
