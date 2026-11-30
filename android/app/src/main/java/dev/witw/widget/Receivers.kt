package dev.witw.widget

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import dev.witw.widget.Store.notifyFeed
import dev.witw.widget.Store.notifyHidden

/** 위젯·알림 단추: 이전 / 다음 / 새로 받기 / 지면 바꾸기 / 밀어서 지움 */
class ActionReceiver : BroadcastReceiver() {
    companion object {
        const val PREV = "dev.witw.widget.PREV"
        const val NEXT = "dev.witw.widget.NEXT"
        const val REFRESH = "dev.witw.widget.REFRESH"
        const val SWAP = "dev.witw.widget.SWAP"
        const val HIDE = "dev.witw.widget.HIDE"
        /** 넘김은 한 줄로 차례차례(연달아 눌러도 순서가 뒤섞이지 않게) */
        private val turns = java.util.concurrent.Executors.newSingleThreadExecutor()
        /** 지면마다 «이미 줄 선 넘김이 있나» · 마지막으로 누른 방향. 빠르게 연달아 누르면 사이 장은 건너뛰고 마지막 장으로 한 번에 간다. */
        private val queued = Feed.entries.associateWith { java.util.concurrent.atomic.AtomicBoolean(false) }
        private val lastDir = java.util.concurrent.ConcurrentHashMap<Feed, Int>()
    }

    override fun onReceive(c: Context, i: Intent) {
        val f = Feed.of(i.getStringExtra("feed"))
        when (i.action) {
            PREV, NEXT -> {
                val n = Store.edition(c, f)?.cards?.size ?: return
                val d = if (i.action == NEXT) 1 else -1
                Store.setIndex(c, f, ((Store.index(c, f) + d) % n + n) % n)   // 끝에서 처음으로 돈다
                // 위젯 넘김·알림 다시 그리기는 메인 스레드 밖에서 — 연달아 눌러도 앱이 멈추지 않게
                lastDir[f] = d
                val q = queued.getValue(f)
                if (q.compareAndSet(false, true)) {
                    val p = goAsync()
                    turns.execute {
                        try { q.set(false); Render.move(c, f, lastDir[f] ?: d) } finally { p.finish() }
                    }
                }
            }
            SWAP -> { c.notifyFeed = f.other(); Notifier.show(c) }
            HIDE -> { Store.edition(c, f)?.let { c.notifyHidden = f.key + ":" + it.date } }
            REFRESH -> {
                val p = goAsync()
                Thread {
                    try { Fetcher.refreshAll(c).second.forEach { Render.full(c, it) }; Notifier.show(c) } finally { p.finish() }
                }.start()
            }
        }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action != Intent.ACTION_BOOT_COMPLETED && i.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        RefreshJob.schedule(c)
        ShakeService.sync(c)
        // 위젯 그리기는 메인 스레드 밖에서(흔들기 서비스 시작이 밀리지 않게).
        // 덮어깔기 직후엔 런처가 새 앱을 다시 읽는 중일 수 있다 — 몇 초 뒤 한 번 더 깔아 «불러올 수 없음»을 남기지 않는다.
        val p = goAsync()
        Thread {
            try { Render.all(c) } finally { p.finish() }   // 방송은 첫 그리기까지만 붙잡는다
            Thread.sleep(4000); Render.all(c)
        }.start()
    }
}

/**
 * 새 판 확인.
 *  - 두 시간마다(인터넷이 될 때, 30분 여유) — 실패하면 10분부터 간격을 늘려 다시.
 *  - 매일 아침 7시 20분 무렵 한 번 더(자료실 아침 판이 7시대에 올라온다).
 * 내용이 실제로 바뀐 지면만 위젯을 다시 그린다 — 같은 판이면 늘 도는 장면·보던 카드가 그대로 이어진다.
 */
class RefreshJob : JobService() {
    companion object {
        private const val PERIODIC = 1
        private const val ONCE = 2
        private const val MORNING = 3

        fun schedule(c: Context) {
            val js = c.getSystemService(JobScheduler::class.java)
            val cur = js.getPendingJob(PERIODIC)
            if (cur == null || cur.intervalMillis != 2 * 60 * 60 * 1000L) {
                js.schedule(JobInfo.Builder(PERIODIC, ComponentName(c, RefreshJob::class.java))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(2 * 60 * 60 * 1000L, 30 * 60 * 1000L)
                    .setBackoffCriteria(10 * 60 * 1000L, JobInfo.BACKOFF_POLICY_EXPONENTIAL)
                    .setPersisted(true)
                    .build())
            }
            if (js.getPendingJob(MORNING) == null) morning(c)
        }

        /** 다음 아침 7시 20분까지 기다렸다가 한 번 확인(확인하고 나면 다음 날 것을 다시 건다). */
        fun morning(c: Context) {
            val now = java.util.Calendar.getInstance()
            val at = (now.clone() as java.util.Calendar).apply {
                set(java.util.Calendar.HOUR_OF_DAY, 7); set(java.util.Calendar.MINUTE, 20); set(java.util.Calendar.SECOND, 0)
                if (!after(now)) add(java.util.Calendar.DAY_OF_MONTH, 1)
            }
            c.getSystemService(JobScheduler::class.java).schedule(
                JobInfo.Builder(MORNING, ComponentName(c, RefreshJob::class.java))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setMinimumLatency(at.timeInMillis - now.timeInMillis)
                    .setOverrideDeadline(at.timeInMillis - now.timeInMillis + 40 * 60 * 1000L)
                    .setPersisted(true)
                    .build())
        }

        fun now(c: Context) {
            c.getSystemService(JobScheduler::class.java).schedule(
                JobInfo.Builder(ONCE, ComponentName(c, RefreshJob::class.java))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .build())
        }
    }

    override fun onStartJob(p: JobParameters): Boolean {
        Thread {
            val before = Feed.entries.map { Store.edition(this, it)?.date }
            val (ok, changed) = Fetcher.refreshAll(this)
            val after = Feed.entries.map { Store.edition(this, it)?.date }
            if (before != after) notifyHidden = ""   // 새 판이 오면 지웠던 알림도 다시 띄운다
            changed.forEach { Render.full(this, it) }
            if (changed.isNotEmpty()) Notifier.show(this)
            if (p.jobId == MORNING) morning(this)
            jobFinished(p, !ok && p.jobId != MORNING)
        }.start()
        return true
    }

    override fun onStopJob(p: JobParameters) = true
}
