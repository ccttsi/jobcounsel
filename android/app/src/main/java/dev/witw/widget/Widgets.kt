package dev.witw.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.TextPaint
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import dev.witw.widget.Store.motionOn

abstract class CardWidget(private val feed: Feed) : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        offMain { Render.full(c, feed) }
        RefreshJob.schedule(c)
        if (Store.edition(c, feed) == null) RefreshJob.now(c)
    }
    override fun onEnabled(c: Context) { RefreshJob.schedule(c); RefreshJob.now(c) }
    /** 크기를 바꾸면 줄바꿈·요약 줄 수를 다시 잰다. */
    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) = offMain { Render.full(c, feed) }

    /** 카드 그림·줄바꿈 재기는 메인 스레드 밖에서 — 런처·흔들기 서비스가 기다리지 않게. */
    private fun offMain(work: () -> Unit) {
        val p = goAsync()
        Thread { try { work() } finally { p.finish() } }.start()
    }
}

class BriefingWidget : CardWidget(Feed.BRIEFING)
class EmergingWidget : CardWidget(Feed.EMERGING)
class OutlookWidget : CardWidget(Feed.OUTLOOK)

/** 위젯 카드를 누르면 잠깐 거쳐 브라우저로 자료실의 «지금 보이는 카드»를 연다(화면 없음). */
class OpenActivity : android.app.Activity() {
    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        val f = Feed.of(intent?.getStringExtra("feed"))
        val e = Store.edition(this, f)
        val link = e?.cards?.getOrNull(Store.index(this, f).coerceIn(0, maxOf(0, e.cards.size - 1)))?.link ?: f.page
        val u = Uri.parse(link)
        if (u.scheme == "https" && u.host == "witw.pages.dev")
            try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (e: Exception) {}
        finish()
    }
}

/** 위젯 한 개의 크기(dp). 휴대폰 세로 기준: 너비는 MIN_WIDTH, 높이는 MAX_HEIGHT. */
data class Geom(val wDp: Int, val hDp: Int)

