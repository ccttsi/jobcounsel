package dev.witw.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import dev.witw.widget.Store.failedAt

/**
 * 자료실의 세 지면. 데이터 주소는 사이트가 이미 공개하는 data 폴더의 json — 읽기만 한다.
 * title = 앱·위젯 목록 이름, tag = 카드 왼쪽 위 영문 이름표.
 */
enum class Feed(val key: String, val label: String, val title: String, val tag: String, val page: String, val json: String) {
    BRIEFING("briefing", "브리핑", "오늘 브리핑", "BRIEFING", "https://witw.pages.dev/briefing/", "https://witw.pages.dev/briefing/data/briefing.json"),
    EMERGING("emerging", "이머징", "이머징 인더스트리", "EMERGING", "https://witw.pages.dev/emerging/", "https://witw.pages.dev/emerging/data/emerging.json"),
    OUTLOOK("outlook", "아웃룩", "잡 아웃룩", "OUTLOOK", "https://witw.pages.dev/outlook/", "https://witw.pages.dev/outlook/data/outlook.json");

    /** 알림의 «다른 지면으로» 단추: 브리핑 → 이머징 → 전망 → 브리핑 차례로 돈다. */
    fun other() = entries[(ordinal + 1) % entries.size]

    companion object {
        fun of(key: String?) = entries.firstOrNull { it.key == key } ?: BRIEFING
    }
}

/** 위젯·알림이 보여 주는 한 장. 비어 있는 칸은 화면에서 통째로 숨긴다. */
data class Card(
    val cat: String,
    val title: String,
    val sub: String,
    val text: String,
    val num: String,
    val numLabel: String,
    val link: String,
    /** 미니 그래프 막대 값(사이트 도표의 값 그대로). 강조 계열은 bars 쪽, 나머지는 dim 쪽에 같은 자리로 둔다. */
    val bars: List<Double> = emptyList(),
    val dim: List<Boolean> = emptyList(),
) {
    fun toJson(): JSONObject {
        val o = JSONObject().put("c", cat).put("t", title).put("s", sub).put("x", text)
            .put("n", num).put("nl", numLabel).put("l", link)
        if (bars.isNotEmpty()) o.put("b", JSONArray(bars)).put("bd", JSONArray(dim))
        return o
    }

    companion object {
        fun from(o: JSONObject): Card {
            val b = o.optJSONArray("b"); val d = o.optJSONArray("bd")
            return Card(
                o.optString("c"), o.optString("t"), o.optString("s"), o.optString("x"),
                o.optString("n"), o.optString("nl"), o.optString("l"),
                b?.let { a -> (0 until a.length()).map { a.optDouble(it, 0.0) } } ?: emptyList(),
                d?.let { a -> (0 until a.length()).map { a.optBoolean(it, false) } } ?: emptyList(),
            )
        }

        /** 사이트 도표({labels, series:[{values, emphasis}]})를 막대 줄로 편다. 이름표마다 계열 순서대로. */
        fun barsOf(chart: JSONObject?): Pair<List<Double>, List<Boolean>> {
            val series = chart?.optJSONArray("series") ?: return emptyList<Double>() to emptyList()
            val n = chart.optJSONArray("labels")?.length() ?: 0
            if (n == 0 || series.length() == 0 || series.length() > 3) return emptyList<Double>() to emptyList()
            val v = mutableListOf<Double>(); val dm = mutableListOf<Boolean>()
            for (i in 0 until n) for (k in 0 until series.length()) {
                val s = series.getJSONObject(k)
                val x = s.optJSONArray("values")?.optDouble(i, Double.NaN) ?: Double.NaN
                if (x.isNaN()) continue
                v += x; dm += (series.length() > 1 && !s.optBoolean("emphasis", false))
            }
            return if (v.size in 2..12 && v.all { it >= 0 }) v to dm else emptyList<Double>() to emptyList()
        }
    }
}

/** 오늘 판 하나만 보관한다. 새 판이 오면 덮어쓴다(지난 판을 쌓지 않는다). */
class Edition(val feed: Feed, val date: String, val head: String, val cards: List<Card>)

