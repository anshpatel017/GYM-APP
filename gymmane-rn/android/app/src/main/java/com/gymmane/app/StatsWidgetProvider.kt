package com.gymmane.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * The Stats widget, matching lib/widgets/home_widget_views.dart
 * StatsWidgetView: the streak large under a flame, then two chips for this
 * week's sessions and the goal percentage.
 *
 * Flutter renders that view to a PNG; this draws it with RemoteViews, so the
 * port needs no off-screen graphics engine. See F8 in docs/PARITY_TASKS.md.
 */
class StatsWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        val s = WidgetStore.readStats(context)

        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        for (id in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_stats).apply {
                setTextViewText(R.id.stats_streak, s.streak.toString())
                setTextViewText(R.id.stats_unit, s.daysUnit)
                setTextViewText(R.id.stats_label, s.streakLabel)
                setTextViewText(R.id.stats_week_value, s.weekCount.toString())
                setTextViewText(R.id.stats_week_label, s.weekLabel)
                setTextViewText(R.id.stats_goal_value, "${s.goalPct}%")
                setTextViewText(R.id.stats_goal_label, s.goalLabel)
                setOnClickPendingIntent(R.id.stats_root, open)
            }
            appWidgetManager.updateAppWidget(id, views)
        }
    }
}
