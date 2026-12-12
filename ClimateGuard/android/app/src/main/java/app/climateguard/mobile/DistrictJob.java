package app.climateguard.mobile;

import android.app.*;
import android.app.job.*;
import android.content.*;
import org.json.*;
import java.net.*;
import java.util.*;
import java.time.Instant;

public final class DistrictJob extends JobService {
    private volatile JobParameters active;
    @Override public boolean onStartJob(JobParameters job) {
        active=job;
        new Thread(()->{
            HttpURLConnection connection=null;
            try {
                SharedPreferences prefs=getSharedPreferences("alerts",0);
                String selected=prefs.getString("district","");
                if(selected.isEmpty()) return;
                connection=(HttpURLConnection)new URL("https://climateguard-q7az.onrender.com/api/community/districts").openConnection();
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(55000);
                connection.setInstanceFollowRedirects(false);
                if(connection.getResponseCode()!=200) return;
                JSONObject feed;
                try(Scanner scanner=new Scanner(connection.getInputStream(),"UTF-8")){
                    feed=new JSONObject(scanner.useDelimiter("\\A").next());
                }
                if(!"checked".equals(feed.optString("status"))) return;
                JSONArray areas=feed.getJSONArray("districts");
                Set<String> seen=new HashSet<>(prefs.getStringSet("seen",Collections.emptySet()));
                Set<String> current=new HashSet<>();
                int count=0;
                for(int i=0;i<areas.length();i++){
                    JSONObject area=areas.getJSONObject(i);
                    if(!selected.equals(area.getString("name"))) continue;
                    JSONArray notices=area.getJSONArray("notices");
                    for(int j=0;j<notices.length();j++){
                        JSONObject n=notices.getJSONObject(j);
                        if(n.has("expiresAt") && !Instant.parse(n.getString("expiresAt")).isAfter(Instant.now())) continue;
                        String id=n.getString("source")+"|"+n.getString("title")+"|"+n.getString("through");
                        if(current.add(id)&&!seen.contains(id)) count++;
                    }
                }
                if(active!=job || !selected.equals(prefs.getString("district",""))) return;
                NotificationManager nm=getSystemService(NotificationManager.class);
                if(!nm.areNotificationsEnabled()) return;
                nm.createNotificationChannel(new NotificationChannel("district","District alerts",NotificationManager.IMPORTANCE_DEFAULT));
                if(count>0){
                    Intent open=new Intent(this,MainActivity.class).putExtra("reports",true);
                    PendingIntent target=PendingIntent.getActivity(this,38,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
                    nm.notify(38,new Notification.Builder(this,"district").setSmallIcon(android.R.drawable.ic_dialog_info)
                        .setContentTitle(selected+" · "+count+" new advisories")
                        .setContentText("View official notices / அரசு அறிவிப்புகள்").setAutoCancel(true)
                        .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(target).build());
                }
                prefs.edit().putStringSet("seen",current).apply();
            } catch(Exception ignored) { /* Retry at the next scheduled interval. */ }
            finally {
                if(connection!=null) connection.disconnect();
                if(active==job) jobFinished(job,false);
            }
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters job){active=null;return false;}
}
