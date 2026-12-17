package id.pkl.cbt.cbt_app

import android.app.ActivityManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel

/**
 * Bridge native Android untuk fitur keamanan CBT:
 * - FLAG_SECURE (blokir screenshot & screen recording)
 * - startLockTask / stopLockTask (Screen Pinning)
 * - Deteksi Split Screen / Multi-Window
 * - Deteksi kehilangan fokus jendela (floating window / pindah app)
 */
class MainActivity : FlutterActivity() {
    companion object {
        private const val METHOD_CHANNEL = "id.pkl.cbt/anti_cheat"
        private const val EVENT_CHANNEL = "id.pkl.cbt/anti_cheat_events"
    }

    private var eventSink: EventChannel.EventSink? = null
    private var examProtectionEnabled = false

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        EventChannel(flutterEngine.dartExecutor.binaryMessenger, EVENT_CHANNEL)
            .setStreamHandler(object : EventChannel.StreamHandler {
                override fun onListen(arguments: Any?, events: EventChannel.EventSink?) {
                    eventSink = events
                }

                override fun onCancel(arguments: Any?) {
                    eventSink = null
                }
            })

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, METHOD_CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "enableSecureScreen" -> {
                        examProtectionEnabled = true
                        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        result.success(null)
                    }
                    "disableSecureScreen" -> {
                        examProtectionEnabled = false
                        window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        result.success(null)
                    }
                    "startLockTaskMode" -> {
                        try {
                            if (!isLockTaskActive()) {
                                startLockTask()
                            }
                            result.success(true)
                        } catch (e: Exception) {
                            result.error("LOCK_TASK_ERROR", e.message, null)
                        }
                    }
                    "stopLockTaskMode" -> {
                        try {
                            if (isLockTaskActive()) {
                                stopLockTask()
                            }
                            result.success(true)
                        } catch (e: Exception) {
                            result.error("STOP_LOCK_ERROR", e.message, null)
                        }
                    }
                    "isInMultiWindowMode" -> {
                        val multiWindow = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N &&
                            isInMultiWindowMode
                        result.success(multiWindow)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun isLockTaskActive(): Boolean {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
        } else {
            @Suppress("DEPRECATION")
            am.isInLockTaskMode
        }
    }

    override fun onMultiWindowModeChanged(
        isInMultiWindowMode: Boolean,
        newConfig: Configuration
    ) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig)
        if (examProtectionEnabled && isInMultiWindowMode) {
            emitViolation("split_screen")
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (examProtectionEnabled && !hasFocus) {
            emitViolation("floating_window")
        }
    }

    private fun emitViolation(type: String) {
        runOnUiThread {
            eventSink?.success(type)
        }
    }
}
