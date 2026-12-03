/* desk/settings.js — 일다리 «보기 설정»: 화면 테마 네 가지와 글자 크기.
 *
 * 자료실(witw)의 assets/prefs.js 와 **같은 저장 키·같은 규칙**을 쓴다(두 사이트가 한 사람의 취향을 함께 기억한다).
 *   jc-theme = light | dark | auto      auto 는 오전 7시~오후 7시 밝게, 그 밖에는 검정(witw 와 같다)
 *   jc-tone  = sepia                    세피아는 «밝게» 위에 종이 톤을 얹는 방식(witw 와 같다)
 *   jc-font  = 0 | 1 | 2                기본 100% · 크게 115% · 더 크게 130%(witw 와 같다)
 *
 * 화면에는 속성 셋만 남긴다 — html[data-theme] · html[data-jc-tone] · html[data-jc-font].
 * 글자 크기는 desk.css 가 --fz 를 곱해 쓰므로(calc(13px * var(--fz))) 스타일시트를 다시 훑지 않는다.
 * 첫 그림 전 적용은 desk/index.html 머리 스크립트가 같은 키를 읽어 이미 해 둔다(깜빡임 0).
 *
 * 이 파일이 하는 일: ① 단추·창(보기 설정) 연결 ② 테마·크기 바꾸기 ③ 시간 연동 테마를 분 단위로 다시 맞춤
 *                    ④ 다른 탭에서 바꾼 값을 따라감 ⑤ 상태 표시줄 시계
 */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var TK = 'jc-theme', NK = 'jc-tone', FK = 'jc-font', OK = 'desk-theme';
  var MODES = ['light', 'sepia', 'dark', 'auto'];
  var LABEL = { light: '밝게', sepia: '세피아', dark: '검정', auto: '자동' };
  var DESC = { light: '밝게', sepia: '세피아(종이 톤)', dark: '검정(어둡게)', auto: '자동(오전 7시~오후 7시 밝게)' };
  var FS = [1, 1.15, 1.3], FS_LABEL = ['기본', '크게', '더 크게'];
  var COLORS = { light: '#008080', dark: '#05171c', sepia: '#7a6547' };   /* 브라우저 창 색(theme-color) */

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function $(id) { return d.getElementById(id); }

  /* 옛 키(desk-theme = light|dark|auto)를 한 번만 새 키로 옮긴다 — 쓰던 사람의 설정이 그대로 이어진다. */
  function migrate() {
    if (get(TK) !== null) { try { localStorage.removeItem(OK); } catch (e) {} return; }
    var old = get(OK);
    if (old === 'light' || old === 'dark' || old === 'auto') set(TK, old);
    try { localStorage.removeItem(OK); } catch (e) {}
  }

  function mode() {
    var m = get(TK) || 'auto';
    if (m === 'light' && (get(NK) || '') === 'sepia') return 'sepia';
    return MODES.indexOf(m) >= 0 ? m : 'auto';
  }
  function level() { var n = +get(FK); return n === 1 || n === 2 ? n : 0; }
  /* 자동 = 낮(7시~19시)이면 밝게, 밤이면 검정 — witw prefs.js 의 resolve() 와 같은 규칙. */
  function resolve(m) {
    if (m === 'sepia') return 'light';
    if (m !== 'auto') return m;
    var h = new Date().getHours();
    return h >= 7 && h < 19 ? 'light' : 'dark';
  }

  function apply() {
    var m = mode(), t = resolve(m), sep = m === 'sepia';
    root.setAttribute('data-theme', t);
    if (sep) root.setAttribute('data-jc-tone', 'sepia'); else root.removeAttribute('data-jc-tone');
    root.setAttribute('data-theme-pref', m);            /* 옛 코드·시험이 읽는 이름도 맞춰 둔다 */
    root.setAttribute('data-jc-font', String(level()));
    var meta = d.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[m === 'sepia' ? 'sepia' : t] || COLORS.light);
    paint();
  }

  function setMode(m) {
    if (MODES.indexOf(m) < 0) return;
    set(TK, m === 'sepia' ? 'light' : m);
    set(NK, m === 'sepia' ? 'sepia' : '');
    apply();
  }
  function setLevel(n) {
    set(FK, String(n === 1 || n === 2 ? n : 0));
    apply();
    /* 글자가 커지면 입력칸 높이도 다시 재야 한다(한 줄짜리 칸이 글자를 가리지 않게). */
    try { window.dispatchEvent(new CustomEvent('desk-font', { detail: { level: level() } })); } catch (e) {}
  }

  /* ── 보기 설정 창 ───────────────────────────────────── */
  var panel, btn, lastFocus;
  function paint() {
    var m = mode(), l = level();
    if (btn) {
      btn.setAttribute('aria-expanded', String(!!(panel && !panel.hidden)));
      btn.title = '보기 설정 — 테마 ' + DESC[m] + ' · 글자 ' + FS_LABEL[l];
    }
    if (!panel) return;
    [].forEach.call(panel.querySelectorAll('[data-mode]'), function (b) {
      var on = b.getAttribute('data-mode') === m;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('on', on);
    });
    [].forEach.call(panel.querySelectorAll('[data-level]'), function (b) {
      var on = +b.getAttribute('data-level') === l;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('on', on);
    });
  }
  function open() {
    if (!panel) return;
    lastFocus = d.activeElement;
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    var pick = panel.querySelector('[aria-pressed="true"]') || panel.querySelector('[data-mode]');
    if (pick) pick.focus();
  }
  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function toggle() { if (panel && panel.hidden) open(); else close(); }

  function wire() {
    btn = $('lookBtn'); panel = $('look');
    if (btn && panel) {
      btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
      var x = $('lookX');
      if (x) x.addEventListener('click', close);
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mode],[data-level]');
        if (!b) return;
        if (b.hasAttribute('data-mode')) setMode(b.getAttribute('data-mode'));
        else setLevel(+b.getAttribute('data-level'));
      });
      d.addEventListener('pointerdown', function (e) {
        if (panel.hidden) return;
        if (panel.contains(e.target) || btn.contains(e.target)) return;
        close();
      }, true);
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); close(); }
      });
    }
  }

  /* ── 시간 연동 테마·시계 ─────────────────────────────── */
  function tick() {
    var m = mode();
    if (m === 'auto') {
      var t = resolve(m);
      if (root.getAttribute('data-theme') !== t) apply();
    }
    var c = $('stClock');
    if (c) {
      var n = new Date(), hh = n.getHours(), mm = n.getMinutes();
      c.textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
      c.setAttribute('datetime', n.toISOString());
    }
  }

  function init() {
    if (window.__deskLookReady) return;   /* app.js 가 다시 불러도 한 번만 */
    migrate();
    apply();
    wire();
    paint();
    tick();
    setInterval(tick, 15000);
    d.addEventListener('visibilitychange', function () { if (!d.hidden) { apply(); tick(); } });
    window.addEventListener('storage', function (e) {
      if (e.key === TK || e.key === NK || e.key === FK) apply();
    });
    window.__deskLookReady = true;
  }

  window.DeskLook = { init: init, apply: apply, setMode: setMode, setLevel: setLevel, mode: mode, level: level,
    resolve: resolve, open: open, close: close, label: LABEL, modes: MODES };

  /* 화면(app.js)이 늦거나 못 떠도 설정 단추는 살아 있게 스스로 시작한다. */
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
