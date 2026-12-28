/* landofy/studio-tools.js — Track 05 스피치·발표·면접 무음 노래방 프롬프터 & Track 06 만년필 보정 전자서명·전자인감 스튜디오 */
(function () {
  'use strict';

  /* ── 1. 스피치·발표·면접 무음 노래방 프롬프터 (Track 05) ── */
  function initKaraoke() {
    var wrap = document.getElementById('lf-karaoke-card');
    var stage = document.getElementById('lf-kr-stage');
    var stageBox = document.getElementById('lf-kr-stage-box');
    var timeEl = document.getElementById('lf-kr-time');
    var targetLbl = document.getElementById('lf-kr-target-lbl');
    var statusEl = document.getElementById('lf-kr-status');
    var trackEl = document.getElementById('lf-kr-track');
    var fillEl = document.getElementById('lf-kr-fill');
    var playBtn = document.getElementById('lf-kr-play');
    /* 재생 단추 아이콘 — 웹폰트에 없는 유니코드 글리프(▶·⏸) 대신 인라인 SVG(2026-12-28 박뮤 QA 후속) */
    var KR_PLAY = '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>';
    var KR_PAUSE = '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4.4" height="14" rx="1" fill="currentColor"/><rect x="13.6" y="5" width="4.4" height="14" rx="1" fill="currentColor"/></svg>';
    var resetBtn = document.getElementById('lf-kr-reset');
    var secSel = document.getElementById('lf-kr-sec');
    var spdRange = document.getElementById('lf-kr-spd');
    var spdVal = document.getElementById('lf-kr-spd-val');
    var sizeSel = document.getElementById('lf-kr-size');
    var editBtn = document.getElementById('lf-kr-edit-btn');
    var editor = document.getElementById('lf-kr-editor');
    var input = document.getElementById('lf-kr-input');
    var statsEl = document.getElementById('lf-kr-stats');
    var metaEl = document.getElementById('lf-kr-meta');
    if (!wrap || !stage) return;

    var DEFAULT_SCRIPT = [
      '안녕하십니까. 사용자 문제를 데이터와 실행으로 풀어내는 지원자입니다. 저는 지원 직무에서 바로 기여할 수 있는 세 가지 기준을 갖고 있습니다.',
      '첫째, 현장의 병목을 수치로 정의합니다. 이전 프로젝트에서 이탈 구간을 직접 분석해 불필요한 단계를 줄이고 완료율을 눈에 띄게 끌어올렸습니다.',
      '둘째, 팀과 빠르게 기준을 맞춥니다. 작업 전 체크리스트와 중간 공유 시점을 먼저 합의해 일정 지연을 막아 왔습니다.',
      '셋째, 배포 이후까지 책임집니다. 피드백을 기록하고 다음 개선으로 연결하는 습관으로, 입사 첫 90일 안에 팀이 믿고 맡길 수 있는 실무자가 되겠습니다. 감사합니다.'
    ].join('\n\n');

    var currentScript = DEFAULT_SCRIPT;
    try {
      var saved = localStorage.getItem('lf_karaoke_script_v1');
      if (saved && saved.trim()) currentScript = saved;
    } catch (e) {}

    var targetSec = 60;
    var speed = 1.0;
    var playing = false;
    var elapsedMs = 0;
    var lastT = null;
    var rafId = 0;
    var timeline = [];
    var reduceMotion = false;
    try { reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

    /* ── 하단 «이전 · 이 트랙 완료 · 다음» 막대(.lf-dock, position:fixed)가 가사 글자 위를 덮지 않게 한다.
       글자를 따라가는 스크롤은 안쪽 상자만 움직이고(예전에는 scrollIntoView가 «페이지까지» 끌고 가
       상자 아래쪽이 막대 밑으로 들어갔다 — 2026-12-09 제보), 페이지는 상자가 막대에 닿았을 때만
       필요한 만큼만 밀어 올린다. */
    function dockClearance() {
      var dock = document.querySelector('.lf-dock');
      if (!dock) return 0;
      var dr = dock.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      if (dr.width < 2 || dr.top >= vh) return 0;   /* 막대가 화면 밖이면 겹치지 않는다 */
      return dr.top;
    }
    function keepPrompterClear(behavior, maxShift) {
      if (!stageBox) return;
      var dockTop = dockClearance();
      if (!dockTop) return;
      var br = stageBox.getBoundingClientRect();
      if (br.width < 2) return;                     /* 다른 트랙이면 상자가 숨어 있다 */
      var over = br.bottom - (dockTop - 12);
      if (over <= 0.5) return;
      /* 너무 멀리 있으면(상자가 화면 아래에 걸쳐 있다) 사용자를 끌고 가지 않는다 — 읽고 있을 때만 밀어 올린다 */
      if (over > (maxShift || 240)) return;
      var maxY = (document.documentElement.scrollHeight || 0) - (window.innerHeight || 0);
      var target = Math.min(maxY, (window.scrollY || 0) + over);
      if (target - (window.scrollY || 0) < 0.5) return;   /* 이미 끝까지 내려왔다 */
      try { window.scrollTo({ top: target, behavior: behavior || (reduceMotion ? 'auto' : 'smooth') }); }
      catch (e) { window.scrollTo(0, target); }
    }
    function followActiveChar(el) {
      if (!stageBox || !el) return;
      var br = stageBox.getBoundingClientRect();
      if (br.width < 2) return;
      var er = el.getBoundingClientRect();
      var pad = 48;
      if (er.top >= br.top + pad && er.bottom <= br.bottom - pad) return;
      /* 안쪽 상자 좌표로 바꿔 «줄 높이의 1/3» 자리에 앉힌다 — 페이지 스크롤은 건드리지 않는다 */
      var inner = er.top - br.top + stageBox.scrollTop;
      var want = Math.max(0, inner - stageBox.clientHeight * 0.34);
      try { stageBox.scrollTo({ top: want, behavior: reduceMotion ? 'auto' : 'smooth' }); }
      catch (e) { stageBox.scrollTop = want; }
    }

    function fmtTime(ms) {
      var s = Math.max(0, ms / 1000);
      var m = Math.floor(s / 60);
      var r = Math.floor(s % 60);
      var t = Math.floor((s * 10) % 10);
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0') + '.' + t;
    }
    function fmtTarget(sec) {
      return '/ ' + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    }
    function updateStats(text) {
      var clean = String(text || '').trim();
      var w = clean.length;
      var n = clean.replace(/\s/g, '').length;
      var est = Math.round(w / 5.7);
      if (statsEl) statsEl.textContent = '공백 포함 ' + w + '자 · 제외 ' + n + '자 (권장 약 ' + est + '초)';
      if (metaEl) metaEl.textContent = '총 ' + w + '자 (권장 약 ' + est + '초)';
    }
    function charWeight(ch) {
      if (ch === '.' || ch === '!' || ch === '?') return 3.6;
      if (ch === ',' || ch === '·' || ch === ';') return 2.2;
      if (ch === ' ') return 0.45;
      return 1.0;
    }
    function renderProgress() {
      var totalMs = (targetSec * 1000) / speed;
      var frac = totalMs > 0 ? Math.min(1, Math.max(0, elapsedMs / totalMs)) : 0;
      if (timeEl) timeEl.textContent = fmtTime(elapsedMs);
      if (fillEl) fillEl.style.transform = 'scaleX(' + frac.toFixed(4) + ')';

      var activeEl = null;
      for (var i = 0; i < timeline.length; i++) {
        var it = timeline[i];
        var p = 0;
        if (frac >= it.end) p = 100;
        else if (frac > it.start) {
          p = ((frac - it.start) / (it.end - it.start)) * 100;
          activeEl = it.el;
        }
        it.el.style.setProperty('--p', p.toFixed(1) + '%');
        it.el.classList.toggle('active-char', it.el === activeEl);
      }

      if (activeEl && playing) followActiveChar(activeEl);

      var eff = elapsedMs / 1000;
      wrap.classList.remove('state-warn', 'state-done', 'state-over');
      if (statusEl) {
        if (eff === 0 && !playing) statusEl.textContent = '준비 완료 · 시작을 누르세요';
        else if (eff > targetSec + 0.5) { wrap.classList.add('state-over'); statusEl.textContent = '시간 초과 · 속도를 높여 보세요'; }
        else if (eff / targetSec >= 0.985) { wrap.classList.add('state-done'); statusEl.textContent = '완료 · 딱 맞는 페이스입니다'; }
        else if (eff / targetSec >= 0.75) { wrap.classList.add('state-warn'); statusEl.textContent = playing ? '마무리 구간 · 차분히 닫으세요' : '일시정지 (마무리 구간)'; }
        else statusEl.textContent = playing ? '진행 중 · 색상을 따라 읽으세요' : '일시정지';
      }
    }

    function buildStage(text) {
      stage.innerHTML = '';
      timeline = [];
      var paras = String(text || '').replace(/\r\n/g, '\n').split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (!paras.length) {
        stage.innerHTML = '<p class="lf-item-desc">대본이 비어 있습니다. 위의 대본 편집 버튼을 눌러 텍스트를 입력해 주세요.</p>';
        updateStats('');
        return;
      }
      var raw = [];
      var totalW = 0;
      paras.forEach(function (para, pi) {
        var pEl = document.createElement('p');
        pEl.className = 'lf-kr-para';
        Array.from(para).forEach(function (ch) {
          var sp = document.createElement('span');
          sp.className = 'lf-k-char';
          sp.textContent = ch;
          pEl.appendChild(sp);
          var w = charWeight(ch);
          raw.push({ el: sp, s: totalW, e: totalW + w });
          totalW += w;
        });
        stage.appendChild(pEl);
        if (pi < paras.length - 1) totalW += 4.5;
      });
      timeline = raw.map(function (it) {
        var sf = it.s / totalW;
        var ef = it.e / totalW;
        it.el.addEventListener('click', function () {
          elapsedMs = sf * ((targetSec * 1000) / speed);
          renderProgress();
          /* 읽기 시작한 자리부터 막대에 가리지 않게 — 한 번만 조용히 밀어 올린다 */
          keepPrompterClear('auto', 200);
        });
        return { el: it.el, start: sf, end: ef };
      });
      updateStats(text);
      renderProgress();
    }

    function tick(now) {
      if (!playing) return;
      if (lastT === null) lastT = now;
      elapsedMs += (now - lastT);
      lastT = now;
      var totalMs = (targetSec * 1000) / speed;
      renderProgress();
      if (elapsedMs >= totalMs) {
        elapsedMs = totalMs;
        playing = false;
        if (playBtn) playBtn.innerHTML = KR_PLAY + '<span>다시 시작</span>';
        renderProgress();
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function togglePlay() {
      var totalMs = (targetSec * 1000) / speed;
      if (!playing && elapsedMs >= totalMs - 10) elapsedMs = 0;
      if (!playing) keepPrompterClear();
      playing = !playing;
      if (playing) {
        if (playBtn) playBtn.innerHTML = KR_PAUSE + '<span>일시정지</span>';
        lastT = null;
        rafId = requestAnimationFrame(tick);
      } else {
        if (playBtn) playBtn.innerHTML = KR_PLAY + '<span>계속하기</span>';
        cancelAnimationFrame(rafId);
        renderProgress();
      }
    }

    function resetKr() {
      playing = false;
      cancelAnimationFrame(rafId);
      elapsedMs = 0;
      lastT = null;
      if (playBtn) playBtn.innerHTML = KR_PLAY + '<span>시작</span>';
      if (stageBox) stageBox.scrollTo({ top: 0, behavior: 'smooth' });
      renderProgress();
    }

    if (playBtn) playBtn.addEventListener('click', togglePlay);
    if (resetBtn) resetBtn.addEventListener('click', resetKr);
    /* 5트랙으로 들어올 때·창 크기가 바뀔 때·가사를 안쪽에서 스크롤할 때 자리를 맞춘다.
       (페이지를 직접 스크롤하는 중에는 끼어들지 않는다 — 밀어 올릴 양이 240px을 넘으면 그대로 둔다) */
    document.addEventListener('lf-step-change', function (e) {
      if (!e.detail || Number(e.detail.step) !== 5) return;
      setTimeout(function () { keepPrompterClear(); }, 380);
    });
    var clearTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(clearTimer);
      clearTimer = setTimeout(function () { keepPrompterClear('auto'); }, 220);
    });
    if (stageBox) {
      var boxTimer = 0;
      stageBox.addEventListener('scroll', function () {
        clearTimeout(boxTimer);
        boxTimer = setTimeout(function () { keepPrompterClear('smooth', 200); }, 320);
      }, { passive: true });
    }
    if (trackEl) {
      trackEl.addEventListener('click', function (e) {
        var r = trackEl.getBoundingClientRect();
        var ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        elapsedMs = ratio * ((targetSec * 1000) / speed);
        renderProgress();
      });
    }
    if (secSel) {
      secSel.addEventListener('change', function () {
        var prev = (targetSec * 1000) / speed;
        var frac = prev > 0 ? elapsedMs / prev : 0;
        targetSec = Number(secSel.value || 60);
        if (targetLbl) targetLbl.textContent = fmtTarget(targetSec);
        elapsedMs = frac * ((targetSec * 1000) / speed);
        renderProgress();
      });
    }
    if (spdRange) {
      spdRange.addEventListener('input', function () {
        var prev = (targetSec * 1000) / speed;
        var frac = prev > 0 ? elapsedMs / prev : 0;
        speed = Number(spdRange.value || 1);
        if (spdVal) spdVal.textContent = speed.toFixed(2) + 'x';
        elapsedMs = frac * ((targetSec * 1000) / speed);
        renderProgress();
      });
    }
    if (sizeSel) {
      sizeSel.addEventListener('change', function () {
        stage.classList.remove('size-sm', 'size-md', 'size-lg');
        stage.classList.add(sizeSel.value);
      });
    }
    function setEditor(open) {
      if (!editor) return;
      editor.hidden = !open;
      if (open && input) {
        input.value = currentScript;
        updateStats(input.value);
        input.focus();
      }
    }
    if (editBtn) editBtn.addEventListener('click', function () { setEditor(editor ? editor.hidden : true); });
    var closeBtn = document.getElementById('lf-kr-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { setEditor(false); });
    if (input) input.addEventListener('input', function () { updateStats(input.value); });
    var applyBtn = document.getElementById('lf-kr-apply');
    if (applyBtn && input) {
      applyBtn.addEventListener('click', function () {
        var safe = (window.JCPiiMask && typeof window.JCPiiMask.mask === 'function') ? window.JCPiiMask.mask(input.value.trim()).text : input.value.trim();
        currentScript = safe;
        try { localStorage.setItem('lf_karaoke_script_v1', currentScript); } catch (e) {}
        resetKr();
        buildStage(currentScript);
        setEditor(false);
      });
    }
    var restoreBtn = document.getElementById('lf-kr-restore');
    if (restoreBtn && input) restoreBtn.addEventListener('click', function () { input.value = DEFAULT_SCRIPT; updateStats(DEFAULT_SCRIPT); });
    var clearBtn = document.getElementById('lf-kr-clear');
    if (clearBtn && input) clearBtn.addEventListener('click', function () { input.value = ''; updateStats(''); input.focus(); });

    document.addEventListener('keydown', function (e) {
      var panel = document.getElementById('lf-step-5');
      if (!panel || !panel.classList.contains('active')) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); resetKr(); }
    });

    if (targetLbl) targetLbl.textContent = fmtTarget(targetSec);
    buildStage(currentScript);
  }

  /* ── 2. 손글씨 보정 전자서명 & 한글·한자 전자인감 패드 (Track 06 · 100% 로컬 · 외부 CDN 0) ── */
  function initSignature() {
    var pad = document.getElementById('lf-sg-pad');
    var cv = document.getElementById('lf-sg-cv');
    if (!pad || !cv) return;
    var ctx = cv.getContext('2d');
    var hint = document.getElementById('lf-sg-hint');
    var sgX = document.getElementById('lf-sg-x');
    var sgBase = document.getElementById('lf-sg-base');
    var nameEl = document.getElementById('lf-sg-name');
    var wEl = document.getElementById('lf-sg-w');
    var wValEl = document.getElementById('lf-sg-w-val');
    var undoBtn = document.getElementById('lf-sg-undo');
    var clearBtn = document.getElementById('lf-sg-clear');
    var doneBtn = document.getElementById('lf-sg-done');
    var outBox = document.getElementById('lf-sg-out');
    var imgEl = document.getElementById('lf-sg-img');
    var brushesBox = document.getElementById('lf-sg-brushes');
    var stabEl = document.getElementById('lf-sg-stab');
    var stabValEl = document.getElementById('lf-sg-stab-val');
    var drawTab = document.getElementById('lf-sg-draw-tab');
    var typeTab = document.getElementById('lf-sg-type-tab');
    var sealTab = document.getElementById('lf-sg-seal-tab');
    var typeBox = document.getElementById('lf-sg-type-box');
    var sealBox = document.getElementById('lf-sg-seal-box');
    var drawTools = document.getElementById('lf-sg-draw-tools');
    var sealTextEl = document.getElementById('lf-sg-seal-text');
    var sealInCb = document.getElementById('lf-sg-seal-in');
    var sealShapesBox = document.getElementById('lf-sg-seal-shapes');
    var sealInvertBtn = document.getElementById('lf-sg-seal-invert');

    var COLORS = [['#111827', '먹색'], ['#1d4ed8', '블루'], ['#0f3d2e', '딥그린'], ['#c81e1e', '인주레드']];
    var FONTS = [
      ['"Gungsuh","Batang",Georgia,serif', '궁서·붓체'],
      ['"Batang","AppleMyungjo","Times New Roman",serif', '명조·정자'],
      ['"Segoe Script","Brush Script MT",cursive', '영문 필기'],
      ['Georgia,"Times New Roman",serif', '이탤릭 서명'],
      ['system-ui,-apple-system,sans-serif', '모던 고딕']
    ];
    var mode = 'draw';
    var color = COLORS[0][0];
    var sealColor = '#c81e1e';
    var sealShape = 'circle';
    var sealInvert = false;
    var fontStack = FONTS[0][0];
    var fontItalic = false;
    var brushType = 'fountain';
    var stabLevel = 0.7;
    var strokes = [];
    var cur = null;
    var NIB = -0.66;

    var colorsEl = document.getElementById('lf-sg-colors');
    function syncColorUI(activeHex) {
      if (!colorsEl) return;
      colorsEl.querySelectorAll('.lf-sg-sw').forEach(function (x) {
        x.setAttribute('aria-pressed', x.getAttribute('data-c') === activeHex ? 'true' : 'false');
      });
    }
    if (colorsEl) {
      colorsEl.innerHTML = COLORS.map(function (c, i) {
        return '<button type="button" class="lf-sg-sw" data-c="' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '"><i style="background:' + c[0] + '"></i></button>';
      }).join('');
      colorsEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-c]');
        if (!b) return;
        var picked = b.getAttribute('data-c');
        if (mode === 'seal') {
          sealColor = picked;
        } else {
          color = picked;
          strokes.forEach(function (s) { s.c = color; });
        }
        syncColorUI(picked);
        render();
      });
    }

    var fontsEl = document.getElementById('lf-sg-fonts');
    if (fontsEl) {
      fontsEl.innerHTML = FONTS.map(function (f, i) {
        return '<button type="button" class="lf-sg-fbtn" data-fi="' + i + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '" style="font-family:' + f[0] + (i === 3 ? ';font-style:italic' : '') + '">' + f[1] + '</button>';
      }).join('');
      fontsEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-fi]');
        if (!b) return;
        var fi = Number(b.getAttribute('data-fi') || 0);
        fontStack = FONTS[fi][0];
        fontItalic = fi === 3;
        fontsEl.querySelectorAll('.lf-sg-fbtn').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        render();
      });
    }

    /* ── 수전증·마우스 떨림 강력 보정 엔진 (RDP 단순화 + 가우시안 스무딩 + Catmull-Rom 곡선 보간) ── */
    function rdpSimplify(pts, eps) {
      if (pts.length <= 2 || eps <= 0.1) return pts;
      var a = pts[0], b = pts[pts.length - 1];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.hypot(dx, dy);
      var maxD = 0, idx = 0;
      for (var i = 1; i < pts.length - 1; i++) {
        var d = len > 0.001
          ? Math.abs(dy * pts[i].x - dx * pts[i].y + b.x * a.y - b.y * a.x) / len
          : Math.hypot(pts[i].x - a.x, pts[i].y - a.y);
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD > eps) {
        var left = rdpSimplify(pts.slice(0, idx + 1), eps);
        var right = rdpSimplify(pts.slice(idx), eps);
        return left.slice(0, -1).concat(right);
      }
      return [a, b];
    }

    function catmullRomSpline(pts, sub) {
      if (pts.length < 2) return pts;
      if (pts.length === 2) return pts;
      var out = [];
      for (var i = 0; i < pts.length - 1; i++) {
        var p0 = pts[Math.max(0, i - 1)];
        var p1 = pts[i];
        var p2 = pts[i + 1];
        var p3 = pts[Math.min(pts.length - 1, i + 2)];
        var segDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        var steps = Math.max(2, Math.min(sub, Math.ceil(segDist / 2.2)));
        for (var k = 0; k < steps; k++) {
          var t = k / steps, t2 = t * t, t3 = t2 * t;
          var x = 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
          var y = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
          var tm = p1.t + (p2.t - p1.t) * t;
          var pr = (p1.pr || 1) + ((p2.pr || 1) - (p1.pr || 1)) * t;
          out.push({ x: x, y: y, t: tm, pr: pr });
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    }

    function stabilizePoints(raw, level) {
      if (!raw || raw.length < 3 || level <= 0.01) return raw || [];
      // 1) 최소 거리 리샘플링 (마우스 미세 떨림 제거)
      var minDist = 1.5 + level * 5.0;
      var res = [raw[0]];
      for (var i = 1; i < raw.length; i++) {
        var prev = res[res.length - 1];
        if (Math.hypot(raw[i].x - prev.x, raw[i].y - prev.y) >= minDist || i === raw.length - 1) {
          res.push(raw[i]);
        }
      }
      if (res.length < 3) return res;
      // 2) Ramer-Douglas-Peucker로 고주파 지그재그(수전증) 제거
      var eps = level * 4.2;
      var pts = rdpSimplify(res, eps);
      // 너무 많이 줄어든 짧은 곡선은 원래 리샘플링 점 유지
      if (pts.length < 3 && res.length >= 3) pts = res;
      // 3) 가우시안 이동평균 스무딩 (시작·끝점 고정, 중주파 흔들림 완화)
      var passes = Math.max(1, Math.round(level * 4));
      for (var pass = 0; pass < passes; pass++) {
        if (pts.length < 3) break;
        var sm = [pts[0]];
        for (var j = 1; j < pts.length - 1; j++) {
          var pL2 = pts[Math.max(0, j - 2)], pL1 = pts[j - 1], pC = pts[j], pR1 = pts[j + 1], pR2 = pts[Math.min(pts.length - 1, j + 2)];
          sm.push({
            x: (pL2.x + 4 * pL1.x + 6 * pC.x + 4 * pR1.x + pR2.x) / 16,
            y: (pL2.y + 4 * pL1.y + 6 * pC.y + 4 * pR1.y + pR2.y) / 16,
            t: pC.t,
            pr: pC.pr
          });
        }
        sm.push(pts[pts.length - 1]);
        pts = sm;
      }
      // 4) Catmull-Rom 3차 스플라인으로 매끈한 손글씨 곡선 생성
      return catmullRomSpline(pts, 10);
    }

    function drawStroke(s) {
      var level = typeof s.stab === 'number' ? s.stab : stabLevel;
      var bType = s.brush || brushType;
      var p = stabilizePoints(s.pts, level);
      var n = p.length;
      if (!n) return;

      ctx.save();
      ctx.fillStyle = s.c;
      ctx.strokeStyle = s.c;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 단일 점(찍기)
      if (n < 2) {
        ctx.globalAlpha = bType === 'pencil' ? 0.65 : 1;
        ctx.beginPath();
        ctx.arc(p[0].x, p[0].y, Math.max(0.8, s.w * (bType === 'brush' ? 0.72 : 0.45)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (bType === 'ballpoint') {
        // 볼펜: 균일하고 또렷한 선 + 미세한 시작/끝 정리
        ctx.globalAlpha = 0.94;
        for (var bi = 1; bi < n; bi++) {
          var ba = p[bi - 1], bb = p[bi];
          var bTaper = Math.min(1, 0.78 + (bi / 4) * 0.22) * Math.max(0.55, Math.min(1, (n - bi) / 5));
          ctx.lineWidth = Math.max(0.7, s.w * 0.85 * bTaper * (bb.pr || 1));
          ctx.beginPath();
          ctx.moveTo(ba.x, ba.y);
          ctx.lineTo(bb.x, bb.y);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (bType === 'pencil') {
        // 연필(2B 흑연): 중심 심선 + 종이 결 질감 미세 입자
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = Math.max(0.7, s.w * 0.78);
        ctx.beginPath();
        ctx.moveTo(p[0].x, p[0].y);
        for (var pi = 1; pi < n; pi++) ctx.lineTo(p[pi].x, p[pi].y);
        ctx.stroke();
        for (var pj = 1; pj < n; pj++) {
          var pa = p[pj - 1], pb = p[pj];
          var pd = Math.hypot(pb.x - pa.x, pb.y - pa.y);
          var dots = Math.max(2, Math.min(14, Math.ceil(pd * 1.4)));
          var spread = Math.max(0.9, s.w * 0.62);
          for (var dk = 0; dk < dots; dk++) {
            var frac = dk / dots;
            var seed = Math.sin((pj * 127.1 + dk * 311.7) * 1.37) * 43758.5453;
            var r1 = seed - Math.floor(seed);
            var seed2 = Math.sin((pj * 269.5 + dk * 183.3) * 1.91) * 43758.5453;
            var r2 = seed2 - Math.floor(seed2);
            var gx = pa.x + (pb.x - pa.x) * frac + (r1 - 0.5) * spread * 2;
            var gy = pa.y + (pb.y - pa.y) * frac + (r2 - 0.5) * spread * 2;
            ctx.globalAlpha = 0.22 + r1 * 0.45;
            ctx.fillRect(gx, gy, Math.max(0.7, s.w * 0.24), Math.max(0.7, s.w * 0.24));
          }
        }
        ctx.restore();
        return;
      }

      if (bType === 'brush') {
        // 붓(서예 붓): 기필(강한 첫 눌림) → 행필(속도 감응 굵기 변화) → 수필(긴 테이퍼 + 갈필 붓결)
        var bvf = 0, bwf = s.w * 1.35;
        ctx.globalAlpha = 0.96;
        ctx.beginPath();
        ctx.arc(p[0].x, p[0].y, s.w * 0.68, 0, Math.PI * 2);
        ctx.fill();
        for (var ki = 1; ki < n; ki++) {
          var ka = p[ki - 1], kb = p[ki];
          var kdx = kb.x - ka.x, kdy = kb.y - ka.y;
          var kdist = Math.hypot(kdx, kdy), kdt = Math.max(1, (kb.t || 0) - (ka.t || 0));
          bvf = bvf * 0.8 + Math.min(kdist / kdt, 6) * 0.2;
          var kspd = Math.min(1.85, Math.max(0.32, 1.85 - bvf * 0.58));
          var prog = ki / (n - 1);
          var head = prog < 0.1 ? (0.85 + 0.45 * (1 - prog / 0.1)) : 1;
          var tail = prog > 0.78 ? Math.max(0.14, 1 - ((prog - 0.78) / 0.22) * 0.86) : 1;
          var kw = s.w * 1.38 * kspd * head * tail * (kb.pr || 1);
          bwf = bwf * 0.65 + kw * 0.35;
          ctx.lineWidth = Math.max(0.55, bwf);
          ctx.globalAlpha = prog > 0.84 ? Math.max(0.45, 1 - (prog - 0.84) * 3.0) : 0.96;
          ctx.beginPath();
          ctx.moveTo(ka.x, ka.y);
          ctx.lineTo(kb.x, kb.y);
          ctx.stroke();
          // 끝단 갈필(미세 붓결)
          if (prog > 0.76 && bwf > 1.2) {
            var nx = kdist > 0.1 ? -kdy / kdist : 0;
            var ny = kdist > 0.1 ? kdx / kdist : 0;
            ctx.globalAlpha = 0.28;
            ctx.lineWidth = Math.max(0.4, bwf * 0.22);
            ctx.beginPath();
            ctx.moveTo(ka.x + nx * bwf * 0.36, ka.y + ny * bwf * 0.36);
            ctx.lineTo(kb.x + nx * bwf * 0.36, kb.y + ny * bwf * 0.36);
            ctx.stroke();
          }
        }
        ctx.restore();
        return;
      }

      // 기본: 만년필(Fountain Pen) — 38° 사선 닙 각도 + 속도 감응 + 잉크 맺힘
      var vf = 0, wf = s.w * 0.82;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(p[0].x, p[0].y, s.w * 0.44, 0, Math.PI * 2);
      ctx.fill();
      for (var fi = 1; fi < n; fi++) {
        var fa = p[fi - 1], fb = p[fi];
        var fdx = fb.x - fa.x, fdy = fb.y - fa.y;
        var fdist = Math.hypot(fdx, fdy), fdt = Math.max(1, (fb.t || 0) - (fa.t || 0));
        vf = vf * 0.78 + Math.min(fdist / fdt, 5.5) * 0.22;
        var fspd = Math.min(1.25, Math.max(0.45, 1.28 - vf * 0.36));
        // 사선 닙: 내려긋기·우하향은 굵고, 올려긋기·우상향은 예리하게 가늘어짐
        var fdir = fdist > 0.2 ? 0.36 + 0.64 * Math.abs(Math.sin(Math.atan2(fdy, fdx) - NIB)) : 0.85;
        var fprog = fi / (n - 1);
        var fstart = Math.min(1, 0.58 + fprog * 4.2);
        var fend = fprog > 0.86 ? Math.max(0.26, 1 - ((fprog - 0.86) / 0.14) * 0.74) : 1;
        var ftarget = s.w * 1.15 * fspd * fdir * fstart * fend * (fb.pr || 1);
        wf = wf * 0.62 + ftarget * 0.38;
        ctx.lineWidth = Math.max(0.55, wf);
        ctx.beginPath();
        ctx.moveTo(fa.x, fa.y);
        ctx.lineTo(fb.x, fb.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTyped(c, w, h) {
      var t = nameEl ? nameEl.value.trim() : '';
      if (!t) return false;
      var fs = h * 0.42;
      var style = fontItalic ? 'italic ' : '';
      c.font = style + fs + 'px ' + fontStack;
      while (c.measureText(t).width > w * 0.84 && fs > 14) {
        fs -= 2;
        c.font = style + fs + 'px ' + fontStack;
      }
      c.fillStyle = color; c.textBaseline = 'alphabetic'; c.textAlign = 'center';
      c.fillText(t, w / 2, h * 0.72);
      return true;
    }

    /* 한글·한자 전자 인감(도장) 렌더링 — 원형 / 타원 / 정사각 + 양각/음각 */
    function isHanjaStr(str) {
      return /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/.test(str);
    }
    function drawSeal(c, w, h) {
      var raw = (sealTextEl ? sealTextEl.value : '').replace(/\s+/g, '').slice(0, 4);
      if (!raw) return false;
      var chars = Array.from(raw);
      var autoIn = sealInCb && sealInCb.checked;
      if (chars.length === 3 && autoIn && (sealShape === 'circle' || sealShape === 'square')) {
        chars.push(isHanjaStr(raw) ? '印' : '인');
      }

      var cx = w / 2, cy = h / 2;
      var R = Math.min(w, h) * 0.37;
      var rx = sealShape === 'oval' ? R * 0.72 : R;
      var ry = sealShape === 'oval' ? R * 1.1 : R;
      var col = sealColor;
      var fg = sealInvert ? '#ffffff' : col;

      c.save();
      c.strokeStyle = col;
      c.fillStyle = col;

      // 1) 인감 외곽선 및 배경
      if (sealShape === 'circle' || sealShape === 'oval') {
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (sealInvert) c.fill();
        c.lineWidth = Math.max(4, R * 0.095);
        c.stroke();
        if (!sealInvert) {
          c.beginPath();
          c.ellipse(cx, cy, rx - c.lineWidth * 0.85, ry - c.lineWidth * 0.85, 0, 0, Math.PI * 2);
          c.lineWidth = Math.max(1.2, R * 0.025);
          c.stroke();
        }
      } else {
        // 정사각 낙관 (둥근 모서리)
        var s = R * 1.86;
        var x0 = cx - s / 2, y0 = cy - s / 2, rad = s * 0.11;
        c.beginPath();
        c.moveTo(x0 + rad, y0);
        c.arcTo(x0 + s, y0, x0 + s, y0 + s, rad);
        c.arcTo(x0 + s, y0 + s, x0, y0 + s, rad);
        c.arcTo(x0, y0 + s, x0, y0, rad);
        c.arcTo(x0, y0, x0 + s, y0, rad);
        c.closePath();
        if (sealInvert) c.fill();
        c.lineWidth = Math.max(4, R * 0.095);
        c.stroke();
      }

      // 2) 한글·한자 전통 전각체 배치
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      var sealFont = '"Gungsuh","Batang","AppleMyungjo","SimSun",serif';
      var n = chars.length;

      if (n === 1) {
        c.font = '700 ' + Math.round(R * 1.12) + 'px ' + sealFont;
        c.fillText(chars[0], cx, cy + 2);
      } else if (n === 2) {
        c.font = '700 ' + Math.round(ry * 0.68) + 'px ' + sealFont;
        c.fillText(chars[0], cx, cy - ry * 0.36);
        c.fillText(chars[1], cx, cy + ry * 0.39);
      } else if (n === 3) {
        // 타원·세로 3자 배치
        c.font = '700 ' + Math.round(ry * 0.48) + 'px ' + sealFont;
        c.fillText(chars[0], cx, cy - ry * 0.52);
        c.fillText(chars[1], cx, cy + 1);
        c.fillText(chars[2], cx, cy + ry * 0.54);
      } else {
        // 4자 전통 2×2 배치 (우상 → 우하 → 좌상 → 좌하)
        var fs4 = Math.round(Math.min(rx, ry) * 0.64);
        var ox = rx * 0.38;
        var oy = ry * 0.37;
        c.font = '700 ' + fs4 + 'px ' + sealFont;
        c.fillText(chars[0], cx + ox, cy - oy);
        c.fillText(chars[1], cx + ox, cy + oy + 2);
        c.fillText(chars[2], cx - ox, cy - oy);
        c.fillText(chars[3], cx - ox, cy + oy + 2);
      }
      c.restore();
      return true;
    }

    function render() {
      var r = pad.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ctx.clearRect(0, 0, r.width, r.height);
      var has = false;
      if (mode === 'draw') { strokes.forEach(drawStroke); has = strokes.length > 0; }
      else if (mode === 'type') has = drawTyped(ctx, r.width, r.height);
      else has = drawSeal(ctx, r.width, r.height);
      if (hint) hint.style.display = has ? 'none' : 'grid';
      if (undoBtn) undoBtn.disabled = mode !== 'draw' || !strokes.length;
    }

    function resize() {
      var r = pad.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var d = window.devicePixelRatio || 1;
      cv.width = Math.round(r.width * d);
      cv.height = Math.round(r.height * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      render();
    }

    if (window.ResizeObserver) { new ResizeObserver(resize).observe(pad); }
    window.addEventListener('lf-step-change', function (ev) {
      if (ev.detail && ev.detail.step === 6) setTimeout(resize, 30);
    });

    function getPt(e) {
      var r = cv.getBoundingClientRect();
      var pr = e.pointerType === 'pen' && e.pressure ? 0.5 + e.pressure : 1;
      return { x: e.clientX - r.left, y: e.clientY - r.top, pr: pr, t: e.timeStamp };
    }
    cv.addEventListener('pointerdown', function (e) {
      if (mode !== 'draw') return;
      if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
      cur = { c: color, w: Number((wEl && wEl.value) || 3), brush: brushType, stab: stabLevel, pts: [getPt(e)] };
      strokes.push(cur);
      render();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      evs.forEach(function (v) { cur.pts.push(getPt(v)); });
      render();
    });
    function endStroke() { cur = null; }
    cv.addEventListener('pointerup', endStroke);
    cv.addEventListener('pointercancel', endStroke);

    if (wEl) {
      wEl.addEventListener('input', function () {
        var val = Number(wEl.value || 3);
        if (wValEl) wValEl.textContent = val.toFixed(1);
        strokes.forEach(function (s) { s.w = val; });
        render();
      });
    }

    function setMode(m) {
      mode = m;
      [
        [drawTab, m === 'draw'],
        [typeTab, m === 'type'],
        [sealTab, m === 'seal']
      ].forEach(function (pair) {
        if (!pair[0]) return;
        pair[0].setAttribute('aria-pressed', pair[1] ? 'true' : 'false');
        pair[0].classList.toggle('lime', pair[1]);
      });
      if (typeBox) typeBox.hidden = m !== 'type';
      if (sealBox) sealBox.hidden = m !== 'seal';
      if (drawTools) drawTools.hidden = m !== 'draw';
      if (sgX) sgX.style.display = m === 'seal' ? 'none' : '';
      if (sgBase) sgBase.style.display = m === 'seal' ? 'none' : '';
      if (hint) hint.textContent = m === 'draw' ? '여기에 서명하세요' : (m === 'type' ? '위에 서명할 글씨를 입력하세요' : '위에 인감 문구(한글·한자)를 입력하세요');
      cv.style.cursor = m === 'draw' ? 'crosshair' : 'default';
      syncColorUI(m === 'seal' ? sealColor : color);
      render();
    }

    if (drawTab) drawTab.addEventListener('click', function () { setMode('draw'); });
    if (typeTab) typeTab.addEventListener('click', function () { setMode('type'); if (nameEl) nameEl.focus(); });
    if (sealTab) sealTab.addEventListener('click', function () { setMode('seal'); if (sealTextEl) sealTextEl.focus(); });
    if (nameEl) nameEl.addEventListener('input', render);
    if (sealTextEl) sealTextEl.addEventListener('input', render);
    if (sealInCb) sealInCb.addEventListener('change', render);
    if (sealShapesBox) {
      sealShapesBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-shape]');
        if (!b) return;
        sealShape = b.getAttribute('data-shape');
        sealShapesBox.querySelectorAll('[data-shape]').forEach(function (x) {
          var on = x === b;
          x.classList.toggle('active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        render();
      });
    }
    if (sealInvertBtn) {
      sealInvertBtn.addEventListener('click', function () {
        sealInvert = !sealInvert;
        sealInvertBtn.classList.toggle('active', sealInvert);
        sealInvertBtn.setAttribute('aria-pressed', sealInvert ? 'true' : 'false');
        render();
      });
    }
    if (brushesBox) {
      brushesBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-brush]');
        if (!b) return;
        brushType = b.getAttribute('data-brush') || 'fountain';
        brushesBox.querySelectorAll('[data-brush]').forEach(function (x) {
          var on = x === b;
          x.classList.toggle('active', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        strokes.forEach(function (s) { s.brush = brushType; });
        render();
      });
    }
    if (stabEl) {
      stabEl.addEventListener('input', function () {
        var pct = Number(stabEl.value || 0);
        stabLevel = pct / 100;
        if (stabValEl) stabValEl.textContent = pct + '%';
        strokes.forEach(function (s) { s.stab = stabLevel; });
        render();
      });
    }
    if (undoBtn) undoBtn.addEventListener('click', function () { strokes.pop(); render(); });
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (mode === 'draw') strokes = [];
      else if (mode === 'type' && nameEl) nameEl.value = '';
      else if (mode === 'seal' && sealTextEl) sealTextEl.value = '';
      if (outBox) outBox.hidden = true;
      render();
    });

    if (doneBtn) {
      doneBtn.addEventListener('click', function () {
        var r = pad.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var S = 3;
        var big = document.createElement('canvas');
        big.width = Math.round(r.width * S);
        big.height = Math.round(r.height * S);
        var keep = ctx;
        ctx = big.getContext('2d');
        ctx.setTransform(S, 0, 0, S, 0, 0);
        if (mode === 'draw') strokes.forEach(drawStroke);
        else if (mode === 'type') drawTyped(ctx, r.width, r.height);
        else drawSeal(ctx, r.width, r.height);
        ctx = keep;

        var W = big.width, H = big.height;
        var d = big.getContext('2d').getImageData(0, 0, W, H).data;
        var x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (var y = 0; y < H; y++) {
          for (var x = 0; x < W; x++) {
            if (d[(y * W + x) * 4 + 3] > 8) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 < 0) {
          if (hint) { hint.textContent = mode === 'draw' ? '먼저 서명을 그려 주세요' : '먼저 문구를 입력해 주세요'; hint.style.display = 'grid'; }
          return;
        }
        var p = 12 * S;
        x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p);
        x1 = Math.min(W, x1 + p); y1 = Math.min(H, y1 + p);
        var crop = document.createElement('canvas');
        crop.width = x1 - x0; crop.height = y1 - y0;
        crop.getContext('2d').drawImage(big, x0, y0, crop.width, crop.height, 0, 0, crop.width, crop.height);
        if (imgEl) imgEl.src = crop.toDataURL('image/png');
        if (outBox) { outBox.hidden = false; outBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      });
    }
  }

  function boot() {
    initKaraoke();
    initSignature();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
