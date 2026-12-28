package com.gymmane.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build

/**
 * Content shared INTO the app, ported from the Flutter app's
 * MainActivity.takeIncoming:
 *
 *   ACTION_VIEW -> the data URI's contents
 *   ACTION_SEND -> EXTRA_STREAM's contents, else EXTRA_TEXT
 *
 * Dart then blanks the intent so the same share is only offered once; that is
 * kept, because React Native re-reads the launch intent whenever JS asks.
 */
object IncomingShare {

    /** Dart's cap: anything larger is not a plan or a backup. */
    private const val MAX_BYTES = 2_000_000

    fun take(activity: Activity?): String? {
        val intent = activity?.intent ?: return null
        val text = when (intent.action) {
            Intent.ACTION_VIEW -> intent.data?.let { readText(activity, it) }
            Intent.ACTION_SEND ->
                streamOf(intent)?.let { readText(activity, it) }
                    ?: intent.getStringExtra(Intent.EXTRA_TEXT)
            else -> null
        }
        // Dart: consumed once.
        intent.action = Intent.ACTION_MAIN
        intent.data = null
        intent.removeExtra(Intent.EXTRA_TEXT)
        intent.removeExtra(Intent.EXTRA_STREAM)
        return if (text.isNullOrBlank()) null else text
    }

    @Suppress("DEPRECATION")
    private fun streamOf(intent: Intent): Uri? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
            intent.getParcelableExtra(Intent.EXTRA_STREAM)
        }

    private fun readText(activity: Activity, uri: Uri): String? = try {
        activity.contentResolver.openInputStream(uri)?.use { stream ->
            val bytes = stream.readBytes()
            if (bytes.size > MAX_BYTES) null else String(bytes, Charsets.UTF_8)
        }
    } catch (e: Exception) {
        null
    }
}
