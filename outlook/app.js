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
  function md(d) { return String(d || '').slice(5).replace('-', '/'); }
  function todayKst() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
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
    /* 「오늘」은 지면을 연 날과 어긋난다 — 지면 날짜 기준으로 적고, 최신 지면과 오늘의 관계를 한 줄로 푼다. */
    var ds = datesAsc(), latest = ds[ds.length - 1] || UI.date, today = todayKst();
    var rel = '';
    if (latest && UI.date === latest && today > latest) rel = '최신 지면 ' + md(latest) + ' · 오늘 지면 준비 중';
    else if (latest && UI.date && UI.date !== latest) rel = '보고 있는 지면 ' + md(UI.date) + ' · 최신 지면 ' + md(latest);
    return '<section class="compass" aria-label="아홉 동인">' +
      '<div class="cp-h"><b>아홉 동인</b><span class="num">이 지면 ' + n + ' / ' + drivers().length + '</span></div>' +
      (rel ? '<p class="cp-rel num">' + esc(rel) + '</p>' : '') +
      '<div class="cp-g">' + drivers().map(function (d) {
        var has = on[d.id] != null;
        if (!has) return '<button type="button" class="cp off" disabled aria-label="' + esc(d.name) + ' — 이 날은 칼럼이 없습니다"><i class="num">' + esc(d.no) + '</i><b>' + esc(d.short) + '</b></button>';
        return '<button type="button" class="cp" data-item="' + on[d.id] + '" aria-current="' + (cur.driver === d.id) + '" aria-label="' + esc(d.name) + ' 칼럼"><i class="num">' + esc(d.no) + '</i><b>' + esc(d.short) + '</b></button>';
      }).join('') + '</div>' +
      '<p class="cp-f">꺼진 칸은 그날 자료가 없는 동인입니다. 다른 날 자료로 채우지 않습니다.</p>' +
      '</section>';
  }

  /* archive_dates·archive_index는 최신순으로 보관된다(briefing과 같은 순서).
     화면은 순서를 가정하지 않고 날짜로 정렬해 쓴다 — 「이전/다음 지면」 방향과 목록 순서가 뒤집히지 않게. */
  function datesAsc() { return arr(DATA && DATA.archive_dates).slice().sort(); }
  function indexDesc() {
    return arr(DATA && DATA.archive_index).slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    });
  }

  function strip() {
    var ds = datesAsc(), i = ds.indexOf(UI.date);
    var e = (DAY && DAY.edition) || {};
    return '<div class="mstrip">' +
      '<button type="button" class="ms-b" data-day="-1" aria-label="이전 지면"' + (i > 0 ? '' : ' disabled') + '>‹</button>' +
      '<button type="button" class="ms-c" data-sheet="days" aria-haspopup="dialog"><b class="num">' + esc(slash(UI.date)) + ' ' + esc(e.weekday || '') + '</b><span>전체 지면 · ' + ds.length + '일치(최신 포함) · 누르면 목록</span></button>' +
      '<button type="button" class="ms-b" data-day="1" aria-label="다음 지면"' + (i >= 0 && i < ds.length - 1 ? '' : ' disabled') + '>›</button>' +
      '</div>';
  }

  function dayBtn(d, latest) {
    var cur = d.date === UI.date, isLatest = d.date === latest;
    var bdg = cur ? (isLatest ? '최신 · 현재' : '현재 지면') : (isLatest ? '최신' : '');
    /* 배지는 제목 첫 줄을 잡아먹지 않게 위 한 줄에 두고, 제목은 두 줄 클램프로 읽는다. 넘친 제목은 단추 title로 다 본다. */
    return '<li><button type="button" data-open="' + esc(d.date) + '" aria-current="' + cur + '" title="' + esc(slash(d.date) + ' ' + (d.weekday || '') + ' · ' + (d.title || '')) + '">' +
      '<b class="num">' + esc(md(d.date)) + ' ' + esc(d.weekday || '') + '</b>' +
      '<span class="dy">' + (bdg ? '<em class="bdg' + (cur ? ' cur' : '') + '">' + bdg + '</em>' : '') + '<span class="dt">' + esc(d.title) + '</span></span>' +
      '</button></li>';
  }
  function dayList(limit) {
    var idx = indexDesc();
    if (limit) idx = idx.slice(0, limit);
    var ds = datesAsc(), latest = ds[ds.length - 1] || '';
    return idx.map(function (d) { return dayBtn(d, latest); }).join('');
  }

  function renderRail() {
    var n = arr(DATA && DATA.archive_dates).length;
    $('rail').innerHTML = compass() + strip() +
      '<div class="rail-h"><b>전체 지면 <span class="rail-sep" aria-hidden="true">·</span> <span class="rail-c num">' + n + '일치(최신 포함)</span></b><button type="button" data-sheet="days" aria-haspopup="dialog">모두 보기</button></div>' +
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

  /* ───────── 이어 읽기 ─────────
     이 칼럼의 동인과 같은 주제를 다룬 오늘의 브리핑 카드·신산업 세부분류·노동시장 산책으로 잇는다.
     지면 뿌리(../briefing/)로만 보내면 어느 카드를 읽어야 할지 독자가 다시 찾아야 한다 — 카드까지 딥링크(#카드 id)한다.
     짝을 못 찾은 동인에는 칩을 달지 않는다(없는 주제로 보내지 않는다). */
  var BRIEF = null;
  var DKEY = {
    d1: { brief: ['신혼', '혼인', '출산', '고령', '저출산', '인구', '돌봄'], xl: '' },
    d2: { brief: ['고용', '취업자', '청년', '노동', '실업', '구인', '비경제'], xl: 'labor' },
    d3: { brief: ['플랫폼', '프리랜서', '근무', '워라밸', '유연', '근로'], xl: '' },
    d4: { brief: ['AI', '인공지능', '자동화', '디지털', '반도체', '로봇', '데이터'], xl: 'emg:ai' },
    d5: { brief: ['물가', '경기', '성장', '금리', '소비', '수출', '고용'], xl: 'labor' },
    d6: { brief: ['채용', '투자', '구조조정', '고용', '감원'], xl: '' },
    d7: { brief: ['반도체', '배터리', '이차전지', '로봇', '산업', '수출', '공장'], xl: 'emg:semicon' },
    d8: { brief: ['에너지', '전력', '원전', '탄소', '기후', '재생', '온실'], xl: 'emg:energy' },
    d9: { brief: ['최저임금', '정책', '제도', '법', '지원', '고용보험'], xl: '' }
  };
  var EMG_NAME = { ai: 'AI', semicon: '반도체·패키징', energy: '에너지', battery: '이차전지', robotics: '로보틱스', edu: '교육·재교육', health: '디지털헬스', space: '우주', quantum: '양자', climate: '클린테크', security: '보안', logistics: '물류·모빌리티', fintech: '핀테크', content: '콘텐츠', material: '첨단소재', 'bio-mfg': '바이오 제조', smartfarm: '스마트팜', 'agri-robot': '농업 로봇', resource: '자원·식량', telecom: '통신·네트워크' };
  function loadBrief() {
    get('../briefing/data/briefing.json').then(function (b) {
      BRIEF = { date: String((b.edition || {}).date || ''), cards: arr(b.cards) };
      if (DAY) renderArticle();            /* 브리핑이 늦게 도착해도 지금 칼럼에 칩만 더한다 */
    }).catch(function () { BRIEF = null; });
  }
  function briefFor(it) {
    if (!BRIEF) return null;
    var keys = (DKEY[it.driver] || {}).brief || [];
    for (var i = 0; i < BRIEF.cards.length; i++) {
      var c = BRIEF.cards[i];
      var text = [c.category, c.theme_label, c.title].concat(arr(c.tags)).join(' ');
      for (var k = 0; k < keys.length; k++) if (text.indexOf(keys[k]) >= 0) return c;
    }
    return null;
  }
  function xlinks(it) {
    var out = [], c = briefFor(it);
    if (c) out.push('<a class="xl" href="../briefing/' + (BRIEF.date ? '?date=' + encodeURIComponent(BRIEF.date) : '') + (c.id ? '#' + encodeURIComponent(c.id) : '') + '">' +
      '<span>Today’s Briefing</span><b>' + esc(c.theme_label || c.category || '') + '</b><i aria-hidden="true">↗</i></a>');
    var x = (DKEY[it.driver] || {}).xl || '';
    if (x.indexOf('emg:') === 0) {
      var id = x.slice(4);
      out.push('<a class="xl" href="../emerging/?cat=' + encodeURIComponent(id) + '"><span>신산업</span><b>' + esc(EMG_NAME[id] || id) + '</b><i aria-hidden="true">↗</i></a>');
    } else if (x === 'labor') {
      out.push('<a class="xl" href="../labor/#news"><span>노동시장 산책</span><b>지표로 읽기</b><i aria-hidden="true">↗</i></a>');
    }
    return out.length ? '<div class="xlr" aria-label="이어 읽기">' + out.join('') + '</div>' : '';
  }

  /* 공용 sector-motion(건드리지 않는다)은 읽기 줄을 «<b>연도</b>» + 그 연도가 처음 담긴 문장으로 그려
     «2031년 2031년 22만481명…»처럼 연도가 두 번 겹쳐 읽힌다. 문장 앞머리의 같은 연도를 지우고,
     조사가 바로 붙으면(2027년은·2034년까지·2027년부터) 그 조사까지 연도 표시로 옮긴다. */
  function dedupeScrubReadout(readout) {
    if (!readout) return;
    var b = readout.querySelector('b');
    if (!b) return;
    var node = b.nextSibling;
    if (!node || node.nodeType !== 3) return;
    var label = b.textContent.replace(/\s+/g, ' ').trim();
    var txt = node.nodeValue;
    if (!label || txt.indexOf(label) !== 0) return;
    var after = txt.slice(label.length);
    if (!after) return;
    var pm = after.match(/^(?:부터는|까지는|보다는|에서도|에서는|에는|에도|에서|부터|까지|보다|은|는|에|도|만|의)/);
    if (pm) {
      b.textContent = label + pm[0];
      node.nodeValue = after.slice(pm[0].length).replace(/^\s+/, '');
    } else if (/^\s/.test(after)) {
      node.nodeValue = after.replace(/^\s+/, '');
    } else if (/^[,.;:·—–~…]/.test(after)) {
      node.nodeValue = after;
    }
  }

  /* 연도 스크럽 읽기 줄 다듬기 — 공용 자산은 건드리지 않고 이 지면에서만 덮는다.
     (1) 겹친 연도 제거(dedupeScrubReadout).
     (2) 선택 연도 ↔ 상단 부제(#mDek) 동기화: 공용 sector-motion은 칼럼을 다시 그릴 때마다 첫 연도(가장
         이른 해)를 골라 두어, 부제가 «2031년…»인 d1에 선택은 «2021년»으로 어긋났다. 부제(없으면 제목)에
         든 연도의 단추를 고르고, 다른 칼럼을 거쳐 돌아와도 같은 규칙으로 다시 맞춘다.
     (3) «2020~2021년»처럼 한 문장이 두 해를 함께 담으면 이웃한 두 연도 단추가 같은 문장을 보여 처음 온
         사람이 「눌러도 안 바뀐다」고 오해할 수 있다 — 지금 보는 연도의 문장이 바로 앞 연도와 같을 때만
         읽기 줄 끝에 «2020년과 같은 문장» 꼬리표를 붙인다. */
  function polishScrubReads(box, btns, it) {
    var readout = box.querySelector('.sm-scrub-readout');
    if (!readout) return;
    var texts = [], i;
    for (i = 0; i < btns.length; i++) {        /* 그려지기 전에 한 번씩 눌러 각 연도의 문장을 모은다 */
      btns[i].click();
      dedupeScrubReadout(readout);
      var c = readout.cloneNode(true), b = c.querySelector('b');
      if (b) b.parentNode.removeChild(b);
      texts.push(c.textContent.trim());
    }
    var head = String((it && (it.subtitle || it.title)) || '');
    var hm = head.match(/(19[5-9]\d|20\d{2}|2100)/);
    var want = 0;
    if (hm) {
      for (i = 0; i < btns.length; i++) {
        var bm = btns[i].textContent.match(/(19[5-9]\d|20\d{2}|2100)/);
        if (bm && bm[1] === hm[1]) { want = i; break; }
      }
    }
    btns[want].click();                        /* 부제의 연도(없으면 첫 연도)로 맞춘다 */
    dedupeScrubReadout(readout);
    readout.classList.remove('sm-swap');
    var sync = function () {
      dedupeScrubReadout(readout);
      var cur = -1;
      btns.forEach(function (x, xi) { if (x.getAttribute('aria-pressed') === 'true') cur = xi; });
      var old = readout.querySelector('.sm-scrub-same');
      if (old) old.parentNode.removeChild(old);
      if (cur > 0 && texts[cur] && texts[cur] === texts[cur - 1]) {
        var tag = document.createElement('em');
        tag.className = 'sm-scrub-same';
        tag.textContent = btns[cur - 1].textContent.trim() + '과 같은 문장';
        readout.appendChild(tag);
      }
    };
    box.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.sm-scrub-btn')) sync(); });
    box.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') sync(); });
    sync();
  }

  /* 공용 sector-motion.js(건드리지 않는다)은 연도 스크럽 상단 범위를 «2022.12 → 2027.01»처럼 줄여 적지만
     버튼은 «2022년 12월»·«2027년 1월»로 적어, 한 카드 안에서 두 표기가 어긋난다. 상단 범위를 버튼과
     같은 «YYYY년 M월 → YYYY년 M월» 꼴로 맞춘다. 비교 시점이 없어 «전망 흐름» 예비 연출로 떨어진 카드에는
     「비교 시점 없음」 캡션을 단다(지금→앞으로 화살표가 실제 비교 자료처럼 읽히지 않게). */
  function polishScrub(el, it) {
    var box = el && el.querySelector('.sm-scrub');
    if (!box) return;
    var btns = Array.prototype.slice.call(box.querySelectorAll('.sm-scrub-btn'));
    var span = box.querySelector('.sm-scrub-span');
    if (btns.length >= 2 && span) {
      span.textContent = btns[0].textContent.trim() + ' → ' + btns[btns.length - 1].textContent.trim();
      polishScrubReads(box, btns, it);
      return;
    }
    if (box.getAttribute('data-sm-fallback') === 'horizon-track') {
      var title = box.querySelector('.sm-scrub-title');
      if (title && !title.querySelector('.sm-scrub-none')) {
        var cap = document.createElement('span');
        cap.className = 'sm-scrub-span sm-scrub-none';
        cap.textContent = '비교 시점 없음';
        title.appendChild(cap);
      }
      box.setAttribute('aria-label', '전망 흐름 — 비교 시점 없음');
    }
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
      xlinks(it) +
      '<div class="art-f">' + sources(it) + '<span class="pn"><button type="button" data-go="-1" aria-label="이전 칼럼"' + (UI.item ? '' : ' disabled') + '>←</button><button type="button" data-go="1" aria-label="다음 칼럼"' + (UI.item < its.length - 1 ? '' : ' disabled') + '>다음 칼럼 →</button></span></div>';
    if (window.JCSectorMotion) {
      window.JCSectorMotion.enhance('outlook', el, it);
      polishScrub(el, it);
    }
  }

  function renderSide() {
    var its = items(), counts = {}, total = 0;
    arr(DATA.archive_index).forEach(function (d) { arr(d.items).forEach(function (x) { counts[x.driver] = (counts[x.driver] || 0) + 1; total++; }); });
    var mx = Math.max.apply(null, Object.keys(counts).map(function (k) { return counts[k]; }).concat([1]));
    $('side').innerHTML =
      '<section class="card"><h4>이 지면의 칼럼</h4><ol class="toc">' + its.map(function (it, i) {
        return '<li><button type="button" data-item="' + i + '" aria-current="' + (i === UI.item) + '"><b class="num">' + pad(i + 1) + '</b><span>' + esc(it.title) + '</span></button></li>';
      }).join('') + '</ol></section>' +
      '<section class="card"><h4>동인별 칼럼 · 지면 ' + arr(DATA.archive_dates).length + '일치(최신 포함)</h4><ul class="bars">' + drivers().map(function (d) {
        var v = counts[d.id] || 0;
        return '<li><span>' + esc(d.short) + '</span><span class="tr"><i style="transform:scaleX(' + (v / mx).toFixed(3) + ')"></i></span><b class="num">' + v + '</b></li>';
      }).join('') + '</ul><p class="note" style="margin-top:6px">칼럼 ' + total + '편. 자료가 없던 날의 동인은 세지 않았습니다.</p></section>' +
      '';
  }

  function renderMast() {
    var e = (DAY && DAY.edition) || {}, its = items(), it = its[UI.item] || {};
    $('mDate').textContent = slash(e.date) + ' ' + (e.weekday || '') + (e.no ? ' · 제' + e.no + '호' : '');
    $('mRead').textContent = (e.reading_minutes || 5) + '분 읽기';
    $('mRead').hidden = false; var rdot = $('mReadDot'); if (rdot) rdot.hidden = false;   /* 2026-12-31: 로딩 중 감춰 둔 읽기 시간·구분점을 데이터를 그린 뒤 되돌린다 */
    $('mDekNo').textContent = its.length ? pad(UI.item + 1) : '';
    var tx = $('mDek'), sub = it.subtitle || it.title || '';
    if (tx.textContent !== sub) { tx.textContent = sub; tx.classList.remove('swap'); void tx.offsetWidth; tx.classList.add('swap'); }
    /* «동인 9개 중»처럼 «중»만 남기던 문구를 실제 의미에 맞게 마무리한다 — 이 지면에 칼럼이 있는 동인 수를 센다. */
    var act = {}; its.forEach(function (x) { act[x.driver] = 1; });
    var nAct = Object.keys(act).length, nAll = drivers().length;
    $('mCount').textContent = '칼럼 ' + its.length + '편 · 동인 ' + (nAct === nAll ? nAll + '개 전체' : nAll + '개 중 ' + nAct + '개');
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
    /* 바깥 .sheet가 화면을 덮는 대화 상자다 — .sheet가 페이드인 되는 동안 안쪽 .sheet-in에
       role=dialog가 붙어 있으면 core.js가 겹을 둘로 세어, 닫을 때 history.back()을 두 번 불러
       이전 화면으로 튕긴다(2026-12-22 실측). emerging과 같이 바깥 한 겹만 대화 상자로 둔다. */
    s.setAttribute('role', 'dialog');
    s.setAttribute('aria-modal', 'true');
    s.setAttribute('aria-label', title);
    /* 머리(제목·닫기)는 스크롤 밖에 고정하고 본문(.sh-bd)만 굴린다 — 목록이 길어도 닫기 단추가 화면을 벗어나지 않는다. */
    s.innerHTML = '<div class="sheet-in"><div class="sh-h"><b>' + esc(title) + '</b><button type="button" class="sh-x" data-close>닫기</button></div><div class="sh-bd">' + html + '</div></div>';
    document.body.appendChild(s);
    document.documentElement.style.setProperty('--sw', (window.innerWidth - document.documentElement.clientWidth) + 'px');
    document.documentElement.classList.add('is-locked');
    requestAnimationFrame(function () { s.classList.add('open'); var x = s.querySelector('[data-close]'); if (x) x.focus(); });
    s.addEventListener('click', function (e) {
      if (e.target === s || e.target.closest('[data-close]')) { closeSheet(); return; }
      var dr = e.target.closest('[data-driver]');
      if (dr) { closeSheet(); sheetDriver(dr.getAttribute('data-driver')); return; }
      var o = e.target.closest('[data-open]');
      if (o) { var date = o.getAttribute('data-open'), oi = o.getAttribute('data-oi'); closeSheet(); openAt(date, oi); return; }
      var jp = e.target.closest('[data-mon]');
      if (jp) {
        var sec = s.querySelector('[data-mg="' + jp.getAttribute('data-mon') + '"]');
        Array.prototype.forEach.call(s.querySelectorAll('.mchip'), function (c) {
          if (c === jp) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
        });
        if (sec) sec.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      }
    });
    /* 월 구간을 손으로 굴려도 지금 보고 있는 달 칩이 켜지게 한다. */
    var bd0 = s.querySelector('.sh-bd');
    if (bd0 && bd0.querySelector('.mg')) {
      var chips0 = s.querySelectorAll('.mchip'), raf = 0;
      bd0.addEventListener('scroll', function () {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var bdR = bd0.getBoundingClientRect(), curKey = '', secs = bd0.querySelectorAll('.mg');
          Array.prototype.forEach.call(secs, function (m) { if (m.getBoundingClientRect().top <= bdR.top + 58) curKey = m.getAttribute('data-mg'); });
          if (!curKey && secs.length) curKey = secs[0].getAttribute('data-mg');
          Array.prototype.forEach.call(chips0, function (c) {
            if (c.getAttribute('data-mon') === curKey) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
          });
        });
      }, { passive: true });
    }
  }
  function openAt(date, itemId) {
    var idx = arr(DATA.archive_index).filter(function (d) { return d.date === date; })[0];
    var order = 0;
    if (idx && itemId) { var sorted = arr(idx.items).slice().sort(function (a, b) { return a.order - b.order; }); sorted.forEach(function (x, i) { if (x.id === itemId) order = i; }); }
    if (date === UI.date) { UI.dir = order >= UI.item ? 1 : -1; UI.item = order; UI.open = false; render(true); }
    else loadDay(date, order);
  }
  function monthsDesc() {
    var groups = [], map = {};
    indexDesc().forEach(function (d) {
      var key = d.date.slice(0, 7);
      if (!map[key]) { map[key] = { key: key, y: d.date.slice(0, 4), m: +d.date.slice(5, 7), days: [] }; groups.push(map[key]); }
      map[key].days.push(d);
    });
    return groups;
  }
  function sheetDays() {
    var idx = indexDesc(), gs = monthsDesc(), ds = datesAsc(), latest = ds[ds.length - 1] || '';
    var years = {}; gs.forEach(function (g) { years[g.y] = 1; });
    var multiYear = Object.keys(years).length > 1;
    var chips = gs.map(function (g) {
      var label = (multiYear ? g.y + '년 ' : '') + g.m + '월';
      return '<button type="button" class="mchip" data-mon="' + g.key + '"' + (g === gs[0] ? ' aria-current="true"' : '') +
        ' aria-label="' + g.y + '년 ' + g.m + '월 · ' + g.days.length + '개 지면으로 이동"><span>' + esc(label) + '</span> <span class="n num">· ' + g.days.length + '</span></button>';
    }).join('');
    var sections = gs.map(function (g) {
      return '<section class="mg" id="mg-' + g.key + '" data-mg="' + g.key + '" aria-labelledby="mg-h-' + g.key + '">' +
        '<h4 class="mg-h" id="mg-h-' + g.key + '"><span>' + g.y + '년 ' + g.m + '월</span><em class="num">' + g.days.length + '개 지면</em></h4>' +
        '<ul class="res days">' + g.days.map(function (d) { return dayBtn(d, latest); }).join('') + '</ul></section>';
    }).join('');
    openSheet('전체 지면 · ' + idx.length + '일치(최신 포함)', '<div class="mchips" aria-label="월별 구간으로 이동">' + chips + '</div>' + sections);
  }
  function sheetDriver(id) {
    var d = driverOf(id), rows = [];
    indexDesc().forEach(function (day) {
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
      var ds = datesAsc(), i = ds.indexOf(UI.date) + (+t.getAttribute('data-day'));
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
    if (e.defaultPrevented) return;             /* 연도 스크럽 버튼의 ←/→ 는 스크럽 안에서만 움직인다 */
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
    indexDesc().forEach(function (day) { arr(day.items).forEach(function (x) { if (nq(x.title).indexOf(k) >= 0) rows.push({ date: day.date, x: x }); }); });
    if (!rows.length) { sheetNotFound(q); return; }
    openSheet('칼럼 찾기 · ' + q, '<ul class="res">' + rows.slice(0, 30).map(function (r) {
      return '<li><button type="button" data-open="' + esc(r.date) + '" data-oi="' + esc(r.x.id) + '"><b class="num">' + esc(slash(r.date)) + '</b><span class="tw"><span class="tt">' + esc(r.x.title) + '</span><em>' + esc(driverOf(r.x.driver).name) + '</em></span></button></li>';
    }).join('') + '</ul>');
  }
  /* 밖에서 보낸 낱말(?q=)로 아무것도 못 찾으면 화면을 그대로 두지 않고, 동인 아홉을 골라 보게 한다. */
  function sheetNotFound(q) {
    openSheet('찾지 못했습니다 · ' + q, '<p class="note">「' + esc(q) + '」가 제목에 든 칼럼이 아직 없습니다. 아래 동인에서 골라 보세요.</p>' +
      '<div class="res-drv">' + drivers().map(function (d) {
        return '<button type="button" data-driver="' + esc(d.id) + '"><b>' + esc(d.no) + '</b><span>' + esc(d.name) + '</span><em>' + esc(d.sub || '') + '</em></button>';
      }).join('') + '</div>');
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
  get(BASE + 'outlook.json').then(function (d) { boot(d); loadBrief(); }).catch(function () {
    $('mDate').textContent = '지면을 불러오지 못했습니다';
    $('art').innerHTML = '<p class="empty">지면을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>';
  });
})();
