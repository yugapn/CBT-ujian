package id.pkl.cbt.cbt_app

import android.app.ActivityManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.view.KeyEvent
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import kotlin.math.PI
import kotlin.math.sin

class MainActivity : FlutterActivity() {
    private val channelName = "id.saksiujian/exam_security"

    private var examProtectionActive = false
    private var savedAlarmVolume: Int? = null
    private var alarmPlaying = false
    private var alarmThread: Thread? = null

    private fun audioManager(): AudioManager =
        getSystemService(Context.AUDIO_SERVICE) as AudioManager

    private fun forceMaxAlarmVolume() {
        try {
            val am = audioManager()
            val maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            am.setStreamVolume(AudioManager.STREAM_ALARM, maxVol, 0)
        } catch (_: Exception) {
        }
    }

    private fun lockAlarmVolume() {
        try {
            val am = audioManager()
            if (savedAlarmVolume == null) {
                savedAlarmVolume = am.getStreamVolume(AudioManager.STREAM_ALARM)
            }
            val maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
            am.setStreamVolume(AudioManager.STREAM_ALARM, maxVol, 0)
        } catch (_: Exception) {
        }
    }

    private fun restoreAlarmVolume() {
        try {
            val prev = savedAlarmVolume ?: return
            val am = audioManager()
            am.setStreamVolume(AudioManager.STREAM_ALARM, prev, 0)
            savedAlarmVolume = null
        } catch (_: Exception) {
        }
    }

    private fun startViolationAlarm() {
        if (alarmPlaying) return
        forceMaxAlarmVolume()
        alarmPlaying = true

        alarmThread = Thread {
            val sampleRate = 22050
            val chunkSize = sampleRate / 10 // 100ms
            val buffer = ShortArray(chunkSize)
            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val format = AudioFormat.Builder()
                .setSampleRate(sampleRate)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build()

            val minBuf = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
            ).coerceAtLeast(chunkSize * 2)

            var track: AudioTrack? = null
            try {
                track = AudioTrack.Builder()
                    .setAudioAttributes(attrs)
                    .setAudioFormat(format)
                    .setBufferSizeInBytes(minBuf)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()
                track.play()

                var phase = 0.0
                var tick = 0
                while (alarmPlaying) {
                    // Sirene bolak-balik 880 Hz <-> 1320 Hz agar sangat jelas terdengar
                    val freq = if ((tick / 4) % 2 == 0) 880.0 else 1320.0
                    val step = 2.0 * PI * freq / sampleRate
                    for (i in 0 until chunkSize) {
                        buffer[i] = (sin(phase) * Short.MAX_VALUE * 0.92).toInt().toShort()
                        phase += step
                        if (phase > 2.0 * PI) phase -= 2.0 * PI
                    }
                    track.write(buffer, 0, chunkSize)
                    if (tick % 10 == 0) {
                        forceMaxAlarmVolume()
                    }
                    tick++
                }
            } catch (_: Exception) {
            } finally {
                try {
                    track?.stop()
                    track?.release()
                } catch (_: Exception) {
                }
            }
        }.apply {
            isDaemon = true
            start()
        }
    }

    private fun stopViolationAlarm() {
        alarmPlaying = false
        try {
            alarmThread?.join(250)
        } catch (_: Exception) {
        }
        alarmThread = null
    }

    // Kunci tombol volume fisik selama ujian berlangsung
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (examProtectionActive && (
                keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
                    keyCode == KeyEvent.KEYCODE_VOLUME_UP ||
                    keyCode == KeyEvent.KEYCODE_VOLUME_MUTE
                )
        ) {
            forceMaxAlarmVolume()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        stopViolationAlarm()
        if (examProtectionActive) {
            restoreAlarmVolume()
            examProtectionActive = false
        }
        super.onDestroy()
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    // F-073 (setHideOverlayWindows), F-074 (FLAG_SECURE) & auto max volume alarm
                    "enableSecureScreen" -> {
                        runOnUiThread {
                            examProtectionActive = true
                            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                window.setHideOverlayWindows(true)
                            }
                            lockAlarmVolume()
                            result.success(null)
                        }
                    }
                    "disableSecureScreen" -> {
                        runOnUiThread {
                            examProtectionActive = false
                            stopViolationAlarm()
                            restoreAlarmVolume()
                            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                window.setHideOverlayWindows(false)
                            }
                            result.success(null)
                        }
                    }
                    // F-076 Alarm sirene pelanggaran di jalur STREAM_ALARM (tetap bunyi saat silent)
                    "startViolationAlarm" -> {
                        startViolationAlarm()
                        result.success(null)
                    }
                    "stopViolationAlarm" -> {
                        stopViolationAlarm()
                        result.success(null)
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
