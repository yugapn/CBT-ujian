package id.pkl.cbt.cbt_app

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "id.saksiujian/exam_security"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    // F-073 (setHideOverlayWindows) & F-074 (FLAG_SECURE)
                    "enableSecureScreen" -> {
                        runOnUiThread {
                            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                window.setHideOverlayWindows(true)
                            }
                            result.success(null)
                        }
                    }
                    "disableSecureScreen" -> {
                        runOnUiThread {
                            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                window.setHideOverlayWindows(false)
                            }
                            result.success(null)
                        }
                    }
                    // F-071 Screen Pinning (Lock Task)
                    "startLockTask" -> {
                        runOnUiThread {
                            try {
                                startLockTask()
                                result.success(true)
                            } catch (e: Exception) {
                                result.success(false)
                            }
                        }
                    }
                    "stopLockTask" -> {
                        runOnUiThread {
                            try {
                                stopLockTask()
                            } catch (_: Exception) {
                            }
                            result.success(null)
                        }
                    }
                    // Deteksi status unpin & split screen (F-075)
                    "isInLockTaskMode" -> {
                        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                        val active = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
                        } else {
                            @Suppress("DEPRECATION")
                            am.isInLockTaskMode
                        }
                        result.success(active)
                    }
                    "isInMultiWindowMode" -> {
                        val multi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                            isInMultiWindowMode
                        } else {
                            false
                        }
                        result.success(multi)
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
