package com.gymmane.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.view.View.GONE
import android.view.View.VISIBLE
import android.widget.RemoteViews

/**
 * The Week widget, matching lib/widgets/home_widget_views.dart WeekWidgetView:
 * "THIS WEEK", the count against the goal, a goal ring, and seven day dots
 * that fill with gc.ember and carry a check once the day is done.
 *
 * Flutter renders that view to a PNG; this draws it with RemoteViews, so the
 * port needs no off-screen graphics engine. See F8 in docs/PARITY_TASKS.md.
 */
class WeekWidgetProvider : AppWidgetProvider() {

    private val dots = intArrayOf(
        R.id.week_dot_0, R.id.week_dot_1, R.id.week_dot_2, R.id.week_dot_3,
        R.id.week_dot_4, R.id.week_dot_5, R.id.week_dot_6,
    )
    private val checks = intArrayOf(
        R.id.week_check_0, R.id.week_check_1, R.id.week_check_2, R.id.week_check_3,
        R.id.week_check_4, R.id.week_check_5, R.id.week_check_6,
    )
    private val initials = intArrayOf(
        R.id.week_initial_0, R.id.week_initial_1, R.id.week_initial_2, R.id.week_initial_3,
        R.id.week_initial_4, R.id.week_initial_5, R.id.week_initial_6,
    )

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        val w = WidgetStore.readWeek(context)
        val letters = if (w.initials.isEmpty()) emptyList() else w.initials.split("|")

        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        // Dart: value = goal <= 0 ? 0 : (count / goal).clamp(0, 1).
        val pct = if (w.goal <= 0) 0 else ((w.count * 100) / w.goal).coerceIn(0, 100)

        for (id in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_week).apply {
                setTextViewText(R.id.week_count, w.count.toString())
                setTextViewText(R.id.week_goal, "/${w.goal}")
                setProgressBar(R.id.week_ring, 100, pct, false)
                for (i in 0 until 7) {
                    val done = w.done.getOrNull(i) == '1'
                    setInt(
                        dots[i],
                        "setBackgroundResource",
                        if (done) R.drawable.widget_dot_done else R.drawable.widget_dot_idle,
                    )
                    setViewVisibility(checks[i], if (done) VISIBLE else GONE)
                    setTextViewText(initials[i], letters.getOrNull(i) ?: "")
                }
                setOnClickPendingIntent(R.id.week_root, open)
            }
            appWidgetManager.updateAppWidget(id, views)
        }
    }
}
