package com.gymmane.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build

/**
 * The ongoing "workout in progress" notification.
 *
 * Ported from the Flutter app's
 * android/app/src/main/kotlin/com/gymmane/app/LiveNotifier.kt, keeping its
 * notification id, channel and flags. Flutter's version additionally draws a
 * custom RemoteViews layout and Android 16 ProgressStyle segments; this one
 * uses the standard template, so the text and the tap target match while the
 * bespoke artwork does not yet.
 */
object LiveNotifier {
    const val CHANNEL = "live_workout"
    const val NOTIFICATION_ID = 2001
    /** Dart's ACTION prefix for the button broadcasts. */
    const val ACTION = "com.gymmane.app.LIVE"

    /** One action button: the id Dart's _act switches on, and its label. */
    data class Action(val id: String, val label: String)

    private fun ensureChannel(ctx: Context, nm: NotificationManager, name: String, why: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        // Dart keeps this low: an ongoing notification that buzzes on every set
        // would be unusable.
        val channel = NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_LOW)
        channel.description = why
        channel.setShowBadge(false)
        channel.enableVibration(false)
        channel.setSound(null, null)
        nm.createNotificationChannel(channel)
    }

    fun show(
        ctx: Context,
        title: String,
        text: String,
        sub: String?,
        paused: Boolean,
        channelName: String,
        channelWhy: String,
        actions: List<Action>,
    ) {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        ensureChannel(ctx, nm, channelName, channelWhy)

        val open = PendingIntent.getActivity(
            ctx,
            0,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

        val accent = ctx.getColor(if (paused) R.color.live_pause else R.color.live_accent)

        val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(ctx, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(ctx).setPriority(Notification.PRIORITY_LOW)
        }

        b.setSmallIcon(R.drawable.ic_stat_gymmane)
            .setContentTitle(title)
            .setContentText(text)
            .setColor(accent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setContentIntent(open)

        for ((i, act) in actions.withIndex()) {
            val pi = PendingIntent.getBroadcast(
                ctx,
                100 + i,
                Intent(ctx, LiveActionReceiver::class.java)
                    .setAction("$ACTION.${act.id}")
                    .putExtra("id", act.id),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            b.addAction(
                Notification.Action.Builder(
                    Icon.createWithResource(ctx, R.drawable.ic_stat_gymmane),
                    act.label,
                    pi,
                ).build(),
            )
        }

        if (sub != null) b.setSubText(sub)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            b.setVisibility(Notification.VISIBILITY_PUBLIC)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            b.setCategory(Notification.CATEGORY_WORKOUT)
        }

        nm.notify(NOTIFICATION_ID, b.build())
    }

    fun hide(ctx: Context) {
        val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(NOTIFICATION_ID)
    }
}
