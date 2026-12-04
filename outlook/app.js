/* Job Outlook · 일자리 전망 — data/outlook.json(스키마 v1.0.0, data/SCHEMA.md)을 읽기만 해서 그린다.
   수집·번역·외부 API 호출은 이 파일에 넣지 않는다(매일 지면은 피클이 data/에 올린다). 모르는 필드는 무시한다. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var BASE = 'data/';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function validDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function slash(d) { return String(d || '').replace(/-/g, '/'); }
  function fmt(v) { return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function reduced() { return document.documentElement.hasAttribute('data-jc-imm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  var DATA = null, DAY = null, cache = {};
  var UI = { date: '', item: 0, open: false, dir: 1 };

  function drivers() { return arr((DAY && DAY.drivers) || (DATA && DATA.drivers)); }
  function driverOf(id) { return drivers().filter(function (d) { return d.id === id; })[0] || { no: '', name: '', short: '' }; }
  function items() { return arr(DAY && DAY.items).slice().sort(function (a, b) { return a.order - b.order; }); }
  function srcById(id) { return arr(DAY && DAY.sources).filter(function (s) { return s.id === id; })[0]; }

  /* ───────── 나침반(3×3) ───────── */
  function compass() {
    var its = items(), cur = its[UI.item] || {};
    var on = {}; its.forEach(function (it, i) { if (on[it.driver] == null) on[it.driver] = i; });
    var n = Object.keys(on).length;
    return '<section class="compass" aria-label="아홉 동인">' +
      '<div class="cp-h"><b>아홉 동인</b><span class="num">오늘 ' + n + ' / ' + drivers().length + '</span></div>' +
      '<div class="cp-g">' + drivers().map(function (d) {
        var has = on[d.id] != null;
        if (!has) return '<button type="button" class="cp off" disabled aria-label="' + esc(d.name) + ' — 이 날은 칼럼이 없습니다"><i class="num">' + esc(d.no) + '</i><b>' + esc(d.short) + '</b></button>';
        return '<button type="button" class="cp" data-item="' + on[d.id] + '" aria-current="' + (cur.driver === d.id) + '" aria-label="' + esc(d.name) + ' 칼럼"><i class="num">' + esc(d.no) + '</i><b>' + esc(d.short) + '</b></button>';
      }).join('') + '</div>' +
      '<p class="cp-f">꺼진 칸은 그날 자료가 없는 동인입니다. 다른 날 자료로 채우지 않습니다.</p>' +
      '</section>';
  }

  function strip() {
    var ds = arr(DATA && DATA.archive_dates), i = ds.indexOf(UI.date);
    var e = (DAY && DAY.edition) || {};
    return '<div class="mstrip">' +
      '<button type="button" class="ms-b" data-day="-1" aria-label="이전 지면"' + (i > 0 ? '' : ' disabled') + '>‹</button>' +
      '<button type="button" class="ms-c" data-sheet="days" aria-haspopup="dialog"><b class="num">' + esc(slash(UI.date)) + ' ' + esc(e.weekday || '') + '</b><span>지난 지면 ' + ds.length + '일 · 누르면 목록</span></button>' +
      '<button type="button" class="ms-b" data-day="1" aria-label="다음 지면"' + (i >= 0 && i < ds.length - 1 ? '' : ' disabled') + '>›</button>' +
      '</div>';
  }

  function dayList(limit) {
    var idx = arr(DATA && DATA.archive_index).slice().reverse();
    if (limit) idx = idx.slice(0, limit);
    return idx.map(function (d) {
      return '<li><button type="button" data-open="' + esc(d.date) + '" aria-current="' + (d.date === UI.date) + '"><b class="num">' + esc(d.date.slice(5).replace('-', '/')) + ' ' + esc(d.weekday || '') + '</b><span>' + esc(d.title) + '</span></button></li>';
    }).join('');
  }

  function renderRail() {
    $('rail').innerHTML = compass() + strip() +
      '<div class="rail-h"><b>지난 지면</b><button type="button" data-sheet="days" aria-haspopup="dialog">모두 보기</button></div>' +
      '<ul class="days">' + dayList(8) + '</ul>';
  }

  /* ───────── 칼럼 ───────── */
  function body(it) {
    var ps = arr(it.body).filter(Boolean);
    function para(t, cls) {
      var h = esc(t).replace(/\(해석\)/g, '<span class="itp">(해석)</span>');
      return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + h + '</p>';
    }
    if (!ps.length) return '';
    var rest = ps.slice(1);
    return '<div class="col">' + para(ps[0], 'lede') +
      (rest.length ? '<div class="rest" id="rest"' + (UI.open ? '' : ' hidden') + '>' + rest.map(function (t) { return para(t); }).join('') + '</div>' +
        '<button type="button" class="more" id="more" aria-expanded="' + UI.open + '" aria-controls="rest">' + (UI.open ? '접기' : '칼럼 이어 읽기 · ' + rest.length + '문단' + (it.outlook || it.question ? ' · 전망' : '')) + ' <svg class="ar" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') +
      '</div>';
  }

  function figure(f) {
    if (!f || !arr(f.labels).length || arr(f.labels).length !== arr(f.values).length) return '';
    var vs = arr(f.values).map(Number);
    var lo = Math.min(0, Math.min.apply(null, vs)), hi = Math.max(0, Math.max.apply(null, vs)), span = (hi - lo) || 1;
    var z = (-lo / span) * 100;
    var s = srcById(f.source_id);
    return '<figure class="fig"><div class="fig-h"><b>' + esc(f.label) + '</b><span>' + esc(f.basis || '') + (f.unit ? ' · ' + esc(f.unit) : '') + '</span></div>' +
      '<ul class="hb" style="--z:' + z.toFixed(2) + '%">' + arr(f.labels).map(function (l, i) {
        var v = vs[i]; if (isNaN(v)) return '';
        var w = Math.abs(v) / span * 100, left = v < 0 ? z - w : z;
        return '<li><span class="lb">' + esc(l) + '</span><span class="tr"><i class="' + (v < 0 ? 'neg' : '') + '" style="left:' + left.toFixed(2) + '%;width:' + Math.max(w, .6).toFixed(2) + '%;animation-delay:' + (i * 40) + 'ms"></i></span><b class="num">' + (v > 0 && lo < 0 ? '+' : '') + esc(fmt(v)) + '</b></li>';
      }).join('') + '</ul>' +
      '<figcaption>' + esc(f.note || '') + (s ? '' : '') + '</figcaption></figure>';
  }

  function lens(o) {
    if (!o) return '';
    var g = arr(o.grow), s = arr(o.shift);
    if (!g.length && !s.length) return '';
    function col(cls, t, list) {
      if (!list.length) return '';
      return '<div class="lens-c ' + cls + '"><div class="t">' + t + '</div><ul>' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
    }
    return '<section class="lens" aria-label="전망 렌즈"><div class="lens-h"><b>전망 렌즈</b><span>해석 · 자료실 편집, 공식 전망치 아님</span></div><div class="lens-g">' +
      col('up', '<span aria-hidden="true">↗</span> 수요가 늘어날 쪽', g) + col('dn', '<span aria-hidden="true">↘</span> 줄거나 바뀔 쪽', s) + '</div></section>';
  }

  function sources(it) {
    var list = arr(it.source_ids).map(srcById).filter(Boolean);
    if (!list.length) return '';
    return '<ul class="srcs" aria-label="출처">' + list.map(function (s) {
      var lic = s.license || {}, u = safeUrl(s.url), a = String(s.track || '').toUpperCase() === 'A';
      // 휴대폰: 배지 · 기관·날짜 · 원문 제목 링크 · 라이선스를 펼쳐 적는다. 큰 화면: 배지 + «기관·날짜 ↗» 칩 한 개(제목·라이선스는 링크 설명에).
      var who = esc(s.name) + ' · ' + esc(slash(s.published)), tip = esc((s.title || '') + (lic.name ? ' — ' + lic.name : ''));
      return '<li><span class="bd' + (a ? '' : ' b') + '" title="' + esc(lic.name || '') + '">' + (a ? '재가공 허용' : '사실만 요약') + '</span>' +
        (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" title="' + tip + '" aria-label="' + who + ' 원문 «' + esc(s.title) + '»' + (lic.name ? ', ' + esc(lic.name) : '') + '">' +
            '<span class="sw">' + who + '</span><span class="st">원문 «' + esc(s.title) + '»</span> ↗</a>'
          : '<span class="sw">' + who + '</span><span class="st">' + esc(s.title) + '</span>') +
        '<span class="sl">' + esc(lic.name || '') + '</span></li>';
    }).join('') + '</ul>';
  }

  function renderArticle() {
    var its = items(), el = $('art');
    if (!its.length) { el.innerHTML = '<p class="empty">이 날의 지면이 없습니다.</p>'; return; }
    UI.item = Math.max(0, Math.min(its.length - 1, UI.item));
    var it = its[UI.item], d = driverOf(it.driver);
    var keys = arr(it.key_numbers).slice(0, 3), fig = figure(it.figure);
    el.innerHTML =
      '<div class="art-h"><button type="button" class="drv" data-driver="' + esc(it.driver) + '" aria-haspopup="dialog" aria-label="' + esc(d.name) + ' 칼럼 모아 보기"><i>' + esc(d.no) + '</i>' + esc(d.name) + '<span class="ar" aria-hidden="true">↗</span></button>' +
        '<span class="nx num">' + pad(UI.item + 1) + ' / ' + pad(its.length) + '</span>' +
        (window.JCScrap ? window.JCScrap.btn({
          id: 'outlook:' + (it.date || UI.date) + ':' + (it.id || it.driver || (UI.item + 1)),
          sec: 'outlook',
          date: it.date || UI.date,
          cat: d.name || '',
          title: it.title,
          summary: [it.kicker, it.lead, arr(it.body)[0]].filter(Boolean).join(' '),
          url: '../outlook/?date=' + encodeURIComponent(it.date || UI.date) + '#i' + (UI.item + 1)
        }) : '') + '</div>' +
      '<h2>' + esc(it.title) + '</h2>' +
      '<p class="byl"><b>칼럼</b><span>' + esc(it.kicker || '') + '</span><span class="num">' + esc(slash(it.date)) + '</span></p>' +
      body(it) +
      ((keys.length || fig) ? '<div class="data' + (fig ? ' has-fig' : '') + '">' +
        (keys.length ? '<ul class="keys">' + keys.map(function (k) {
          return '<li><span class="l">' + esc(k.label) + '</span><span class="v num">' + esc(k.value) + '</span><span class="n">' + esc(k.note || '') + '</span></li>';
        }).join('') + '</ul>' : '') + fig + '</div>' : '') +
      (function () {
        var l = lens(it.outlook), q = it.question ? '<p class="ask"><b>상담에서 물어볼 것</b>' + esc(it.question) + '</p>' : '';
        return (l || q) ? '<div class="after' + (l && q ? ' two' : '') + '">' + l + q + '</div>' : '';
      })() +
      '<div class="art-f">' + sources(it) + '<span class="pn"><button type="button" data-go="-1" aria-label="이전 칼럼"' + (UI.item ? '' : ' disabled') + '>←</button><button type="button" data-go="1" aria-label="다음 칼럼"' + (UI.item < its.length - 1 ? '' : ' disabled') + '>다음 칼럼 →</button></span></div>';
  }

  function renderSide() {
    var its = items(), counts = {}, total = 0;
    arr(DATA.archive_index).forEach(function (d) { arr(d.items).forEach(function (x) { counts[x.driver] = (counts[x.driver] || 0) + 1; total++; }); });
    var mx = Math.max.apply(null, Object.keys(counts).map(function (k) { return counts[k]; }).concat([1]));
    $('side').innerHTML =
      '<section class="card"><h4>이 지면의 칼럼</h4><ol class="toc">' + its.map(function (it, i) {
        return '<li><button type="button" data-item="' + i + '" aria-current="' + (i === UI.item) + '"><b class="num">' + pad(i + 1) + '</b><span>' + esc(it.title) + '</span></button></li>';
      }).join('') + '</ol></section>' +
      '<section class="card"><h4>동인별 칼럼 · ' + arr(DATA.archive_dates).length + '일</h4><ul class="bars">' + drivers().map(function (d) {
        var v = counts[d.id] || 0;
        return '<li><span>' + esc(d.short) + '</span><span class="tr"><i style="transform:scaleX(' + (v / mx).toFixed(3) + ')"></i></span><b class="num">' + v + '</b></li>';
      }).join('') + '</ul><p class="note" style="margin-top:6px">칼럼 ' + total + '편. 자료가 없던 날의 동인은 세지 않았습니다.</p></section>' +
      '';
  }

  function renderMast() {
    var e = (DAY && DAY.edition) || {}, its = items(), it = its[UI.item] || {};
    $('mDate').textContent = slash(e.date) + ' ' + (e.weekday || '');
    $('mRead').textContent = (e.reading_minutes || 5) + '분 읽기';
    $('mDekNo').textContent = its.length ? pad(UI.item + 1) : '';
    var tx = $('mDek'), sub = it.subtitle || it.title || '';
    if (tx.textContent !== sub) { tx.textContent = sub; tx.classList.remove('swap'); void tx.offsetWidth; tx.classList.add('swap'); }
    $('mCount').textContent = '칼럼 ' + its.length + '편 · 동인 ' + drivers().length + '개 중';
  }

  function render(anim) {
    if (!DAY) return;
    renderMast(); renderRail(); renderArticle(); renderSide();
    var a = $('art');
    a.toggleAttribute('data-fold', !!$('more') && !UI.open);   // 휴대폰: 접힌 동안 전망 렌즈·질문도 함께 접는다
    if (anim && !reduced()) { a.classList.remove('turn', 'back'); void a.offsetWidth; a.classList.add('turn'); if (UI.dir < 0) a.classList.add('back'); }
    try { history.replaceState(null, '', location.pathname + '?date=' + UI.date + (UI.item ? '#i' + (UI.item + 1) : '')); } catch (err) {}
  }

  function go(i) {
    var n = items().length; if (!n) return;
    var t = Math.max(0, Math.min(n - 1, i));
    if (t === UI.item) return;
    UI.dir = t > UI.item ? 1 : -1; UI.item = t; UI.open = false; render(true);
    if (window.innerWidth < 1000) { var a = $('art'); if (a.getBoundingClientRect().top < 0) a.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); }
  }

  /* ───────── 불러오기 ───────── */
  function get(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function loadDay(date, item) {
    var it = item || 0;
    if (cache[date]) { DAY = cache[date]; UI.date = date; UI.item = it; UI.open = false; render(true); return; }
    get(BASE + 'archive/' + date + '.json').then(function (d) {
      cache[date] = d; DAY = d; UI.date = date; UI.item = it; UI.open = false; render(true);
    }).catch(function () { DAY = DATA; UI.date = (DATA.edition || {}).date; UI.item = 0; render(false); });
  }

  /* ───────── 시트 ───────── */
  var lastFocus = null;
  function closeSheet() {
    var s = document.querySelector('.sheet'); if (!s) return;
    s.classList.remove('open'); document.documentElement.classList.remove('is-locked');
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function openSheet(title, html) {
    closeSheet();
    lastFocus = document.activeElement;
    var s = document.createElement('div');
    s.className = 'sheet';
    s.innerHTML = '<div class="sheet-in" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sh-h"><b>' + esc(title) + '</b><button type="button" class="sh-x" data-close>닫기</button></div>' + html + '</div>';
    document.body.appendChild(s);
    document.documentElement.style.setProperty('--sw', (window.innerWidth - document.documentElement.clientWidth) + 'px');
    document.documentElement.classList.add('is-locked');
    requestAnimationFrame(function () { s.classList.add('open'); var x = s.querySelector('[data-close]'); if (x) x.focus(); });
    s.addEventListener('click', function (e) {
      if (e.target === s || e.target.closest('[data-close]')) { closeSheet(); return; }
      var o = e.target.closest('[data-open]');
      if (o) { var date = o.getAttribute('data-open'), oi = o.getAttribute('data-oi'); closeSheet(); openAt(date, oi); }
    });
  }
  function openAt(date, itemId) {
    var idx = arr(DATA.archive_index).filter(function (d) { return d.date === date; })[0];
    var order = 0;
    if (idx && itemId) { var sorted = arr(idx.items).slice().sort(function (a, b) { return a.order - b.order; }); sorted.forEach(function (x, i) { if (x.id === itemId) order = i; }); }
    if (date === UI.date) { UI.dir = order >= UI.item ? 1 : -1; UI.item = order; UI.open = false; render(true); }
    else loadDay(date, order);
  }
  function sheetDays() { openSheet('지난 지면 · ' + arr(DATA.archive_dates).length + '일', '<ul class="res days">' + dayList(0) + '</ul>'); }
  function sheetDriver(id) {
    var d = driverOf(id), rows = [];
    arr(DATA.archive_index).slice().reverse().forEach(function (day) {
      arr(day.items).forEach(function (x) { if (x.driver === id) rows.push({ date: day.date, wd: day.weekday, x: x }); });
    });
    openSheet(d.no + ' ' + d.name + ' · 칼럼 ' + rows.length + '편',
      '<p class="note">' + esc(d.sub || '') + ' — 이 동인의 칼럼을 최근 지면부터 모았습니다.</p>' +
      (rows.length ? '<ul class="res">' + rows.map(function (r) {
        return '<li><button type="button" data-open="' + esc(r.date) + '" data-oi="' + esc(r.x.id) + '" aria-current="' + (r.date === UI.date && (items()[UI.item] || {}).id === r.x.id) + '"><b class="num">' + esc(slash(r.date)) + '</b><span class="tw"><span class="tt">' + esc(r.x.title) + '</span><em>' + esc(r.wd || '') + '요일 지면</em></span></button></li>';
      }).join('') + '</ul>' : '<p class="empty">아직 이 동인의 칼럼이 없습니다.</p>'));
  }

  /* ───────── 입력 ───────── */
  document.addEventListener('click', function (e) {
    if (e.target.closest('.sheet')) return;
    var t;
    if ((t = e.target.closest('[data-item]'))) { go(+t.getAttribute('data-item')); return; }
    if ((t = e.target.closest('[data-go]'))) { go(UI.item + (+t.getAttribute('data-go'))); return; }
    if ((t = e.target.closest('[data-driver]'))) { sheetDriver(t.getAttribute('data-driver')); return; }
    if ((t = e.target.closest('[data-sheet="days"]'))) { sheetDays(); return; }
    if ((t = e.target.closest('[data-open]'))) { openAt(t.getAttribute('data-open')); return; }
    if ((t = e.target.closest('[data-day]'))) {
      var ds = arr(DATA.archive_dates), i = ds.indexOf(UI.date) + (+t.getAttribute('data-day'));
      if (i >= 0 && i < ds.length) { UI.dir = +t.getAttribute('data-day'); loadDay(ds[i], 0); }
      return;
    }
    if ((t = e.target.closest('#more'))) {
      UI.open = !UI.open;
      var r = $('rest'); if (r) r.hidden = !UI.open;
      $('art').toggleAttribute('data-fold', !UI.open);
      t.setAttribute('aria-expanded', String(UI.open));
      t.innerHTML = (UI.open ? '접기' : '칼럼 이어 읽기 · ' + (r ? r.children.length : 0) + '문단' + (document.querySelector('#art .after') ? ' · 전망' : '')) + ' <svg class="ar" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeSheet(); return; }
    if (document.querySelector('.sheet')) return;
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if (e.key === 'ArrowRight') go(UI.item + 1);
    if (e.key === 'ArrowLeft') go(UI.item - 1);
  });
  $('pvT').addEventListener('click', function () {
    var o = $('pvB').hidden; $('pvB').hidden = !o; this.setAttribute('aria-expanded', String(o)); $('pvL').textContent = o ? '접기' : '펼치기';
  });

  /* 다른 섹터에서 ?q=로 들어오면: 동인 이름이면 그 동인 모음을, 아니면 제목에 그 말이 든 칼럼 목록을 연다. */
  function nq(s) { return String(s || '').toLowerCase().replace(/[\s·・ㆍ._\-()]/g, ''); }
  function urlQuery(q) {
    if (!q) return;
    var k = nq(q);
    var d = drivers().filter(function (x) { var a = nq(x.name), b = nq(x.short), c = nq(x.sub); return a === k || b === k || (k.length > 1 && (a.indexOf(k) >= 0 || c.indexOf(k) >= 0)); })[0];
    if (d) { sheetDriver(d.id); return; }
    var rows = [];
    arr(DATA.archive_index).slice().reverse().forEach(function (day) { arr(day.items).forEach(function (x) { if (nq(x.title).indexOf(k) >= 0) rows.push({ date: day.date, x: x }); }); });
    if (!rows.length) return;
    openSheet('칼럼 찾기 · ' + q, '<ul class="res">' + rows.slice(0, 30).map(function (r) {
      return '<li><button type="button" data-open="' + esc(r.date) + '" data-oi="' + esc(r.x.id) + '"><b class="num">' + esc(slash(r.date)) + '</b><span class="tw"><span class="tt">' + esc(r.x.title) + '</span><em>' + esc(driverOf(r.x.driver).name) + '</em></span></button></li>';
    }).join('') + '</ul>');
  }

  function boot(d) {
    DATA = d; cache[(d.edition || {}).date] = d;
    var p = new URLSearchParams(location.search), want = p.get('date'), q = (p.get('q') || '').trim();
    var h = (location.hash || '').replace('#', ''), it = /^i([1-9])$/.test(h) ? +h.slice(1) - 1 : 0;
    var d0 = validDate(want) && arr(d.archive_dates).indexOf(want) >= 0 ? want : (d.edition || {}).date;
    if (d0 === (d.edition || {}).date) { DAY = d; UI.date = d0; UI.item = it; render(false); }
    else loadDay(d0, it);
    urlQuery(q);
  }
  get(BASE + 'outlook.json').then(boot).catch(function () {
    $('art').innerHTML = '<p class="empty">지면을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>';
  });
})();
