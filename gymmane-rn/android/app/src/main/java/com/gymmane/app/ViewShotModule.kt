package com.gymmane.app

import android.content.Intent
import android.util.Log
import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.UIManagerModule
import java.io.File
import java.io.FileOutputStream

/**
 * Rasterise a view to a PNG and hand it to the OS, standing in for Flutter's
 * `RenderRepaintBoundary.toImage()` + share_plus.
 *
 * Why this exists (PARITY_TASKS C4): the JS route was
 * react-native-svg's `toDataURL` → a ~125,000-character base64 string → an
 * `expo-file-system` write. The capture worked and the write never did: the
 * first file-system call after the capture threw Hermes'
 * `RangeError: Maximum call stack size exceeded (native stack depth)`, and
 * getting off the capture's stack did not help.
 *
 * So nothing large crosses the bridge any more. JS sends a view tag — one
 * integer — and gets back a file path. The drawing, the encode and the write
 * all happen here, where neither Hermes' stack nor the bridge is involved.
 *
 * It also stops being SVG-only: any laid-out view can be captured, which is
 * what `react-native-view-shot` would have given us had it supported React
 * Native 0.76 (it needs 0.80+).
 */
class ViewShotModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "GymManeViewShot"

    /**
     * Draw the view behind `tag` into a PNG in the cache and resolve its
     * path. `scale` is the multiplier on the view's own pixel size, which is
     * how the caller reaches Flutter's fixed `pixelRatio: 3`.
     *
     * Resolves null rather than rejecting: the caller already shows Dart's
     * `shareFailed` toast for a false, and a rejected promise there would
     * only become the same toast by a noisier route.
     */
    @ReactMethod
    fun capture(tag: Int, name: String, scale: Double, promise: Promise) {
        val manager = try {
            reactContext.getNativeModule(UIManagerModule::class.java)
        } catch (e: Exception) {
            Log.e(TAG, "no UIManager", e)
            null
        }
        if (manager == null) {
            Log.e(TAG, "no UIManager module")
            promise.resolve(null)
            return
        }
        // resolveView must run on the UI thread, and the view has to have been
        // laid out -- addUIBlock gives us both.
        manager.addUIBlock { registry ->
            try {
                val view: View? = registry.resolveView(tag)
                val path = if (view == null) null else writePng(view, name, scale)
                Log.d(TAG, "capture wrote $path")
                promise.resolve(path)
            } catch (e: Exception) {
                Log.e(TAG, "capture failed", e)
                promise.resolve(null)
            } catch (e: OutOfMemoryError) {
                // A very large view at 3x can run the heap out; failing the
                // share is better than taking the app down with it.
                promise.resolve(null)
            }
        }
    }

    private fun writePng(view: View, name: String, scale: Double): String? {
        val w = (view.width * scale).toInt()
        val h = (view.height * scale).toInt()
        if (w <= 0 || h <= 0) return null

        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        if (scale != 1.0) canvas.scale(scale.toFloat(), scale.toFloat())
        // `draw` runs the view's own onDraw, which for react-native-svg is the
        // same path its toDataURL uses -- so the PNG is the drawing on screen,
        // not a second rendering of it.
        view.draw(canvas)

        val dir = File(reactContext.cacheDir, SHARE_DIR)
        if (!dir.exists()) dir.mkdirs()
        val file = File(dir, if (name.endsWith(".png")) name else "$name.png")
        FileOutputStream(file).use { out ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        }
        bitmap.recycle()
        return file.absolutePath
    }

    /**
     * Hand a file written by `capture` to the OS chooser — Dart's
     * `SharePlus.instance.share(ShareParams(files: ...))`.
     *
     * The uri goes out through this app's own FileProvider, so the receiving
     * app gets a readable content:// and nothing else in the cache is exposed.
     */
    @ReactMethod
    fun shareFile(path: String, mime: String, title: String, promise: Promise) {
        try {
            val file = File(path)
            if (!file.exists()) {
                promise.resolve(false)
                return
            }
            val uri = FileProvider.getUriForFile(
                reactContext,
                "${reactContext.packageName}.shareprovider",
                file,
            )
            val send = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, uri)
                // Dart passes subject: 'GymMane'; mail apps use it as the subject.
                putExtra(Intent.EXTRA_SUBJECT, title)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(send, title).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            // The activity can be gone by the time a share lands; falling back
            // to the application context keeps it from crashing.
            val activity = reactContext.currentActivity
            if (activity != null) activity.startActivity(chooser)
            else reactContext.startActivity(chooser)
            promise.resolve(true)
        } catch (e: Exception) {
            Log.e(TAG, "shareFile failed", e)
            promise.resolve(false)
        }
    }

    companion object {
        private const val TAG = "GymManeViewShot"

        /** Matches `<cache-path path="share/">` in res/xml/share_paths.xml. */
        const val SHARE_DIR = "share"
    }
}
