package com.gymmane.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * JS bridge for the live workout notification, standing in for Flutter's
 * MethodChannel("gymmane/live"). The app is on the old architecture
 * (newArchEnabled=false), so this is a classic bridge module.
 */
class LiveWorkoutModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        /** Dart's MethodChannel callback name. */
        const val EVENT = "GymManeLiveAction"

        private var instance: LiveWorkoutModule? = null

        /**
         * Called from LiveActionReceiver. Forwards to JS when the bridge is
         * alive; otherwise the tap is dropped, since there is no JS to run it.
         */
        fun deliverAction(id: String) {
            instance?.emit(id)
        }
    }

    init {
        instance = this
    }

    override fun getName(): String = "GymManeLiveWorkout"

    override fun invalidate() {
        if (instance === this) instance = null
        super.invalidate()
    }

    private fun emit(id: String) {
        try {
            if (!reactContext.hasActiveReactInstance()) return
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(EVENT, id)
        } catch (e: Exception) {
            // nothing to do: the tap is lost rather than crashing
        }
    }

    @ReactMethod
    fun show(opts: ReadableMap) {
        val title = if (opts.hasKey("title")) opts.getString("title") ?: "" else ""
        val text = if (opts.hasKey("text")) opts.getString("text") ?: "" else ""
        val sub = if (opts.hasKey("sub")) opts.getString("sub") else null
        val paused = opts.hasKey("paused") && opts.getBoolean("paused")
        val channelName =
            if (opts.hasKey("channelName")) opts.getString("channelName") ?: "Workout" else "Workout"
        val channelWhy = if (opts.hasKey("channelWhy")) opts.getString("channelWhy") ?: "" else ""

        val actions = mutableListOf<LiveNotifier.Action>()
        if (opts.hasKey("actions")) {
            val arr = opts.getArray("actions")
            if (arr != null) {
                for (i in 0 until arr.size()) {
                    val m = arr.getMap(i) ?: continue
                    val id = m.getString("id") ?: continue
                    val label = m.getString("label") ?: continue
                    actions.add(LiveNotifier.Action(id, label))
                }
            }
        }

        try {
            LiveNotifier.show(
                reactContext, title, text, sub, paused, channelName, channelWhy, actions,
            )
        } catch (e: Exception) {
            // Dart logs and carries on; a notification must never take the
            // session down with it.
        }
    }

    @ReactMethod
    fun hide() {
        try {
            LiveNotifier.hide(reactContext)
        } catch (e: Exception) {
        }
    }

    /**
     * Dart `HomeWidget.isRequestPinWidgetSupported()`. Android added the
     * pin request in API 26, and a launcher may still decline to offer it --
     * most do, but not all -- so this is asked rather than assumed.
     */
    @ReactMethod
    fun isPinWidgetSupported(promise: Promise) {
        try {
            val ok = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                AppWidgetManager.getInstance(reactContext).isRequestPinAppWidgetSupported
            promise.resolve(ok)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    /**
     * Dart `HomeWidget.requestPinWidget(qualifiedAndroidName: ...)`: ask the
     * launcher to offer this widget for placing, so the five widgets can be
     * added from Settings rather than only from the launcher's own menu.
     *
     * `provider` is the class name alone; the package is this file's own, not
     * the application id, which differs in this build (`com.gymmane.app.rn`).
     * Resolving false means the caller should tell the user to use the
     * launcher instead -- it is not an error.
     */
    @ReactMethod
    fun requestPinWidget(provider: String, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                promise.resolve(false)
                return
            }
            val manager = AppWidgetManager.getInstance(reactContext)
            if (!manager.isRequestPinAppWidgetSupported) {
                promise.resolve(false)
                return
            }
            // First argument is the application id, which is
            // com.gymmane.app.rn in this build; the class keeps the Kotlin
            // package, com.gymmane.app. Flutter can pass one string for both
            // because there the two are the same.
            val component =
                ComponentName(reactContext.packageName, "com.gymmane.app.$provider")
            promise.resolve(manager.requestPinAppWidget(component, null, null))
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    /**
     * Push today's numbers to the home-screen widgets, standing in for
     * Flutter's HomeWidgetBridge.update().
     */
    @ReactMethod
    fun updateWidgets(opts: ReadableMap) {
        try {
            WidgetStore.put(
                reactContext,
                if (opts.hasKey("streak")) opts.getInt("streak") else 0,
                opts.hasKey("done") && opts.getBoolean("done"),
                opts.hasKey("planned") && opts.getBoolean("planned"),
                opts.hasKey("rest") && opts.getBoolean("rest"),
            )
            WidgetStore.putWeek(
                reactContext,
                if (opts.hasKey("weekDone")) opts.getString("weekDone") ?: "" else "",
                if (opts.hasKey("weekInitials")) opts.getString("weekInitials") ?: "" else "",
                if (opts.hasKey("weekCount")) opts.getInt("weekCount") else 0,
                if (opts.hasKey("weekGoal")) opts.getInt("weekGoal") else 4,
            )
            WidgetStore.putStats(
                reactContext,
                if (opts.hasKey("goalPct")) opts.getInt("goalPct") else 0,
                if (opts.hasKey("lStreak")) opts.getString("lStreak") ?: "Streak" else "Streak",
                if (opts.hasKey("lDays")) opts.getString("lDays") ?: "days" else "days",
                if (opts.hasKey("lWeek")) opts.getString("lWeek") ?: "This week" else "This week",
                if (opts.hasKey("lGoal")) opts.getString("lGoal") ?: "Goal" else "Goal",
            )
            WidgetStore.putHeat(
                reactContext,
                if (opts.hasKey("heatLevels")) opts.getString("heatLevels") ?: "" else "",
                if (opts.hasKey("heatPalette")) opts.getString("heatPalette") ?: "" else "",
            )
            WidgetStore.putBody(
                reactContext,
                if (opts.hasKey("bodyMuscles")) opts.getString("bodyMuscles") ?: "" else "",
                if (opts.hasKey("bodyChrome")) opts.getString("bodyChrome") ?: "" else "",
                if (opts.hasKey("bodyLabel")) opts.getString("bodyLabel") ?: "" else "",
                if (opts.hasKey("bodyDays")) opts.getString("bodyDays") ?: "" else "",
            )
            WidgetStore.refresh(reactContext)
        } catch (e: Exception) {
            // a home-screen widget must never take the app down
        }
    }

    /**
     * Dart IncomingShare.take(): whatever was shared into the app, once.
     */
    @ReactMethod
    fun takeIncomingText(promise: Promise) {
        try {
            promise.resolve(IncomingShare.take(reactContext.currentActivity))
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    // Required so RN does not warn about the event emitter.
    @ReactMethod
    fun addListener(eventName: String) = Unit

    @ReactMethod
    fun removeListeners(count: Int) = Unit
}
