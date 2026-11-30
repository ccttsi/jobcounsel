package dev.witw.widget

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import dev.witw.widget.Store.shakeOn
import kotlin.math.sqrt

/**
 * 흔들기 감지. 안드로이드는 뒤에서 센서를 들으려면 상시 알림(포그라운드 서비스)을 요구한다.
 * 배터리를 아끼려고 화면이 켜져 있을 때만 가속도 센서를 듣고, 꺼지면 바로 멈춘다.
 * 1초 안에 2.3g를 넘는 흔들림이 두 번 오면 «흔들기»로 보고, 3초 동안은 다시 반응하지 않는다.
 */
class ShakeService : Service(), SensorEventListener {
    companion object {
        private const val CH = "shake"
        private const val ID = 8

        /** 앱 스위치 상태에 맞춰 서비스를 켜거나 끈다. */
        fun sync(c: Context) {
            val i = Intent(c, ShakeService::class.java)
            if (c.shakeOn) try { c.startForegroundService(i) } catch (e: Exception) {}
            else c.stopService(i)
        }
    }

    private lateinit var sm: SensorManager
    private var listening = false
    private val peaks = ArrayDeque<Long>()
    private var lastShake = 0L

    private val screen = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            if (i.action == Intent.ACTION_SCREEN_ON) listen(true) else listen(false)
        }
    }

    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CH) == null) {
            nm.createNotificationChannel(NotificationChannel(CH, "흔들기 반응", NotificationManager.IMPORTANCE_MIN).apply {
                description = "폰을 흔들면 위젯이 반응하도록 흔들림을 듣는 동안 표시됩니다"
                setShowBadge(false)
            })
        }
        val open = PendingIntent.getActivity(this, 900, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(this, CH)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("흔들면 위젯이 반응합니다")
            .setContentText("화면이 켜져 있을 때만 흔들림을 듣습니다. 앱에서 끌 수 있습니다.")
            .setContentIntent(open)
            .setOngoing(true)
            .setShowWhen(false)
            .build()
        // 시작 요청 뒤 몇 초 안에 상시 알림을 띄워야 한다 — 다른 준비보다 먼저 한다.
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(ID, n)
        sm = getSystemService(SensorManager::class.java)
        registerReceiver(screen, IntentFilter().apply { addAction(Intent.ACTION_SCREEN_ON); addAction(Intent.ACTION_SCREEN_OFF) })
        listen(getSystemService(PowerManager::class.java).isInteractive)
    }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (!shakeOn) { stopSelf(); return START_NOT_STICKY }
        return START_STICKY
    }

    private fun listen(on: Boolean) {
        if (on == listening) return
        listening = on
        if (on) sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let { sm.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        else sm.unregisterListener(this)
    }

    override fun onSensorChanged(e: SensorEvent) {
        val (x, y, z) = Triple(e.values[0], e.values[1], e.values[2])
        val g = sqrt(x * x + y * y + z * z) / SensorManager.GRAVITY_EARTH
        val now = SystemClock.elapsedRealtime()
        if (g < 2.3f) return
        while (peaks.isNotEmpty() && now - peaks.first() > 1000) peaks.removeFirst()
        if (peaks.isEmpty() || now - peaks.last() > 120) peaks.addLast(now)   // 한 번의 흔들림이 여러 표본으로 잡히지 않게
        if (peaks.size >= 2 && now - lastShake > 3000) {
            lastShake = now; peaks.clear()
            Render.shake(this)
        }
    }

    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    override fun onDestroy() {
        listen(false)
        try { unregisterReceiver(screen) } catch (e: Exception) {}
        super.onDestroy()
    }

    override fun onBind(i: Intent?): IBinder? = null
}
