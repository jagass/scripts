package net.reelfren.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;

/**
 * FreeDrama: noaptea (00:00-07:00), pe Wi-Fi, si cu aplicatia inchisa: o pagina ascunsa a site-ului descarca
 * biblioteca (in aceeasi memorie ca aplicatia) cam 9 minute, apoi se opreste; data viitoare continua de unde a ramas.
 */
public class LibNightJob extends JobService {
    private static final long RUN_MS = 9 * 60 * 1000L;
    private final Handler h = new Handler(Looper.getMainLooper());
    private WebView w;
    private JobParameters params;
    private long t0;
    private boolean ended;

    @Override
    public boolean onStartJob(JobParameters p) {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (hour >= 7 || MainActivity.FG || !getSharedPreferences("fdnew", MODE_PRIVATE).getBoolean("libnight", true)) return false;
        params = p;
        t0 = System.currentTimeMillis();
        h.post(this::start);
        return true;
    }

    private void start() {
        final String js;
        try { js = readAsset("fdtools.js"); } catch (Exception e) { end(); return; }
        try {
            w = new WebView(this);
        } catch (Throwable e) { end(); return; }
        w.getSettings().setJavaScriptEnabled(true);
        w.getSettings().setDomStorageEnabled(true);
        w.getSettings().setBlockNetworkImage(true);
        w.setWebViewClient(new WebViewClient() {
            boolean done = false;
            @Override public void onPageFinished(WebView v, String url) {
                if (done) return;
                done = true;
                v.evaluateJavascript("window.__rfMetered=false;", null);
                v.evaluateJavascript(js, null);
                v.evaluateJavascript("window.__fdNight&&window.__fdNight.run();", null);
                h.postDelayed(poll, 20000);
            }
        });
        w.loadUrl("https://freedrama.ai/robots.txt");
    }

    private final Runnable poll = new Runnable() {
        @Override public void run() {
            if (ended || w == null) return;
            w.evaluateJavascript("window.__fdNight?window.__fdNight.poll():''", r -> {
                String s = r == null ? "" : r.replace("\"", "");
                boolean late = System.currentTimeMillis() - t0 > RUN_MS || Calendar.getInstance().get(Calendar.HOUR_OF_DAY) >= 7 || MainActivity.FG;
                if (s.equals("done") || s.equals("idle") || s.isEmpty() || late) stopSoon();
                else h.postDelayed(poll, 20000);
            });
        }
    };

    private void stopSoon() {
        if (w != null) w.evaluateJavascript("window.__fdNight&&window.__fdNight.stop();", null);
        h.postDelayed(this::end, 4000); // lasa ultima bucata sa se salveze
    }

    private void end() {
        if (ended) return;
        ended = true;
        h.removeCallbacks(poll);
        if (w != null) { try { w.stopLoading(); w.destroy(); } catch (Throwable ignored) { } w = null; }
        if (params != null) jobFinished(params, false);
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        h.post(() -> { if (w != null) w.evaluateJavascript("window.__fdNight&&window.__fdNight.stop();", null); h.postDelayed(this::end, 1500); });
        return false;
    }

    private String readAsset(String name) throws Exception {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