object Store {
    fun sp(c: Context) = c.getSharedPreferences("witw", Context.MODE_PRIVATE)

    fun edition(c: Context, f: Feed): Edition? {
        val raw = sp(c).getString("ed_" + f.key, null) ?: return null
        return try {
            val o = JSONObject(raw)
            val a = o.getJSONArray("cards")
            Edition(f, o.optString("date"), o.optString("head"), (0 until a.length()).map { Card.from(a.getJSONObject(it)) })
        } catch (e: Exception) { null }
    }

    /** 저장하고, 내용이 실제로 바뀌었으면 true. 같은 판이면 확인 시각만 고친다(위젯을 다시 그리지 않게). */
    fun save(c: Context, e: Edition): Boolean {
        val a = JSONArray(); e.cards.forEach { a.put(it.toJson()) }
        val o = JSONObject().put("date", e.date).put("head", e.head).put("cards", a).toString()
        val old = sp(c).getString("ed_" + e.feed.key, null)
        val prevDate = edition(c, e.feed)?.date
        sp(c).edit().apply {
            if (old != o) putString("ed_" + e.feed.key, o)
            if (prevDate != e.date) putInt("ix_" + e.feed.key, 0)   // 새 판은 표지부터
            putLong("at_" + e.feed.key, System.currentTimeMillis())
        }.apply()
        return old != o
    }

    fun touch(c: Context, f: Feed) = sp(c).edit().putLong("at_" + f.key, System.currentTimeMillis()).apply()
    private fun tagKey(f: Feed) = "etag_" + f.key
    fun etag(c: Context, f: Feed): String? = sp(c).getString(tagKey(f), null)
    fun setEtag(c: Context, f: Feed, v: String?) = sp(c).edit().putString(tagKey(f), v).apply()
    /** 마지막으로 받기에 실패한 시각(0이면 최근 성공). 앱 화면의 «연결 상태»에 쓴다. */
    var Context.failedAt: Long
        get() = sp(this).getLong("failed_at", 0)
        set(v) = sp(this).edit().putLong("failed_at", v).apply()

    fun index(c: Context, f: Feed): Int = sp(c).getInt("ix_" + f.key, 0)
    fun setIndex(c: Context, f: Feed, i: Int) = sp(c).edit().putInt("ix_" + f.key, i).apply()
    fun fetchedAt(c: Context, f: Feed): Long = sp(c).getLong("at_" + f.key, 0)

    var Context.notifyOn: Boolean
        get() = sp(this).getBoolean("notify", false)
        set(v) = sp(this).edit().putBoolean("notify", v).apply()
    var Context.notifyFeed: Feed
        get() = Feed.of(sp(this).getString("notify_feed", "briefing"))
        set(v) = sp(this).edit().putString("notify_feed", v.key).apply()
    /** 카드 바탕의 어항(물고기·공기방울·물빛)이 움직이는지(기본 켬). 끄면 완전히 멈춘 화면. */
    var Context.motionOn: Boolean
        get() = sp(this).getBoolean("motion", true)
        set(v) = sp(this).edit().putBoolean("motion", v).apply()
    /** 폰을 흔들면 위젯이 반응하는지(기본 끔 — 켜면 알림창에 작은 상시 알림이 생긴다). */
    var Context.shakeOn: Boolean
        get() = sp(this).getBoolean("shake", false)
        set(v) = sp(this).edit().putBoolean("shake", v).apply()
    var Context.notifyHidden: String
        get() = sp(this).getString("notify_hidden", "") ?: ""
        set(v) = sp(this).edit().putString("notify_hidden", v).apply()
}

