/**
 * assets/sector-motion.js — 세 섹터 기법 템플릿 엔진 (window.JCSectorMotion)
 * - 데일리브리핑(briefing): 타이포 슬램(Typo Slam) + 숫자 없는 활판 리빌 예비 연출
 * - 잡아웃룩(outlook): 연도 데이터 스크럽(Year Data Scrub) + 전망 트랙 예비 연출
 * - 이머징 인더스트리(emerging): 키네틱 마퀴 + 광학 스포트라이트 + 키워드 마퀴 예비 연출
 * 규범: CONSTITUTION 제2조(지어내기 0 — 원문 검증 수치·연도만 사용) · DESIGN §2(GPU transform/opacity 전용)
 */
(function () {
  'use strict';
  if (window.JCSectorMotion) return;

  var STORE_KEY = 'jc-sector-motion';
  var root = document.documentElement;
  var activeRaf = 0;
  var activeCountEl = null;
  var activeCountText = '';
  var scrollCleanup = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function arr(v) {
    return Array.isArray(v) ? v : [];
  }

  function prefersReduced() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function getSavedStill() {
    try {
      return localStorage.getItem(STORE_KEY) === 'still';
    } catch (e) {
      return false;
    }
  }

  function isStill() {
    return getSavedStill() || prefersReduced() || root.hasAttribute('data-jc-imm');
  }

  function syncRootAttr() {
    var still = isStill();
    root.setAttribute('data-jc-sm', still ? 'still' : 'on');
    Array.prototype.forEach.call(document.querySelectorAll('.sm-toggle'), function (btn) {
      btn.setAttribute('aria-pressed', String(still));
      var lbl = btn.querySelector('.sm-toggle-txt');
      if (lbl) lbl.textContent = still ? '연출 켜기' : '모션 정지';
    });
  }

  /* 카운트업 도중 정지/탭 숨김으로 rAF를 끊으면 화면 숫자가 중간값에 멈춘다 — 원래 값으로 되돌린다 */
  function restoreCount() {
    if (activeCountEl) activeCountEl.textContent = activeCountText;
    activeCountEl = null;
    activeCountText = '';
  }

  function stopCount() {
    if (activeRaf) {
      cancelAnimationFrame(activeRaf);
      activeRaf = 0;
    }
    restoreCount();
  }

  function setStill(flag) {
    try {
      localStorage.setItem(STORE_KEY, flag ? 'still' : 'on');
    } catch (e) {}
    if (flag) stopCount();
    syncRootAttr();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      root.setAttribute('data-jc-sm-hidden', '1');
      stopCount();
    } else {
      root.removeAttribute('data-jc-sm-hidden');
    }
  });

  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () { syncRootAttr(); }).observe(root, {
      attributes: true,
      attributeFilter: ['data-jc-imm']
    });
  }

  function toggleHtml() {
    var still = isStill();
    return '<button type="button" class="sm-toggle" aria-pressed="' + String(still) + '" aria-label="화면 모션 정지 전환">' +
      '<svg class="sm-toggle-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
      '<rect x="3" y="3" width="4" height="10" rx="1"/><rect x="9" y="3" width="4" height="10" rx="1"/></svg>' +
      '<span class="sm-toggle-txt">' + (still ? '연출 켜기' : '모션 정지') + '</span></button>';
  }

  function bindToggleClicks(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.sm-toggle'), function (btn) {
      if (btn._smBound) return;
      btn._smBound = true;
      btn.addEventListener('click', function () {
        setStill(!getSavedStill());
      });
    });
  }

  /* ── 숫자 파싱 (접두/접미/단위 100% 보존, 지어내기 0) ── */
  function parseFirstNumber(text) {
    var str = String(text == null ? '' : text);
    var m = str.match(/(-?\d[\d,]*(?:\.\d+)?)/);
    if (!m) return null;
    var raw = m[1];
    var num = parseFloat(raw.replace(/,/g, ''));
    if (!isFinite(num)) return null;
    var dec = raw.indexOf('.') >= 0 ? raw.split('.')[1].length : 0;
    var hasComma = raw.indexOf(',') >= 0;
    return {
      prefix: str.slice(0, m.index),
      suffix: str.slice(m.index + raw.length),
      target: num,
      dec: dec,
      hasComma: hasComma,
      original: str
    };
  }

  function formatNumber(val, meta) {
    var fixed = meta.dec > 0 ? val.toFixed(meta.dec) : String(Math.round(val));
    if (meta.hasComma) {
      var parts = fixed.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      fixed = parts.join('.');
    }
    return meta.prefix + fixed + meta.suffix;
  }

  function animateCount(el, text) {
    var meta = parseFirstNumber(text);
    if (!meta || isStill() || document.hidden) {
      stopCount();
      el.textContent = String(text);
      return;
    }
    stopCount();
    activeCountEl = el;
    activeCountText = String(text);
    var start = 0;
    var dur = 360;
    var from = meta.target > 100 ? meta.target * 0.72 : 0;
    function step(ts) {
      if (!start) start = ts;
      if (isStill() || document.hidden) {
        el.textContent = meta.original;
        activeRaf = 0;
        activeCountEl = null;
        activeCountText = '';
        return;
      }
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = from + (meta.target - from) * eased;
      el.textContent = p >= 1 ? meta.original : formatNumber(cur, meta);
      if (p < 1) {
        activeRaf = requestAnimationFrame(step);
      } else {
        activeRaf = 0;
        activeCountEl = null;
        activeCountText = '';
      }
    }
    activeRaf = requestAnimationFrame(step);
  }

  /* ========================================================================
     1. 데일리브리핑 — 타이포 슬램 (Typo Slam)
     ======================================================================== */
  function enhanceBriefing(cardEl, item) {
    if (!cardEl || !item) return;
    var prev = cardEl.querySelector('.sm-slam-head');
    if (prev) prev.parentNode.removeChild(prev);

    var kns = arr(item.key_numbers).filter(function (k) {
      return k && parseFirstNumber(k.value);
    });
    var hasNum = kns.length > 0;
    var primary = hasNum ? kns[0] : null;

    var box = document.createElement('div');
    box.className = 'sm-slam-head';
    if (hasNum) {
      box.innerHTML =
        '<div class="sm-slam-row">' +
          '<div class="sm-slam-hero">' +
            '<span class="sm-slam-label">' + esc(primary.label || '핵심 수치') + '</span>' +
            '<span class="sm-slam-value num" data-sm-count="' + esc(primary.value) + '">' + esc(primary.value) + '</span>' +
            (primary.delta ? '<span class="sm-slam-delta">' + esc(primary.delta) + '</span>' : '') +
          '</div>' +
          toggleHtml() +
        '</div>' +
        '<span class="sm-slam-rule" aria-hidden="true"></span>';
      cardEl.removeAttribute('data-sm-fallback');
    } else {
      /* 숫자 없는 자료 → 활판 헤드라인 리빌 예비 연출 */
      var summaryLine = item.kicker || (item.three_step && item.three_step.what) || '';
      box.innerHTML =
        '<div class="sm-slam-row">' +
          '<div class="sm-slam-hero"><span class="sm-slam-label">지면 핵심 브리프</span></div>' +
          toggleHtml() +
        '</div>' +
        (summaryLine ? '<p class="sm-slam-note">' + esc(summaryLine.slice(0, 90)) + '</p>' : '') +
        '<span class="sm-slam-rule" aria-hidden="true"></span>';
      cardEl.setAttribute('data-sm-fallback', 'editorial-reveal');
    }

    var headTarget = cardEl.querySelector('.card-h') || cardEl;
    var h3 = headTarget.querySelector('h3');
    if (h3 && h3.parentNode) {
      h3.parentNode.insertBefore(box, h3);
    } else {
      headTarget.insertBefore(box, headTarget.firstChild);
    }

    bindToggleClicks(box);

    cardEl.classList.remove('sm-active-slam');
    if (!isStill()) {
      void cardEl.offsetWidth;
      cardEl.classList.add('sm-active-slam');
      if (hasNum) {
        var valEl = box.querySelector('[data-sm-count]');
        if (valEl) animateCount(valEl, primary.value);
      }
    }
  }

  /* ========================================================================
     2. 잡아웃룩 — 연도 데이터 스크럽 (Year Data Scrub)
     ======================================================================== */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* 본문에 연도가 하나뿐일 때(«지금 → 앞으로» 예비 연출로 떨어질 때) 도표(figure) 라벨에서 시점을 찾는다.
     라벨이 「2026년 12월 현황」처럼 연·월이면 버튼도 연·월로 적고, 도표 이름과 값을 읽기 문장으로 쓴다. */
  function figureYearStops(item) {
    var fig = item.figure || {};
    var labels = arr(fig.labels), values = arr(fig.values);
    if (labels.length < 2 || labels.length !== values.length) return [];
    var name = String(fig.label || '').trim();
    var out = [], seen = {};
    labels.forEach(function (lb, i) {
      var s = String(lb == null ? '' : lb).trim();
      var mm = s.match(/(19[5-9]\d|20\d{2})\s*년\s*(\d{1,2})\s*월/);
      var ym = mm ? mm[0] : (s.match(/(19[5-9]\d|20\d{2}|2100)/) || [''])[0];
      if (!ym) return;
      var key = ym.replace(/\s+/g, '');
      if (seen[key]) return;
      seen[key] = 1;
      var y = ym.slice(0, 4);
      var val = String(values[i] == null ? '' : values[i]);
      var rest = s.replace(ym, '').replace(/^[\s·,\-]+/, '').trim();
      var text = [name ? name + ' ' + val : val, rest].filter(Boolean).join(' · ');
      var mo = mm ? +mm[2] : 0;
      out.push({ year: y, text: text, label: mo ? y + '년 ' + mo + '월' : '', ym: mo ? y + '.' + pad2(mo) : '' });
    });
    return out.sort(function (a, b) { return a.year - b.year; }).slice(0, 6);
  }

  function stopLabel(st) { return st.label || (st.year + '년'); }

  function extractYearStops(item) {
    var pool = [];
    if (item.title) pool.push(String(item.title));
    if (item.subtitle) pool.push(String(item.subtitle));
    arr(item.key_numbers).forEach(function (k) {
      if (!k) return;
      pool.push([k.label, k.value, k.note].filter(Boolean).join(' '));
    });
    arr(item.body).forEach(function (p) {
      if (!p) return;
      String(p).split(/(?<=[.!?다])\s+/).forEach(function (s) {
        if (s && s.trim()) pool.push(s.trim());
      });
    });

    var byYear = {};
    var yrRe = /\b(19[5-9]\d|20\d{2}|2100)(?=년|\b|[^\d])/g;
    pool.forEach(function (sentence) {
      var m;
      yrRe.lastIndex = 0;
      while ((m = yrRe.exec(sentence)) !== null) {
        var y = m[1];
        if (!byYear[y]) {
          byYear[y] = sentence.length > 120 ? sentence.slice(0, 118) + '…' : sentence;
        }
      }
    });

    var stops = Object.keys(byYear).sort().slice(0, 6).map(function (y) {
      return { year: y, text: byYear[y] };
    });
    if (stops.length >= 2) return stops;
    var fromFigure = figureYearStops(item);
    return fromFigure.length >= 2 ? fromFigure : stops;
  }

  function enhanceOutlook(artEl, item) {
    if (!artEl || !item) return;
    if (scrollCleanup) { scrollCleanup(); scrollCleanup = null; }
    var prev = artEl.querySelector('.sm-scrub');
    if (prev) prev.parentNode.removeChild(prev);

    var stops = extractYearStops(item);
    var box = document.createElement('section');
    box.className = 'sm-scrub';
    box.setAttribute('aria-label', '연도별 전망 스크럽');

    if (stops.length >= 2) {
      var spanLabel = stops[0].ym && stops[stops.length - 1].ym
        ? stops[0].ym + ' → ' + stops[stops.length - 1].ym
        : stops[0].year + ' → ' + stops[stops.length - 1].year;
      box.innerHTML =
        '<div class="sm-scrub-top">' +
          '<div class="sm-scrub-title"><span class="sm-dot" aria-hidden="true"></span><span>연도 데이터 스크럽</span><span class="sm-scrub-span num">' + esc(spanLabel) + '</span></div>' +
          toggleHtml() +
        '</div>' +
        '<div class="sm-scrub-track-wrap" aria-hidden="true"><span class="sm-scrub-needle"></span></div>' +
        '<div class="sm-scrub-nodes" role="group" aria-label="연도 선택">' +
          stops.map(function (st, idx) {
            return '<button type="button" class="sm-scrub-btn" data-sm-idx="' + idx + '" aria-pressed="' + String(idx === 0) + '">' + esc(stopLabel(st)) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="sm-scrub-readout" aria-live="polite"><b>' + esc(stopLabel(stops[0])) + '</b>' + esc(stops[0].text) + '</div>';
      artEl.removeAttribute('data-sm-fallback');

      var curIdx = 0;
      var needle = box.querySelector('.sm-scrub-needle');
      var readout = box.querySelector('.sm-scrub-readout');
      var btns = Array.prototype.slice.call(box.querySelectorAll('.sm-scrub-btn'));

      var selectStop = function (idx, animate) {
        curIdx = Math.max(0, Math.min(stops.length - 1, idx));
        var ratio = stops.length > 1 ? (curIdx + 1) / stops.length : 1;
        if (needle) needle.style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
        btns.forEach(function (b, bi) {
          b.setAttribute('aria-pressed', String(bi === curIdx));
        });
        if (readout) {
          readout.innerHTML = '<b>' + esc(stopLabel(stops[curIdx])) + '</b>' + esc(stops[curIdx].text);
          if (animate && !isStill()) {
            readout.classList.remove('sm-swap');
            void readout.offsetWidth;
            readout.classList.add('sm-swap');
          }
        }
      };

      selectStop(0, false);

      box.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.sm-scrub-btn');
        if (b) selectStop(+b.getAttribute('data-sm-idx'), true);
      });
      box.addEventListener('keydown', function (e) {
        if (!e.target.classList || !e.target.classList.contains('sm-scrub-btn')) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          var next = (curIdx + (e.key === 'ArrowRight' ? 1 : -1) + stops.length) % stops.length;
          selectStop(next, true);
          if (btns[next]) btns[next].focus();
          e.preventDefault();
        }
      });
    } else {
      /* 연도·수치 부족 자료 → «지금 → 앞으로» 전망 스크롤 트랙 예비 연출 */
      var leadLine = item.subtitle || item.kicker || (arr(item.body)[0] || '').slice(0, 100);
      box.setAttribute('data-sm-fallback', 'horizon-track');
      artEl.setAttribute('data-sm-fallback', 'horizon-track');
      box.innerHTML =
        '<div class="sm-scrub-top">' +
          '<div class="sm-scrub-title"><span class="sm-dot" aria-hidden="true"></span><span>전망 흐름</span></div>' +
          toggleHtml() +
        '</div>' +
        '<div class="sm-horizon-labels"><span>지금</span><span>앞으로</span></div>' +
        '<div class="sm-scrub-track-wrap" aria-hidden="true"><span class="sm-scrub-needle"></span></div>' +
        (leadLine ? '<div class="sm-scrub-readout">' + esc(leadLine) + '</div>' : '');

      var hNeedle = box.querySelector('.sm-scrub-needle');
      var ticking = false;
      var onScroll = function () {
        if (ticking || isStill()) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          var r = artEl.getBoundingClientRect();
          var vh = window.innerHeight || 800;
          var prog = Math.max(0.12, Math.min(1, (vh - r.top) / Math.max(240, r.height + vh * 0.35)));
          if (hNeedle) hNeedle.style.transform = 'scaleX(' + prog.toFixed(3) + ')';
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      scrollCleanup = function () { window.removeEventListener('scroll', onScroll); };
    }

    var byline = artEl.querySelector('.byl') || artEl.querySelector('h2');
    if (byline && byline.parentNode) {
      byline.parentNode.insertBefore(box, byline.nextSibling);
    } else {
      artEl.insertBefore(box, artEl.firstChild);
    }
    bindToggleClicks(box);
  }

  /* ========================================================================
     3. 이머징 인더스트리 — 키네틱 마퀴 + 스포트라이트
     ======================================================================== */
  function enhanceEmerging(artEl, item, opts) {
    if (!artEl || !item) return;
    opts = opts || {};
    var prev = artEl.querySelector('.sm-marquee-box');
    if (prev) prev.parentNode.removeChild(prev);

    var kns = arr(item.key_numbers).filter(function (k) { return k && (k.value || k.label); });
    var hasNums = kns.length > 0;
    var tokens = [];

    if (hasNums) {
      kns.forEach(function (k) {
        tokens.push({ label: k.label || '', value: k.value || '' });
      });
      if (item.market && item.market.title) {
        tokens.push({ label: '시장 지표', value: item.market.title });
      }
      artEl.removeAttribute('data-sm-fallback');
    } else {
      /* 숫자 없는 자료 → 산업 분류·플레이어·신직무 키워드 마퀴 예비 연출 */
      if (opts.sector && opts.sector.no) tokens.push({ label: '산업', value: opts.sector.no + '차 산업' });
      if (opts.cat && opts.cat.name) tokens.push({ label: '분야', value: opts.cat.name });
      arr(item.players).slice(0, 4).forEach(function (pl) {
        var name = typeof pl === 'string' ? pl : (pl && pl.name);
        if (name) tokens.push({ label: '주요 기관', value: name });
      });
      if (item.jobs && arr(item.jobs.new).length) {
        arr(item.jobs.new).slice(0, 3).forEach(function (j) {
          var jn = typeof j === 'string' ? j : (j && (j.title || j.name));
          if (jn) tokens.push({ label: '신직무', value: jn });
        });
      }
      if (!tokens.length && item.title) {
        tokens.push({ label: '신산업', value: item.title.slice(0, 28) });
      }
      artEl.setAttribute('data-sm-fallback', 'keyword-marquee');
    }

    var makeItems = function (isDup) {
      return tokens.map(function (tk) {
        return '<span class="sm-marquee-item' + (isDup ? ' sm-marquee-dup' : '') + '"' + (isDup ? ' aria-hidden="true"' : '') + '>' +
          (tk.label ? '<span>' + esc(tk.label) + '</span>' : '') +
          '<b>' + esc(tk.value) + '</b></span>';
      }).join('');
    };

    var box = document.createElement('div');
    box.className = 'sm-marquee-box';
    box.setAttribute('aria-label', hasNums ? '핵심 수치 마퀴' : '핵심 키워드 마퀴');
    box.innerHTML =
      '<div class="sm-marquee-head">' +
        '<span class="sm-strip-meta"><span class="sm-dot" aria-hidden="true"></span><span>' + (hasNums ? '핵심 지표 마퀴 · 스포트라이트' : '핵심 키워드 마퀴') + '</span></span>' +
        toggleHtml() +
      '</div>' +
      '<div class="sm-marquee-viewport">' +
        '<div class="sm-marquee-track">' + makeItems(false) + makeItems(true) + '</div>' +
      '</div>';

    var h3 = artEl.querySelector('h3');
    if (h3 && h3.parentNode) {
      h3.parentNode.insertBefore(box, h3.nextSibling);
    } else {
      artEl.insertBefore(box, artEl.firstChild);
    }
    bindToggleClicks(box);

    /* 광학 스포트라이트: .keys 목록 항목에 포인터·키보드·탭 강조 */
    var keyList = artEl.querySelector('.keys');
    if (keyList && keyList.children.length > 0) {
      keyList.classList.add('sm-spot-zone');
      var items = Array.prototype.slice.call(keyList.children);
      items.forEach(function (li) {
        if (!li.hasAttribute('tabindex')) li.setAttribute('tabindex', '0');
      });
      var setSpot = function (target) {
        if (!target || isStill()) {
          keyList.classList.remove('sm-has-spot');
          items.forEach(function (li) { li.classList.remove('sm-spot-on'); });
          return;
        }
        keyList.classList.add('sm-has-spot');
        items.forEach(function (li) { li.classList.toggle('sm-spot-on', li === target); });
      };
      keyList.addEventListener('pointerover', function (e) {
        var li = e.target.closest && e.target.closest('.sm-spot-zone > li');
        if (li) setSpot(li);
      });
      keyList.addEventListener('pointerleave', function () { setSpot(null); });
      keyList.addEventListener('focusin', function (e) {
        var li = e.target.closest && e.target.closest('.sm-spot-zone > li');
        if (li) setSpot(li);
      });
      keyList.addEventListener('focusout', function (e) {
        if (!keyList.contains(e.relatedTarget)) setSpot(null);
      });
      keyList.addEventListener('click', function (e) {
        var li = e.target.closest && e.target.closest('.sm-spot-zone > li');
        if (!li) return;
        setSpot(li.classList.contains('sm-spot-on') ? null : li);
      });
    }
  }

  /* ── 박뮤 대리용 선언형 템플릿 헬퍼: 자료 칸(제목·숫자·한 줄 설명·출처)만 넣으면 자동 연출 ── */
  function renderTemplate(sector, slot) {
    slot = slot || {};
    var wrap = document.createElement('article');
    wrap.className = 'sm-tpl-card';
    var numList = slot.number ? [{ label: slot.label || '핵심 수치', value: String(slot.number) + (slot.unit || ''), delta: slot.note || '' }] : [];
    var item = {
      title: slot.title || '',
      kicker: slot.summary || '',
      subtitle: slot.summary || '',
      key_numbers: numList,
      body: slot.summary ? [slot.summary] : []
    };
    wrap.innerHTML =
      '<h3>' + esc(slot.title || '') + '</h3>' +
      (slot.summary ? '<p class="byl">' + esc(slot.summary) + '</p>' : '') +
      (slot.source ? '<p class="sm-slam-note">출처: ' + esc(slot.source) + '</p>' : '');
    enhance(sector, wrap, item);
    return wrap;
  }

  function enhance(sector, container, item, opts) {
    syncRootAttr();
    if (!container || !item) return;
    if (sector === 'briefing') enhanceBriefing(container, item);
    else if (sector === 'outlook') enhanceOutlook(container, item);
    else if (sector === 'emerging') enhanceEmerging(container, item, opts);
  }

  syncRootAttr();

  window.JCSectorMotion = {
    version: '1.0.0',
    isStill: isStill,
    setStill: setStill,
    enhance: enhance,
    renderTemplate: renderTemplate
  };
})();
