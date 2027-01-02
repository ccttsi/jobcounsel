/* Today’s Briefing(오늘의 브리핑) — briefing/data/briefing.json(스키마 v1.x, briefing/data/SCHEMA.md)을 읽기만 해서 그린다.
   수집·번역·외부 API 호출은 이 파일에 넣지 않는다(역할 분리). 모르는 필드는 무시한다(전방 호환). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var main = $('main');
  var BASE = 'data/';

  /* 날짜 구분자 통일(2026-12-30, 박뮤 QA #1192): 화면에 적히는 날짜는 모두 「YYYY.MM.DD」 점으로 적는다.
     원자료(briefing/data/**)는 손대지 않고 화면에 그릴 때만 바꾼다 — 예: 카드 본문·출처 「뉴시스(2026.12.29)」 ↔ 도표 각주 「뉴시스(2026-12-29)」.
     주소(href)에는 쓰지 않는다 — 원문 URL 안의 2026-12-02 같은 날짜까지 바꾸면 링크가 깨진다(escRaw). */
  function dateDots(s) {
    return String(s == null ? '' : s).replace(/(\d{4})[-.](\d{1,2})[-.](\d{1,2})(?!\d)/g, function (m, y, mo, d) {
      var mi = +mo, di = +d;
      return (mi < 1 || mi > 12 || di < 1 || di > 31) ? m : y + '.' + mo + '.' + d;
    });
  }
  function escRaw(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function esc(s) { return escRaw(dateDots(s)); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  /* 원자료의 소수 자릿수를 그대로 둔다(0.42를 0.4로 반올림하면 수치가 바뀐다). 천 단위만 쉼표. */
  function fmt(v) { if (v == null || isNaN(v)) return ''; return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 3 }); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  /* 2027-01-03: FACTS-ONLY·공공누리 2~4유형은 재가공 불가라 Track B다(validate_repo.py RESTRICTED_LICENSE_TYPES와 같은 짝).
     예전에는 FACTS-ONLY가 빠져 출처 탭에서 배지가 사라지고 레이더에서 A로 잘못 붙었다 — 트랙 필터의 건수와도 어긋난다. */
  var TRACK_OF = { 'KOGL-1': 'A', 'PUBLIC-DOMAIN': 'A', 'CC-BY-4.0': 'A', 'PRESS': 'B', 'KOGL-NONE': 'B', 'FACTS-ONLY': 'B', 'KOGL-2': 'B', 'KOGL-3': 'B', 'KOGL-4': 'B' };

  /* ---------- 배지·출처 ---------- */
  function trackBadge(t) {
    return t === 'B' ? '<span class="bd B" title="트랙 B: 본문을 옮기지 않고 사실·수치만 새로 씀">B · 사실·수치만</span>'
      : '<span class="bd A" title="트랙 A: 라이선스가 허락한 재가공">A · 재가공 허용</span>';
  }
  /* ---------- 17-2: 권역 배지(07:00 한국판 / 23:00 해외판)와 갱신 시각 ----------
     필드가 없으면 아무것도 그리지 않는다(전방 호환). 읽는 필드: 항목의 edition("kr-0700"|"global-2300", 둘이면 배열), updated_at, run_id,
     루트 runs[edition].status === "failed"·last_ok(선택). */
  var ED = { 'kr-0700': ['kr', '한국판 07:00', '한국판 07:00 발행'], 'global-2300': ['gl', '해외판 23:00', '해외판 23:00 발행'] };
  function eds(x) { return arr(Array.isArray(x && x.edition) ? x.edition : (x && typeof x.edition === 'string' ? [x.edition] : [])).filter(function (e) { return ED[e]; }); }
  /* 갱신 시각은 «오늘(KST)» 기준 — 같은 날이면 「오늘 08:04」, 날짜가 다르면 「12.31 08:04」로 날짜를 함께 적는다.
     2027-01-01 01:02 박뮤 QA(#1224): 지면 날짜(12-31)를 기준으로 「오늘 23:00」이라 적어, 자정을 넘긴 01-01에 오늘 밤 23:00처럼 미래 시각으로 읽혔다.
     지금 날짜와 견주므로 자정 뒤·달력에서 연 지난 호에서도 날짜가 붙어 오독이 없다(2026-12-27 QA #1162의 상대 표기는 유지). */
  function ymd(t) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); return m ? [m[1], m[2], m[3]] : null; }
  function dayGap(at, date) { var a = ymd(at), b = ymd(date); return a && b ? Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 86400000) : null; }
  function relDay(at) { var a = ymd(at); if (!a) return ''; return dayGap(at, todayKst()) === 0 ? '오늘' : a[1] + '.' + a[2]; }
  function kst(t) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(String(t || '')); if (!m) return '';
    /* 같은 날이어도 갱신 시각이 지금(KST)보다 뒤면(시계·자료 어긋남) 날짜를 붙인다 — 「오늘 23:00」이 미래처럼 보이지 않게 */
    var now = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16);
    var same = dayGap(t, todayKst()) === 0 && String(t).slice(0, 16) <= now;
    return (same ? '오늘 ' : m[2] + '.' + m[3] + ' ') + m[4];
  }
  function edBadges(x) { return eds(x).map(function (e) { return '<span class="bd ed ' + ED[e][0] + '">' + ED[e][1] + '</span>'; }).join(''); }
  function edStamp(x) {
    var e = eds(x); if (!e.length || !x.updated_at) return '';
    return '<span class="eds num">' + e.map(function (k) { return ED[k][2]; }).join(' · ') + ' · ' + esc(kst(x.updated_at)) + ' 갱신</span>';
  }
  function edBand(d) {
    var last = {}, seen = false;
    arr(d.cards).concat(arr(d.headline_metrics), arr((d.radar || {}).rows)).forEach(function (x) {
      var e = eds(x); if (!e.length) return; seen = true;
      if (e.length === 1 && x.updated_at && (!last[e[0]] || x.updated_at > last[e[0]])) last[e[0]] = x.updated_at;   // 두 권역에 걸친 항목의 시각은 어느 권역 것인지 알 수 없어 띠 계산에서 뺀다
    });
    var runs = d.runs || {};
    Object.keys(runs).forEach(function (e) { if (ED[e]) seen = true; });
    if (!seen) return '';
    return '<span class="edband">' + Object.keys(ED).map(function (e) {
      var r = runs[e] || {}, failed = r.status === 'failed';
      var at = last[e] || r.updated_at, when = at ? kst(at) : '';
      /* 권역 하나 = 한 줄(.edr) — 휴대폰에서는 한국판·해외판이 위아래 두 줄로 같은 칸에 선다(2026-11-23 IMG_7862).
         2027-01-01 박뮤 QA(#1224): 배지의 07:00(발행 회차)과 실제 갱신 시각(08:04)이 다른 까닭을 한눈에 알 수 있게
         배지는 「한국판 07:00 발행」, 시각은 「갱신 12.31 08:04」로 적는다. 제목에는 「발행 기준 · 실제 갱신」임을 풀어 쓴다. */
      return '<span class="edr"' + (when ? ' title="' + ED[e][1] + ' 발행 기준 · 실제 갱신 ' + esc(when) + '"' : '') + '><span class="bd ed ' + ED[e][0] + '">' + ED[e][1] + ' 발행</span>' +
        (when ? '<span class="num edt">갱신 ' + esc(when) + '</span>' : '<span class="edt">아직 없음</span>') +
        (failed ? '<span class="bd chk">갱신 실패' + (r.last_ok ? '(직전 ' + esc(relDay(r.last_ok)) + ' 자)' : '') + '</span>' : '') + '</span>';
    }).join('<span class="sep" aria-hidden="true">·</span>') + '</span>';
  }
  /* 판본 경계 표시 — 좌측 색인에서 판본(한국판/해외판)이 바뀌는 자리(예: 08 → 09)에 얇은 선 한 줄(2026-12-26).
     판본이 하나로 정해진 카드(edition 문자열 하나)끼리만 따지고, 두 판본에 걸쳤거나 판본 정보가 없는 지난 호는
     건너뛴다. 모든 카드가 같은 판본이면 아무것도 그리지 않는다. 순서가 반대여도 같은 규칙이다.
     문구는 «판본 이름 + 오늘 기준 갱신 시각» — 예) 「해외판 · 12.31 23:00」, 같은 날이면 「한국판 · 오늘 07:29」. */
  function oneEd(x) { var e = eds(x); return e.length === 1 ? e[0] : ''; }
  function edSep(x, d, atStart) {
    var e = oneEd(x); if (!e) return '';
    var at = x.updated_at || (d && d.runs && d.runs[e] && d.runs[e].updated_at) || '';
    var stamp = at ? kst(at) : '';
    var parts = ED[e][1].split(' ');
    /* 문구는 «판본 이름 + 오늘 기준 갱신 시각」 — 예) 「여기부터 해외판 · 12.31 23:00 갱신」. 판본 이름에 이미 시각(07:00·23:00)이 있어 시각은 두 번 적지 않는다.
       2026-12-28 박뮤 QA: 두 칸 색인(칸 폭 144px)에서 한 줄 nowrap 이라 끝 「갱신」이 잘렸다 — 두 덩이(판본 / 시각·갱신)로 나눠
       좁은 두 칸에서는 CSS 가 두 줄로 앉히고, 넓은 한 줄 자리(휴대폰·한 칸 색인)에서는 가운뎃점과 함께 한 줄로 흐른다. */
    var head = '여기부터 ' + parts[0];
    var when = stamp || parts[1];
    var tail = when + ' 갱신';
    var full = head + ' · ' + tail;
    /* 2026-12-29: 「오늘·어제」·시각·「갱신」을 낱말 덩이로 나눠, 줄이 모자라도 낱말이 중간에서 끊기거나 잘리지 않고
       낱말 사이에서만 줄이 바뀌게 한다(줄바꿈으로 보호). 화면 글자와 aria-label·title 은 같은 전체 문구다. */
    /* 2026-12-31 박뮤 QA 후속: 판본이 바뀌는 호에서는 첫 카드(한국판 시작) 위에도 같은 꼴의 판본·시각 라벨을 대칭으로 단다(edsep-start). */
    return '<li class="edsep ' + ED[e][0] + (atStart ? ' edsep-start' : '') + '" aria-label="' + esc(full) + '" title="' + esc(full) + '"><span class="es-e">' + esc(head) + '</span> <span class="es-s"><span class="es-w">' + esc(when) + '</span> <span class="es-g">갱신</span></span></li>';
  }

  /* ---------- 17-2: 하단 메인테마(날짜와 무관하게 계속 보는 핵심) ----------
     읽는 필드: main_themes[{theme_id, title, summary, updated_at, items[{issue_id, title, source, license, first_seen, last_updated, track}]}].
     license.verified가 true인 항목만. 기본은 접힘 — 테마를 누르면 그 테마 하나만 펼친다(세로로 늘어놓지 않는다). */
  function themesHtml(d, cards) {
    var T = arr(d.main_themes).map(function (t) {
      var items = arr(t.items).filter(function (it) { return it && it.license && it.license.verified === true; });
      return { t: t, items: items };
    }).filter(function (x) { return x.items.length; });
    if (!T.length) return '';
    var cardByIssue = {}; cards.forEach(function (c) { if (c.issue_id) cardByIssue[c.issue_id] = c.id; });
    UI.themeData = T; UI.cardByIssue = cardByIssue;
    return '<section class="themes" id="themes" aria-labelledby="thH"><h2 id="thH">메인테마</h2><small>날짜와 무관하게 계속 보는 핵심</small><div class="th-list" data-jc-pop>' + T.map(function (x, i) {
      return '<button type="button" class="th-b" data-theme="' + i + '" aria-haspopup="dialog"><b>' + esc(x.t.title) + '</b><span class="num">' + x.items.length + '건</span></button>';
    }).join('') + '</div></section>';
  }
  /* 테마는 페이지를 늘리지 않고 아래에서 올라오는 시트로 연다(무의미한 세로 스크롤 금지) */
  var lastThemeBtn = null;
  function openTheme(i, btn) {
    var x = (UI.themeData || [])[i]; if (!x) return; lastThemeBtn = btn;
    var sh = $('thSheet');
    if (!sh) { document.body.insertAdjacentHTML('beforeend', '<div class="th-sheet" id="thSheet" role="dialog" aria-modal="true" aria-labelledby="thT" hidden></div>'); sh = $('thSheet');
      sh.addEventListener('click', function (e) { if (e.target === sh || e.target.closest('[data-th-close]')) closeTheme(); else if (e.target.closest('a[href^="#"]')) closeTheme(true); }); }
    sh.innerHTML = '<div class="th-in"><div class="th-top"><div><b id="thT">' + esc(x.t.title) + '</b>' + (x.t.updated_at ? ' <small class="num">갱신 ' + esc(String(x.t.updated_at).slice(0, 10)) + '</small>' : '') + '</div><button type="button" class="th-x" data-th-close aria-label="닫기">닫기</button></div>' +
      (x.t.summary ? '<p class="th-s">' + esc(x.t.summary) + '</p>' : '') + '<ol class="th-i">' +
      x.items.map(function (it) {
        var src = typeof it.source === 'string' ? { source_name: it.source } : (it.source || {}), L = it.license || {}, su = safeUrl(src.source_url);
        var go = it.issue_id && UI.cardByIssue[it.issue_id] ? '<a href="#' + esc(UI.cardByIssue[it.issue_id]) + '">오늘 카드</a>' : '';
        var t = it.track || TRACK_OF[L.type] || 'A';
        return '<li><span class="th-t">' + esc(it.title) + '</span><span class="th-m">' + trackBadge(t) + '<span>' + esc(src.source_name || '') + (L.name ? ' · ' + esc(L.name) : '') + '</span>' +
          (it.first_seen ? '<span class="num">처음 ' + esc(String(it.first_seen).slice(0, 10)) + '</span>' : '') + (it.last_updated ? '<span class="num">최근 ' + esc(String(it.last_updated).slice(0, 10)) + '</span>' : '') +
          go + (su ? '<a href="' + escRaw(su) + '" target="_blank" rel="noopener">원문</a>' : '') + '</span></li>';
      }).join('') + '</ol></div>';
    sh.hidden = false; requestAnimationFrame(function () { sh.classList.add('open'); var c = sh.querySelector('[data-th-close]'); if (c) c.focus({ preventScroll: true }); });
  }
  function closeTheme(keepFocus) {
    var sh = $('thSheet'); if (!sh || sh.hidden) return;
    sh.classList.remove('open'); setTimeout(function () { if (!sh.classList.contains('open')) sh.hidden = true; }, 260);
    if (!keepFocus && lastThemeBtn) lastThemeBtn.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeTheme(); });

  function srcLine(t, s, extra) {
    if (!s) return '';
    var L = s.license || {}, url = safeUrl(s.source_url);
    return '<div class="src">' + trackBadge(t) +
      (L.verified === false ? '<span class="bd chk">라이선스 확인 중</span>' : '') +
      '<span>' + esc(L.attribution_text || (s.source_name + (s.source_title ? ' 「' + s.source_title + '」' : '') + (L.name ? ' (' + L.name + ')' : ''))) + '</span>' +
      (url ? '<a href="' + escRaw(url) + '" target="_blank" rel="noopener">원문 보기</a>' : '') + (extra || '') + '</div>';
  }

  /* 출처·라이선스 탭의 라이선스 줄 — 같은 말을 두 번 적지 않는다(2026-12-29 박뮤 QA: 「언론사 기사 — … · 언론사 기사 — …」 중복).
     · license.name 과 scope 가 같은 문구이거나 한쪽이 다른 쪽을 그대로 담으면 한 번만 쓴다.
     · usage 는 라이선스 문구가 이미 한 말을 거의 그대로 되풀이할 때만 뺀다 — 인접 두 글자 짝의 40% 이상이
       라이선스 문구에 이미 있으면 되풀이로 본다. 어떻게 재가공했는지 구체 내용이 있으면 그대로 보인다(공공누리 등). */
  function txtKey(x) { return String(x || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); }
  function restates(text, base) {
    var a = txtKey(text), b = txtKey(base);
    if (a.length < 6 || !b) return false;
    var hit = 0, total = a.length - 1;
    for (var i = 0; i < total; i++) if (b.indexOf(a.slice(i, i + 2)) >= 0) hit++;
    return hit / total >= 0.4;
  }
  function licNote(L, s) {
    var parts = [], said = [];
    var add = function (txt) {
      var k = txtKey(txt); if (!k) return;
      for (var i = 0; i < said.length; i++) if (said[i].indexOf(k) >= 0 || k.indexOf(said[i]) >= 0) return;
      said.push(k); parts.push(esc(txt));
    };
    add(L.name); add(L.scope);
    if (s.published_at) parts.push('게시 ' + esc(s.published_at));
    if (L.verified_at) parts.push('확인 ' + esc(L.verified_at));
    if (s.usage && !restates(s.usage, (L.name || '') + ' ' + (L.scope || ''))) parts.push(esc(s.usage));
    return parts.join(' · ');
  }

  /* ---------- 도표 (SVG, 카드당 하나) ----------
     그림은 카드가 실제로 그려진 폭(px)에 맞춰 그린다 — 화면 폭에 따라 글자가 작아지거나 커지지 않는다.
     X축 이름표가 제 칸에 다 들어가면 그대로 두고, 하나라도 넘칠 때만 짧은 이름 + ⓘ(말풍선)로 접는다. */
  var CW = { PL: 10, PR: 10, PT: 18, H: 112 };
  function domain(vals, extra) {
    var v = vals.filter(function (x) { return x != null && !isNaN(x); }).concat(extra.filter(function (x) { return x != null; }));
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    if (lo === hi) { lo -= 1; hi += 1; }
    var pad = (hi - lo) * 0.12; return [lo - (lo < 0 ? pad : 0), hi + (hi > 0 ? pad : 0)];
  }
  function chart(cd, id) { return '<figure class="ch" data-cv="' + esc(id) + '"></figure>'; }

  /* 도표 각주: 문장마다 한 줄로 끊고(폭에 따라 아무 데서나 끊기지 않게), 괄호 묶음·날짜는 중간에서 끊지 않는다.
     예) 「국가데이터처 마이크로데이터 분석(매일경제 2026.11.23 보도).」 / 「2026년은 1~10월 값.」 (2026-11-24 태화님) */
  function capHtml(t) {
    return String(t || '').split(/(?<=[.!?。])\s+(?=\S)/).map(function (sen) {
      var h = esc(sen).replace(/\(([^()]{1,30})\)/g, '<span class="nw">($1)</span>').replace(/(\d{4}\.\d{1,2}\.\d{1,2})/g, '<span class="nw">$1</span>');
      return '<span class="cs">' + h + '</span>';
    }).join('');
  }
  function chartInner(cd, w) {
    var type = cd.type, labels = arr(cd.labels), S = arr(cd.series).slice(0, 2), n = labels.length;
    if (!n || !S.length) return '';
    var all = []; S.forEach(function (s) { all = all.concat(arr(s.values)); });
    var ref = cd.reference_value != null ? +cd.reference_value : null;
    var barLike = /bar/.test(type);
    var dm = domain(all, barLike ? [0, ref] : [ref]), lo = dm[0], hi = dm[1];
    var pl = CW.PL, pr = CW.PR, pt = CW.PT;
    var iw = Math.max(60, w - pl - pr), slot = iw / n;
    var ax = JC_AXL.plan(labels, { width: iw, font: 11, gap: 9 });
    var fold = ax.fold, PB = fold ? 34 : 24, H = pt + CW.H + PB;
    var y = function (v) { return pt + (hi - v) / (hi - lo) * CW.H; };
    var col = function (s) { return s.emphasis ? 'var(--c-main)' : 'var(--c-sub)'; };
    /* 값 라벨 자리를 기억해 둔다 — 기준선 이름표가 겹칠 자리를 피해 앉도록 */
    var vboxes = [], lowLab = 0;
    var label = function (x, yy, v, anchor) {
      var t = String(fmt(v)), an = anchor || 'middle';
      var wv = JC_AXL.numW(t, 10.5, 700);
      if (an === 'end') { if (x - wv < 1) x = 1 + wv; }
      else if (an === 'middle') { if (x - wv / 2 < 1) x = 1 + wv / 2; else if (x + wv / 2 > w - 1) x = w - 1 - wv / 2; }
      else { if (x + wv > w - 1) x = w - 1 - wv; }
      var left = an === 'end' ? x - wv : an === 'middle' ? x - wv / 2 : x;
      vboxes.push([left, yy - 9, left + wv, yy + 2]);
      /* 빼기 부호는 글꼴에 맡기지 않고 짧은 선으로 — iOS에서 「- 5.2」처럼 벌어지지 않게(공용 규칙) */
      return JC_AXL.num(t, { x: x, y: yy, anchor: an, fs: 10.5, weight: 700, fill: 'var(--ink)' }).html;
    };
    var xOf = function (i) { return type === 'slope' ? (i === 0 ? pl + 48 : w - pr - 48) : pl + slot * i + slot / 2; };
    /* 글자 폭만큼 도표 밖으로 나가지 않게 가운데를 당긴다(선그래프의 양끝 이름표) */
    var midX = function (x, t, fs, wt) {
      var hw = JC_AXL.measure(t, fs, wt) / 2;
      if (x - hw < 1) x = 1 + hw; if (x + hw > w - 1) x = w - 1 - hw;
      return x;
    };
    var g = '';

    if (barLike) {
      var base = y(Math.max(lo, Math.min(hi, 0))), yRef = ref != null ? y(ref) : null;
      var k = S.length, bw = Math.min(34, slot * 0.62 / k);
      labels.forEach(function (lb, i) {
        var cx = xOf(i);
        S.forEach(function (s, j) {
          var v = arr(s.values)[i]; if (v == null || isNaN(v)) return;
          var x = cx - (bw * k) / 2 + bw * j + (k > 1 ? 1 : 0), yv = y(v), top = Math.min(yv, base), h = Math.max(1, Math.abs(yv - base));
          g += '<rect x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + (bw - (k > 1 ? 2 : 0)).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + col(s) + '"/>';
          var ly = v >= 0 ? top - 4 : top + h + 11;
          if (v >= 0 && yRef != null && Math.abs(top - yRef) < 9) ly = top - 9;   /* 기준선이 숫자를 긋지 않게 */
          if (v < 0) lowLab = Math.max(lowLab, ly);   /* 0 아래로 내려간 값 라벨 — 축 이름표 줄을 밀아낸다 */
          g += label(x + bw / 2 - (k > 1 ? 1 : 0), ly, v);
        });
      });
      g = '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + base.toFixed(1) + '" y2="' + base.toFixed(1) + '" stroke="var(--line-2)" stroke-width="1"/>' + g;
    } else if (type === 'slope' || type === 'line') {
      var xs = labels.map(function (lb, i) { return xOf(i); });
      /* 선과 점을 먼저 다 그리고, 값 라벨은 마지막에 «선·점에서 비킨 자리»를 골라 앉힌다.
         2026-11-24 태화님 사진: c01 2026 「33.2」가 꺾이는 선에 걸리고 2024 「38」도 선에 닿았다.
         자리 후보는 점 기준 위·아래·좌위·우위·좌아래·우아래 순서로 보고, 이웃 점을 잇는 기울기 선·
         점(●)·이미 앉힌 라벨·도표 테두리와 겹치지 않는 첫 자리를 쓴다(다 안 되면 위). */
      var PP = S.map(function (s) {
        var pts = [];
        arr(s.values).forEach(function (v, i) { if (v != null && !isNaN(v)) pts.push([xs[i], y(v), v]); });
        if (pts.length > 1) g += '<polyline fill="none" stroke="' + col(s) + '" stroke-width="' + (s.emphasis ? 2.4 : 1.6) + '" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>';
        return pts;
      });
      var segs = [], dots = [];
      PP.forEach(function (pts, si) {
        pts.forEach(function (p) {
          g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="' + col(S[si]) + '"/>';
          dots.push([p[0], p[1], 3.2]);
        });
        for (var i = 1; i < pts.length; i++) segs.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]]);
      });
      var ord = PP.map(function (_, i) { return i; }).sort(function (a, b) { return (S[b].emphasis ? 1 : 0) - (S[a].emphasis ? 1 : 0); });
      ord.forEach(function (si) {
        PP[si].forEach(function (p, pi) {
          var cands = type === 'slope'
            ? (pi === 0 ? [[-8, 3.5, 'end'], [0, -7, 'middle'], [0, 15, 'middle'], [-8, -4, 'end'], [8, -4, 'start']]
                        : [[8, 3.5, 'start'], [0, -7, 'middle'], [0, 15, 'middle'], [8, -4, 'start'], [-8, -4, 'end']])
            : [[0, -7, 'middle'], [0, 15, 'middle'], [-7, -4, 'end'], [7, -4, 'start'], [-7, 11, 'end'], [7, 11, 'start']];
          var t = String(fmt(p[2])), wv = JC_AXL.numW(t, 10.5, 700), pick = null;
          for (var k = 0; k < cands.length && !pick; k++) {
            var c = cands[k], ax2 = p[0] + c[0], ay2 = p[1] + c[1], an2 = c[2];
            var lf = an2 === 'end' ? ax2 - wv : an2 === 'middle' ? ax2 - wv / 2 : ax2;
            var box = [lf, ay2 - 9, lf + wv, ay2 + 2];
            if (box[0] < 1 || box[2] > w - 1 || box[1] < 1 || box[3] > pt + CW.H + 3) continue;
            var bad = false, q;
            for (q = 0; q < segs.length && !bad; q++) if (JC_AXL.hitSeg(box, segs[q])) bad = true;
            for (q = 0; q < dots.length && !bad; q++) if (JC_AXL.hitDot(box, dots[q])) bad = true;
            for (q = 0; q < vboxes.length && !bad; q++) if (JC_AXL.hitBox(box, vboxes[q])) bad = true;
            if (!bad) pick = [ax2, ay2, an2];
          }
          if (!pick) pick = [p[0], p[1] - 7, 'middle'];
          g += label(pick[0], pick[1], p[2], pick[2]);
        });
      });
    }
    if (ref != null && !(barLike && ref === 0)) {
      var yr = y(ref);
      g += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + yr.toFixed(1) + '" y2="' + yr.toFixed(1) + '" stroke="var(--c-ref)" stroke-width="1" stroke-dasharray="3 3"/>';
      /* 기준선 이름표 — 값 라벨과 겹치지 않는 자리(오른쪽 위 → 아래 → 왼쪽)를 골라 앉힌다. */
      var rt = '기준 ' + fmt(ref), rw = JC_AXL.measure(rt, 10, 400);
      var cand = [[w - pr, yr - 3, 'end'], [w - pr, yr + 11, 'end'], [w - pr, yr - 16, 'end'], [w - pr, yr + 24, 'end'],
                  [pl, yr - 3, 'start'], [pl, yr + 11, 'start'], [pl, yr - 16, 'start'], [pl, yr + 24, 'start']];
      var hitBox = function (l, t, r2, b) {
        return vboxes.some(function (q) { return !(r2 <= q[0] - 2 || l >= q[2] + 2 || b <= q[1] - 2 || t >= q[3] + 2); });
      };
      var pick = cand[0];
      for (var ci = 0; ci < cand.length; ci++) {
        var c = cand[ci], cl = c[2] === 'end' ? c[0] - rw : c[0], cr = cl + rw, ct = c[1] - 10, cb = c[1] + 3;
        if (cl < 0 || cr > w || ct < 0 || cb > H) continue;
        if (hitBox(cl, ct, cr, cb)) continue;
        pick = c; break;
      }
      g += '<text x="' + pick[0] + '" y="' + pick[1].toFixed(1) + '" text-anchor="' + pick[2] + '" font-size="10" fill="var(--c-ref)">' + esc(rt) + '</text>';
    }

    /* 0 아래 값 라벨이 축 이름표 줄을 침범하면 도표 아래를 그만큼 늘린다(라벨을 지우지 않는다). */
    if (lowLab > pt + CW.H) {
      PB = Math.max(PB, Math.ceil(lowLab + 25 - pt - CW.H));
      H = pt + CW.H + PB;
    }

    /* X축 이름표 — 제 칸에 다 들어가면 그대로, 하나라도 넘치면 짧은 이름 1줄 + ⓘ로 접는다(부가설명은 말풍선에서만) */
    /* 접었을 때 ⓘ는 «보이는 이름에서 빠진 것이 있는 칸»에만 — 숨긴 게 없는 칸(예: 2022)은 눌러도 같은 글자만 떠서 중복이었다
       (2026-11-24 태화님 「말풍선 내용과 아래 이름표가 중복」). */
    /* 말풍선에는 «아래에 보이지 않는 것»만 — 이름이 그대로 보이면 괄호 설명(note)만(예: 신규 채용 → 「상하이과기대, 2023~2026초」),
       이름까지 …로 잘렸으면 전체 이름(2026-11-24 태화님 IMG_7876). 읽기 프로그램 이름표(aria-label)는 전체 이름 그대로. */
    var tip = function (it) {
      if (!it.note || it.coreText !== it.core) return it.full;
      /* 괄호 설명이 아니라 이름 끝 숫자만 떨어진 경우(「Motif 3」「포스코에너지 15~20」)는 숫자만으로 뜻이 안 통해 전체 이름 */
      if (!/[（(]/.test(it.full) && /^[\d.,~\-–\s]+$/.test(it.note)) return it.full;
      return it.note;
    };
    var hid = function (it) { var f = function (t) { return String(t || '').replace(/\s+/g, ' ').trim(); }; return f(it.full) !== f(it.coreText); };
    var axs = '';
    if (!fold) {
      labels.forEach(function (lb, i) {
        axs += '<text x="' + midX(xOf(i), lb, 11, 400).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="var(--muted)">' + esc(lb) + '</text>';
      });
    } else {
      ax.items.forEach(function (it, i) {
        var cx = midX(xOf(i), it.coreText, 11, 600).toFixed(1);
        axs += '<text x="' + cx + '" y="' + (H - 22) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--muted)">' + esc(it.coreText) + '</text>';
        if (hid(it)) axs += JC_AXL.icon(+cx, H - 9, i);
      });
      /* 막대·이름표를 함께 덮는 누름 자리 — 손가락이 닿는 넓이(칸 전체) */
      ax.items.forEach(function (it, i) {
        if (!hid(it)) return;   /* 숨긴 내용이 없는 칸은 누를 거리가 없다 */
        var hw = type === 'slope' ? Math.min(iw / 2, 140) : slot;
        var x = Math.max(0, xOf(i) - hw / 2), wd = Math.min(w - x, hw);
        g += '<rect class="axh" x="' + x.toFixed(1) + '" y="0" width="' + wd.toFixed(1) + '" height="' + H + '" pointer-events="all" data-ax="' + i + '" data-axl="' + esc(tip(it)) + '" role="button" tabindex="0" aria-expanded="false" aria-label="' + esc(it.full) + ' 전체 이름 보기"/>';
      });
    }

    var aria = S.map(function (s) { return s.name + ': ' + labels.map(function (lb, i) { var v = arr(s.values)[i]; return lb + ' ' + (v == null ? '값 없음' : fmt(v)); }).join(', '); }).join(' / ');
    /* 값 라벨 자리 — ⓘ 말풍선이 열릴 때 이 자리를 가리지 않게 공용 모듈에 넘긴다 */
    chartInner.boxes = vboxes;
    var legend = '<p class="lg">' + S.map(function (s) { return '<span><i style="background:' + col(s) + '"></i>' + esc(s.name) + '</span>'; }).join('') + '<span>단위 ' + esc(cd.unit) + '</span></p>';
    return legend + '<svg class="chs" viewBox="0 0 ' + Math.round(w) + ' ' + H + '" width="' + Math.round(w) + '" height="' + H + '" role="img" aria-label="' + esc(aria + ' (단위 ' + cd.unit + ')') + '">' + axs + g + '</svg>' +
      (cd.note ? '<figcaption>' + capHtml(cd.note) + '</figcaption>' : '');
  }

  /* 카드가 화면에 그려진 뒤 실제 폭으로 도표를 그린다. 폭이 바뀌면 다시 그린다. */
  function paintChart(fig) {
    var id = fig.getAttribute('data-cv'), cs = (current && current._cards) || [], cd = null;
    for (var i = 0; i < cs.length; i++) if (String(cs[i].id) === id) { cd = cs[i].chart_data; break; }
    if (!cd) return;
    var st = window.getComputedStyle(fig);
    var w = Math.round(fig.clientWidth - (parseFloat(st.paddingLeft) || 0) - (parseFloat(st.paddingRight) || 0));
    if (w < 80) return;                                   /* 아직 숨은 카드 — 보이면 ResizeObserver가 다시 부른다 */
    if (fig._w === w && fig.firstChild) return;
    JC_AXL.close();
    JC_AXL.font(st.fontFamily);
    fig.innerHTML = chartInner(cd, w);
    fig._vlab = chartInner.boxes || [];
    fig._w = w;
    if (fig.firstChild) JC_AXL.bind(fig); else fig.hidden = true;
  }
  function paintCharts() {
    Array.prototype.forEach.call(main.querySelectorAll('figure.ch[data-cv]'), function (fig) {
      if (chartRO && !fig._ro) { fig._ro = 1; chartRO.observe(fig); }
      paintChart(fig);
    });
  }
  var chartRO = window.ResizeObserver ? new ResizeObserver(function (list) {
    for (var i = 0; i < list.length; i++) paintChart(list[i].target);
  }) : null;
  /* 글꼴이 늦게 오면 첫 그리기가 대체 글꼴 폭으로 이름표를 접지 못한다(넘치는 이름표가 한 줄에 겹친다).
     글꼴이 준비되면 한 번 다시 그려 실제 글꼴 폭으로 접는다. */
  function repaintAll() {
    Array.prototype.forEach.call(main.querySelectorAll('figure.ch[data-cv]'), function (fig) { fig._w = 0; });
    paintCharts();
  }
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(repaintAll);
  /* 동적 서브셋 글꼴은 화면 글자가 생길 때마다 늦게 더 온다(도표 이름표의 한글 등).
     로드가 끝나면 한 번만 다시 그려 실제 글꼴 폭으로 자리를 잡는다 — 연달아 오는 이벤트는 묶는다. */
  var fontRepaintTimer = 0;
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () {
    clearTimeout(fontRepaintTimer);
    fontRepaintTimer = setTimeout(repaintAll, 80);
  });
  window.addEventListener('resize', paintCharts);

  function spark(sp) {
    var v = arr(sp && sp.values).filter(function (x) { return x != null && !isNaN(x); });
    if (v.length < 2) return '';
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); if (lo === hi) { lo -= 1; hi += 1; }
    var w = 100, h = 28, pts = v.map(function (x, i) { return [(i / (v.length - 1)) * (w - 6) + 3, 3 + (hi - x) / (hi - lo) * (h - 6)]; });
    var last = pts[pts.length - 1];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--c-sub)" stroke-width="1.6" vector-effect="non-scaling-stroke" points="' +
      pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/><circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.4" fill="var(--c-main)"/></svg>';
  }

  /* ---------- 화면 ----------
     긴 세로 나열을 하지 않는다: 제호·핵심 수치 아래를 「이슈 카드 / 레이더 / 출처」 탭으로 나누고,
     이슈는 색인 + 카드 한 장, 카드 안 3단은 넓으면 가로 3열·좁으면 ①②③ 탭(순서 그대로). */
  var current = null, UI = { tab: 'issues', card: 0, want: '', step: {}, radar: 0, theme: '', srcF: 'all' };
  /* 지난 호 목록 — archive/<날짜>.json 은 자기 날짜만 archive_dates 에 담고 있어서, 그 파일만 보고 그리면
     지난 호를 연 순간 「지난 호 고르기」가 사라져 최신 호로 돌아올 길이 없다. 한 번이라도 본 날짜를 모아 두고,
     「최신」 표시는 실제 최신 호(오늘)에만 붙인다. */
  var knownDates = [], latestDate = '';
  function archiveList(d) {
    var seen = {};
    knownDates.concat(arr(d.archive_dates)).forEach(function (x) { x = String(x || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(x)) seen[x] = 1; });
    knownDates = Object.keys(seen).sort().reverse();
    return knownDates;
  }
  /* ---------- 미니 달력 · 연결고리(체인) ---------- */
  var CAL = null;
  function initCalendar(cur, dates) {
    var btn = $('dateBtn'); if (!btn || !window.JC_CAL) return;
    CAL = JC_CAL({ button: btn, dates: dates, current: cur, label: calLabel, onPick: function (x) { go(x); } });
    CAL.setDates(dates, cur);
  }
  function chainBtn(key, label) {
    return '<button type="button" class="chain" data-chain="' + esc(key) + '" data-label="' + esc(label || '') + '" aria-haspopup="dialog" aria-label="' + esc((label || '') + ' 같은 흐름의 자료 보기') + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9.4 14.6l5.2-5.2"/><path d="M8.1 17.7l-1.5 1.5a3.7 3.7 0 0 1-5.2-5.2l3.1-3.1a3.7 3.7 0 0 1 5.2 0"/><path d="M15.9 6.3l1.5-1.5a3.7 3.7 0 0 1 5.2 5.2l-3.1 3.1a3.7 3.7 0 0 1-5.2 0"/></svg><span>연결고리</span></button>';
  }
  /* ---------- 신산업 지면으로 잇기 ----------
     카드의 태그·제목·주제를 신산업 지면의 **세부분류(category id)** 로 바로 잇는다.
     2026-12-15 이전에는 분야 낱말을 ?q=로만 보내서 ① 지면에 없는 말(훈련·배터리·로봇·의료)은 아무것도 열리지 않고
     ② AI·반도체·우주·데이터는 직무 이름 부분일치가 먼저 걸려 직무 하나만 팝업으로 열렸다.
     이제 칩의 이름도 목적지 분류 이름('교육·재교육')을 그대로 쓰고, 세부분류가 없는 주제(연금·데이터)만 제목 검색(?q=)으로 보낸다.
     categories id는 emerging/data/emerging.json 의 categories[].id 와 같다(없는 말은 링크를 걸지 않는다). */
  var EMG_TAGS = [
    [/반도체|HBM|패키징/, 'semicon', '반도체·패키징'], [/배터리|이차전지/, 'battery', '이차전지'],
    [/로봇|로보틱스|휴머노이드/, 'robotics', '로보틱스'], [/스마트팜/, 'smartfarm', '스마트팜'],
    [/의료|보건|헬스|돌봄|간호/, 'health', '디지털헬스'], [/훈련|재교육|직업훈련/, 'edu', '교육·재교육'],
    [/콘텐츠|게임|미디어/, 'content', '콘텐츠'], [/보안/, 'security', '보안'],
    [/양자/, 'quantum', '양자'], [/우주|위성|발사체/, 'space', '우주'],
    [/수소|전력|에너지|원전/, 'energy', '에너지'], [/바이오|제약|CDMO/, 'bio-mfg', '바이오 제조'],
    [/물류|모빌리티|운송/, 'logistics', '물류·모빌리티'], [/핀테크/, 'fintech', '핀테크'],
    [/(^|\s|·)AI(\s|$|·)|인공지능/, 'ai', 'AI'], [/데이터/, '', '데이터'],
    [/연금/, '', '연금']
  ];
  var EMG_THEME = { 'th-ai-labor': ['ai', 'AI'], 'th-skills-training': ['edu', '교육·재교육'], 'th-pension-social': ['', '연금'] };
  function emgOf(c) {
    var bag = arr(c.tags).join(' ') + ' ' + (c.title || '') + ' ' + (c.category || '');
    for (var i = 0; i < EMG_TAGS.length; i++) if (EMG_TAGS[i][0].test(bag)) return { cat: EMG_TAGS[i][1], label: EMG_TAGS[i][2] };
    var t = EMG_THEME[c.theme_key];
    return t ? { cat: t[0], label: t[1] } : null;
  }
  function emgLink(c) {
    var e = emgOf(c); if (!e) return '';
    var href = e.cat ? '../emerging/?cat=' + encodeURIComponent(e.cat) : '../emerging/?q=' + encodeURIComponent(e.label);
    return '<a class="emg" href="' + href + '" title="신산업 지면에서 「' + esc(e.label) + '」 기사 모아 보기"><span>신산업</span> <b>' + esc(e.label) + '</b> <i aria-hidden="true">↗</i></a>';
  }
  /* ---------- 노동시장 산책으로 잇기 ----------
     카드가 노동시장 산책 실기사로 표시(labor_walk: true)된 경우에만 칩을 붙인다.
     실기사 목록·날짜는 briefing/data/labor-walk.json이 가지고, 여기서는 그 지면·카드로 딥링크만 건다. */
  function laborWalk(c, date) {
    if (c.labor_walk !== true) return '';
    return '<a class="labw" href="../labor/?date=' + encodeURIComponent(date) + '&card=' + encodeURIComponent(c.id) + '#news" title="노동시장 산책에서 이 기사로 지표 읽기를 연습합니다">' +
      '<span>노동시장 산책</span> <b>실기사로 읽기</b> <i aria-hidden="true">↗</i></a>';
  }
  function countChains() {
    var c = (window.JC_CHAIN && JC_CHAIN.counts) ? JC_CHAIN.counts() : {};
    Array.prototype.forEach.call(main.querySelectorAll('[data-chain]'), function (b) {
      var n = c[b.getAttribute('data-chain')] || 0, s = b.querySelector('.n');
      if (n > 1) { if (!s) { s = document.createElement('span'); s.className = 'n'; b.appendChild(s); } s.textContent = n; }
      else if (s) s.parentNode.removeChild(s);
    });
  }
  var STEP_NAMES = ['무슨 일', '수치·근거', '상담 시사점'];
  /* 휴대폰 3단 탭은 좁아서 「상담 시사점」을 「시사점」으로 줄여 쓴다(화면 낭독기는 aria-label로 전체 이름을 받는다) */
  var STEP_TABS = ['무슨 일', '수치·근거', '시사점'];
  var WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  function weekdayNum(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getDay() : 0; }
  function fmtDate(s) { return String(s || '').replace(/-/g, '.'); }
  function calLabel(s) { return fmtDate(s) + ' (' + WEEKDAY[weekdayNum(s)] + ')'; }
  /* 1면 머리 기둥 — 지면 날짜가 오늘(KST)이면 「오늘의 지면」, 오늘 지면이 아직 나오기 전의 최신 호면 「최신 지면」,
     그보다 앞선 호를 달력에서 열었으면 「지난 지면」. 새벽 발행 전 구간에 홈 시계는 새 날짜인데 「오늘의 지면」으로
     적혀 어긋나던 것(2026-12-29 07:01 박뮤 실측 #1189·#1192). */
  function todayKst() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function edKicker(date) {
    if (!date || date === todayKst()) return '오늘의 지면';
    if (date === latestDate) return '최신 지면';
    return '지난 지면';
  }
  function render(d, opts) {
    opts = opts || {};
    JC_AXL.close();
    var E = d.edition || {}, srcById = {};
    /* 출처 색인 — 2026-09 이전 호는 sources[]에 id 없이 source_id만 있다. 그대로 두면 그 호의 카드가
       통째로 그려지지 않아(지난 날짜 112일·카드 163장) 옛 형식도 받아 준다. 새 데이터는 id를 적는다(SCHEMA §8). */
    arr(d.sources).forEach(function (s) { var k = s && (s.id || s.source_id); if (k) srcById[k] = s; });
    var ok = function (id, where) { if (srcById[id]) return true; console.warn('[briefing] 출처 id 없음:', id, where); return false; };
    var dates = archiveList(d);

    var cards = arr(d.cards).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).filter(function (c) {
      var sid = c.source && c.source.source_id;
      if (!sid || !ok(sid, c.id) || (c.chart_data && c.chart_data.source_id && !ok(c.chart_data.source_id, c.id))) return false;
      var lt = c.source.license && c.source.license.type;
      if (lt && TRACK_OF[lt] && TRACK_OF[lt] !== c.track) console.warn('[briefing] 트랙·라이선스 짝 어긋남:', c.id, c.track, lt);
      return true;
    });
    /* 주소(#c04)로 들어온 카드는 «걸러진 뒤의 순서»에서 id로 찾는다 — 번호로 미리 정하면 빠진 카드 수만큼 밀린다 */
    if (UI.want) { cards.forEach(function (c, i) { if (c.id === UI.want) { UI.tab = 'issues'; UI.card = i; } }); UI.want = ''; }
    UI.card = Math.max(0, Math.min(cards.length - 1, UI.card));

    var status = '';
    if (E.data_status && E.data_status !== 'ok') {
      status = '<p class="status" role="status"><b>' + (E.data_status === 'fallback' ? '오늘 자 갱신 실패' : '일부 자료 누락') + '</b> ' + esc(E.data_status_note || '이번 호는 카드 수가 평소보다 적습니다.') + '</p>';
    }
    if (opts.notice) status += '<p class="status" role="status">' + esc(opts.notice) + '</p>';
    var dTxt = fmtDate(E.date), wdTxt = E.weekday || WEEKDAY[weekdayNum(E.date)];
    var html = '<div class="top"><header class="mast">' +
      '<div class="mast-rule"></div>' +
      '<div class="mast-toprow"><h1 class="nameplate bl"><span lang="en">Today’s Briefing</span><small>오늘의 브리핑 · 고용과 AI</small></h1>' +
      '<div class="mast-meta"><span class="l"><span class="num">' + esc(E.reading_minutes || 3) + '분 읽기</span></span>' +
      '<span class="datewrap"><button type="button" class="datebtn" id="dateBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4"/></svg><span data-cal-label>' + esc(calLabel(E.date)) + '</span><svg class="cv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></span></div></div>' +
      '<div class="mast-double"></div>' +
      '<div class="mast-body"><div class="leadwrap"><span class="mast-kick">' + esc(edKicker(E.date)) + '</span><h2 class="mast-lead">' + esc(E.title) + '</h2>' +
      (E.subtitle ? '<p class="mast-deck" title="' + esc(E.subtitle) + '">' + esc(E.subtitle) + '</p>' : '') + status + (edBand(d) ? '<div class="mast-band">' + edBand(d) + '</div>' : '') + '</div>' +
      (arr(d.headline_metrics).filter(function (m) { return ok(m.source_id, m.id); }).length ? '<section class="hmw"><div class="section-head"><h2>오늘의 숫자</h2><small>원자료 기준</small></div><ul class="hm" aria-label="오늘의 핵심 수치">' + arr(d.headline_metrics).filter(function (m) { return ok(m.source_id, m.id); }).slice(0, 4).map(function (m) {
      var s = srcById[m.source_id], arw = m.direction === 'up' ? '▲' : m.direction === 'down' ? '▼' : '–';
      var dirTxt = m.direction === 'up' ? '증가' : m.direction === 'down' ? '감소' : '보합';
      return '<li class="jc-pop"><span class="lb">' + esc(m.label) + '</span><span class="vl num">' + esc(m.value_text) + '<span class="ar" aria-label="' + dirTxt + '">' + arw + '</span></span>' +
        '<span class="pd">' + esc(m.period) + (m.delta_from ? ' · ' + esc(m.delta_from) + ' 대비' : '') + '</span>' + spark(m.spark) +
        '<span class="ft">' + trackBadge(m.track) + edBadges(m) + '<span>' + esc(s.source_name) + '</span></span></li>';
    }).join('') + '</ul></section>' : '') + '</div></header></div>';

    var R = d.radar, rows = R ? arr(R.rows) : [];
    UI.radar = Math.max(0, Math.min(rows.length - 1, UI.radar));
    /* 탭 이름 — 좁은 화면(420px 이하)은 셋째 값의 짧은 이름으로 바꿔 쓴다(탭 줄이 넘치지 않게). */
    var tabs = [['issues', '이슈 카드', '이슈 카드', cards.length], ['radar', 'AI × 직무 레이더', 'AI 레이더', rows.length], ['sources', '출처·라이선스', '출처·라이선스', arr(d.sources).length]].filter(function (t) { return t[0] !== 'radar' || rows.length; });
    if (!tabs.some(function (t) { return t[0] === UI.tab; })) UI.tab = 'issues';
    html += '<div class="tabs" role="tablist" aria-label="오늘 호 구성">' + tabs.map(function (t) {
      return '<button type="button" role="tab" id="tab-' + t[0] + '" class="tab" data-tab="' + t[0] + '" aria-controls="pane-' + t[0] + '" aria-selected="' + (UI.tab === t[0]) + '" tabindex="' + (UI.tab === t[0] ? 0 : -1) + '" aria-label="' + esc(t[1]) + ' ' + t[3] + '">' + '<span class="tl">' + esc(t[1]) + '</span><span class="ts" aria-hidden="true">' + esc(t[2]) + '</span><small>' + t[3] + '</small></button>';
    }).join('') + '</div>';

    /* 이슈 */
    /* 색인 — 카드 순서 그대로, 판본이 바뀌는 경계에만 구분선(edSep)을 끼운다.
       2026-12-31 박뮤 QA 후속: 경계가 있는 호에서는 첫 카드(한국판 시작) 위에도 같은 판본·시각 라벨을 대칭으로 단다.
       판형(두 칸·6칸 격자) 접힘은 예전 «카드 수 + 경계 라벨 수» 그대로 계산해 클래스(.n9·.n11p·.n11x·.n16x)로 넘긴다 —
       시작 라벨이 하나 늘어도 지난 호 색인 판형이 달라지지 않는다. */
    var idxItems = cards.map(function (c, i) {
      return '<li><button type="button" data-card="' + i + '" aria-current="' + (i === UI.card) + '" aria-label="' + (i + 1) + '번: ' + esc(c.title) + '"><span class="n">' + String(i + 1).padStart(2, '0') + '</span><span class="ca">' + esc(c.category) + '</span><span class="ti">' + esc(c.title) + '</span></button></li>';
    });
    var bound = {};
    idxItems.forEach(function (li, i) {
      var cur = oneEd(cards[i]), nxt = i + 1 < cards.length ? oneEd(cards[i + 1]) : '';
      if (cur && nxt && cur !== nxt) bound[i + 1] = 1;
    });
    var boundN = Object.keys(bound).length;
    var idxHtml = '';
    if (boundN && oneEd(cards[0])) idxHtml += edSep(cards[0], d, true);
    idxItems.forEach(function (li, i) {
      idxHtml += li;
      if (bound[i + 1]) idxHtml += edSep(cards[i + 1], d);
    });
    var nLi = cards.length + boundN;
    var idxCls = 'idx' + (nLi >= 9 ? ' n9' : '') + (nLi >= 11 ? ' n11p' : '') + (nLi === 11 ? ' n11x' : '') + (nLi === 16 ? ' n16x' : '');
    html += '<section class="pane" id="pane-issues" role="tabpanel" aria-labelledby="tab-issues"' + (UI.tab === 'issues' ? '' : ' hidden') + '><div class="iss"><div><ol class="' + idxCls + '" aria-label="이슈 색인">' + idxHtml + '</ol></div><div class="cardbox">' +
      cards.map(function (c, i) {
        var t = c.three_step || {}, st = UI.step[c.id] || 0;
        return '<article class="card" id="' + esc(c.id) + '" data-step="' + st + '" aria-labelledby="t-' + esc(c.id) + '"' + (i === UI.card ? '' : ' hidden') + '>' +
          '<div class="card-top"><div class="card-h"><div class="card-k"><span class="no">' + String(i + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0') + '</span>' + esc(c.category) + edBadges(c) +
            (window.JCScrap ? window.JCScrap.btn({
              id: 'briefing:' + E.date + ':' + c.id,
              sec: 'briefing',
              date: E.date,
              cat: c.category || '',
              title: c.title,
              summary: [t.what, t.evidence, t.implication].filter(Boolean).join(' '),
              url: '../briefing/?date=' + encodeURIComponent(E.date) + '#' + encodeURIComponent(c.id)
            }) : '') + '</div>' +
          '<h3 id="t-' + esc(c.id) + '">' + esc(c.title) + '</h3>' + (c.kicker ? '<p class="kicker">' + esc(c.kicker) + '</p>' : '') +
          (arr(c.key_numbers).length ? '<ul class="kn">' + arr(c.key_numbers).slice(0, 4).map(function (k) {
            return '<li>' + esc(k.label) + ' <b>' + esc(k.value) + '</b>' + (k.delta ? '<i>' + esc(k.delta) + '</i>' : '') + '</li>';
          }).join('') + '</ul>' : '') +
          (c.counselor_question ? '<p class="q"><b>내담자에게 물어볼 질문</b>' + esc(c.counselor_question) + '</p>' : '') + '</div>' +
          (c.chart_data ? chart(c.chart_data, c.id) : '') + '</div>' +
          '<div class="stp" role="tablist" aria-label="3단 읽기">' + STEP_TABS.map(function (n, k) {
            return '<button type="button" role="tab" data-step="' + k + '" aria-selected="' + (st === k) + '" aria-label="' + ['①', '②', '③'][k] + ' ' + STEP_NAMES[k] + '">' + ['①', '②', '③'][k] + ' ' + n + '</button>';
          }).join('') + '</div>' +
          '<ol class="st"><li><b>무슨 일인가</b>' + esc(t.what) + '</li><li><b>수치·근거</b>' + esc(t.evidence) + '</li><li><b>상담·구직 시사점</b>' + esc(t.implication) + '</li></ol>' +
          '<div class="card-f" data-jc-pop>' + (c.theme_key ? chainBtn(c.theme_key, c.theme_label, c.region) : '') + emgLink(c) + laborWalk(c, E.date) + srcLine(c.track, c.source) + edStamp(c) + '<span class="pn"><button type="button" data-go="-1" aria-label="이전 이슈"' + (i ? '' : ' disabled') + '>←</button><button type="button" data-go="1" aria-label="다음 이슈"' + (i < cards.length - 1 ? '' : ' disabled') + '>다음 →</button></span></div></article>';
      }).join('') + '</div></div></section>';

    /* 레이더 */
    if (rows.length) {
      var cols = arr(R.columns).length === 2 ? R.columns : ['해외 동향', '국내 영향'];
      html += '<section class="pane" id="pane-radar" role="tabpanel" aria-labelledby="tab-radar"' + (UI.tab === 'radar' ? '' : ' hidden') + '>' +
        '<div class="rgi" aria-label="갈래 고르기">' + rows.map(function (r, i) { return '<button type="button" data-rad="' + i + '" aria-current="' + (i === UI.radar) + '">' + esc(r.group) + '</button>'; }).join('') + '</div>' +
        '<div class="rd">' + rows.map(function (r, i) {
          var ids = arr(r.source_ids).filter(function (id) { return ok(id, r.id); });
          return '<section class="rr' + (i === UI.radar ? ' on' : '') + '" aria-label="' + esc(r.group) + '"><h3>' + esc(r.group) + ' ' + edBadges(r) + '</h3><div class="two"><div><b>' + esc(cols[0]) + '</b>' + esc(r.abroad) + '</div><div><b>' + esc(cols[1]) + '</b>' + esc(r.domestic) + '</div></div>' +
            '<div class="cs"><span class="ch"><b>바뀌는 것</b>' + esc(r.changing) + '</span><span class="sy"><b>남는 것</b>' + esc(r.staying) + '</span></div>' +
            (ids.length ? '<div class="ids"><b class="ids-h">출처</b><ul class="ids-l">' + ids.map(function (id) {
              var s = srcById[id];
              return '<li>' + trackBadge(TRACK_OF[(s.license || {}).type] || 'A') + '<span class="ids-n">' + esc(s.source_name) + '</span></li>';
            }).join('') + '</ul></div>' : '') + '</section>';
        }).join('') + '</div><p class="pol num">기준 ' + esc(R.as_of) + '</p></section>';
    }

    /* 출처 — 2027-01-03 박뮤 QA(#1252 후속): 라이선스 트랙별로 모아 볼 수 있게 상단 필터 칩(전체·Track A·Track B, 각 건수).
       건수는 지면 데이터(sources[].license.type)에서 그때그때 세고, 트랙이 0건인 칩은 누를 수 없게 둔다. 필터를 바꿔도 다시 그리지 않고 li의 hidden만 토글한다. */
    var P = d.copyright_policy || {}, srcs = arr(d.sources), srcCnt = { A: 0, B: 0 };
    srcs.forEach(function (s) { var st = TRACK_OF[(s.license || {}).type] || ''; if (st === 'A' || st === 'B') srcCnt[st]++; });
    if (UI.srcF === 'A' && !srcCnt.A) UI.srcF = 'all';
    if (UI.srcF === 'B' && !srcCnt.B) UI.srcF = 'all';
    var sf = UI.srcF || 'all';
    var srcChips = [['all', '전체', srcs.length], ['A', 'Track A', srcCnt.A], ['B', 'Track B', srcCnt.B]].map(function (x) {
      return '<button type="button" data-srcf="' + x[0] + '" aria-pressed="' + (sf === x[0]) + '"' + (x[0] !== 'all' && !x[2] ? ' disabled' : '') + '>' + x[1] + ' <b class="num">' + x[2] + '</b></button>';
    }).join('');
    html += '<section class="pane" id="pane-sources" role="tabpanel" aria-labelledby="tab-sources"' + (UI.tab === 'sources' ? '' : ' hidden') + '><div class="srcw">' +
      '<div class="srcf" role="group" aria-label="출처 라이선스 트랙 골라 보기">' + srcChips + '</div><ul class="srcs">' +
      srcs.map(function (s) {
        var L = s.license || {}, t = TRACK_OF[L.type] || '', url = safeUrl(s.source_url);
        return '<li data-track="' + t + '"' + (sf !== 'all' && t !== sf ? ' hidden' : '') + '>' + (t ? trackBadge(t) + ' ' : '') + (L.verified === false ? '<span class="bd chk">확인 중</span> ' : '') + esc(s.source_name) + ' 「' + esc(s.source_title) + '」' +
          (url ? ' · <a href="' + escRaw(url) + '" target="_blank" rel="noopener">원문</a>' : '') +
          '<span class="ln">' + licNote(L, s) + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="pol">' + [P.summary, P.track_a_note && 'A: ' + P.track_a_note, P.track_b_note && 'B: ' + P.track_b_note, P.quote_limit_words && '인용은 카드당 ' + P.quote_limit_words + '단어 이내로 제한합니다.', P.contact, d.disclaimer]
        .filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '<p class="num">갱신 ' + esc(String(d.updated_at || '').replace('T', ' ').slice(0, 16)) + ' · 스키마 ' + esc(d.schema_version) + '</p></div></div></section>';

    html += themesHtml(d, cards);
    main.innerHTML = html;
    current = d; current._cards = cards; current._rows = rows;
    initCalendar(E.date, dates);
    paintCharts();
    countChains();
    linkNews(d);
    if (window.JCSectorMotion && cards[UI.card]) {
      var firstEl = document.getElementById(cards[UI.card].id);
      window.JCSectorMotion.enhance('briefing', firstEl, cards[UI.card]);
      slamStatic(firstEl);
    }
    if (location.hash === '#themes' && $('themes')) $('themes').scrollIntoView({ block: 'start' });
  }

  /* ---------- 탭·카드 넘김: 다시 그리지 않고 표시만 바꾼다 ---------- */
  function setHash() {
    var h = UI.tab === 'issues' ? (current && current._cards[UI.card] ? '#' + current._cards[UI.card].id : '') : '#' + UI.tab;
    try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {}
  }
  function showTab(t, focus) {
    JC_AXL.close();
    UI.tab = t;
    Array.prototype.forEach.call(main.querySelectorAll('[data-tab]'), function (b) { var on = b.getAttribute('data-tab') === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    Array.prototype.forEach.call(main.querySelectorAll('.pane'), function (p) { p.hidden = p.id !== 'pane-' + t; });
    setHash();
  }
  /* 출처 탭 트랙 필터 — 다시 그리지 않고 표시만 바꾼다 */
  function setSrcFilter(f) {
    if (f !== 'all' && f !== 'A' && f !== 'B') f = 'all';
    UI.srcF = f;
    Array.prototype.forEach.call(main.querySelectorAll('[data-srcf]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-srcf') === f)); });
    Array.prototype.forEach.call(main.querySelectorAll('#pane-sources .srcs > li'), function (li) { li.hidden = f !== 'all' && li.getAttribute('data-track') !== f; });
  }
  /* 카드 전환 직후 큰 숫자 카운트업(0부터) 제거 — 최종값부터 즉시 표시(2026-12-27 박뮤 실화면 QA #1162).
     공용 엔진(assets/sector-motion.js)은 다른 섹터와 함께 쓰므로 건드리지 않고, 엔진이 값을 붙인 직후
     아직 rAF가 돌기 전에 값 칸을 «최종값 그대로» 새 노드로 바꿔 카운트업 대상에서 떼어 낸다. */
  function slamStatic(el) {
    if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('.sm-slam-value[data-sm-count]'), function (v) {
      var c = v.cloneNode(true); c.removeAttribute('data-sm-count');
      if (v.parentNode) v.parentNode.replaceChild(c, v);
    });
  }
  function showCard(i, focus) {
    var cs = current._cards; if (!cs.length) return;
    JC_AXL.close();
    UI.card = Math.max(0, Math.min(cs.length - 1, i));
    cs.forEach(function (c, k) { var el = document.getElementById(c.id); if (el) { el.hidden = k !== UI.card; if (!el.hidden) el.classList.add('card-swap'); } });
    Array.prototype.forEach.call(main.querySelectorAll('[data-card]'), function (b) { b.setAttribute('aria-current', String(+b.getAttribute('data-card') === UI.card)); });
    var el = document.getElementById(cs[UI.card].id);
    paintCharts();
    if (window.JCSectorMotion && el) {
      window.JCSectorMotion.enhance('briefing', el, cs[UI.card]);
      slamStatic(el);
    }
    var top = main.querySelector('.tabs'); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start' });
    if (focus && el) { var h = el.querySelector('h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    setHash();
  }
  main.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-tab]'))) { showTab(b.getAttribute('data-tab')); return; }
    if ((b = e.target.closest('[data-srcf]'))) { setSrcFilter(b.getAttribute('data-srcf')); return; }
    if ((b = e.target.closest('[data-card]'))) { showCard(+b.getAttribute('data-card')); return; }
    if ((b = e.target.closest('[data-go]'))) { showCard(UI.card + +b.getAttribute('data-go'), true); return; }
    if ((b = e.target.closest('.stp [data-step]'))) {
      var card = b.closest('.card'), k = b.getAttribute('data-step'); card.setAttribute('data-step', k); UI.step[card.id] = +k;
      Array.prototype.forEach.call(card.querySelectorAll('.stp [data-step]'), function (x) { x.setAttribute('aria-selected', String(x === b)); });
      return;
    }
    if ((b = e.target.closest('.th-b[data-theme]'))) { openTheme(+b.getAttribute('data-theme'), b); return; }
    if ((b = e.target.closest('[data-chain]'))) {
      JC_CHAIN.open(b.getAttribute('data-chain'), { base: BASE, label: b.getAttribute('data-label') || '', today: ((current || {}).edition || {}).date || '' });
      return;
    }
    if ((b = e.target.closest('[data-rad]'))) {
      UI.radar = +b.getAttribute('data-rad');
      Array.prototype.forEach.call(main.querySelectorAll('[data-rad]'), function (x) { x.setAttribute('aria-current', String(x === b)); });
      Array.prototype.forEach.call(main.querySelectorAll('.rr'), function (r, i) { r.classList.toggle('on', i === UI.radar); });
    }
  });
  main.addEventListener('keydown', function (e) {
    var t = e.target.closest && e.target.closest('[data-tab]');
    if (t && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      var all = Array.prototype.slice.call(main.querySelectorAll('[data-tab]')), i = all.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1);
      i = (i + all.length) % all.length; showTab(all[i].getAttribute('data-tab'), true); e.preventDefault();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (UI.tab !== 'issues' || !current || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable],[role=tab]')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { showCard(UI.card + (e.key === 'ArrowRight' ? 1 : -1), true); }
  });
  function fromHash() {
    var h = decodeURIComponent(location.hash.slice(1));
    if (h === 'themes') { var th = main.querySelector('.themes'); if (th) setTimeout(function () { th.scrollIntoView({ block: 'start' }); }, 0); return; }
    if (h === 'radar' || h === 'sources') UI.tab = h;
    else if (h && current) { current._cards.forEach(function (c, i) { if (c.id === h) { UI.tab = 'issues'; UI.card = i; } }); }
  }
  window.addEventListener('hashchange', function () { if (!current) return; fromHash(); showTab(UI.tab); if (UI.tab === 'issues') showCard(UI.card); });
  /* 대문 검색이 넘긴 ?q= — 제목·갈래에 그 낱말이 있는 카드를 바로 펼친다 */
  window.JCDeepLink = function (term) {
    if (!term || !current) return false;
    var n = String(term).replace(/\s/g, '').toLowerCase();
    var cs = current._cards || [];
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], hay = ((c.title || '') + ' ' + (c.category || '') + ' ' + (c.theme_label || '')).replace(/\s/g, '').toLowerCase();
      if (hay.indexOf(n) >= 0) { UI.tab = 'issues'; UI.card = i; showTab('issues'); showCard(i); return true; }
    }
    return true;
  };

  /* ---------- 17-1 오늘의 원문 연결: news.json이 있을 때만 링크를 그린다 ---------- */
  var news = null, newsByDate = {};
  function linkNews(d) {
    var date = (d.edition || {}).date;
    var apply = function (n, past) {
      if (current !== d) return;   /* 그사이 다른 날짜로 다시 그렸으면 이 결과는 버린다 */
      if (!n || !arr(n.items).length || n.date !== date) return;
      var byIssue = {}, total = 0;
      arr(n.items).forEach(function (it) { if (it && it.track === 'A' && ((it.source || {}).license || {}).verified === true) { total++; if (it.issue_id) byIssue[it.issue_id] = (byIssue[it.issue_id] || 0) + 1; } });
      if (!total) return;
      var idx = main.querySelector('.idx');
      /* 색인 위 한 줄 요약 — 원문(news.json) 건수와 이 지면의 카드 수를 실데이터에서 그때그때 센다(2026-12-29, 수치 하드코딩 없음).
         옛 지면처럼 원문이 카드보다 적으면 「…에서 골라낸」이 말이 안 되므로 사실만 나열한다. */
      if (idx && !main.querySelector('.idx-sum')) {
        var m = ((current && current._cards) || arr(d.cards)).length;
        var sumTxt = total >= m ? '원문 <b class="num">' + total + '건</b>에서 골라낸 카드 <b class="num">' + m + '장</b>'
          : '카드 <b class="num">' + m + '장</b> · 원문 <b class="num">' + total + '건</b>';
        idx.insertAdjacentHTML('beforebegin', '<p class="idx-sum">' + sumTxt + '</p>');
      }
      if (past) return;   /* 지난 호에는 「오늘의 원문」 링크와 카드별 더 보기(최신 호로 가는 길)를 붙이지 않는다 — 요약 한 줄만 */
      if (idx && !main.querySelector('.news-all')) idx.insertAdjacentHTML('afterend', '<p class="news-all"><a href="news/">오늘의 원문 ' + total + '건</a></p>');
      arr(d.cards).forEach(function (c) {
        var el = c.issue_id && byIssue[c.issue_id] && document.getElementById(c.id);
        if (el && !el.querySelector('.news-more')) el.querySelector('.card-f').insertAdjacentHTML('beforebegin', '<a class="news-more" href="news/?issue=' + encodeURIComponent(c.issue_id) + '">오늘의 원문 더 보기</a>');
      });
    };
    var loadArchive = function () {
      get(BASE + 'news-archive/' + encodeURIComponent(date) + '.json').then(function (n) { newsByDate[date] = n; apply(n, true); }).catch(function () {});
    };
    if (newsByDate[date]) { apply(newsByDate[date], !(news && news.date === date)); return; }
    if (news && news.date === date) { apply(news); return; }
    if (news) { loadArchive(); return; }
    get(BASE + 'news.json').then(function (n) {
      news = n; newsByDate[n.date] = n;
      if (n.date === date) apply(n); else loadArchive();
    }).catch(function () {});
  }

  /* ---------- 불러오기·지난 호 ---------- */
  function get(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function setDateUrl(date, latest) {
    try { var q = latest ? location.pathname : location.pathname + '?date=' + encodeURIComponent(date); history.replaceState(null, '', q + location.hash); } catch (e) {}
  }
  var latest = null;
  function go(date) {
    if (!latest) return;
    if (date === (latest.edition || {}).date) { render(latest); setDateUrl(date, true); return; }
    get(BASE + 'archive/' + encodeURIComponent(date) + '.json').then(function (d) { render(d); setDateUrl(date); })
      .catch(function () { render(latest, { notice: date + ' 브리핑이 없습니다. 최신 호를 보여 드립니다.' }); setDateUrl(date, true); });
  }
  $('pvT').addEventListener('click', function () {
    var o = $('pvB').hidden; $('pvB').hidden = !o; this.setAttribute('aria-expanded', String(o)); $('pvL').textContent = o ? '접기' : '펼치기';
  });
  if (window.JC_CHAIN) JC_CHAIN.load(BASE).then(countChains).catch(function () {});
  get(BASE + 'briefing.json').then(function (d) {
    latest = d; latestDate = (d.edition || {}).date || ''; archiveList(d);   // 지난 호 직접 링크(?date=)로 들어와도 목록이 남게
    var want = new URLSearchParams(location.search).get('date');
    /* 처음 열 때의 주소 해시: 탭(#radar·#sources·#themes)은 바로, 카드 id는 그리면서(render) 걸러진 목록에서 찾는다 */
    var h0 = decodeURIComponent(location.hash.slice(1));
    if (h0 === 'radar' || h0 === 'sources') UI.tab = h0; else if (h0 && h0 !== 'themes') UI.want = h0;
    if (want && /^\d{4}-\d{2}-\d{2}$/.test(want) && want !== (d.edition || {}).date) go(want); else render(d);
  }).catch(function () {
    main.innerHTML = '<p class="status" role="status"><b>브리핑을 불러오지 못했습니다.</b> 잠시 뒤 다시 열어 주세요.</p>';
  });
})();
