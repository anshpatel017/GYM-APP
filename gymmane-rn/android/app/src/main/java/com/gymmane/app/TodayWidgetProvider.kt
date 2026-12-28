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
 * The Today widget, matching lib/widgets/home_widget_views.dart
 * TodayWidgetView:
 *
 *   done -> circle filled with gc.accent, a check in gc.bgRaised
 *   rest -> circle filled with gc.sageSoft, a coffee cup in gc.sage
 *   else -> transparent circle bordered in brass (planned) or border,
 *           a dumbbell in brass (planned) or textTertiary
 *
 * Flutter renders that view to a PNG; this draws it with RemoteViews so the
 * port needs no off-screen graphics engine. See F8 in docs/PARITY_TASKS.md.
 */
class TodayWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        val v = WidgetStore.read(context)

        val circle = when {
            v.done -> R.drawable.widget_circle_done
            v.rest -> R.drawable.widget_circle_rest
            v.planned -> R.drawable.widget_circle_planned
            else -> R.drawable.widget_circle_idle
        }
        // Dart's icon colours.
        val iconColor = when {
            v.done -> context.getColor(R.color.widget_bg_raised)
            v.rest -> context.getColor(R.color.widget_sage)
            v.planned -> context.getColor(R.color.widget_brass)
            else -> context.getColor(R.color.widget_text_tertiary)
        }

        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        for (id in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_today).apply {
                setInt(R.id.today_circle, "setBackgroundResource", circle)
                // Exactly one icon is shown; each is already at Dart's size.
                setViewVisibility(R.id.today_check, if (v.done) VISIBLE else GONE)
                setViewVisibility(R.id.today_coffee, if (!v.done && v.rest) VISIBLE else GONE)
                setViewVisibility(
                    R.id.today_dumbbell,
                    if (!v.done && !v.rest) VISIBLE else GONE,
                )
                val shown = when {
                    v.done -> R.id.today_check
                    v.rest -> R.id.today_coffee
                    else -> R.id.today_dumbbell
                }
                setInt(shown, "setColorFilter", iconColor)
                setOnClickPendingIntent(R.id.today_root, open)
            }
            appWidgetManager.updateAppWidget(id, views)
        }
    }
}
