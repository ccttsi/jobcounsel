/* pii-guard.js — 자료실 어느 지면에서든 개인정보를 알아채고, 나가는 사본에서 가린다 (2026-12-01)
 *
 * 왜
 *   마스킹(pii-mask.js)은 대문 비서에게 보내는 글에만 걸려 있었다. 나머지 45개 지면에도 이름·연락처를
 *   적는 자유 칸(상담일지 메모·초기상담 메모·사례 개념화·경험 칸·공고문 붙여넣기·포스트잇)이 있고,
 *   그중 **계정으로 올라가는 사본**(포스트잇 글 `jc-marks:*` · 마이덱 이름)은 서버에 남는다.
 *   자료실은 내담자 개인정보를 받지 않는 것이 원칙(헌법 제3조 3-3)이므로, 지면 어디에서 적었든
 *   밖으로 나가는 사본에서는 값을 지우고 종류만 남긴다 — 「김민수」 → 「[이름]」.
 *
 * 무엇을 하나 (셋)
 *   ① 적는 중 알림 — 자유 입력칸에 개인정보가 보이면 칸 아래 한 줄로 알린다. 값은 건드리지 않는다.
 *        · 계정으로 올라가는 칸: 「이름·전화번호 2곳 — 계정에 올릴 때 [이름]·[전화번호]로 가려서 저장해요」
 *        · 이 기기에만 남는 칸: 「이름·전화번호 2곳 — 이 칸은 이 브라우저에만 남아요」
 *   ② 나가는 사본 가리기 — JCPiiGuard.storage(key, value) · JCPiiGuard.deck(deck).
 *      이 기기의 원본(localStorage)은 그대로 둔다. 사용자가 적은 글을 되돌릴 수 없게 바꾸지 않는다.
 *   ③ 지면 스스로 거르기 — data-pii="off" 는 건너뛰고(비서는 자기 안내가 있다), data-pii="account" 는
 *      계정으로 올라가는 칸으로 알린다. 숫자·날짜·검색칸(inputmode·type)은 아예 보지 않는다.
 *
 * 판단은 pii-mask.js 한 곳에서만 한다(규칙을 여기서 다시 쓰지 않는다 — 두 곳에 두면 반드시 갈라진다).
 *
 * 쓰는 곳
 *   assets/marker.js — 모든 지면이 pii-mask 다음에 이 파일을 불러온다.
 *   assets/sync.js   — 계정으로 올리는 값(포스트잇 글)에 storage()
 *   assets/mydeck-store.js — 계정으로 보내는 덱 이름에 deck()
 *   포스트잇(assets/marker.js) — 메모를 펼칠 때 scan(…, 'account')
 */
