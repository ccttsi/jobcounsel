/* assets/idle.js — 섹터 멍때림 모션의 공용 박자 (2026-12-06, 클로드 · 태화님 지시 «가만히 보고 있을 때 심심하지 않게»)
 *
 * 섹터는 상시 도는 애니메이션을 두지 않는다(DESIGN.md §2-9). 대신 이 파일이 박자만 준다:
 *   · 10초 넘게 입력(포인터·키·휠·터치·스크롤)이 없을 때, 매 분 00초 정각에
 *   · 5.0초 동안 <html data-jc-idle data-jc-idle-n="1|2|3"> 를 붙였다 뗀다.
 * 섹터 CSS는 `@media (prefers-reduced-motion:no-preference){ html[data-jc-idle] .x{animation:…} }` 안에서
 * transform·opacity 한 번만 돌린다(n으로 무늬를 바꿔도 된다). 대문 방치 유도(modes.js)와 같은 정각이다.
 * 화면이 가려졌거나, 움직임 줄이기·집중 보기(data-jc-imm)·안내(data-jc-tour·data-jc-onb) 중이면 붙이지 않는다.
 * 손을 대면 즉시 뗀다. 시계는 setTimeout 하나(다음 정각까지)뿐이고 rAF·setInterval은 쓰지 않는다.
 */
(function () {
  'use strict';
  if (window.JCIdle) return;
  var de = document.documentElement, IDLE_MS = 10000, RUN_MS = 5000;
  var last = Date.now(), t = 0, off = 0, n = 0;
  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function blocked() {
    return document.hidden || rm.matches || de.hasAttribute('data-jc-imm') ||
      de.hasAttribute('data-jc-tour') || de.hasAttribute('data-jc-onb');
  }
  function stop() {
    clearTimeout(off);
    if (de.hasAttribute('data-jc-idle')) { de.removeAttribute('data-jc-idle'); }
  }
  function nextMinute(from) { var d = new Date(from); d.setSeconds(60, 2); return d.getTime(); }
  function plan() {
    clearTimeout(t);
    var at = nextMinute(Date.now() + 400);
    t = setTimeout(fire, Math.max(0, at - Date.now()));
  }
  function fire() {
    if (!blocked() && Date.now() - last >= IDLE_MS) {
      n = n % 3 + 1;
      de.setAttribute('data-jc-idle-n', String(n));
      de.setAttribute('data-jc-idle', '');
      clearTimeout(off);
      off = setTimeout(stop, RUN_MS);
    }
    plan();
  }
  function touch() { last = Date.now(); if (de.hasAttribute('data-jc-idle')) stop(); }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, touch, { passive: true, capture: true });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else plan(); });
  plan();
  /* 검수용: JCIdle.run()으로 정각을 기다리지 않고 한 번 돌려 본다 */
  window.JCIdle = { run: function () { last = 0; clearTimeout(t); fire(); }, stop: stop };
})();
