package com.gymmane.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews

/**
 * The Heatmap home-screen widget, standing in for Flutter's HeatmapWidgetView
 * (lib/widgets/home_widget_views.dart).
 *
 * Flutter renders that view to a PNG, so it sizes the grid to the widget at
 * runtime. RemoteViews can neither measure nor build views, so the grid is a
 * fixed 7 x 13 declared in widget_heatmap.xml -- Flutter computes 22 columns for its own
 * 320x150 default, but that shape is not placeable on an Android home grid;
 * 13 is what keeps the cells square at the 4x2 this widget asks for. The app sends the levels as one
 * character per cell, column-major, together with the colours it has already
 * resolved from the active theme and heat tone, so the ramp lives in one place
 * (src/theme/heat.ts) rather than being duplicated here.
 */
class HeatmapWidgetProvider : AppWidgetProvider() {

    /** Column-major, matching Dart's `levelAt(col, row)`. */
    private val cells: IntArray = intArrayOf(
        R.id.heat_0_0, R.id.heat_0_1, R.id.heat_0_2, R.id.heat_0_3, R.id.heat_0_4, R.id.heat_0_5, R.id.heat_0_6,
        R.id.heat_1_0, R.id.heat_1_1, R.id.heat_1_2, R.id.heat_1_3, R.id.heat_1_4, R.id.heat_1_5, R.id.heat_1_6,
        R.id.heat_2_0, R.id.heat_2_1, R.id.heat_2_2, R.id.heat_2_3, R.id.heat_2_4, R.id.heat_2_5, R.id.heat_2_6,
        R.id.heat_3_0, R.id.heat_3_1, R.id.heat_3_2, R.id.heat_3_3, R.id.heat_3_4, R.id.heat_3_5, R.id.heat_3_6,
        R.id.heat_4_0, R.id.heat_4_1, R.id.heat_4_2, R.id.heat_4_3, R.id.heat_4_4, R.id.heat_4_5, R.id.heat_4_6,
        R.id.heat_5_0, R.id.heat_5_1, R.id.heat_5_2, R.id.heat_5_3, R.id.heat_5_4, R.id.heat_5_5, R.id.heat_5_6,
        R.id.heat_6_0, R.id.heat_6_1, R.id.heat_6_2, R.id.heat_6_3, R.id.heat_6_4, R.id.heat_6_5, R.id.heat_6_6,
        R.id.heat_7_0, R.id.heat_7_1, R.id.heat_7_2, R.id.heat_7_3, R.id.heat_7_4, R.id.heat_7_5, R.id.heat_7_6,
        R.id.heat_8_0, R.id.heat_8_1, R.id.heat_8_2, R.id.heat_8_3, R.id.heat_8_4, R.id.heat_8_5, R.id.heat_8_6,
        R.id.heat_9_0, R.id.heat_9_1, R.id.heat_9_2, R.id.heat_9_3, R.id.heat_9_4, R.id.heat_9_5, R.id.heat_9_6,
        R.id.heat_10_0, R.id.heat_10_1, R.id.heat_10_2, R.id.heat_10_3, R.id.heat_10_4, R.id.heat_10_5, R.id.heat_10_6,
        R.id.heat_11_0, R.id.heat_11_1, R.id.heat_11_2, R.id.heat_11_3, R.id.heat_11_4, R.id.heat_11_5, R.id.heat_11_6,
        R.id.heat_12_0, R.id.heat_12_1, R.id.heat_12_2, R.id.heat_12_3, R.id.heat_12_4, R.id.heat_12_5, R.id.heat_12_6,
    )

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val h = WidgetStore.readHeat(context)
        val palette = parsePalette(h.palette)
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.widget_heatmap)
            views.setTextViewText(R.id.heat_streak, h.streak.toString())
            for ((i, cell) in cells.withIndex()) {
                // Dart _heat: below zero is outside the window and draws
                // nothing, zero is heatEmpty, the rest walk the ramp.
                val level = levelAt(h.levels, i)
                if (level < 0 || level >= palette.size) {
                    views.setViewVisibility(cell, View.INVISIBLE)
                } else {
                    views.setViewVisibility(cell, View.VISIBLE)
                    views.setInt(cell, "setColorFilter", palette[level])
                }
            }
            views.setOnClickPendingIntent(R.id.heat_root, open)
            manager.updateAppWidget(id, views)
        }
    }

    /** One character per cell: '-' for a cell outside the window, else 0..4. */
    private fun levelAt(levels: String, i: Int): Int {
        if (i >= levels.length) return -1
        val ch = levels[i]
        return if (ch in '0'..'9') ch - '0' else -1
    }

    /** "#aarrggbb,..." as the app resolved them: empty level first, then the ramp. */
    private fun parsePalette(s: String): IntArray {
        if (s.isEmpty()) return IntArray(0)
        return s.split(',').map {
            try {
                Color.parseColor(it.trim())
            } catch (e: IllegalArgumentException) {
                Color.TRANSPARENT
            }
        }.toIntArray()
    }
}
