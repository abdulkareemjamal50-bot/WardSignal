package org.fix9ja.fix9ja

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaRecorder
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File

class MainActivity : FlutterActivity() {
    companion object {
        private const val NOTIF_CHANNEL_NAME = "org.fix9ja.fix9ja/native_notifications"
        private const val AUDIO_CHANNEL_NAME = "org.fix9ja.fix9ja/native_audio_recorder"
        private const val LINKS_CHANNEL_NAME = "org.fix9ja.fix9ja/native_links"
        private const val ANDROID_NOTIF_CHANNEL_ID = "fix9ja_civic_alerts"
        private const val REQ_CODE_POST_NOTIFICATIONS = 4101
        private const val REQ_CODE_RECORD_AUDIO = 4102
    }

    private var pendingNotifPermissionResult: MethodChannel.Result? = null
    private var pendingAudioPermissionResult: MethodChannel.Result? = null
    private var notifMethodChannel: MethodChannel? = null

    private var mediaRecorder: MediaRecorder? = null
    private var currentAudioPath: String? = null
    private var recordingStartMs: Long = 0L

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        ensureNotificationChannel()

        // 1. Native Android Phone Notifications Channel
        notifMethodChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, NOTIF_CHANNEL_NAME).also { channel ->
            channel.setMethodCallHandler { call, result ->
                when (call.method) {
                    "areNotificationsEnabled" -> {
                        val osEnabled = NotificationManagerCompat.from(this).areNotificationsEnabled()
                        val permGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
                        } else {
                            true
                        }
                        result.success(osEnabled && permGranted)
                    }
                    "requestPermission" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            val granted = ContextCompat.checkSelfPermission(
                                this,
                                Manifest.permission.POST_NOTIFICATIONS
                            ) == PackageManager.PERMISSION_GRANTED
                            if (granted) {
                                result.success(NotificationManagerCompat.from(this).areNotificationsEnabled())
                            } else {
                                pendingNotifPermissionResult = result
                                ActivityCompat.requestPermissions(
                                    this,
                                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                                    REQ_CODE_POST_NOTIFICATIONS
                                )
                            }
                        } else {
                            result.success(NotificationManagerCompat.from(this).areNotificationsEnabled())
                        }
                    }
                    "showNotification" -> {
                        val id = call.argument<Int>("id") ?: (System.currentTimeMillis() % 100000).toInt()
                        val title = call.argument<String>("title") ?: "Fix9ja Civic Alert"
                        val body = call.argument<String>("body") ?: ""
                        val reportId = call.argument<String>("reportId")
                        val shown = showNativeNotification(id, title, body, reportId)
                        result.success(shown)
                    }
                    else -> result.notImplemented()
                }
            }
        }

        // 2. Native Android Hardware Voice Note Recorder Channel (AAC/M4A)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, AUDIO_CHANNEL_NAME).setMethodCallHandler { call, result ->
            when (call.method) {
                "hasPermission" -> {
                    val granted = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    result.success(granted)
                }
                "requestPermission" -> {
                    val granted = ContextCompat.checkSelfPermission(
                        this,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED
                    if (granted) {
                        result.success(true)
                    } else {
                        pendingAudioPermissionResult = result
                        ActivityCompat.requestPermissions(
                            this,
                            arrayOf(Manifest.permission.RECORD_AUDIO),
                            REQ_CODE_RECORD_AUDIO
                        )
                    }
                }
                "startRecording" -> {
                    try {
                        val granted = ContextCompat.checkSelfPermission(
                            this,
                            Manifest.permission.RECORD_AUDIO
                        ) == PackageManager.PERMISSION_GRANTED
                        if (!granted) {
                            result.error("PERMISSION_DENIED", "Microphone permission not granted.", null)
                            return@setMethodCallHandler
                        }
                        stopAndReleaseRecorder()
                        val outputFile = File(cacheDir, "fix9ja_voice_${System.currentTimeMillis()}.m4a")
                        val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                            MediaRecorder(this)
                        } else {
                            @Suppress("DEPRECATION")
                            MediaRecorder()
                        }
                        recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
                        recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                        recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                        recorder.setAudioEncodingBitRate(96000)
                        recorder.setAudioSamplingRate(44100)
                        recorder.setOutputFile(outputFile.absolutePath)
                        recorder.prepare()
                        recorder.start()
                        mediaRecorder = recorder
                        currentAudioPath = outputFile.absolutePath
                        recordingStartMs = System.currentTimeMillis()
                        result.success(outputFile.absolutePath)
                    } catch (e: Exception) {
                        stopAndReleaseRecorder()
                        result.error("RECORDER_START_ERROR", e.localizedMessage ?: "Unable to start recording", null)
                    }
                }
                "stopRecording" -> {
                    try {
                        val path = currentAudioPath
                        val durationMs = if (recordingStartMs > 0L) (System.currentTimeMillis() - recordingStartMs) else 0L
                        stopAndReleaseRecorder()
                        if (path != null) {
                            val f = File(path)
                            if (f.exists() && f.length() > 0L) {
                                result.success(
                                    mapOf(
                                        "path" to path,
                                        "durationMs" to durationMs,
                                        "sizeBytes" to f.length()
                                    )
                                )
                            } else {
                                result.success(null)
                            }
                        } else {
                            result.success(null)
                        }
                    } catch (e: Exception) {
                        stopAndReleaseRecorder()
                        result.error("RECORDER_STOP_ERROR", e.localizedMessage ?: "Unable to stop recording", null)
                    }
                }
                "cancelRecording" -> {
                    val path = currentAudioPath
                    stopAndReleaseRecorder()
                    if (path != null) {
                        try {
                            File(path).delete()
                        } catch (_: Exception) {}
                    }
                    result.success(true)
                }
                "getAmplitude" -> {
                    try {
                        val maxAmp = mediaRecorder?.maxAmplitude ?: 0
                        val normalized = (maxAmp.toDouble() / 32767.0).coerceIn(0.0, 1.0)
                        result.success(normalized)
                    } catch (_: Exception) {
                        result.success(0.0)
                    }
                }
                else -> result.notImplemented()
            }
        }

        // 3. Native Android External Links Channel (Direct WhatsApp Deep-Link with Browser Fallback)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, LINKS_CHANNEL_NAME).setMethodCallHandler { call, result ->
            when (call.method) {
                "openWhatsApp" -> {
                    val phone = (call.argument<String>("phone") ?: "2349024759576").replace(Regex("[^0-9]"), "")
                    val message = call.argument<String>("message") ?: "Hello Fix9ja Civic Desk, I need assistance."
                    val encodedText = Uri.encode(message)
                    val opened = tryLaunchUri("whatsapp://send?phone=$phone&text=$encodedText") ||
                        tryLaunchUri("https://wa.me/$phone?text=$encodedText")
                    result.success(opened)
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun tryLaunchUri(rawUri: String): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(rawUri)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val reportId = intent.getStringExtra("fix9ja_report_id")
        if (!reportId.isNullOrBlank()) {
            notifMethodChannel?.invokeMethod("onNotificationTap", mapOf("reportId" to reportId))
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        if (requestCode == REQ_CODE_POST_NOTIFICATIONS) {
            pendingNotifPermissionResult?.success(granted)
            pendingNotifPermissionResult = null
        } else if (requestCode == REQ_CODE_RECORD_AUDIO) {
            pendingAudioPermissionResult?.success(granted)
            pendingAudioPermissionResult = null
        }
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = manager.getNotificationChannel(ANDROID_NOTIF_CHANNEL_ID)
            if (existing == null) {
                val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                val audioAttr = AudioAttributes.Builder()
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .build()
                val channel = NotificationChannel(
                    ANDROID_NOTIF_CHANNEL_ID,
                    "Fix9ja Civic Alerts",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Real-time Fix9ja status updates, official responses, live broadcasts, and community alerts."
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 180, 100, 180)
                    setSound(soundUri, audioAttr)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    private fun showNativeNotification(id: Int, title: String, body: String, reportId: String?): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return false
                }
            }
            if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) {
                return false
            }
            ensureNotificationChannel()

            val intent = Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                if (!reportId.isNullOrBlank()) {
                    putExtra("fix9ja_report_id", reportId)
                }
            }
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val pendingIntent = PendingIntent.getActivity(this, id, intent, flags)

            val builder = NotificationCompat.Builder(this, ANDROID_NOTIF_CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setContentIntent(pendingIntent)

            NotificationManagerCompat.from(this).notify(id, builder.build())
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun stopAndReleaseRecorder() {
        try {
            mediaRecorder?.stop()
        } catch (_: Exception) {}
        try {
            mediaRecorder?.reset()
        } catch (_: Exception) {}
        try {
            mediaRecorder?.release()
        } catch (_: Exception) {}
        mediaRecorder = null
        currentAudioPath = null
        recordingStartMs = 0L
    }

    override fun onDestroy() {
        stopAndReleaseRecorder()
        super.onDestroy()
    }
}
