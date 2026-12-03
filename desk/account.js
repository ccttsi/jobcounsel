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
  /* ── 내 Gemini 키(BYOK) — 자료실 비서와 «같은 계정·같은 저장» ─────────────────────────────────
     키는 서버(assistant-proxy)가 AES-256-GCM 으로 암호화해 보관하고 끝 4자리만 돌려준다. 여기서는 상태·등록·삭제만
     부탁한다(/api/desk-key — 같은 출처의 서버 함수가 그 서버로 넘긴다). 키 원문은 이 화면에 남기지 않는다.
     키가 있으면 «대화»가 공용 무료 한도(1분 6회·하루 60회) 대신 내 키로 답한다. 없으면 지금처럼 공용 무료로 돈다. */
  var key = { state: 'idle', masked: '', at: '', msg: null, busy: false };

  function keyCall(op, extra) {
    var body = { op: op, session: sess && sess.token };
    Object.keys(extra || {}).forEach(function (k) { body[k] = extra[k]; });
    return fetch('/api/desk-key', {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || j.ok === false) throw { error: (j && j.error) || 'server' };
        return j;
      });
    });
  }
  /* 로그인한 계정의 키 상태 — 창을 열 때 한 번(그리고 등록·삭제 뒤)만 부른다. */
  function keyLoad() {
    if (!sess) { key.state = 'idle'; key.masked = ''; key.at = ''; return; }
    key.state = 'load';
    keyPaint();
    keyCall('status').then(function (j) {
      key.state = j.key ? 'has' : 'none';
      key.masked = (j.key && j.key.masked) || '';
      key.at = (j.key && j.key.updated_at) || '';
      if (!(sess && $('acct') && !$('acct').hidden)) return;
      render();
    }).catch(function (e) {
      key.state = (e && e.error === 'session') ? 'out' : 'err';
      if ($('acct') && !$('acct').hidden) render();
    });
  }
  function keyMsg(t, ok) { key.msg = { t: t, ok: !!ok }; render(); }
  var KEY_ERR = {
    bad_key: '키 형식을 확인해 주세요. AIza… 로 시작하는 키를 붙여 넣어 주세요.',
    session: '로그인이 만료됐어요. 다시 로그인해 주세요.',
    server: '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
  };
  function keyAgo(t) {
    var d0 = Date.parse(t || '');
    if (!d0) return '';
    var s = Math.round((Date.now() - d0) / 1000);
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    return Math.floor(s / 86400) + '일 전';
  }
  function keyStatusHtml() {
    if (key.state === 'load') return '<span class="ac-kv">확인 중…</span>';
    if (key.state === 'out') return '<span class="ac-kv bad">로그인이 만료됐어요 — 다시 로그인해 주세요</span>';
    if (key.state === 'err') return '<span class="ac-kv bad">상태를 확인하지 못했어요</span>';
    if (key.state === 'has') {
      return '<span class="ac-kv on">등록됨</span> <code>' + esc(key.masked) + '</code>' +
        (keyAgo(key.at) ? ' <span class="ac-kw">' + esc(keyAgo(key.at)) + ' 등록</span>' : '');
    }
    return '<span class="ac-kv">아직 없어요 — 공용 무료 한도로 답합니다</span>';
  }
  function keySection() {
    var ready = key.state === 'has' || key.state === 'none' || key.state === 'err';
    return '<section class="ac-key" aria-labelledby="acKeyH">' +
      '<h3 id="acKeyH">내 Gemini 키 <span class="ac-kw">선택</span></h3>' +
      '<p class="ac-s">자료실(witw) 계정에 등록한 키를 그대로 씁니다. 키가 있으면 대화가 <b>공용 무료 한도(1분 6회·하루 60회)</b>를 쓰지 않고 내 키로 답합니다. 키는 서버에서 암호화해 보관하고 <b>끝 4자리만</b> 보여 줍니다 — 질문·답은 기록하지 않습니다.</p>' +
      '<p class="ac-ks" id="acKeySt">' + keyStatusHtml() + '</p>' +
      '<p class="ac-kg">무료 키 만들기: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> — 「Create API key」에서 만든 AIza… 키를 아래에 붙여 넣습니다.</p>' +
      '<form id="acKeyF" class="ac-kf" autocomplete="off">' +
      '<label class="ac-f">Gemini API 키<input name="k" type="password" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="AIza…" maxlength="400"' + (ready ? '' : ' disabled') + '></label>' +
      '<div class="ac-row"><button class="ac-go" type="submit"' + (key.busy || !ready ? ' disabled' : '') + '>' + (key.busy ? '저장 중…' : key.state === 'has' ? '키 바꾸기' : '키 등록') + '</button>' +
      (key.state === 'has' ? '<button class="ac-ln" type="button" data-act="keydel"' + (key.busy ? ' disabled' : '') + '>키 삭제</button>' : '') +
      '</div>' +
      '</form>' +
      '<p class="ac-m' + (key.msg && key.msg.ok ? ' ok' : '') + '" role="status">' + esc(key.msg ? key.msg.t : '') + '</p>' +
      '</section>';
  }
  /* 상태 줄만 다시 그린다 — 부르는 곳의 입력칸·초점을 지우지 않게. */
  function keyPaint() {
    var st = $('acKeySt');
    if (st) st.innerHTML = keyStatusHtml();
  }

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
    h += keySection();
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
    if (sess) keyLoad();          // 열 때마다 키 상태를 한 번 확인한다(창을 다시 그리지 않고 상태 줄만 맞춘다 — keyPaint)
    var f = ov.querySelector('input') || ov.querySelector('.ac-x');
    if (f) f.focus();
  }
  function close() {
    var ov = $('acct');
    if (!ov || ov.hidden) return;
    ov.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ── 내 키: 등록·교체 · 삭제 ───────────────────────── */
  function keySave(form) {
    if (key.busy) return;
    var inp = form.querySelector('[name="k"]');
    var v = String((inp && inp.value) || '').trim();
    if (v.length < 8) { keyMsg(KEY_ERR.bad_key); return; }
    key.busy = true; key.msg = null; render();
    keyCall('save', { key: v }).then(function (j) {
      key.busy = false;
      key.state = 'has';
      key.masked = (j.key && j.key.masked) || '';
      key.at = (j.key && j.key.updated_at) || '';
      keyMsg('키를 등록했어요. 이제 대화는 내 키로 답합니다(공용 무료 한도 밖).', true);
    }).catch(function (e) {
      key.busy = false;
      keyMsg(KEY_ERR[(e && e.error) || 'server'] || KEY_ERR.server);
    });
  }
  function keyDelete() {
    if (key.busy) return;
    key.busy = true; key.msg = null; render();
    keyCall('delete').then(function () {
      key.busy = false; key.state = 'none'; key.masked = ''; key.at = '';
      keyMsg('키를 지웠어요. 이제 대화는 공용 무료 한도로 답합니다.', true);
    }).catch(function (e) {
      key.busy = false;
      keyMsg(KEY_ERR[(e && e.error) || 'server'] || KEY_ERR.server);
    });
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
      else if (act === 'keydel') keyDelete();
      else if (act === 'out') {
        var tok = sess && sess.token;
        if (tok) rpc('jc_logout', { p_token: tok }).catch(function () {});
        sess = null; write(null); paint(); key.state = 'idle'; key.masked = ''; key.at = ''; key.msg = null;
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
      if (e.target.id === 'acKeyF') { keySave(e.target); return; }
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
        key.state = 'idle'; key.masked = ''; key.at = ''; key.msg = null;
        msg = { t: '로그인했어요.', ok: true }; render();
        keyLoad();          // 로그인한 계정에 이미 키가 있는지 바로 보여 준다
      }).catch(function () { busy = false; msg = { t: ERR.net }; render(); });
    });
    /* 다른 탭(자료실)에서 로그인·로그아웃하면 따라간다. */
    window.addEventListener('storage', function (e) { if (e.key === SESS) { sess = read(); key.state = 'idle'; key.masked = ''; key.at = ''; key.msg = null; paint(); if (!$('acct').hidden) { render(); if (sess) keyLoad(); } } });
    /* 파트판을 다 읽으면 관리 칸 숫자를 다시 그린다. */
    window.addEventListener('desk-data', function () { if (!$('acct').hidden) render(); });
  }

  window.DeskAccount = { open: open, user: function () { return sess ? sess.username : null; }, admin: function () { return !!(sess && sess.admin); } };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init); else init();
})();
