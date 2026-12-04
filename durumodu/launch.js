/* durumodu/launch.js — 두루모두 «앱으로 설치» 시작 로고 애니메이션 막
 * 크롬/안드로이드 「홈 화면에 추가 → 앱 설치」로 연 standalone/fullscreen 창에서만 한 번 재생.
 * ① 한옥 처마 지붕 내려앉기 → ② ㄷ·ㅁ 모노그램 기둥 세우기 → ③ 두·루·모·두 4글자 동시 붓 획순 작성 → ④ 붉은 낙관 찍힘.
 * 움직임은 transform·opacity·clip-path만 사용. 서비스 워커·캐시 없음.
 */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  function mm(q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }
  var app = mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || navigator.standalone === true;
  if (!app) return;
  try { if (sessionStorage.getItem('jc-launch')) return; sessionStorage.setItem('jc-launch', '1'); } catch (e) {}

  var m = '', tone = '';
  try { m = localStorage.getItem('jc-theme') || 'auto'; tone = localStorage.getItem('jc-tone') || ''; } catch (e) {}
  var h = new Date().getHours();
  var dark = m === 'dark' || (m === 'auto' && !(h >= 7 && h < 19));
  var sep = !dark && tone === 'sepia';
  var C = sep
    ? { bg: '#e6dcc6', ink: '#2c241b', gold: '#8c6322', seal: '#a62b22', sub: '#695c4d' }
    : dark
      ? { bg: '#0c1118', ink: '#e6edf7', gold: '#d4a64a', seal: '#f05248', sub: '#9aa8bc' }
      : { bg: '#efeae0', ink: '#15253c', gold: '#946822', seal: '#b42318', sub: '#5d574d' };

  var still = mm('(prefers-reduced-motion: reduce)');
  var BUILD = 2150, MIN_MS = still ? 850 : BUILD + 420, MAX_MS = 6000;
  var t0 = Date.now(), loaded = d.readyState === 'complete', gone = false;

  var css =
    '#dmLaunch{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:' + C.bg + ';' +
      'opacity:1;transition:opacity .42s cubic-bezier(.4,0,.2,1);-webkit-tap-highlight-color:transparent}' +
    '#dmLaunch.out{opacity:0}' +
    '#dmLaunch .c{display:flex;flex-direction:column;align-items:center;gap:16px;transform:translate3d(0,-2vh,0);transition:transform .42s cubic-bezier(.4,0,.2,1)}' +
    '#dmLaunch.out .c{transform:translate3d(0,-2vh,0) scale(1.03)}' +
    '#dmLaunch svg{display:block;width:min(34vw,136px);height:auto;overflow:visible}' +
    '#dmLaunch .dm-r{transform-box:fill-box;transform-origin:50% 50%;animation:dmLRoof .68s cubic-bezier(.2,.9,.3,1) .08s both}' +
    '@keyframes dmLRoof{0%{opacity:0;transform:translate3d(0,-14px,0) scaleX(.84)}100%{opacity:1;transform:translate3d(0,0,0) scaleX(1)}}' +
    '#dmLaunch .dm-m{transform-box:fill-box;transform-origin:50% 100%;animation:dmLMono .72s cubic-bezier(.22,.8,.28,1) .46s both}' +
    '@keyframes dmLMono{0%{opacity:0;transform:scaleY(0)}25%{opacity:1}80%{transform:scaleY(1.04)}100%{opacity:1;transform:scaleY(1)}}' +
    '#dmLaunch .dm-s{transform-box:fill-box;transform-origin:50% 50%;animation:dmLSeal .48s cubic-bezier(.2,1.5,.45,1) 1.55s both}' +
    '@keyframes dmLSeal{0%{opacity:0;transform:scale(1.85) rotate(-16deg)}65%{opacity:1;transform:scale(.92) rotate(3deg)}100%{opacity:1;transform:scale(1) rotate(0)}}' +
    '#dmLaunch .wm{position:relative;width:min(58vw,224px);aspect-ratio:118/27}' +
    '#dmLaunch .wm img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block;' +
      (dark ? 'filter:invert(1) brightness(1.08);mix-blend-mode:screen' : 'mix-blend-mode:multiply') + '}' +
    '#dmLaunch .wm .c1{animation:dmLC1 1.05s cubic-bezier(.22,.7,.28,1) .62s both}' +
    '#dmLaunch .wm .c2{animation:dmLC2 1.05s cubic-bezier(.22,.7,.28,1) .68s both}' +
    '#dmLaunch .wm .c3{animation:dmLC3 1.05s cubic-bezier(.22,.7,.28,1) .74s both}' +
    '#dmLaunch .wm .c4{animation:dmLC4 1.05s cubic-bezier(.22,.7,.28,1) .8s both}' +
    '#dmLaunch .wm .c5{clip-path:inset(0 0 0 88%);transform-origin:94% 50%;animation:dmLSeal .48s cubic-bezier(.2,1.5,.45,1) 1.62s both}' +
    '@keyframes dmLC1{0%{clip-path:inset(0 100% 100% 0);opacity:.4}100%{clip-path:inset(0 78% 0 0);opacity:1}}' +
    '@keyframes dmLC2{0%{clip-path:inset(0 78% 100% 22%);opacity:.4}100%{clip-path:inset(0 56% 0 22%);opacity:1}}' +
    '@keyframes dmLC3{0%{clip-path:inset(0 56% 100% 44%);opacity:.4}100%{clip-path:inset(0 34% 0 44%);opacity:1}}' +
    '@keyframes dmLC4{0%{clip-path:inset(0 34% 100% 66%);opacity:.4}100%{clip-path:inset(0 12% 0 66%);opacity:1}}' +
    '#dmLaunch .sub{font:700 12.5px/1.3 system-ui,-apple-system,sans-serif;letter-spacing:.08em;color:' + C.sub + ';animation:dmLSub .45s ease 1.72s both}' +
    '@keyframes dmLSub{from{opacity:0;transform:translate3d(0,6px,0)}to{opacity:1;transform:translate3d(0,0,0)}}' +
    (still ? '#dmLaunch *{animation:none!important}' : '') +
    '@media (prefers-reduced-motion:reduce){#dmLaunch *{animation:none!important}}';

  var html =
    '<div class="c">' +
      '<svg viewBox="0 0 120 112" fill="none" aria-hidden="true" focusable="false">' +
        '<path class="dm-r" d="M12 41 C32 14, 88 14, 108 41 C86 24, 34 24, 12 41 Z" fill="' + C.ink + '" stroke="' + C.gold + '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path class="dm-m" d="M30 47 H57 V57 H40 V92 H70 V84 H64 V75 H82 V57 H73 V63 H78 V70 H64 V47 H92 V84 H77 V102 H30 Z" fill="' + C.ink + '"/>' +
        '<rect class="dm-s" x="82" y="92" width="10" height="10" fill="' + C.seal + '"/>' +
      '</svg>' +
      '<div class="wm">' +
        '<img class="c1" src="/durumodu/wordmark.png" alt="">' +
        '<img class="c2" src="/durumodu/wordmark.png" alt="">' +
        '<img class="c3" src="/durumodu/wordmark.png" alt="">' +
        '<img class="c4" src="/durumodu/wordmark.png" alt="">' +
        '<img class="c5" src="/durumodu/wordmark.png" alt="">' +
      '</div>' +
      '<div class="sub">대표자 인사·노무 결재 원장</div>' +
    '</div>';

  var st = d.createElement('style'); st.textContent = css; (d.head || root).appendChild(st);
  var el = d.createElement('div'); el.id = 'dmLaunch'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html;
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