object Fetcher {
    /** 결과: 새 본문(바뀜) 또는 null(서버가 «바뀐 것 없음» 304). 실패하면 예외. */
    private fun get(c: Context, f: Feed): String? {
        var last: Exception? = null
        for (attempt in 0..1) {                                     // 일시적인 끊김에 한 번 더(2초 뒤)
            try {
                val con = URL(f.json).openConnection() as HttpURLConnection
                con.connectTimeout = 12000; con.readTimeout = 20000
                con.useCaches = false
                con.setRequestProperty("Accept", "application/json")
                con.setRequestProperty("User-Agent", "WitwWidget/1.1 (Android)")
                Store.etag(c, f)?.let { con.setRequestProperty("If-None-Match", it) }
                try {
                    val code = con.responseCode
                    if (code == 304) return null
                    if (code !in 200..299) throw IllegalStateException("HTTP $code")
                    val body = con.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    Store.setEtag(c, f, con.getHeaderField("ETag"))
                    return body
                } finally { con.disconnect() }
            } catch (e: Exception) { last = e; if (attempt == 0) Thread.sleep(2000) }
        }
        throw last ?: IllegalStateException("fetch failed")
    }

    fun parse(f: Feed, body: String): Edition = when (f) {
        Feed.BRIEFING -> briefing(JSONObject(body))
        Feed.EMERGING -> emerging(JSONObject(body))
        Feed.OUTLOOK -> outlook(JSONObject(body))
    }

    private fun firstNum(a: JSONArray?): Pair<String, String> {
        val o = a?.optJSONObject(0) ?: return "" to ""
        val v = o.optString("value_text").ifBlank { o.optString("value") }
        return v to o.optString("label")
    }

    private fun shortDate(d: String, wd: String): String {
        val p = d.split("-")
        return if (p.size == 3) "${p[1].toInt()}.${p[2].toInt()}" + (if (wd.isNotBlank()) " $wd" else "") else d
    }

    fun briefing(d: JSONObject): Edition {
        val ed = d.optJSONObject("edition") ?: JSONObject()
        val date = ed.optString("date")
        val head = "브리핑 · " + shortDate(date, ed.optString("weekday"))
        val list = mutableListOf<Card>()
        val (hn, hl) = firstNum(d.optJSONArray("headline_metrics"))
        list += Card("오늘의 한 장", ed.optString("title"), ed.optString("subtitle"),
            d.optJSONArray("cards")?.let { a -> (0 until a.length()).joinToString("\n") { "· " + a.getJSONObject(it).optString("title") } } ?: "",
            hn, hl, Feed.BRIEFING.page)
        val a = d.optJSONArray("cards") ?: JSONArray()
        val cards = (0 until a.length()).map { a.getJSONObject(it) }.sortedBy { it.optInt("order", 99) }
        for (c in cards) {
            val (n, nl) = firstNum(c.optJSONArray("key_numbers"))
            list += Card(
                c.optString("category"), c.optString("title"), c.optString("kicker"),
                c.optJSONObject("three_step")?.optString("what") ?: "",
                n, nl, Feed.BRIEFING.page + "#" + c.optString("id"),
            ).let { k -> Card.barsOf(c.optJSONObject("chart_data")).let { (b, d) -> k.copy(bars = b, dim = d) } }
        }
        return Edition(Feed.BRIEFING, date, head, list)
    }

    fun emerging(d: JSONObject): Edition {
        val ed = d.optJSONObject("edition") ?: JSONObject()
        val date = ed.optString("date")
        val no = ed.optInt("no", 0)
        val head = "이머징" + (if (no > 0) " 제${no}호" else "") + " · " + shortDate(date, ed.optString("weekday"))
        val cats = HashMap<String, String>()
        d.optJSONArray("categories")?.let { a -> for (i in 0 until a.length()) a.getJSONObject(i).let { cats[it.optString("id")] = it.optString("name") } }
        val a = d.optJSONArray("items") ?: JSONArray()
        val items = (0 until a.length()).map { a.getJSONObject(it) }
            .filter { it.optString("date") == date }.sortedBy { it.optInt("order", 99) }
        val list = mutableListOf<Card>()
        list += Card("오늘의 신산업", ed.optString("title"), "",
            items.joinToString("\n") { "· " + it.optString("title") }, "", "", Feed.EMERGING.page)
        items.forEachIndexed { i, it ->
            val (n, nl) = firstNum(it.optJSONArray("key_numbers"))
            list += Card(
                cats[it.optString("cat")] ?: "", it.optString("title"), it.optString("subtitle"),
                it.optString("summary"), n, nl, Feed.EMERGING.page + "#i" + (i + 1),
            ).let { k -> Card.barsOf(it.optJSONObject("market")).let { (b, d) -> k.copy(bars = b, dim = d) } }
        }
        return Edition(Feed.EMERGING, date, head, list)
    }

