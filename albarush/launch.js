/* albarush/launch.js — ALBARUSH Adaptive 8-bit Pixel Logo Splash
   Loaded in <head> without defer. ONLY animates GPU transform & opacity (motion gate compliant).
   Adapts prompt & controls to pointer capability (touch vs desktop mouse/keyboard).
   Triggers on first session visit (sessionStorage 'albarush-launch'), PWA standalone/fullscreen,
   ?splash=1 URL param, or manual window.ALBARUSH_LAUNCH.replay(variant). No Service Worker. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var SESS_KEY = 'albarush-launch';
  var VARIANTS = {
    b: { src: '/albarush/logo-mark.svg', label: '6개 가게 · 105초 러시 · 8비트 알바 타이쿤' },
    a: { src: '/albarush/logo-mark.svg', label: '6개 가게 · 105초 러시 · 8비트 알바 타이쿤' },
    c: { src: '/albarush/logo-concept-c.svg', label: '6개 가게 · 105초 러시 · 8비트 알바 타이쿤' },
  };

  function isTouchDevice() {
    try {
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
      if ('ontouchstart' in window && window.innerWidth < 900) return true;
    } catch (e) {}
    return false;
  }

  function injectStyle() {
    if (document.getElementById('ar-launch-style')) return;
    var css = [
      '#ar-launch{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:#edf5f0;color:#1d313a;cursor:pointer;opacity:1;transition:opacity .26s steps(4,end);font-family:"DungGeunMo","Galmuri14","Galmuri11",monospace}',
      '#ar-launch.is-out{opacity:0;pointer-events:none}',
      '#ar-launch .ar-l-stage{position:relative;width:clamp(132px,20vw,168px);height:clamp(132px,20vw,168px);display:flex;align-items:center;justify-content:center;background:#fffdf7;border:4px solid #1d313a;box-shadow:6px 6px 0 #1d313a;transform:scale(.76);opacity:0;animation:arFrameSnap .34s steps(4,end) forwards}',
      '#ar-launch .ar-l-mark{width:clamp(96px,14vw,122px);height:clamp(96px,14vw,122px);image-rendering:pixelated;transform:translate3d(0,-28px,0) scale(1.08);opacity:0;animation:arBoltSlam .36s steps(5,end) .22s forwards}',
      '#ar-launch .ar-l-sp{position:absolute;width:9px;height:9px;background:#f4b829;border:2px solid #1d313a;opacity:0;transform:scale(.5)}',
      '#ar-launch .ar-l-sp1{top:-11px;right:-11px;animation:arSparkBlink .32s steps(2,end) .5s 2 forwards}',
      '#ar-launch .ar-l-sp2{top:12px;right:-18px;animation:arSparkBlink .32s steps(2,end) .6s 2 forwards}',
      '#ar-launch .ar-l-sp3{bottom:-11px;left:-11px;animation:arSparkBlink .32s steps(2,end) .7s 2 forwards}',
      '#ar-launch .ar-l-sp4{top:-13px;left:14px;animation:arSparkBlink .32s steps(2,end) .8s 2 forwards}',
      '#ar-launch .ar-l-word{margin:2px 0 0;font-size:clamp(26px,4vw,34px);font-weight:400;letter-spacing:.1em;color:#1d313a;opacity:0;transform:translate3d(0,8px,0);animation:arWordIn .28s steps(3,end) .72s forwards}',
      '#ar-launch .ar-l-sub{margin:0;padding:4px 12px;background:#fffdf7;border:2px solid #1d313a;font-size:clamp(12px,1.8vw,14px);font-weight:400;color:#0f766e;text-align:center;opacity:0;transform:translate3d(0,6px,0);animation:arWordIn .24s steps(3,end) .86s forwards}',
      '#ar-launch .ar-l-skip{margin-top:6px;min-height:44px;padding:0 18px;border:2px solid #1d313a;background:#f4b829;color:#1d313a;box-shadow:3px 3px 0 #1d313a;font:inherit;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:transform 120ms steps(2,end),opacity 120ms ease}',
      '#ar-launch .ar-l-skip:active{transform:translate3d(2px,2px,0)}',
      '@keyframes arFrameSnap{0%{opacity:0;transform:scale(.76)}65%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:scale(1)}}',
      '@keyframes arBoltSlam{0%{opacity:0;transform:translate3d(0,-28px,0) scale(1.08)}65%{opacity:1;transform:translate3d(0,3px,0) scale(.96)}85%{opacity:1;transform:translate3d(0,-2px,0) scale(1.02)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}',
      '@keyframes arSparkBlink{0%{opacity:0;transform:scale(.5)}50%{opacity:1;transform:scale(1.15)}100%{opacity:.95;transform:scale(1)}}',
      '@keyframes arWordIn{0%{opacity:0;transform:translate3d(0,8px,0)}100%{opacity:1;transform:translate3d(0,0,0)}}',
      '@media (prefers-reduced-motion: reduce){#ar-launch .ar-l-stage,#ar-launch .ar-l-mark,#ar-launch .ar-l-sp,#ar-launch .ar-l-word,#ar-launch .ar-l-sub{animation:none;opacity:1;transform:none}#ar-launch .ar-l-skip{transition:none}}'
    ].join('');
    var st = document.createElement('style');
    st.id = 'ar-launch-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  var activeTimer = null;
  var activeKeyHandler = null;

  function dismiss(el) {
    if (!el || el.dataset.done === '1') return;
    el.dataset.done = '1';
    if (activeTimer) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    if (activeKeyHandler) {
      window.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = null;
    }
    el.classList.add('is-out');
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 280);
  }

  function showSplash(variantKey) {
    injectStyle();
    var existing = document.getElementById('ar-launch');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    if (activeKeyHandler) {
      window.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = null;
    }

    var v = VARIANTS[variantKey] || VARIANTS.b;
    var touch = isTouchDevice();
    var overlay = document.createElement('div');
    overlay.id = 'ar-launch';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'ALBARUSH 알바러시 시작 화면');

    var stage = document.createElement('div');
    stage.className = 'ar-l-stage';
    var img = document.createElement('img');
    img.className = 'ar-l-mark';
    img.src = v.src;
    img.alt = 'ALBARUSH 도트 로고';
    stage.appendChild(img);

    for (var i = 1; i <= 4; i++) {
      var sp = document.createElement('span');
      sp.className = 'ar-l-sp ar-l-sp' + i;
      stage.appendChild(sp);
    }

    var word = document.createElement('p');
    word.className = 'ar-l-word';
    word.textContent = 'ALBARUSH';

    var sub = document.createElement('p');
    sub.className = 'ar-l-sub';
    sub.textContent = v.label;

    var skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'ar-l-skip';
    skip.textContent = touch
      ? '화면을 탭해 바로 출근'
      : '클릭하거나 Space · Enter로 바로 출근';

    overlay.appendChild(stage);
    overlay.appendChild(word);
    overlay.appendChild(sub);
    overlay.appendChild(skip);

    overlay.addEventListener('click', function () {
      dismiss(overlay);
    });

    activeKeyHandler = function (e) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        dismiss(overlay);
      }
    };
    window.addEventListener('keydown', activeKeyHandler);

    function mount() {
      if (!document.body) return;
      document.body.appendChild(overlay);
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeTimer = setTimeout(function () {
        dismiss(overlay);
      }, reduced ? 800 : 2100);
    }

    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount, { once: true });
  }

  function shouldAutoRun() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('splash') === '1') return true;
      if (params.get('splash') === '0') return false;
      var standalone =
        (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches)) ||
        window.navigator.standalone === true;
      if (standalone) return true;
      if (!window.sessionStorage.getItem(SESS_KEY)) {
        window.sessionStorage.setItem(SESS_KEY, '1');
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  window.ALBARUSH_LAUNCH = {
    replay: function (variant) {
      showSplash(String(variant || 'a').toLowerCase());
    },
    variants: VARIANTS,
  };

  if (shouldAutoRun()) {
    showSplash('a');
  }
})();
