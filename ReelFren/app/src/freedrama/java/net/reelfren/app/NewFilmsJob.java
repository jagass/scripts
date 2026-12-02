package net.reelfren.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/**
 * FreeDrama: din ora in ora (si cu aplicatia inchisa) verifica lista "cele mai noi" a site-ului;
 * daca au aparut filme noi, trimite o notificare. Atingerea deschide pagina "Noi".
 */
public class NewFilmsJob extends JobService {
    static final int JOB_ID = 4242;
    private static final String URL_NEW = "https://freedrama.ai/api/catalogue?sort=new&limit=60";

    @Override
    public boolean onStartJob(final JobParameters params) {
        new Thread(() -> {
            try { check(); } catch (Throwable ignored) { }
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return true; }

    private void check() throws Exception {
        SharedPreferences sp = getSharedPreferences("fdnew", MODE_PRIVATE);
        if (!sp.getBoolean("on", true)) return;
        HttpURLConnection c = (HttpURLConnection) new URL(URL_NEW).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36");
        if (c.getResponseCode() != 200) return;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = c.getInputStream()) {
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
        }
        JSONArray res = new JSONObject(out.toString(StandardCharsets.UTF_8.name())).optJSONArray("results");
        if (res == null || res.length() == 0) return;
        boolean onlyEnRo = sp.getBoolean("enro", false);
        LinkedHashSet<String> known = new LinkedHashSet<>();
        for (String k : sp.getString("known", "").split("\n")) if (!k.isEmpty()) known.add(k);
        boolean first = known.isEmpty();
        List<String> fresh = new ArrayList<>();
        List<String> ids = new ArrayList<>();
        for (int i = 0; i < res.length(); i++) {
            JSONObject x = res.optJSONObject(i);
            if (x == null) continue;
            String id = x.optString("id");
            if (id.isEmpty()) continue;
            ids.add(id);
            if (known.contains(id)) continue;
            if (onlyEnRo) {
                String lang = (x.optString("originalLang") + "," + String.valueOf(x.optJSONArray("languages"))).toLowerCase();
                boolean spoken = lang.matches("(?s).*\\b(en|ro)(-[a-z]+)?\\b.*");
                // subtitrarea separata o poti avea in romana; cea scrisa in video nu
                if (!spoken && !"soft".equalsIgnoreCase(x.optString("subtitleMode"))) continue;
            }
            fresh.add(x.optString("title"));
        }
        LinkedHashSet<String> all = new LinkedHashSet<>(ids);
        all.addAll(known);
        StringBuilder sb = new StringBuilder();
        int n = 0;
        for (String k : all) { if (n++ >= 1500) break; sb.append(k).append('\n'); }
        sp.edit().putString("known", sb.toString()).apply();
        if (first || fresh.isEmpty()) return;
        notifyNew(fresh);
    }

    private void notifyNew(List<String> titles) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("newfilms", "Filme noi", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("openUrl", "https://freedrama.ai/ro/new");
        PendingIntent pi = PendingIntent.getActivity(this, 3, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String head = titles.size() == 1 ? "1 film nou pe FreeDrama" : titles.size() + " filme noi pe FreeDrama";
        StringBuilder body = new StringBuilder();
        for (int i = 0; i < titles.size() && i < 6; i++) body.append(i > 0 ? "\n" : "").append("• ").append(titles.get(i));
        if (titles.size() > 6) body.append("\n… și încă ").append(titles.size() - 6);
        Notification nt = new Notification.Builder(this, "newfilms")
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(head)
                .setContentText(titles.get(0))
                .setStyle(new Notification.BigTextStyle().bigText(body.toString()))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .build();
        nm.notify(9, nt);
    }
}
