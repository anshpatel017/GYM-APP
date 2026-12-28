package com.gymmane.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context

/**
 * The small bag of values the home-screen widgets read, kept in its own
 * SharedPreferences file. Flutter does the same through the home_widget
 * plugin; the difference is that Flutter stores PNG paths it rendered from
 * Dart, while here the widgets draw themselves from these values.
 */
object WidgetStore {
    private const val FILE = "gymmane_widgets"

    const val KEY_STREAK = "today_streak"
    const val KEY_DONE = "today_done"
    const val KEY_PLANNED = "today_planned"
    const val KEY_REST = "today_rest"
    const val KEY_WEEK_DONE = "week_done"
    const val KEY_WEEK_INITIALS = "week_initials"
    const val KEY_WEEK_COUNT = "week_count"
    const val KEY_WEEK_GOAL = "week_goal"
    const val KEY_GOAL_PCT = "goal_pct"
    // The labels are passed in rather than hardcoded, so the widget follows the
    // app's language instead of the system's.
    const val KEY_L_STREAK = "l_streak"
    const val KEY_L_DAYS = "l_days"
    const val KEY_L_WEEK = "l_week"
    const val KEY_L_GOAL = "l_goal"
    const val KEY_HEAT_LEVELS = "heat_levels"
    const val KEY_HEAT_PALETTE = "heat_palette"
    const val KEY_BODY_MUSCLES = "body_muscles"
    const val KEY_BODY_CHROME = "body_chrome"
    const val KEY_BODY_LABEL = "body_label"
    const val KEY_BODY_DAYS = "body_days"

    fun put(context: Context, streak: Int, done: Boolean, planned: Boolean, rest: Boolean) {
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_STREAK, streak)
            .putBoolean(KEY_DONE, done)
            .putBoolean(KEY_PLANNED, planned)
            .putBoolean(KEY_REST, rest)
            .apply()
    }

    /** Dart saves week_done as a run of '1'/'0' and the initials alongside. */
    fun putWeek(
        context: Context,
        done: String,
        initials: String,
        count: Int,
        goal: Int,
    ) {
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_WEEK_DONE, done)
            .putString(KEY_WEEK_INITIALS, initials)
            .putInt(KEY_WEEK_COUNT, count)
            .putInt(KEY_WEEK_GOAL, goal)
            .apply()
    }

    fun readWeek(context: Context): Week {
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return Week(
            done = p.getString(KEY_WEEK_DONE, null).orEmpty(),
            initials = p.getString(KEY_WEEK_INITIALS, null).orEmpty(),
            count = p.getInt(KEY_WEEK_COUNT, 0),
            goal = p.getInt(KEY_WEEK_GOAL, 4),
        )
    }

    data class Week(
        val done: String,
        /** Seven initials separated by "|", so a locale can use more than one letter. */
        val initials: String,
        val count: Int,
        val goal: Int,
    )

    fun putStats(
        context: Context,
        goalPct: Int,
        streakLabel: String,
        daysUnit: String,
        weekLabel: String,
        goalLabel: String,
    ) {
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_GOAL_PCT, goalPct)
            .putString(KEY_L_STREAK, streakLabel)
            .putString(KEY_L_DAYS, daysUnit)
            .putString(KEY_L_WEEK, weekLabel)
            .putString(KEY_L_GOAL, goalLabel)
            .apply()
    }

    fun readStats(context: Context): Stats {
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return Stats(
            streak = p.getInt(KEY_STREAK, 0),
            weekCount = p.getInt(KEY_WEEK_COUNT, 0),
            goalPct = p.getInt(KEY_GOAL_PCT, 0),
            streakLabel = p.getString(KEY_L_STREAK, null) ?: "Streak",
            daysUnit = p.getString(KEY_L_DAYS, null) ?: "days",
            weekLabel = p.getString(KEY_L_WEEK, null) ?: "This week",
            goalLabel = p.getString(KEY_L_GOAL, null) ?: "Goal",
        )
    }

    data class Stats(
        val streak: Int,
        val weekCount: Int,
        val goalPct: Int,
        val streakLabel: String,
        val daysUnit: String,
        val weekLabel: String,
        val goalLabel: String,
    )

    fun putHeat(context: Context, levels: String, palette: String) {
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_HEAT_LEVELS, levels)
            .putString(KEY_HEAT_PALETTE, palette)
            .apply()
    }

    fun readHeat(context: Context): Heat {
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return Heat(
            levels = p.getString(KEY_HEAT_LEVELS, null).orEmpty(),
            palette = p.getString(KEY_HEAT_PALETTE, null).orEmpty(),
            streak = p.getInt(KEY_STREAK, 0),
        )
    }

    /** `levels` is one character per cell, column-major; `palette` is the
     *  app's resolved colours, empty-level first. */
    data class Heat(val levels: String, val palette: String, val streak: Int)

    fun putBody(
        context: Context,
        muscles: String,
        chrome: String,
        label: String,
        days: String,
    ) {
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_BODY_MUSCLES, muscles)
            .putString(KEY_BODY_CHROME, chrome)
            .putString(KEY_BODY_LABEL, label)
            .putString(KEY_BODY_DAYS, days)
            .apply()
    }

    fun readBody(context: Context): Body {
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return Body(
            muscles = p.getString(KEY_BODY_MUSCLES, null).orEmpty(),
            chrome = p.getString(KEY_BODY_CHROME, null).orEmpty(),
            label = p.getString(KEY_BODY_LABEL, null).orEmpty(),
            days = p.getString(KEY_BODY_DAYS, null).orEmpty(),
        )
    }

    /** `muscles` is one colour per muscle in the catalogue's key order;
     *  `chrome` is the body outline, its highlights, then the four legend
     *  swatches. Both as the app resolved them. */
    data class Body(
        val muscles: String,
        val chrome: String,
        val label: String,
        val days: String,
    )

    fun read(context: Context): Values {
        val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return Values(
            streak = p.getInt(KEY_STREAK, 0),
            done = p.getBoolean(KEY_DONE, false),
            planned = p.getBoolean(KEY_PLANNED, false),
            rest = p.getBoolean(KEY_REST, false),
        )
    }

    data class Values(
        val streak: Int,
        val done: Boolean,
        val planned: Boolean,
        val rest: Boolean,
    )

    /** Redraw every placed widget. */
    fun refresh(context: Context) {
        val manager = AppWidgetManager.getInstance(context)

        val today = manager.getAppWidgetIds(ComponentName(context, TodayWidgetProvider::class.java))
        if (today.isNotEmpty()) TodayWidgetProvider().onUpdate(context, manager, today)

        val week = manager.getAppWidgetIds(ComponentName(context, WeekWidgetProvider::class.java))
        if (week.isNotEmpty()) WeekWidgetProvider().onUpdate(context, manager, week)

        val stats = manager.getAppWidgetIds(ComponentName(context, StatsWidgetProvider::class.java))
        if (stats.isNotEmpty()) StatsWidgetProvider().onUpdate(context, manager, stats)

        val heat = manager.getAppWidgetIds(ComponentName(context, HeatmapWidgetProvider::class.java))
        if (heat.isNotEmpty()) HeatmapWidgetProvider().onUpdate(context, manager, heat)

        val body = manager.getAppWidgetIds(ComponentName(context, BodyWidgetProvider::class.java))
        if (body.isNotEmpty()) BodyWidgetProvider().onUpdate(context, manager, body)
    }
}
