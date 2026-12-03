/* desk/account.js — 일다리 계정(자료실 witw와 같은 계정).
 *
 * - 자료실과 같은 서버 함수(jc_login · jc_logout)를 부른다. 새 계정은 만들지 않는다 — 계정은 자료실에서 만든다.
 * - 세션은 자료실과 같은 이름(jc-sync-session)·같은 모양({token, username, admin, last})으로 이 브라우저에 둔다.
 *   그래서 같은 주소(witw.pages.dev/desk/)에서는 자료실 로그인이 그대로 이어지고,
 *   일다리 주소의 /admin/(같은 저장소의 이용 통계 화면)도 이 로그인으로 열린다.
 * - 받는 것은 아이디·비밀번호뿐이고, 비밀번호는 서버에서만 확인한다(이 파일은 저장하지 않는다).
 * - 관리자(admin)에게만 «관리» 칸을 보인다: 파트판 데이터 점검(브라우저 안 계산) + 이용 통계 바로 가기.
 *   관리자 여부는 화면 표시용이고, 통계는 서버(jc_admin_*)가 관리자인지 다시 확인한다.
 */
(function () {
  'use strict';
  var d = document;
  var CFG = { url: 'https://vzxwdfswlolhcluljkgi.supabase.co', key: 'sb_publishable_1qTUCjJRWlAvBTsW6MDwUw_RfgxMsxW' }; // 공개용 키(자료실 assets/sync.js와 같은 값)
  var SESS = 'jc-sync-session';
  var WITW = 'https://witw.pages.dev/';
  var ERR = {
    bad_username: '아이디는 영문 소문자·숫자·밑줄(_)로 4~20자예요.',
    bad_login: '아이디 또는 비밀번호가 맞지 않아요.',
    locked: '비밀번호를 여러 번 틀려서 15분 동안 잠겼어요. 잠시 뒤 다시 시도해 주세요.',
    session: '로그인이 만료됐어요. 다시 로그인해 주세요.',
    net: '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'
  };
  var $ = function (id) { return d.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function read() { try { var j = JSON.parse(localStorage.getItem(SESS) || 'null'); return j && j.token && j.username ? j : null; } catch (e) { return null; } }
  function write(v) { try { if (v) localStorage.setItem(SESS, JSON.stringify(v)); else localStorage.removeItem(SESS); } catch (e) {} }
  function rpc(fn, body) {
    return fetch(CFG.url + '/rest/v1/rpc/' + fn, {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }); });
  }
  /* 자료실 주소 — witw 주소 안(/desk/)에서 열었으면 같은 곳, 일다리 주소에서는 witw(desk/app.js initHub 와 같은 규칙). */
  function hub() {
    var isIldari = /(^|\.)ildari\.pages\.dev$/i.test(location.hostname || '');
    return /^\/desk\//.test(location.pathname) && !isIldari ? '/' : WITW;
  }

  var sess = read(), busy = false, msg = null, lastFocus = null;

  function paint() {
    var b = $('acctBtn');
    if (!b) return;
    b.querySelector('.who').textContent = sess ? sess.username : '로그인';
    b.classList.toggle('in', !!sess);
    b.setAttribute('aria-label', sess ? '내 계정: ' + sess.username + (sess.admin ? ' (관리자)' : '') : '로그인 — 자료실과 같은 계정');
    var adm = $('admTag');
    if (adm) adm.hidden = !(sess && sess.admin);
    d.documentElement.toggleAttribute('data-admin', !!(sess && sess.admin));
  }

  /* ── 관리: 파트판 데이터 점검 ─────────────────────── */
  function audit() {
    var A = window.DeskData && window.DeskData();
    if (!A || !A.board) return '<p class="ac-s">파트판을 아직 불러오지 못했어요.</p>';
    var b = A.board, tools = A.tools || [], byId = {};
    tools.forEach(function (t) { byId[t.id] = t; });
    var used = {}, missing = [], thin = [], noAsk = [], noWhen = [], noKind = [];
    b.parts.forEach(function (p) {
      var n = 0;
      p.tools.forEach(function (x) {
        var id = typeof x === 'string' ? x : x.id;
        used[id] = (used[id] || 0) + 1;
        if (!byId[id]) missing.push(p.short + '→' + id); else n++;
      });
      if (n < 3) thin.push(p.short + ' ' + n);
      if (!(p.asks && p.asks.length)) noAsk.push(p.short);
    });
    Object.keys(used).forEach(function (id) {
      if (!b.tools[id]) noWhen.push(id);
      if (!(b.kinds && b.kinds[id])) noKind.push(id);
    });
    var idle = Object.keys(b.tools).filter(function (id) { return !used[id]; });
    var nC = b.parts.filter(function (p) { return p.group === 'client'; }).length;
    var rows = [
      ['판 버전', esc(b.v || '—'), 0],
      ['파트', '사람 ' + nC + ' · 일 ' + (b.parts.length - nC), 0],
      ['올린 도구', Object.keys(used).length + '종 (자료실 장부 ' + tools.length + ')', 0],
      ['장부에 없는 도구', missing.length ? esc(missing.join(', ')) : '0', missing.length],
      ['도구 3개 미만 파트', thin.length ? esc(thin.join(', ')) : '0', thin.length],
      ['«이럴 때» 빠짐', noWhen.length ? esc(noWhen.join(', ')) : '0', noWhen.length],
      ['종류 표지 빠짐', noKind.length ? esc(noKind.join(', ')) : '0', noKind.length],
      ['예시 질문 없는 파트', noAsk.length ? esc(noAsk.join(', ')) : '0', noAsk.length],
      ['어느 파트에도 없는 도구', idle.length ? esc(idle.join(', ')) : '0', 0],
      ['근거 검색 색인', A.engine ? '준비됨' : '아직 받지 않음', 0]
    ];
    return '<table class="ac-t"><tbody>' + rows.map(function (r) {
      return '<tr' + (r[2] ? ' class="bad"' : '') + '><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td></tr>';
    }).join('') + '</tbody></table>' +
      '<p class="ac-s">원본: <code>desk/data/board.json</code>(파트·«이럴 때»·종류) · <code>assets/tools.js</code>(도구 이름·주소).</p>';
  }

  function body() {
    if (!sess) {
      return '<p class="ac-k">ACCOUNT</p><h2 class="ac-h" id="acH">로그인</h2>' +
        '<p class="ac-s">자료실(witw)과 <b>같은 계정</b>입니다. 로그인하지 않아도 모든 도구를 쓸 수 있어요. 새 계정은 <a href="' + esc(hub()) + '">자료실</a>에서 만들어요.</p>' +
        '<form id="acForm" novalidate>' +
        '<label class="ac-f">아이디<input name="id" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" required></label>' +
        '<label class="ac-f">비밀번호<input name="pw" type="password" autocomplete="current-password" maxlength="72" required></label>' +
        '<p class="ac-m' + (msg && msg.ok ? ' ok' : '') + '" role="alert">' + esc(msg ? msg.t : '') + '</p>' +
        '<button class="ac-go" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? '확인 중…' : '로그인') + '</button></form>';
    }
    var h = '<p class="ac-k">ACCOUNT' + (sess.admin ? ' · ADMIN' : '') + '</p><h2 class="ac-h" id="acH">' + esc(sess.username) + '</h2>' +
      '<p class="ac-s">자료실과 같은 계정으로 로그인했어요.' + (sess.admin ? ' 관리자 칸이 열려 있습니다.' : '') + '</p>';
    if (sess.admin) {
      h += '<section class="ac-adm" aria-labelledby="acAdm"><h3 id="acAdm">관리 · 파트판 데이터 점검</h3>' + audit() +
        '<div class="ac-row"><a class="ac-go" href="/admin/">이용 통계 열기</a><a class="ac-ln" href="' + esc(hub()) + '">자료실로</a></div></section>';
    }
    h += '<p class="ac-m' + (msg && msg.ok ? ' ok' : '') + '" role="status">' + esc(msg ? msg.t : '') + '</p>' +
      '<div class="ac-row"><button type="button" class="ac-ln" data-act="out">로그아웃</button></div>';
    return h;
  }
  function render() {
    var box = $('acBox');
    if (!box) return;
    var had = box.contains(d.activeElement) || d.activeElement === d.body;
    box.innerHTML = '<button type="button" class="ac-x" data-act="close" aria-label="닫기">×</button>' + body();
    /* 다시 그리면 초점이 사라진다 — 창 안(입력칸이 있으면 입력칸, 없으면 닫기)으로 되돌린다. */
    if (had && !$('acct').hidden) { var f = box.querySelector('input') || box.querySelector('.ac-x'); if (f) f.focus(); }
  }
  function open() {
    var ov = $('acct');
    if (!ov) return;
    lastFocus = d.activeElement; msg = null;
    ov.hidden = false; render();
    var f = ov.querySelector('input') || ov.querySelector('.ac-x');
    if (f) f.focus();
  }
  function close() {
    var ov = $('acct');
    if (!ov || ov.hidden) return;
    ov.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function init() {
    var b = $('acctBtn'), ov = $('acct');
    if (!b || !ov) return;
    paint();
    b.addEventListener('click', open);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) return close();
      var a = e.target.closest('[data-act]');
      if (!a) return;
      var act = a.getAttribute('data-act');
      if (act === 'close') close();
      else if (act === 'out') {
        var tok = sess && sess.token;
        if (tok) rpc('jc_logout', { p_token: tok }).catch(function () {});
        sess = null; write(null); paint();
        msg = { t: '로그아웃했어요.', ok: true }; render();
        var i = ov.querySelector('input'); if (i) i.focus();
      }
    });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) close(); });
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = ov.querySelectorAll('button, a[href], input');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    ov.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var f = e.target;
      var el = f.elements, id = String(el.namedItem('id').value || '').trim().toLowerCase(), pw = String(el.namedItem('pw').value || '');
      if (!/^[a-z0-9_]{4,20}$/.test(id) || !pw) { msg = { t: ERR.bad_login }; render(); return; }
      busy = true; msg = null; render();
      rpc('jc_login', { p_username: id, p_password: pw }).then(function (r) {
        busy = false;
        if (!r || r.error || !r.token) { msg = { t: ERR[(r && r.error) || 'net'] || ERR.bad_login }; render(); return; }
        sess = { token: r.token, username: r.username || id, admin: !!r.admin, last: 0 };
        write(sess); paint();
        msg = { t: '로그인했어요.', ok: true }; render();
      }).catch(function () { busy = false; msg = { t: ERR.net }; render(); });
    });
    /* 다른 탭(자료실)에서 로그인·로그아웃하면 따라간다. */
    window.addEventListener('storage', function (e) { if (e.key === SESS) { sess = read(); paint(); if (!$('acct').hidden) render(); } });
    /* 파트판을 다 읽으면 관리 칸 숫자를 다시 그린다. */
    window.addEventListener('desk-data', function () { if (!$('acct').hidden) render(); });
  }

  window.DeskAccount = { open: open, user: function () { return sess ? sess.username : null; }, admin: function () { return !!(sess && sess.admin); } };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
