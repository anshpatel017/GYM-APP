package com.gymmane.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews

/**
 * The muscle-map home-screen widget, standing in for Flutter's BodyWidgetView
 * (lib/widgets/home_widget_views.dart).
 *
 * Flutter fills every path of body_svg.dart on one canvas with a
 * CustomPainter. RemoteViews cannot paint, so the art is split into one vector
 * drawable per layer -- generated from that same path data -- and each is
 * tinted here with setColorFilter. The colours arrive already resolved from
 * the app's theme and heat tone, in the catalogue's own key order, so the ramp
 * lives only in src/theme/heat.ts.
 */
class BodyWidgetProvider : AppWidgetProvider() {

    /** Generated from bodysvg.json in its key order; the app sends colours in
     *  that same order, so the two cannot drift. */
    private val muscles: IntArray = intArrayOf(
        R.id.body_m_biceps,
        R.id.body_m_forearm,
        R.id.body_m_chest,
        R.id.body_m_triceps,
        R.id.body_m_abdomen,
        R.id.body_m_obliques,
        R.id.body_m_quads,
        R.id.body_m_shoulders,
        R.id.body_m_calves,
        R.id.body_m_trapezius,
        R.id.body_m_back,
        R.id.body_m_lowerback,
        R.id.body_m_hamstrings,
        R.id.body_m_glutes,
    )

    private val chips = intArrayOf(
        R.id.body_chip_1, R.id.body_chip_2, R.id.body_chip_3, R.id.body_chip_4,
    )

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val v = WidgetStore.readBody(context)
        val colors = parseColors(v.muscles)
        val chrome = parseColors(v.chrome)
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.widget_body)
            if (v.label.isNotEmpty()) views.setTextViewText(R.id.body_title, v.label)
            if (v.days.isNotEmpty()) views.setTextViewText(R.id.body_days, v.days)

            // chrome: body outline, its highlights, then the four legend swatches.
            chrome.getOrNull(0)?.let { views.setInt(R.id.body_base_main, "setColorFilter", it) }
            chrome.getOrNull(1)?.let { views.setInt(R.id.body_base_lite, "setColorFilter", it) }
            for ((i, chip) in chips.withIndex()) {
                chrome.getOrNull(2 + i)?.let { views.setInt(chip, "setColorFilter", it) }
            }

            for ((i, layer) in muscles.withIndex()) {
                colors.getOrNull(i)?.let { views.setInt(layer, "setColorFilter", it) }
            }

            views.setOnClickPendingIntent(R.id.body_root, open)
            manager.updateAppWidget(id, views)
        }
    }

    /** "#rrggbb,..." as the app resolved them. */
    private fun parseColors(s: String): List<Int> {
        if (s.isEmpty()) return emptyList()
        return s.split(',').map {
            try {
                Color.parseColor(it.trim())
            } catch (e: IllegalArgumentException) {
                Color.TRANSPARENT
            }
        }
    }
}
