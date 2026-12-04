/* landofy/launch.js — 랜도파이 «앱으로 설치» 시작 로고 애니메이션 막
 * 크롬/안드로이드 「홈 화면에 추가 → 앱 설치」로 연 standalone/fullscreen 창에서만 한 번 재생.
 * ① 유체역학 비행기가 좌측 밖에서 날아들어오며 ② 라임→시안 궤적이 실시간으로 생성되고
 * ③ Landofy 영문 필기체가 4구간으로 동시에 써진 뒤 부드럽게 화면이 열립니다.
 * 움직임은 transform·opacity·clip-path·stroke-dashoffset만 사용. 서비스 워커·캐시 없음.
 */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  function mm(q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }
  var app = mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || navigator.standalone === true;
  if (!app) return;
  try { if (sessionStorage.getItem('jc-launch')) return; sessionStorage.setItem('jc-launch', '1'); } catch (e) {}

  var m = '';
  try { m = localStorage.getItem('lf-theme') || 'dark'; } catch (e) { m = 'dark'; }
  var h = new Date().getHours();
  var light = m === 'light' || m === 'sepia' || (m === 'auto' && h >= 7 && h < 19);
  var sep = m === 'sepia';
  var C = sep
    ? { bg: '#f2eadc', wingA: '#1e56a0', wingB: '#2b7a78', body: '#2c241b', body2: '#43382c', sub: '#6b5e4d' }
    : light
      ? { bg: '#f3f5fa', wingA: '#1d4ed8', wingB: '#0ea5e9', body: '#0f172a', body2: '#1e293b', sub: '#525f7a' }
      : { bg: '#07090f', wingA: '#c8ff2e', wingB: '#38bdf8', body: '#f5f7fb', body2: '#e6f4ff', sub: '#9ba6be' };

  var still = mm('(prefers-reduced-motion: reduce)');
  var BUILD = 2250, MIN_MS = still ? 850 : BUILD + 420, MAX_MS = 6000;
  var t0 = Date.now(), loaded = d.readyState === 'complete', gone = false;

  var css =
    '#lfLaunch{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:' + C.bg + ';' +
      'opacity:1;transition:opacity .42s cubic-bezier(.4,0,.2,1);-webkit-tap-highlight-color:transparent}' +
    '#lfLaunch.out{opacity:0}' +
    '#lfLaunch .c{display:flex;flex-direction:column;align-items:center;gap:14px;transform:translate3d(0,-2vh,0);transition:transform .42s cubic-bezier(.4,0,.2,1)}' +
    '#lfLaunch.out .c{transform:translate3d(0,-2vh,0) scale(1.03)}' +
    '#lfLaunch svg{display:block;width:min(44vw,176px);height:auto;overflow:visible}' +
    '#lfLaunch .jb{transform-box:fill-box;transform-origin:50% 50%;animation:lfLJet 1.45s cubic-bezier(.22,.85,.3,1) .08s both}' +
    '@keyframes lfLJet{0%{opacity:0;transform:translate3d(-110px,46px,0) rotate(-14deg) scale(.72)}20%{opacity:1}78%{opacity:1;transform:translate3d(4px,-2px,0) rotate(2deg) scale(1.03)}100%{opacity:1;transform:translate3d(0,0,0) rotate(0) scale(1)}}' +
    '#lfLaunch .jt{stroke-dasharray:78;stroke-dashoffset:78;animation:lfLTrail 1.25s cubic-bezier(.22,.8,.3,1) .2s both}' +
    '@keyframes lfLTrail{0%{stroke-dashoffset:78;opacity:0}18%{opacity:1}100%{stroke-dashoffset:0;opacity:1}}' +
    '#lfLaunch .wm{position:relative;width:min(58vw,216px);aspect-ratio:106/48}' +
    '#lfLaunch .wm img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;' +
      (light ? 'filter:invert(1) contrast(1.1);mix-blend-mode:multiply' : 'mix-blend-mode:screen') + '}' +
    '#lfLaunch .wm .s1{animation:lfLS1 1.35s cubic-bezier(.22,.72,.28,1) .45s both}' +
    '#lfLaunch .wm .s2{animation:lfLS2 1.35s cubic-bezier(.22,.72,.28,1) .52s both}' +
    '#lfLaunch .wm .s3{animation:lfLS3 1.35s cubic-bezier(.22,.72,.28,1) .59s both}' +
    '#lfLaunch .wm .s4{animation:lfLS4 1.35s cubic-bezier(.22,.72,.28,1) .66s both}' +
    '@keyframes lfLS1{0%{clip-path:inset(0 100% 0 0);opacity:.4}100%{clip-path:inset(0 75% 0 0);opacity:1}}' +
    '@keyframes lfLS2{0%{clip-path:inset(0 75% 0 25%);opacity:.4}100%{clip-path:inset(0 50% 0 25%);opacity:1}}' +
    '@keyframes lfLS3{0%{clip-path:inset(0 50% 0 50%);opacity:.4}100%{clip-path:inset(0 25% 0 50%);opacity:1}}' +
    '@keyframes lfLS4{0%{clip-path:inset(0 25% 0 75%);opacity:.4}100%{clip-path:inset(0 0 0 75%);opacity:1}}' +
    '#lfLaunch .sub{font:800 12px/1.3 system-ui,-apple-system,sans-serif;letter-spacing:.12em;color:' + C.sub + ';animation:lfLSub .45s ease 1.75s both}' +
    '@keyframes lfLSub{from{opacity:0;transform:translate3d(0,6px,0)}to{opacity:1;transform:translate3d(0,0,0)}}' +
    (still ? '#lfLaunch *{animation:none!important}' : '') +
    '@media (prefers-reduced-motion:reduce){#lfLaunch *{animation:none!important}}';

  var html =
    '<div class="c">' +
      '<svg viewBox="0 0 116 74" fill="none" aria-hidden="true" focusable="false">' +
        '<defs>' +
          '<linearGradient id="lfLTG" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="' + C.wingA + '" stop-opacity="0.2"/><stop offset="55%" stop-color="' + C.wingA + '"/><stop offset="100%" stop-color="' + C.wingB + '"/></linearGradient>' +
          '<linearGradient id="lfLWG" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0%" stop-color="' + C.wingA + '"/><stop offset="100%" stop-color="' + C.wingB + '"/></linearGradient>' +
        '</defs>' +
        '<path class="jt" d="M6 68 C26 54, 46 40, 62 29" stroke="url(#lfLTG)" stroke-width="3.8" stroke-linecap="round"/>' +
        '<g class="jb">' +
          '<path d="M44 14 L108 11 L66 31 Z" fill="' + C.body + '" stroke="url(#lfLWG)" stroke-width="2.2" stroke-linejoin="round"/>' +
          '<path d="M66 31 L108 11 L73 50 Z" fill="' + C.body2 + '" stroke="url(#lfLWG)" stroke-width="2.2" stroke-linejoin="round"/>' +
          '<path d="M58 27 L106 12 L68 35 Z" fill="' + C.wingB + '"/>' +
        '</g>' +
      '</svg>' +
      '<div class="wm">' +
        '<img class="s1" src="/landofy/wordmark.png" alt="">' +
        '<img class="s2" src="/landofy/wordmark.png" alt="">' +
        '<img class="s3" src="/landofy/wordmark.png" alt="">' +
        '<img class="s4" src="/landofy/wordmark.png" alt="">' +
      '</div>' +
      '<div class="sub">5-TRACK CAREER STUDIO</div>' +
    '</div>';

  var st = d.createElement('style'); st.textContent = css; (d.head || root).appendChild(st);
  var el = d.createElement('div'); el.id = 'lfLaunch'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html;
  root.appendChild(el);

  function leave() {
    if (gone) return; gone = true;
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); if (st.parentNode) st.parentNode.removeChild(st); }, 480);
  }
  function settle() { loaded = true; setTimeout(leave, Math.max(0, MIN_MS - (Date.now() - t0))); }
  if (loaded) settle(); else window.addEventListener('load', settle, { once: true });
  setTimeout(leave, MAX_MS);
  el.addEventListener('pointerdown', leave);
})();