object Render {
    fun provider(f: Feed): Class<out CardWidget> = when (f) {
        Feed.BRIEFING -> BriefingWidget::class.java
        Feed.EMERGING -> EmergingWidget::class.java
        Feed.OUTLOOK -> OutlookWidget::class.java
    }
    private fun ids(c: Context, f: Feed) = AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, provider(f)))
    private fun index(c: Context, f: Feed): Int {
        val n = Store.edition(c, f)?.cards?.size ?: 0
        return if (n == 0) 0 else Store.index(c, f).coerceIn(0, n - 1)
    }

    /** 새 판이 왔거나 처음 놓였을 때: 위젯을 통째로 다시 그리고 알림도 맞춘다. */
    fun all(c: Context) { Feed.entries.forEach { full(c, it) }; Notifier.show(c) }

    fun full(c: Context, f: Feed) {
        val m = AppWidgetManager.getInstance(c)
        for (id in ids(c, f)) m.updateAppWidget(id, root(c, f, geom(m.getAppWidgetOptions(id))))
    }

    /**
     * 위젯 실제 크기. 12+는 런처가 알려 주는 크기 목록(OPTION_APPWIDGET_SIZES)에서 세로 모드(가장 높은 것)를 쓰고,
     * 그 아래는 너비 MAX_WIDTH·높이 MAX_HEIGHT를 쓴다(MIN 값은 실제보다 좁게 나오는 런처가 있다).
     */
    @Suppress("DEPRECATION")
    fun geom(o: Bundle): Geom {
        if (Build.VERSION.SDK_INT >= 31) {
            val sizes = o.getParcelableArrayList<android.util.SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
            sizes?.maxByOrNull { it.height }?.let { if (it.width > 0 && it.height > 0) return Geom(it.width.toInt(), it.height.toInt()) }
        }
        val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0).takeIf { it > 0 }
            ?: o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0).takeIf { it > 0 } ?: 320
        val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0).takeIf { it > 0 } ?: 180
        return Geom(w, h)
    }

    /* ───────── 장면: 늘 도는 장면(바탕) · 넘김 효과 · 흔들기 효과 ───────── */

    /** 늘 도는 장면: 브리핑 = 어항, 이머징 = 궤도 관측, 전망 = 나침반(아홉 동인 눈금). */
    fun sceneId(f: Feed) = when (f) { Feed.BRIEFING -> R.id.aura; Feed.EMERGING -> R.id.orbit; Feed.OUTLOOK -> R.id.compass }
    /** 넘김 효과: dir > 0 다음(▶), dir < 0 이전(◀) — 방향이 거울로 바뀐다. */
    fun turnId(f: Feed, dir: Int) = when (f) {
        Feed.BRIEFING -> if (dir >= 0) R.id.turn_br_n else R.id.turn_br_p
        Feed.EMERGING -> if (dir >= 0) R.id.turn_em_n else R.id.turn_em_p
        Feed.OUTLOOK -> if (dir >= 0) R.id.turn_ol_n else R.id.turn_ol_p
    }
    fun burstId(f: Feed) = when (f) { Feed.BRIEFING -> R.id.burst_br; Feed.EMERGING -> R.id.burst_em; Feed.OUTLOOK -> R.id.burst_ol }
    /** 위젯 단추의 요청 번호 묶음(지면마다 겹치지 않게). */
    fun base(f: Feed) = when (f) { Feed.BRIEFING -> 100; Feed.EMERGING -> 200; Feed.OUTLOOK -> 500 }

    /** 지금 보이는 카드의 갈래 색(자원 id). */
    fun hueRes(c: Context, f: Feed): Int? {
        val i = index(c, f)
        val card = Store.edition(c, f)?.cards?.getOrNull(i) ?: return null
        return HUE[hueOf(f, i, card.cat)]
    }

    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private val tokens = HashMap<String, Any>()

    /**
     * 한 번 재생하는 효과를 띄운다: GONE→VISIBLE로 되켜서 처음부터 재생하고(연달아 눌러도 깔끔하게 다시 시작),
     * 장면 안에서 다 옅어진 뒤(hideMs) 치운다. 앞서 걸어 둔 «치우기»는 지워서 새 효과를 중간에 끊지 않는다.
     */
    private fun play(c: Context, f: Feed, id: Int, hideMs: Long) {
        val ids = ids(c, f)
        if (ids.isEmpty()) return
        val m = AppWidgetManager.getInstance(c)
        val on = RemoteViews(c.packageName, R.layout.widget_root)
        on.setViewVisibility(id, View.GONE)
        if (Build.VERSION.SDK_INT >= 31) hueRes(c, f)?.let { on.setColorStateList(id, "setIndeterminateTintList", it) }
        on.setViewVisibility(id, View.VISIBLE)
        m.partiallyUpdateAppWidget(ids, on)
        val key = "${f.key}:$id"
        val token = Any()
        synchronized(tokens) { tokens[key]?.let { main.removeCallbacksAndMessages(it) }; tokens[key] = token }
        main.postDelayed({
            val off = RemoteViews(c.packageName, R.layout.widget_root)
            off.setViewVisibility(id, View.GONE)
            m.partiallyUpdateAppWidget(ids, off)
        }, token, hideMs)
    }

    /**
     * 한 장 넘기기: 보이는 장만 바꿔 두 장이 겹쳐 흐르게 한다.
     * 늘 도는 장면은 다시 시작하지 않고 색만 새 카드 색으로 바꾼다(이어서 흐른다). 넘김 효과를 한 번 재생하고, 알림도 같은 장으로 맞춘다.
     */
    fun move(c: Context, f: Feed, dir: Int = 1) {
        val ids = ids(c, f)
        if (ids.isNotEmpty()) {
            val v = RemoteViews(c.packageName, R.layout.widget_root)
            // 누른 방향의 카드 묶음만 보이게 하고, 두 묶음 모두 같은 장으로 맞춘다(보이는 쪽만 그 방향으로 밀려 들어온다)
            v.setFloat(R.id.flipper, "setAlpha", if (dir >= 0) 1f else 0f)
            v.setFloat(R.id.flipper_back, "setAlpha", if (dir >= 0) 0f else 1f)
            v.setDisplayedChild(R.id.flipper, index(c, f))
            v.setDisplayedChild(R.id.flipper_back, index(c, f))
            if (Build.VERSION.SDK_INT >= 31) hueRes(c, f)?.let { v.setColorStateList(sceneId(f), "setIndeterminateTintList", it) }
            AppWidgetManager.getInstance(c).partiallyUpdateAppWidget(ids, v)
            if (c.motionOn) play(c, f, turnId(f, dir), 2000)
        }
        Notifier.show(c)
    }

    /** 흔들기: 지금 보이는 카드 색으로 효과 장면을 한 번 재생한다(끝 0.6초는 장면 안에서 옅어짐). 카드는 넘기지 않는다. */
    fun shake(c: Context) {
        for (f in Feed.entries) play(c, f, burstId(f), 3000)
    }

    fun action(c: Context, act: String, f: Feed, code: Int): PendingIntent {
        val i = Intent(c, ActionReceiver::class.java).setAction(act).putExtra("feed", f.key)
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun openUrl(c: Context, url: String, code: Int): PendingIntent {
        val i = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** 위젯 전체. 카드는 모두 ViewFlipper 자식으로 미리 넣는다. 앱 미리보기도 이 함수를 그대로 쓴다. */
    fun root(c: Context, f: Feed, g: Geom, preview: Boolean = false): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_root)
        val base = base(f)
        val ed = Store.edition(c, f)
        val cards = ed?.cards ?: emptyList()
        val date = ed?.date?.split("-")?.takeIf { it.size == 3 }?.let { "${it[1].toInt()}.${it[2].toInt()}" } ?: ""
        v.removeAllViews(R.id.flipper)
        v.removeAllViews(R.id.flipper_back)
        // 같은 카드 묶음을 두 벌(다음·이전 방향) — 카드 그림은 한 번만 만들어 두 묶음이 함께 쓴다(그래프 비트맵도 한 장)
        cards.forEachIndexed { i, card ->
            val one = item(c, f, i, cards.size, card, g, date)
            v.addView(R.id.flipper, one); v.addView(R.id.flipper_back, one)
        }
        val has = cards.isNotEmpty()
        v.setViewVisibility(R.id.empty, if (has) View.GONE else View.VISIBLE)
        v.setViewVisibility(R.id.nav, if (has) View.VISIBLE else View.GONE)
        v.setOnClickPendingIntent(R.id.empty, action(c, ActionReceiver.REFRESH, f, base + 3))
        val open = Intent(c, OpenActivity::class.java).putExtra("feed", f.key).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        v.setOnClickPendingIntent(R.id.tap, PendingIntent.getActivity(c, base + 4, open,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        v.setOnClickPendingIntent(R.id.prev, action(c, ActionReceiver.PREV, f, base + 1))
        v.setOnClickPendingIntent(R.id.next, action(c, ActionReceiver.NEXT, f, base + 2))
        if (has) { v.setDisplayedChild(R.id.flipper, index(c, f)); v.setDisplayedChild(R.id.flipper_back, index(c, f)) }
        v.setFloat(R.id.flipper, "setAlpha", 1f); v.setFloat(R.id.flipper_back, "setAlpha", 0f)
        // 늘 도는 장면(바탕): 브리핑은 어항, 이머징은 궤도 관측, 전망은 나침반. 지금 카드 색으로 물든다. 움직임을 끄면 GONE이라 그리기도 멈춘다.
        for (o in Feed.entries) if (o != f) v.setViewVisibility(sceneId(o), View.GONE)
        v.setViewVisibility(sceneId(f), if (has && c.motionOn) View.VISIBLE else View.GONE)
        if (Build.VERSION.SDK_INT >= 31) hueRes(c, f)?.let { v.setColorStateList(sceneId(f), "setIndeterminateTintList", it) }
        return v
    }

    /* ───────── 색 장면: 갈래마다 다른 빛 ───────── */

    private val GLOW = intArrayOf(R.drawable.glow_0, R.drawable.glow_1, R.drawable.glow_2, R.drawable.glow_3, R.drawable.glow_4, R.drawable.glow_5)
    private val HUE = intArrayOf(R.color.hue_0, R.color.hue_1, R.color.hue_2, R.color.hue_3, R.color.hue_4, R.color.hue_5)
    /** 전망 동인(01~09) → 갈래 색. 이웃한 동인끼리 색이 겹치지 않게 돌려 쓴다. */
    private val OUTLOOK_HUE = intArrayOf(5, 0, 1, 4, 3, 2, 4, 1, 5, 0)
    private val FIXED = mapOf("국내 고용지표" to 0, "국내 고용행정" to 1, "AI·직무" to 2, "채용시장" to 3, "해외 노동시장" to 4)

    fun hueOf(f: Feed, i: Int, cat: String): Int = when {
        i == 0 -> when (f) { Feed.BRIEFING -> 0; Feed.EMERGING -> 2; Feed.OUTLOOK -> 5 }   // 표지 장은 지면 색
        f == Feed.OUTLOOK -> OUTLOOK_HUE.getOrElse(cat.take(2).toIntOrNull() ?: 0) { Math.floorMod(cat.hashCode(), 6) }
        FIXED.containsKey(cat) -> FIXED.getValue(cat)
        else -> Math.floorMod(cat.hashCode(), 6)
    }

    private fun RemoteViews.tint(c: Context, id: Int, method: String, res: Int) {
        // 31+는 자원 id를 넘겨 런처가 낮/밤에 맞춰 고르게 한다(테마를 바꿔도 바로 따라감)
        if (Build.VERSION.SDK_INT >= 31) setColorStateList(id, method, res)
        else if (method == "setTextColor") setTextColor(id, c.getColor(res))
    }

    /* ───────── 글자: 띄어쓰기 단위 줄바꿈 ───────── */

    private val NUM = Regex("^(\\D*?)([-+−]?\\d[\\d.,]*)(.*)$")

    /** «23.2만명» → 큰 글자 «23.2» + 작은 글자 «만명». «약 150명» → «150» + «명» (앞말 «약»은 작은 글자 끝에). */
    fun splitNum(s: String): Pair<String, String> {
        val m = NUM.matchEntire(s.trim()) ?: return "" to s.trim()
        val (pre, num, rest) = m.destructured
        val unit = rest.trim() + if (pre.isNotBlank()) " ${pre.trim()}" else ""
        return num to unit.trim()
    }

    private val MEDIUM: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)

    /** 줄바꿈을 재는 붓. 위젯 글자와 같은 글꼴이어야 한다(부제·요약은 중간 굵기). */
    private fun paint(c: Context, sp: Float, bold: Boolean, medium: Boolean = false) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, c.resources.displayMetrics)
        typeface = when { bold -> Typeface.DEFAULT_BOLD; medium -> MEDIUM; else -> Typeface.DEFAULT }
    }

    /**
     * 너비(px)에 맞춰 띄어쓰기에서만 줄을 바꾸고, 줄 수를 넘으면 마지막 줄 끝을 «…»로 접는다.
     * 런처 글꼴과 미세한 차이를 감안해 너비의 95%만 쓴다. 줄 바꿈(\n)은 그대로 존중한다.
     */
    fun wrap(text: String, p: TextPaint, widthPx: Float, maxLines: Int): Pair<String, Int> {
        if (maxLines <= 0 || text.isBlank()) return "" to 0
        val w = widthPx * 0.97f
        // 1) 전부 줄로 편다(띄어쓰기에서만 바꿈, 한 줄보다 긴 낱말만 글자 단위로 자름)
        val all = mutableListOf<String>()
        for (para in text.trim().split('\n')) {
            var cur = ""
            for (word in para.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }) {
                val cand = if (cur.isEmpty()) word else "$cur $word"
                if (p.measureText(cand) <= w) { cur = cand; continue }
                if (cur.isNotEmpty()) all += cur
                cur = word
                while (p.measureText(cur) > w && cur.length > 2) {
                    var k = cur.length - 1
                    while (k > 1 && p.measureText(cur, 0, k) > w) k--
                    all += cur.substring(0, k); cur = cur.substring(k)
                }
            }
            if (cur.isNotEmpty()) all += cur
        }
        if (all.size <= maxLines) return all.joinToString("\n") to all.size
        // 2) 넘치면 maxLines 줄만 두고 마지막 줄 끝을 낱말 단위로 줄여 «…»를 붙인다
        val out = all.subList(0, maxLines).toMutableList()
        var last = out.last()
        while (last.isNotEmpty() && p.measureText("$last…") > w) {
            val sp = last.lastIndexOf(' ')
            last = if (sp > 0) last.substring(0, sp) else last.dropLast(1)
        }
        out[out.size - 1] = last.trimEnd(' ', ',', '·', '—', '-') + "…"
        return out.joinToString("\n") to out.size
    }

    /* ───────── 미니 막대그래프 ───────── */

    /** 사이트 도표 값으로 막대를 그린다. 알파만 쓰는 비트맵(가볍다)에 그리고, 색은 런처가 갈래 색으로 입힌다. */
    fun chart(c: Context, bars: List<Double>, dim: List<Boolean>): Bitmap? {
        if (bars.size < 2) return null
        val dm = c.resources.displayMetrics
        val w = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 104f, dm).toInt().coerceAtMost(330)
        val h = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 42f, dm).toInt().coerceAtMost(134)
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ALPHA_8)
        val cv = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        val max = bars.max().takeIf { it > 0 } ?: return null
        val n = bars.size
        val slot = w.toFloat() / n
        val bw = slot * (if (n <= 3) 0.46f else 0.62f)
        val r = minOf(bw / 2f, h * 0.08f)
        val top = bars.indices.filter { !dim.getOrElse(it) { false } }.maxByOrNull { bars[it] }
        p.alpha = 46; cv.drawRect(0f, h - 1.5f, w.toFloat(), h.toFloat(), p)   // 바닥선
        for (i in 0 until n) {
            val bh = (h - 3f) * (bars[i] / max).toFloat().coerceIn(0.07f, 1f)
            p.alpha = when { dim.getOrElse(i) { false } -> 70; i == top -> 255; else -> 140 }
            val x = i * slot + (slot - bw) / 2f
            cv.drawRoundRect(RectF(x, h - 3f - bh, x + bw, h - 3f), r, r, p)
        }
        return bmp
    }

    /* ───────── 카드 한 장 ───────── */

    fun item(c: Context, f: Feed, i: Int, n: Int, card: Card, g: Geom, date: String = ""): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget_item)
        val hue = hueOf(f, i, card.cat)
        v.setInt(R.id.item, "setBackgroundResource", GLOW[hue])
        v.tint(c, R.id.dot, "setTextColor", HUE[hue])
        v.tint(c, R.id.unit, "setTextColor", HUE[hue])
        v.setTextViewText(R.id.label, f.tag)
        v.setTextViewText(R.id.cat, card.cat)
        v.setTextViewText(R.id.folio, "%02d / %02d".format(i + 1, n))
        v.setTextViewText(R.id.date, date)
        v.setTextViewText(R.id.mark, "%02d".format(i + 1))

        val dm = c.resources.displayMetrics
        val px = { dp: Float -> TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, dm) }
        val contentW = px((g.wDp - 36).toFloat())

        // 숫자 줄 + 미니 그래프
        val (big, unit) = splitNum(card.num)
        val bmp = chart(c, card.bars, card.dim)
        val hasNum = big.isNotBlank()
        v.setViewVisibility(R.id.numrow, if (hasNum || bmp != null) View.VISIBLE else View.GONE)
        v.setTextViewText(R.id.num, big)
        v.setViewVisibility(R.id.num, if (hasNum) View.VISIBLE else View.GONE)
        // 숫자 옆 두 줄: 단위(갈래 색) / 설명(옅게). 숫자가 없으면 설명만 한 줄.
        v.setTextViewText(R.id.unit, if (hasNum) unit else "")
        v.setViewVisibility(R.id.unit, if (hasNum && unit.isNotBlank()) View.VISIBLE else View.GONE)
        // 설명은 통째로 들어갈 때만 둔다(«참여 청…»처럼 잘린 꼬리는 남기지 않는다 — 부제에 같은 말이 있다).
        val subPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 11.5f, dm)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }
        val label = card.numLabel.trim()
        val numPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 46f, dm)
            typeface = Typeface.create("sans-serif-condensed", Typeface.BOLD)
        }
        // 숫자 옆 칸의 실제 폭 = 본문 폭 − 그래프(104+8) − 숫자 − 왼쪽 여백 8 − 여유 4
        val room = contentW - (if (bmp != null) px(112f) else 0f) - (if (hasNum) numPaint.measureText(big) else 0f) - px(12f)
        val fits = label.isNotEmpty() && subPaint.measureText(label) <= room
        v.setTextViewText(R.id.unitsub, if (fits) label else "")
        v.setViewVisibility(R.id.unitsub, if (fits) View.VISIBLE else View.GONE)
        if (bmp != null) {
            v.setImageViewBitmap(R.id.chart, bmp)
            if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.chart, "setImageTintList", HUE[hue])
            else v.setInt(R.id.chart, "setColorFilter", c.getColor(HUE[hue]))
            v.setViewVisibility(R.id.chart, View.VISIBLE)
        } else v.setViewVisibility(R.id.chart, View.GONE)

        // 제목(최대 2줄) · 부제(1줄) · 요약(남는 높이만큼)
        val (title, tl) = wrap(card.title, paint(c, 16f, true), contentW, 2)
        v.setTextViewText(R.id.title, title)
        val subText = card.sub.ifBlank { if (i == 0) "" else card.text.lineSequence().firstOrNull() ?: "" }
        val (sub, sl) = wrap(subText, paint(c, 12.5f, false, medium = true), contentW, 1)
        v.setTextViewText(R.id.sub, sub)
        v.setViewVisibility(R.id.sub, if (sl > 0) View.VISIBLE else View.GONE)
        // 고정 칸 높이를 실제 글꼴 높이로 잰다(dp). 남는 높이를 요약 한 줄 높이로 나눠 줄 수를 정한다.
        val lh = { sp: Float, bold: Boolean, mult: Float -> paint(c, sp, bold).fontMetrics.let { (it.descent - it.ascent) * mult } / dm.density }
        val fixed = 15f + lh(13f, true, 1f) +
            (if (hasNum || bmp != null) 4f + maxOf(lh(46f, true, 1f) * 0.86f, 46f) else 0f) +
            6f + tl * lh(16f, true, 1.12f) + (if (sl > 0) 3f + lh(12.5f, false, 1f) else 0f) +
            9f + 48f + 8f
        val lines = ((g.hDp - fixed) / lh(13.5f, false, 1.3f)).toInt().coerceIn(0, 14)
        val bodyText = if (card.sub.isBlank() && i != 0) card.text.lines().drop(1).joinToString("\n") else card.text
        val (body, bl) = wrap(bodyText, paint(c, 13.5f, false, medium = true), contentW, lines)
        v.setTextViewText(R.id.body, body)
        v.setViewVisibility(R.id.body, if (bl > 0) View.VISIBLE else View.INVISIBLE)

        val p = if (n <= 1) 100 else ((i + 1) * 100) / n
        v.setProgressBar(R.id.prog, 100, p, false)
        if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.prog, "setProgressTintList", HUE[hue])
        return v
    }
}
