/* albarush/launch.js — ALBARUSH 4-Stage 8-bit Pixel Logo Splash Animation
   Loaded in <head> without defer. ONLY animates GPU transform & opacity (motion gate compliant).
   Triggers on first session visit (sessionStorage 'albarush-launch'), PWA standalone/fullscreen,
   ?splash=1 URL param, or manual window.ALBARUSH_LAUNCH.replay(variant). No Service Worker. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var SESS_KEY = 'albarush-launch';
  var VARIANTS = {
    a: { src: '/albarush/logo-mark.svg', label: 'A안 · 번개 타임카드' },
    b: { src: '/albarush/logo-concept-b.svg', label: 'B안 · 러시 호출벨' },
    c: { src: '/albarush/logo-concept-c.svg', label: 'C안 · 번화가 간판' },
  };

  function injectStyle() {
    if (document.getElementById('ar-launch-style')) return;
    var css = [
      '#ar-launch{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#1a1714;color:#f4ecd8;cursor:pointer;opacity:1;transition:opacity .26s steps(4,end);font-family:"Pretendard Variable",Pretendard,-apple-system,sans-serif}',
      '#ar-launch.is-out{opacity:0;pointer-events:none}',
      '#ar-launch .ar-l-stage{position:relative;width:112px;height:112px;display:flex;align-items:center;justify-content:center;background:#231f1b;border:3px solid #f4ecd8;box-shadow:4px 4px 0 #0b0908;transform:scale(.72);opacity:0;animation:arFrameSnap .34s steps(4,end) forwards}',
      '#ar-launch .ar-l-mark{width:76px;height:76px;image-rendering:pixelated;transform:translate3d(0,-32px,0) scale(1.1);opacity:0;animation:arBoltSlam .36s steps(5,end) .24s forwards}',
      '#ar-launch .ar-l-sp{position:absolute;width:8px;height:8px;background:#f0b429;opacity:0;transform:scale(.5)}',
      '#ar-launch .ar-l-sp1{top:-10px;right:-10px;animation:arSparkBlink .32s steps(2,end) .52s 2 forwards}',
      '#ar-launch .ar-l-sp2{top:10px;right:-16px;animation:arSparkBlink .32s steps(2,end) .62s 2 forwards}',
      '#ar-launch .ar-l-sp3{bottom:-10px;left:-10px;animation:arSparkBlink .32s steps(2,end) .72s 2 forwards}',
      '#ar-launch .ar-l-sp4{top:-12px;left:12px;animation:arSparkBlink .32s steps(2,end) .82s 2 forwards}',
      '#ar-launch .ar-l-word{margin:0;font-size:26px;font-weight:900;letter-spacing:.08em;color:#f4ecd8;opacity:0;transform:translate3d(0,8px,0);animation:arWordIn .28s steps(3,end) .78s forwards}',
      '#ar-launch .ar-l-sub{margin:0;font-size:13px;font-weight:700;color:#f0b429;opacity:0;transform:translate3d(0,6px,0);animation:arWordIn .24s steps(3,end) .92s forwards}',
      '#ar-launch .ar-l-skip{margin-top:8px;font-size:12px;color:#b8ae9c;opacity:.85}',
      '@keyframes arFrameSnap{0%{opacity:0;transform:scale(.72)}65%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:scale(1)}}',
      '@keyframes arBoltSlam{0%{opacity:0;transform:translate3d(0,-32px,0) scale(1.12)}65%{opacity:1;transform:translate3d(0,3px,0) scale(.96)}85%{opacity:1;transform:translate3d(0,-2px,0) scale(1.02)}100%{opacity:1;transform:translate3d(0,0,0) scale(1)}}',
      '@keyframes arSparkBlink{0%{opacity:0;transform:scale(.5)}50%{opacity:1;transform:scale(1.15)}100%{opacity:.95;transform:scale(1)}}',
      '@keyframes arWordIn{0%{opacity:0;transform:translate3d(0,8px,0)}100%{opacity:1;transform:translate3d(0,0,0)}}',
      '@media (prefers-reduced-motion: reduce){#ar-launch .ar-l-stage,#ar-launch .ar-l-mark,#ar-launch .ar-l-sp,#ar-launch .ar-l-word,#ar-launch .ar-l-sub{animation:none;opacity:1;transform:none}}'
    ].join('');
    var st = document.createElement('style');
    st.id = 'ar-launch-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  var activeTimer = null;

  function dismiss(el) {
    if (!el || el.dataset.done === '1') return;
    el.dataset.done = '1';
    if (activeTimer) {
      clearTimeout(activeTimer);
      activeTimer = null;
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

    var v = VARIANTS[variantKey] || VARIANTS.a;
    var overlay = document.createElement('div');
    overlay.id = 'ar-launch';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-label', 'ALBARUSH 알바러시 로딩 중');

    var stage = document.createElement('div');
    stage.className = 'ar-l-stage';
    var img = document.createElement('img');
    img.className = 'ar-l-mark';
    img.src = v.src;
    img.alt = 'ALBARUSH 로고';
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
    sub.textContent = '알바러시 · ' + v.label;

    var skip = document.createElement('span');
    skip.className = 'ar-l-skip';
    skip.textContent = '화면을 탭하면 바로 입장합니다';

    overlay.appendChild(stage);
    overlay.appendChild(word);
    overlay.appendChild(sub);
    overlay.appendChild(skip);

    overlay.addEventListener('click', function () {
      dismiss(overlay);
    });

    function mount() {
      if (!document.body) return;
      document.body.appendChild(overlay);
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeTimer = setTimeout(function () {
        dismiss(overlay);
      }, reduced ? 700 : 1650);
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