    /**
     * 일자리 전망: 아홉 동인 가운데 그날 칼럼이 있는 것만(없는 동인은 카드도 없다).
     * 갈래 이름표는 «04 과학기술»처럼 동인 번호를 붙이고, 요약은 칼럼 리드 문단을 그대로 쓴다(«(해석)» 표시도 지우지 않는다).
     * 미니 그래프는 도표 값이 모두 0 이상일 때만(증감처럼 음수가 섞이면 막대 방향이 바뀌므로 그리지 않는다).
     */
    fun outlook(d: JSONObject): Edition {
        val ed = d.optJSONObject("edition") ?: JSONObject()
        val date = ed.optString("date")
        val no = ed.optInt("no", 0)
        val head = "아웃룩" + (if (no > 0) " 제${no}호" else "") + " · " + shortDate(date, ed.optString("weekday"))
        val drv = HashMap<String, String>()
        d.optJSONArray("drivers")?.let { a ->
            for (i in 0 until a.length()) a.getJSONObject(i).let { drv[it.optString("id")] = (it.optString("no") + " " + it.optString("name")).trim() }
        }
        val a = d.optJSONArray("items") ?: JSONArray()
        val items = (0 until a.length()).map { a.getJSONObject(it) }.sortedBy { it.optInt("order", 99) }
        val list = mutableListOf<Card>()
        val empty = ed.optJSONArray("empty_drivers")?.length() ?: 0
        list += Card("오늘의 전망", ed.optString("title"),
            if (items.isNotEmpty()) "아홉 동인 중 ${items.size}편" + (if (empty > 0) " · 소식 없는 동인 ${empty}" else "") else "",
            items.joinToString("\n") { "· " + it.optString("title") }, "", "", Feed.OUTLOOK.page)
        items.forEachIndexed { i, it ->
            val (n, nl) = firstNum(it.optJSONArray("key_numbers"))
            val body = it.optJSONArray("body")?.optString(0) ?: ""
            val fig = it.optJSONObject("figure")
            val vals = fig?.optJSONArray("values")?.let { v -> (0 until v.length()).map { k -> v.optDouble(k, Double.NaN) } } ?: emptyList()
            val bars = if (vals.size in 2..12 && vals.none { x -> x.isNaN() || x < 0 }) vals else emptyList()
            list += Card(
                drv[it.optString("driver")] ?: "", it.optString("title"), it.optString("subtitle"),
                body, n, nl, Feed.OUTLOOK.page + "#i" + (i + 1),
                bars, bars.map { false },
            )
        }
        return Edition(Feed.OUTLOOK, date, head, list)
    }

    /**
     * 세 지면을 받아 저장한다. 한쪽이 실패해도 다른 쪽은 저장하고, 실패한 쪽은 어제 판을 그대로 둔다.
     * 결과: (모두 성공했는지, 내용이 실제로 바뀐 지면들).
     */
    fun refreshAll(c: Context): Pair<Boolean, List<Feed>> {
        var ok = true
        val changed = mutableListOf<Feed>()
        for (f in Feed.entries) {
            try {
                val body = get(c, f)
                if (body == null) { Store.touch(c, f); continue }   // 304: 바뀐 것 없음
                val e = parse(f, body)
                if (e.cards.size > 1) { if (Store.save(c, e)) changed += f } else ok = false
            } catch (e: Exception) { ok = false }
        }
        c.failedAt = if (ok) 0 else System.currentTimeMillis()
        return ok to changed
    }
}