(function () {
  'use strict';
  var G = typeof globalThis !== 'undefined' ? globalThis : this;
  if (G.JCPiiGuard) return;

  var HAS_DOM = typeof document !== 'undefined' && !!document.createElement;
  var FIELDS = 'textarea,input[type="text"]';

  function masker() {
    var M = G.JCPiiMask;
    return M && typeof M.mask === 'function' ? M : null;
  }
  function maskText(v) {
    var M = masker();
    if (!M) return { text: String(v == null ? '' : v), total: 0, labels: [] };
    return M.mask(v);
  }
  function labelsOf(r) { return (r.labels || []).length ? r.labels : []; }

  /* ---------- ① 나가는 사본 — 포스트잇(형광펜 메모) ---------- */
  /* jc-marks:<길> = { v:1, items:[{ id, type:'note'|'hl', text, quote, … }], del:[] }
     가릴 것이 없으면 **원래 문자열을 그대로** 돌려준다(다시 직렬화만 해도 연동이 바뀐 줄 안다). */
  function markItems(key, value) {
    if (String(key == null ? '' : key).indexOf('jc-marks:') !== 0) return value;
    if (typeof value !== 'string' || value.charAt(0) !== '{') return value;
    var o;
    try { o = JSON.parse(value); } catch (e) { return value; }
    if (!o || !Array.isArray(o.items)) return value;
    var hit = 0;
    var items = o.items.map(function (it) {
      if (!it || typeof it.text !== 'string' || !it.text) return it;
      var r = maskText(it.text);
      if (!r.total) return it;
      hit += r.total;
      var c = {};
      Object.keys(it).forEach(function (k) { c[k] = it[k]; });
      c.text = r.text;
      return c;
    });
    if (!hit) return value;
    var out = {};
    Object.keys(o).forEach(function (k) { out[k] = o[k]; });
    out.items = items;
    return JSON.stringify(out);
  }

  /* ---------- ② 나가는 사본 — 마이덱 이름 ---------- */
  var DECK_NAME_MAX = 60;
  function deckName(name) {
    var s = String(name == null ? '' : name);
    if (!s) return s;
    var r = maskText(s);
    if (!r.total) return s;
    return r.text.slice(0, DECK_NAME_MAX);
  }
  function deckObj(dk) {
    if (!dk || typeof dk !== 'object') return dk;
    var nm = deckName(dk.name);
    if (nm === dk.name) return dk;
    var c = {};
    Object.keys(dk).forEach(function (k) { c[k] = dk[k]; });
    c.name = nm;
    return c;
  }

  /* ---------- ③ 적는 중 알림 ---------- */
  function sentence(r, mode) {
    var ls = labelsOf(r);
    if (!ls.length) return '';
    var head = ls.join('·') + ' ' + r.total + '곳';
    if (mode === 'account') {
      return head + ' — 계정에 올릴 때 ' + ls.map(function (l) { return '[' + l + ']'; }).join('·') + '로 가려서 저장해요';
    }
    return head + ' — 이 칸은 이 브라우저에만 남아요';
  }

  function skip(el) {
    if (el.getAttribute('data-pii') === 'off') return true;
    var tag = String(el.tagName || '').toUpperCase();
    if (tag === 'INPUT') {
      var t = String(el.getAttribute('type') || 'text').toLowerCase();
      if (t !== 'text') return true;
      var im = String(el.getAttribute('inputmode') || '').toLowerCase();
      if (im && im !== 'text') return true;             /* 숫자·날짜·전화 계산칸 */
    }
    if (el.readOnly || el.disabled) return true;
    if (el.closest && el.closest('[data-jca]')) return true;   /* 비서는 자기 가림 안내를 쓴다 */
    if (el.classList && el.classList.contains('jp-pii')) return true;
    return false;
  }

  function attach(el, mode) {
    if (!HAS_DOM || !el || el.__jpAtt) return el && el.__jpAtt;
    if (skip(el)) return null;
    var doc = el.ownerDocument || document;
    var hint = doc.createElement('div');
    hint.className = 'jp-pii';
    hint.setAttribute('data-jc-ignore', '');            /* 도구함·머리말이 이 줄을 글자로 긁지 않게 */
    hint.setAttribute('aria-live', 'polite');
    hint.style.cssText = 'margin:6px 0 0;font-size:12px;line-height:1.5;letter-spacing:-.005em;' +
      'color:var(--muted,#6b6158);opacity:.92;display:none';
    var host = (el.closest && el.closest('label')) || el;
    if (host.parentNode) host.parentNode.insertBefore(hint, host.nextSibling);
    else return null;

    var m = mode || el.getAttribute('data-pii') || 'local';
    var timer = 0;
    function paint() {
      timer = 0;
      var v = String(el.value == null ? '' : el.value);
      if (v.length < 4) { hint.style.display = 'none'; hint.textContent = ''; return; }
      var r = maskText(v);
      if (!r.total) { hint.style.display = 'none'; hint.textContent = ''; return; }
      var s = sentence(r, m);
      if (hint.textContent !== s) hint.textContent = s;
      hint.style.display = '';
    }
    el.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(paint, 180); });
    el.addEventListener('blur', paint);
    el.addEventListener('change', paint);
    el.__jpAtt = hint;
    paint();
    return hint;
  }

  function scan(root, mode) {
    if (!HAS_DOM) return 0;
    var box = root && root.querySelectorAll ? root : document;
    var list = box.querySelectorAll(FIELDS);
    var n = 0;
    for (var i = 0; i < list.length; i++) if (attach(list[i], mode)) n++;
    return n;
  }

  /* ---------- 붙이기 ---------- */
  G.JCPiiGuard = {
    mask: function (v) { return maskText(v); },
    storage: markItems,
    deck: deckObj,
    deckName: deckName,
    sentence: sentence,
    attach: attach,
    scan: scan
  };
  G.JCPiiGuard.ready = false;

  if (!HAS_DOM) return;

  var d = document;
  function boot() {
    if (!masker()) return;                 /* 마스킹 규칙이 없으면 아무것도 하지 않는다(오류를 만들지 않는다) */
    G.JCPiiGuard.ready = true;
    scan(document);
    try { d.dispatchEvent(new CustomEvent('jc-pii-ready')); } catch (e) {}
    /* 화면이 나중에 그리는 칸(마이덱 이름·플로우 덱 이름·경험 칸)도 잡는다 */
    if (typeof MutationObserver === 'function' && d.documentElement) {
      var t = 0;
      var ob = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var an = list[i].addedNodes;
          for (var j = 0; j < an.length; j++) {
            var n = an[j];
            if (n.nodeType !== 1 || !n.querySelector) continue;
            if ((n.matches && n.matches(FIELDS)) || n.querySelector(FIELDS)) {
              clearTimeout(t); t = setTimeout(function () { scan(document); }, 200);
              return;
            }
          }
        }
      });
      try { ob.observe(d.documentElement, { childList: true, subtree: true }); } catch (e) {}
    }
  }
  /* 마스킹 규칙이 아직 없으면 잠깐 기다린다(marker.js 가 mask → guard → 연동 순서로 부르지만,
     다른 경로로 이 파일만 먼저 실린 화면에서도 조용히 늦게 붙게) */
  var tries = 0;
  function bootOrWait() {
    if (masker() || tries >= 10) { boot(); return; }
    tries++;
    setTimeout(bootOrWait, 200);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', bootOrWait, { once: true });
  else bootOrWait();
})();
