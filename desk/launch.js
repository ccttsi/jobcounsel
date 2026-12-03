/* launch.js — 일다리 «앱으로 설치» 시작 막 (2026-12-03 태화님 지시)
 *
 * 안드로이드 크롬 「홈 화면에 추가 → 설치」로 깐 일다리를 열 때만(display-mode: standalone/fullscreen)
 * 첫 화면 위에 로고가 «지어지는» 막을 한 번 덮는다. 일반 브라우저 탭에서는 아무것도 하지 않는다.
 *
 *   ① 다리 기둥(걷는 다리)이 바닥에서부터 올라선다
 *   ② 그라데이션 붓 가로획(상판)이 왼쪽에서 오른쪽으로 그어지고, 끝에 먹 방울이 튄다
 *   ③ 케이블 두 줄이 위에서 내려와 기둥·상판에 걸리며 결합한다(닿는 순간 기둥이 살짝 받는다)
 *   ④ «일다리» 글자가 떠오르고, 지면 load가 끝났으면 걷힌다(최대 6초 · 누르면 즉시)
 *
 * 같은 앱 창에서 다시 열거나 자료실 섹터로 옮겨 가도 다시 덮지 않는다 — 자료실 core.js의 시작 막과
 * 같은 sessionStorage 열쇠(jc-launch)를 쓴다(둘이 겹쳐 뜨지 않게).
 * 움직임은 transform·opacity만. 동작 줄이기 설정이면 완성된 로고를 잠깐 보였다가 걷는다.
 * 서비스 워커·캐시 없음(자료실 원칙과 같다 — 화면 내용을 기기에 보관하지 않는다).
 *
 * 넣는 법: desk/index.html <head>의 테마 스크립트 바로 아래에 defer 없이 한 줄.
 */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  function mm(q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } }
  var app = mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || navigator.standalone === true;
  if (!app) return;
  try { if (sessionStorage.getItem('jc-launch')) return; sessionStorage.setItem('jc-launch', '1'); } catch (e) {}

  var dark = root.getAttribute('data-theme') === 'dark';
  var sep = root.getAttribute('data-jc-tone') === 'sepia';
  /* 막의 바탕은 그 테마의 창 색과 같게 — 걷힐 때 화면과 이어져 깜빡이지 않는다. */
  var C = sep
    ? { bg: '#e3d6bd', a: '#6f9a84', b: '#566bb0', pant: '#46506b', ink: '#2b1f0e' }
    : dark
      ? { bg: '#23272e', a: '#7ef0c0', b: '#a3afff', pant: '#a8b6ff', ink: '#e7f1ef' }
      : { bg: '#c0c0c0', a: '#7aab95', b: '#5b74c4', pant: '#4b5777', ink: '#000000' };
  var still = mm('(prefers-reduced-motion: reduce)');
  var BUILD = 2500, MIN_MS = still ? 900 : BUILD + 500, MAX_MS = 6000;   // 다 지어진 뒤 0.5초는 완성된 모습으로 머문다
  var t0 = Date.now(), loaded = d.readyState === 'complete', gone = false;

  var E1 = 'cubic-bezier(.2,.8,.2,1)', E2 = 'cubic-bezier(.62,0,.24,1)', E3 = 'cubic-bezier(.3,1.5,.55,1)';
  var css =
    '#ildLaunch{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:' + C.bg + ';' +
      'opacity:1;transition:opacity .42s cubic-bezier(.4,0,.2,1);-webkit-tap-highlight-color:transparent}' +
    '#ildLaunch.out{opacity:0}' +
    '#ildLaunch .c{display:flex;flex-direction:column;align-items:center;gap:18px;transform:translateY(-3vh);transition:transform .42s cubic-bezier(.4,0,.2,1)}' +
    '#ildLaunch.out .c{transform:translateY(-3vh) scale(1.03)}' +
    '#ildLaunch svg{display:block;width:min(64vw,300px);height:auto;overflow:visible}' +
    '#ildLaunch .s1{stop-color:' + C.a + '}#ildLaunch .s2{stop-color:' + C.b + '}' +
    '#ildLaunch .cab{fill:none;stroke-width:.9}' +
    '#ildLaunch .jeans{fill:' + C.pant + '}' +
    '#ildLaunch .belt{fill:none;stroke:' + C.bg + ';stroke-width:.6}' +
    '#ildLaunch g,#ildLaunch rect,#ildLaunch circle{transform-box:fill-box}' +
    /* ① 기둥 — 바닥(아래 끝)을 축으로 0 → 살짝 넘침 → 1 */
    '#ildLaunch .pier{transform-origin:50% 100%;animation:ildRise .72s cubic-bezier(.45,0,.2,1) .1s both}' +
    '@keyframes ildRise{0%{transform:scaleY(0);opacity:0}12%{opacity:1}78%{transform:scaleY(1.04)}100%{transform:scaleY(1);opacity:1}}' +
    /* ② 붓 가로획 — 끝이 흐린 가림막(mask)을 왼쪽에서 밀어 낸다(붓끝처럼 번진다). 붓이라 처음 빠르게 끌고 끝에서 멎는다 */
    '#ildLaunch .brush{animation:ildDraw .74s ' + E2 + ' .82s both}' +
    '@keyframes ildDraw{from{transform:translateX(-64px)}to{transform:translateX(0)}}' +
    '#ildLaunch .drop{transform-origin:50% 50%;animation:ildDrop .26s ' + E3 + ' both}' +
    '@keyframes ildDrop{from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}' +
    /* ③ 케이블 — 위에서 내려와 걸리며 아주 조금 튕겨 앉는다. 닿는 순간 기둥이 받는다 */
    '#ildLaunch .cab{animation:ildHang .62s ' + E3 + ' 1.62s both}' +
    '@keyframes ildHang{0%{transform:translateY(-6px);opacity:0}35%{opacity:1}100%{transform:translateY(0);opacity:1}}' +
    '#ildLaunch .pier-in{transform-origin:50% 100%;animation:ildTake .34s cubic-bezier(.4,0,.2,1) 1.98s both}' +
    '@keyframes ildTake{0%,100%{transform:none}45%{transform:scaleY(.965)}}' +
    /* ④ 글자 */
    '#ildLaunch .w{font:400 clamp(30px,8.4vw,42px)/1 "Ildari Song",system-ui,sans-serif;letter-spacing:.06em;color:' + C.ink + ';' +
      'animation:ildWord .5s ' + E1 + ' 2.05s both}' +
    '@keyframes ildWord{from{transform:translateY(6px);opacity:0}to{transform:none;opacity:1}}' +
    (still ? '#ildLaunch *{animation:none!important}' : '') +
    '@media (prefers-reduced-motion:reduce){#ildLaunch *{animation:none!important}}';

  var DECK = 'M-4.2 15.6C-4.5 14.2 -3 13.2 -0.8 13.3C6 13.6 15 13.7 24 13.8C32 13.9 39 14.1 44 14.4L52.4 14.8L44.6 15.05L50.4 15.4L44.4 15.7L48.6 16.05L44 16.25L46.2 16.6L42.6 16.4C36 16.5 28 16.5 20 16.5C11 16.5 3 16.8 -1.6 16.9C-3 16.9 -4 16.5 -4.2 15.6Z';
  // 먹 방울은 붓이 지나간 뒤(0.82+0.74초 무렵) 차례로 튄다
  var drops = [[48.6, 16.75, .2, 1.40], [50.2, 14.05, .24, 1.46], [51.6, 16.3, .3, 1.51], [53.2, 15.2, .34, 1.56]]
    .map(function (p) { return '<circle class="drop" cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" style="animation-delay:' + p[3] + 's"/>'; }).join('');
  var html =
    '<div class="c"><svg viewBox="-5 0 59 24" focusable="false" aria-hidden="true">' +
      '<defs><linearGradient id="ildLG" x1="-4" y1="0" x2="54" y2="0" gradientUnits="userSpaceOnUse"><stop class="s1" offset="0"/><stop class="s2" offset="1"/></linearGradient>' +
      '<linearGradient id="ildLF"><stop offset="0" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<mask id="ildLC" maskUnits="userSpaceOnUse" x="-6" y="11" width="62" height="8"><rect class="brush" x="-4.8" y="12.6" width="64" height="5" fill="url(#ildLF)"/></mask></defs>' +
      '<path class="cab" stroke="url(#ildLG)" d="M5 14Q14 4.2 24 3.2Q34 4.2 43 14M12.5 14Q17 6.8 24 5.4Q31 6.8 35.5 14"/>' +
      '<g fill="url(#ildLG)"><path mask="url(#ildLC)" d="' + DECK + '"/>' + drops + '</g>' +
      '<g class="pier"><g class="pier-in"><path class="jeans" d="M20.4 1.6H27.6L31.2 22.6H27.3L24 8.6L20.7 22.6H16.8Z"/><path class="belt" d="M20.6 3.4H27.4"/></g></g>' +
    '</svg><div class="w">일다리</div></div>';

  var st = d.createElement('style'); st.textContent = css; (d.head || root).appendChild(st);
  var el = d.createElement('div'); el.id = 'ildLaunch'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = html;
  root.appendChild(el);                         // body가 생기기 전이라 html에 바로 붙인다 — 첫 그림부터 덮는다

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
