/* landofy/studio-tools.js — Track 05 무음 1분 자기소개 노래방 프롬프터 & Track 06 만년필 보정 전자서명 패드 */
(function () {
  'use strict';

  /* ── 1. 무음 1분 자기소개 노래방 프롬프터 (Track 05) ── */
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

      if (activeEl && playing && stageBox) {
        var cr = stageBox.getBoundingClientRect();
        var er = activeEl.getBoundingClientRect();
        if (er.top < cr.top + 48 || er.bottom > cr.bottom - 48) {
          activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }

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
        if (playBtn) playBtn.textContent = '▶ 다시 시작';
        renderProgress();
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function togglePlay() {
      var totalMs = (targetSec * 1000) / speed;
      if (!playing && elapsedMs >= totalMs - 10) elapsedMs = 0;
      playing = !playing;
      if (playing) {
        if (playBtn) playBtn.textContent = '⏸ 일시정지';
        lastT = null;
        rafId = requestAnimationFrame(tick);
      } else {
        if (playBtn) playBtn.textContent = '▶ 계속하기';
        cancelAnimationFrame(rafId);
        renderProgress();
      }
    }

    function resetKr() {
      playing = false;
      cancelAnimationFrame(rafId);
      elapsedMs = 0;
      lastT = null;
      if (playBtn) playBtn.textContent = '▶ 시작';
      if (stageBox) stageBox.scrollTo({ top: 0, behavior: 'smooth' });
      renderProgress();
    }

    if (playBtn) playBtn.addEventListener('click', togglePlay);
    if (resetBtn) resetBtn.addEventListener('click', resetKr);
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

  /* ── 2. 만년필 보정 전자서명 패드 (Track 06 · 100% 로컬 · 외부 폰트 CDN 0) ── */
  function initSignature() {
    var pad = document.getElementById('lf-sg-pad');
    var cv = document.getElementById('lf-sg-cv');
    if (!pad || !cv) return;
    var ctx = cv.getContext('2d');
    var hint = document.getElementById('lf-sg-hint');
    var nameEl = document.getElementById('lf-sg-name');
    var wEl = document.getElementById('lf-sg-w');
    var undoBtn = document.getElementById('lf-sg-undo');
    var clearBtn = document.getElementById('lf-sg-clear');
    var doneBtn = document.getElementById('lf-sg-done');
    var outBox = document.getElementById('lf-sg-out');
    var imgEl = document.getElementById('lf-sg-img');
    var fpBtn = document.getElementById('lf-sg-fp');
    var drawTab = document.getElementById('lf-sg-draw-tab');
    var typeTab = document.getElementById('lf-sg-type-tab');
    var typeBox = document.getElementById('lf-sg-type-box');
    var drawTools = document.getElementById('lf-sg-draw-tools');

    var COLORS = [['#111827', '먹색'], ['#1d4ed8', '블루'], ['#0f3d2e', '딥그린'], ['#b91c1c', '인장레드']];
    var FONTS = [
      ['"Gungsuh","Batang",Georgia,serif', '궁서·붓체'],
      ['"Batang","AppleMyungjo","Times New Roman",serif', '명조·정자'],
      ['"Segoe Script","Brush Script MT",cursive', '영문 필기'],
      ['Georgia,"Times New Roman",serif', '이탤릭 서명'],
      ['system-ui,-apple-system,sans-serif', '모던 고딕']
    ];
    var mode = 'draw';
    var color = COLORS[0][0];
    var fontStack = FONTS[0][0];
    var fontItalic = false;
    var fpOn = true;
    var strokes = [];
    var cur = null;
    var NIB = -0.7;

    var colorsEl = document.getElementById('lf-sg-colors');
    if (colorsEl) {
      colorsEl.innerHTML = COLORS.map(function (c, i) {
        return '<button type="button" class="lf-sg-sw" data-c="' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '"><i style="background:' + c[0] + '"></i></button>';
      }).join('');
      colorsEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-c]');
        if (!b) return;
        color = b.getAttribute('data-c');
        colorsEl.querySelectorAll('.lf-sg-sw').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        if (mode === 'type') render();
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

    function drawPen(s) {
      var raw = s.pts, n = raw.length;
      var p = raw.map(function (q, i) {
        if (i < 2 || i > n - 3) return q;
        var x = 0, y = 0;
        for (var k = -2; k <= 2; k++) { x += raw[i + k].x; y += raw[i + k].y; }
        return { x: x / 5, y: y / 5, t: q.t };
      });
      ctx.fillStyle = s.c; ctx.strokeStyle = s.c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.arc(p[0].x, p[0].y, s.w * 0.55, 0, Math.PI * 2); ctx.fill();
      if (n < 2) return;
      var vf = 0, wf = s.w * 0.8;
      for (var i = 1; i < n; i++) {
        var a = p[i - 1], b = p[i], dx = b.x - a.x, dy = b.y - a.y;
        var dist = Math.hypot(dx, dy), dt = Math.max(1, (b.t || 0) - (a.t || 0));
        vf = vf * 0.75 + Math.min(dist / dt, 6) * 0.25;
        var spd = Math.min(1.5, Math.max(0.45, 1.55 - vf * 0.55));
        var dir = dist > 0.3 ? 0.5 + 0.5 * Math.abs(Math.sin(Math.atan2(dy, dx) - NIB)) : 1;
        var taper = Math.max(0.35, Math.min(1, (i + 1) / 4, (n - i) / 7));
        wf = wf * 0.6 + s.w * 1.25 * spd * dir * taper * 0.4;
        var m0 = i > 1 ? { x: (p[i - 2].x + a.x) / 2, y: (p[i - 2].y + a.y) / 2 } : a;
        var m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        ctx.lineWidth = Math.max(0.6, wf);
        ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.quadraticCurveTo(a.x, a.y, m1.x, m1.y); ctx.stroke();
      }
    }

    function drawStroke(s) {
      if (s.fp) { drawPen(s); return; }
      var p = s.pts;
      ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (p.length < 3) {
        ctx.beginPath(); ctx.arc(p[0].x, p[0].y, s.w / 2, 0, Math.PI * 2); ctx.fill();
        if (p.length < 2) return;
      }
      for (var i = 1; i < p.length; i++) {
        var a = p[i - 1], b = p[i];
        var m0 = i > 1 ? { x: (p[i - 2].x + a.x) / 2, y: (p[i - 2].y + a.y) / 2 } : a;
        var m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        ctx.lineWidth = s.w * (b.pr || 1);
        ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.quadraticCurveTo(a.x, a.y, m1.x, m1.y); ctx.stroke();
      }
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

    function render() {
      var r = pad.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ctx.clearRect(0, 0, r.width, r.height);
      var has = false;
      if (mode === 'draw') { strokes.forEach(drawStroke); has = strokes.length > 0; }
      else has = drawTyped(ctx, r.width, r.height);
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
      cur = { c: color, w: Number((wEl && wEl.value) || 3), fp: fpOn, pts: [getPt(e)] };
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

    function setMode(m) {
      mode = m;
      if (drawTab) { drawTab.setAttribute('aria-pressed', m === 'draw' ? 'true' : 'false'); drawTab.classList.toggle('lime', m === 'draw'); }
      if (typeTab) { typeTab.setAttribute('aria-pressed', m === 'type' ? 'true' : 'false'); typeTab.classList.toggle('lime', m === 'type'); }
      if (typeBox) typeBox.hidden = m !== 'type';
      if (drawTools) drawTools.hidden = m !== 'draw';
      if (hint) hint.textContent = m === 'draw' ? '여기에 서명하세요' : '위에 서명할 글씨를 입력하세요';
      cv.style.cursor = m === 'draw' ? 'crosshair' : 'default';
      render();
    }

    if (drawTab) drawTab.addEventListener('click', function () { setMode('draw'); });
    if (typeTab) typeTab.addEventListener('click', function () { setMode('type'); if (nameEl) nameEl.focus(); });
    if (nameEl) nameEl.addEventListener('input', render);
    if (fpBtn) {
      fpBtn.addEventListener('click', function () {
        fpOn = !fpOn;
        fpBtn.setAttribute('aria-pressed', fpOn ? 'true' : 'false');
        fpBtn.classList.toggle('active', fpOn);
        strokes.forEach(function (s) { s.fp = fpOn; });
        render();
      });
    }
    if (undoBtn) undoBtn.addEventListener('click', function () { strokes.pop(); render(); });
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (mode === 'draw') strokes = [];
      else if (nameEl) nameEl.value = '';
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
        else drawTyped(ctx, r.width, r.height);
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
          if (hint) { hint.textContent = mode === 'draw' ? '먼저 서명을 그려 주세요' : '먼저 글씨를 입력해 주세요'; hint.style.display = 'grid'; }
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
