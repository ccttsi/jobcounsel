package dev.witw.widget

import android.Manifest
import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.format.DateFormat
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewOutlineProvider
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import android.widget.ViewFlipper
import dev.witw.widget.Store.notifyFeed
import dev.witw.widget.Store.notifyHidden
import dev.witw.widget.Store.motionOn
import dev.witw.widget.Store.shakeOn
import dev.witw.widget.Store.notifyOn

/** 설정 한 장: 살아 있는 미리보기(위젯과 같은 넘김) · 홈 화면에 놓기 · 알림창/잠금화면 · 새로 받기 */
class MainActivity : Activity() {
    private lateinit var col: LinearLayout
    private lateinit var status: TextView
    private lateinit var notifySwitch: Switch
    private lateinit var feedBtn: Button
    private val holders = HashMap<Feed, FrameLayout>()
    private val shown = HashMap<Feed, Int>()

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()
    private fun color(id: Int) = getColor(id)

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        Notifier.channel(this)
        RefreshJob.schedule(this)

        col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20f), dp(28f), dp(20f), dp(32f))
        }
        val scroll = ScrollView(this).apply { fitsSystemWindows = true; setBackgroundColor(color(R.color.app_bg)); addView(col) }
        setContentView(scroll)

        col.addView(text("WITW", 12f, R.color.muted, cond = true).apply { letterSpacing = 0.2f })
        col.addView(text("자료실 위젯", 28f, R.color.ink, bold = true).apply { setPadding(0, dp(2f), 0, 0) })
        col.addView(text("홈 화면·알림창·잠금화면에서 오늘의 카드를 한 장씩 넘겨 봅니다.", 14f, R.color.muted).apply { setPadding(0, dp(6f), 0, dp(8f)) })

        for (f in Feed.entries) {
            col.addView(text(if (f == Feed.BRIEFING) "오늘 브리핑" else "이머징 인더스트리", 13f, R.color.muted, bold = true).apply { setPadding(dp(4f), dp(18f), 0, dp(8f)) })
            col.addView(preview(f), LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(196f)))
            col.addView(button("홈 화면에 놓기") { pin(f) }, lp(top = 10f))
        }

        val box = panel()
        notifySwitch = Switch(this).apply {
            text = "알림창·잠금화면에 띄우기"
            textSize = 16f
            setTextColor(color(R.color.ink))
            minHeight = dp(48f)
            isChecked = notifyOn && Notifier.allowed(this@MainActivity)
            setOnCheckedChangeListener { _, on -> setNotify(on) }
        }
        box.addView(notifySwitch)
        feedBtn = button("") { notifyFeed = notifyFeed.other(); notifyHidden = ""; Notifier.show(this); sync() }
        box.addView(feedBtn, lp(top = 6f))
        box.addView(text("잠금화면에 내용까지 보이게 하려면 설정 › 잠금화면 › 알림에서 «내용 표시»를 고르세요.", 13f, R.color.muted).apply { setPadding(0, dp(12f), 0, 0) })
        box.addView(button("알림 설정 열기") {
            startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        }, lp(top = 10f))
        col.addView(box, lp(top = 26f))

        val motion = Switch(this).apply {
            text = "카드 속 움직임(브리핑 어항 · 이머징 궤도)"
            textSize = 16f
            setTextColor(color(R.color.ink))
            minHeight = dp(48f)
            isChecked = motionOn
            setOnCheckedChangeListener { _, on -> motionOn = on; Render.all(this@MainActivity); shown.clear(); sync() }
        }
        val shake = Switch(this).apply {
            text = "흔들면 반응(알림창에 작은 상시 알림)"
            textSize = 16f
            setTextColor(color(R.color.ink))
            minHeight = dp(48f)
            isChecked = shakeOn
            setOnCheckedChangeListener { _, on ->
                shakeOn = on; ShakeService.sync(this@MainActivity)
                if (on && !Notifier.allowed(this@MainActivity) && Build.VERSION.SDK_INT >= 33)
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 2)
            }
        }
        col.addView(panel().apply {
            addView(motion)
            addView(shake)
            addView(button("흔들기 효과 미리 보기") { burstPreview(); Render.shake(this@MainActivity) }, lp(top = 8f))
        }, lp(top = 14f))

        col.addView(button("지금 새로 받기") { refresh() }, lp(top = 14f))
        status = text("", 12.5f, R.color.muted).apply { setPadding(dp(4f), dp(10f), 0, 0) }
        col.addView(status)

        if (Store.edition(this, Feed.BRIEFING) == null) refresh()
    }

    /** 미리보기 = 홈 위젯과 똑같은 그림(같은 RemoteViews를 앱 안에 펼친다). ◀ ▶·누르기도 위젯과 같이 동작한다. */
    private fun preview(f: Feed): View {
        val frame = FrameLayout(this).apply {
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(v: View, o: Outline) = o.setRoundRect(0, 0, v.width, v.height, resources.getDimension(R.dimen.widget_radius))
            }
            clipToOutline = true
        }
        holders[f] = frame
        return frame
    }

    private fun drawCard(f: Feed) {
        val frame = holders[f] ?: return
        frame.removeAllViews()
        val wDp = ((resources.displayMetrics.widthPixels / resources.displayMetrics.density) - 40).toInt()
        val v = Render.root(this, f, Geom(wDp, 196), preview = true).apply(this, frame)
        frame.addView(v, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        shown[f] = Store.index(this, f)
    }

    /** 한 번 재생 효과를 처음부터 다시 틀고, 앞서 걸어 둔 «치우기»는 지운 뒤 hideMs 뒤에 치운다(연달아 눌러도 끊기지 않게). */
    private fun replay(v: View, hideMs: Long) {
        (v.getTag(R.id.tap) as? Runnable)?.let { v.removeCallbacks(it) }
        v.visibility = View.GONE; v.visibility = View.VISIBLE
        val hide = Runnable { v.visibility = View.GONE }
        v.setTag(R.id.tap, hide); v.postDelayed(hide, hideMs)
    }

    /** 앱 안 미리보기에서도 흔들기 장면을 한 번 재생한다(홈 위젯과 같은 그림). */
    private fun burstPreview() {
        for ((f, frame) in holders) {
            val v = frame.findViewById<android.widget.ProgressBar>(Render.burstId(f)) ?: continue
            Render.hueRes(this, f)?.let { v.indeterminateTintList = getColorStateList(it) }
            replay(v, 3000)
        }
    }

    /** 위젯·알림·미리보기 어디서 넘겨도 미리보기는 같은 움직임(겹쳐 흐름)으로 따라간다. */
    private fun turn(f: Feed) {
        val frame = holders[f] ?: return drawCard(f)
        val flip = frame.findViewById<ViewFlipper>(R.id.flipper) ?: return drawCard(f)
        val back = frame.findViewById<ViewFlipper>(R.id.flipper_back)
        val i = Store.index(this, f)
        val n = flip.childCount
        val prev = shown[f] ?: flip.displayedChild
        if (i < n && prev != i) {
            // 방향: 한 칸 앞(끝에서 처음으로 도는 경우 포함)이면 다음, 아니면 이전
            val dir = if (n > 0 && i == (prev + 1) % n) 1 else -1
            flip.alpha = if (dir > 0) 1f else 0f
            back?.alpha = if (dir > 0) 0f else 1f
            flip.displayedChild = i; back?.displayedChild = i
            // 늘 도는 장면은 그대로 이어 가며 색만 바꾸고, 그 방향의 넘김 효과를 한 번 재생한다(홈 위젯과 같은 그림)
            Render.hueRes(this, f)?.let { frame.findViewById<android.widget.ProgressBar>(Render.sceneId(f))?.indeterminateTintList = getColorStateList(it) }
            if (motionOn) frame.findViewById<View>(Render.turnId(f, dir))?.let { replay(it, 1700) }
        }
        shown[f] = i
    }

    /* 미리보기 ◀ ▶, 위젯·알림 단추, 새 판 도착 — 저장값이 바뀌면 화면도 따라간다. */
    private val onPref = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        runOnUiThread {
            when {
                key?.startsWith("ix_") == true -> Feed.entries.firstOrNull { "ix_" + it.key == key }?.let { turn(it) }
                key?.startsWith("ed_") == true -> { shown.clear(); sync() }
                else -> sync()
            }
        }
    }

    private var resumed = false

    override fun onResume() {
        super.onResume(); resumed = true
        // 흔들기 서비스는 앱이 앞에 있을 때만 시작할 수 있다. 화면을 다 그린 뒤(메인 스레드가 한가할 때) 시작한다.
        window.decorView.postDelayed({ if (resumed) ShakeService.sync(this) }, 800)
        Store.sp(this).registerOnSharedPreferenceChangeListener(onPref)
        shown.clear(); sync()
    }
    override fun onPause() {
        resumed = false
        Store.sp(this).unregisterOnSharedPreferenceChangeListener(onPref)
        super.onPause()
    }

    private fun sync() {
        Feed.entries.forEach { if (shown[it] == null) drawCard(it) }
        notifySwitch.isChecked = notifyOn && Notifier.allowed(this)
        feedBtn.text = "알림에 먼저 띄울 지면 · " + (if (notifyFeed == Feed.BRIEFING) "브리핑" else "이머징")
        feedBtn.visibility = if (notifySwitch.isChecked) View.VISIBLE else View.GONE
        val parts = Feed.entries.mapNotNull { f ->
            val e = Store.edition(this, f) ?: return@mapNotNull null
            "${e.head} · ${e.cards.size}장 · 확인 " + DateFormat.format("M.d HH:mm", Store.fetchedAt(this, f))
        }
        status.text = if (parts.isEmpty()) "아직 받은 판이 없습니다." else parts.joinToString("\n") + "\n세 시간마다 새 판을 확인합니다."
    }

    private fun setNotify(on: Boolean) {
        if (on && !Notifier.allowed(this) && Build.VERSION.SDK_INT >= 33) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
            return
        }
        notifyOn = on; notifyHidden = ""
        Notifier.show(this); sync()
    }

    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) {
        val ok = Notifier.allowed(this)
        notifyOn = ok
        if (!ok) Toast.makeText(this, "알림 권한이 꺼져 있어 띄울 수 없습니다. «알림 설정 열기»에서 켜 주세요.", Toast.LENGTH_LONG).show()
        Notifier.show(this); sync()
    }

    private fun pin(f: Feed) {
        val m = getSystemService(AppWidgetManager::class.java)
        if (m.isRequestPinAppWidgetSupported) m.requestPinAppWidget(ComponentName(this, Render.provider(f)), null, null)
        else Toast.makeText(this, "홈 화면 빈 곳을 길게 누르고 «위젯» › «자료실 위젯»에서 고르세요.", Toast.LENGTH_LONG).show()
    }

    private fun refresh() {
        status.text = "받는 중…"
        Thread {
            val ok = Fetcher.refreshAll(this)
            runOnUiThread {
                Render.all(this); shown.clear(); sync()
                if (!ok) Toast.makeText(this, "일부를 받지 못했습니다. 인터넷 연결을 확인해 주세요.", Toast.LENGTH_SHORT).show()
            }
        }.start()
    }

    private fun text(s: String, size: Float, c: Int, bold: Boolean = false, cond: Boolean = false) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color(c))
        setLineSpacing(0f, 1.2f)
        typeface = when {
            cond -> Typeface.create("sans-serif-condensed", Typeface.BOLD)
            bold -> Typeface.DEFAULT_BOLD
            else -> Typeface.DEFAULT
        }
    }

    private fun panel() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(18f), dp(14f), dp(18f), dp(18f))
        background = GradientDrawable().apply { cornerRadius = dp(22f).toFloat(); setColor(color(R.color.app_card)); setStroke(dp(1f), color(R.color.app_line)) }
    }

    private fun button(s: String, on: () -> Unit) = Button(this).apply {
        text = s; isAllCaps = false; textSize = 15f
        setTextColor(color(R.color.ink))
        minHeight = dp(50f); gravity = Gravity.CENTER
        stateListAnimator = null
        background = GradientDrawable().apply { cornerRadius = dp(25f).toFloat(); setColor(color(R.color.app_card)); setStroke(dp(1f), color(R.color.app_line)) }
        setOnClickListener { on() }
    }

    private fun lp(top: Float) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }
}
