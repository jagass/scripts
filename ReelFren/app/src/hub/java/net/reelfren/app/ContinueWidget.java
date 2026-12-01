package net.reelfren.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/** Widget "Continua": filmul la care ai ramas (episod + minut); atingerea il deschide de acolo. */
public class ContinueWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        SharedPreferences sp = ctx.getSharedPreferences("dfwidget", Context.MODE_PRIVATE);
        String key = sp.getString("key", null);
        String title = sp.getString("title", null);
        String line = sp.getString("line", null);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_continue);
            v.setTextViewText(R.id.w_title, title != null ? title : ctx.getString(R.string.app_name));
            v.setTextViewText(R.id.w_line, title != null ? "Continuă · " + (line != null ? line : "") : "Deschide lista de filme");
            Intent i = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            if (key != null) i.putExtra("resume", key);
            v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 1, i,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            mgr.updateAppWidget(id, v);
        }
    }
}
