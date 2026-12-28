package com.gymmane.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Receives taps on the live notification's action buttons, ported from the
 * Flutter app's LiveActionReceiver.
 *
 * Dart can hand the tap straight to its engine because the Dart isolate
 * outlives the UI. React Native's JS context does not: if the process has been
 * killed, there is nobody to tell. So the id is handed to the module, which
 * forwards it to JS when the bridge is alive and drops it otherwise — the
 * notification is only ever shown while a session is running, so the window
 * where it is stale is small.
 */
class LiveActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        LiveWorkoutModule.deliverAction(id)
    }
}
