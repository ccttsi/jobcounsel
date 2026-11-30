/* records.js — 내 기록 관리 (2026-11-30)
 *
 * 왜
 *   화면마다 남는 기록이 흩어져 있었다 — 포스트잇·형광펜(이 브라우저와 내 계정), 비서 대화 기록함,
 *   저장한 Gemini 키, 마이덱. 지우려면 화면마다 들어가야 했고, 「계정과 기록 완전히 삭제」는 전부 지우는 길뿐이었다.
 *   여기서는 남아 있는 기록을 **하나하나 목록으로 보여 주고, 골라서(체크박스) 그 항목만** 지운다.
 *
 * 무엇을 모으나 (여섯 갈래)
 *   포스트잇 메모 · 형광펜 · 비서 대화 · 저장한 키 · 마이덱 · 섹터 이동 기록
 *   (섹터 이동 기록 = assets/linkload.js 가 다음 자료를 미리 받으려고 이 기기에 남기는 섹터 id·방문 수·마지막 시각.
 *    주소·검색어·질문은 남기지 않는다. 지우면 미리 받기가 «처음 보는 사람»처럼 내용 상관관계만으로 고른다.)
 *
 * 지키는 선
 *   · 지우는 것은 «고른 항목»뿐이다. 나머지는 그대로 둔다(전체 선택은 사용자가 직접 누를 때만).
 *   · 한 번 더 확인한 뒤에 지운다 — 되돌릴 수 없기 때문이다.
 *   · 서버 기록은 세션 토큰으로만 지운다(주소·키·사용자 번호를 화면에 싣지 않는다).
 *   · 이 화면은 기록을 밖으로 보내지 않는다. 목록을 읽고, 고른 것만 지운다.
 *
 * 여는 곳
 *   내 계정(assets/sync.js) 「기록 관리」 · 비서 「내 대화」 머리줄 「기록 관리」 → JCAssistant.openRecords()
 */
(function () {
  'use strict';
  if (window.JCRecords) return;

  var d = document, root = d.documentElement;
  var SESS = 'jc-sync-session';
  var MARKS = 'jc-marks:';
  var DECK_LOCAL = 'jc-mydeck-local';
  var HIST_KEY = 'jc-assist-threads-v1';
  var PATH_KEY = 'jc:path:v1';   /* 섹터 이동 기록 — assets/linkload.js 가 남긴다(섹터 id·시각·제목뿐) */
  var CHAT_KEY = 'jc-assist-chat-v1';
  var CFG = window.JC_SYNC_CONFIG || {
    url: 'https://vzxwdfswlolhcluljkgi.supabase.co',
    key: 'sb_publishable_1qTUCjJRWlAvBTsW6MDwUw_RfgxMsxW'
  };
  var BASE = String(CFG.url || '').replace(/\/+$/, '');

  function LS() { try { return window.localStorage; } catch (e) { return null; } }
  function get(k) { try { var s = LS(); return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function readJ(k, def) { try { var v = get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function sess() {
    var o = readJ(SESS, null);
    return o && o.token ? o : null;
  }
  function loggedIn() { return !!sess(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clip(s, n) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  function when(ms) {
    var n = Number(ms) || 0;
    if (!n) return '';
    var dt = new Date(n), now = new Date();
    var same = dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth() && dt.getDate() === now.getDate();
    return same ? (dt.getHours() + ':' + ('0' + dt.getMinutes()).slice(-2))
      : ((dt.getMonth() + 1) + '월 ' + dt.getDate() + '일');
  }
  function proxyCall(fn, body) {
    var s = sess();
    if (!s) return Promise.reject({ error: 'session' });
    var payload = { session_token: s.token };
    Object.keys(body || {}).forEach(function (k) { payload[k] = body[k]; });
    return fetch(BASE + '/functions/v1/' + fn, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || j.ok === false) throw (j && j.error ? j : { error: 'server', status: r.status });
        return j;
      });
    });
  }

  /* ---------- ① 포스트잇·형광펜 (이 브라우저에 남은 표시 + 계정 연동 사본) ---------- */
  function readMarks() {
    var s = LS(), out = [];
    if (!s) return out;
    for (var i = 0; i < s.length; i++) {
      var key = s.key(i);
      if (!key || key.indexOf(MARKS) !== 0) continue;
      var data = readJ(key, null);
      var items = data && Array.isArray(data.items) ? data.items : [];
      var path = key.slice(MARKS.length) || '/';
      items.forEach(function (it) {
        if (!it || !it.id || it.off) return;          /* 숨긴 표시는 «남아 있는» 기록이 아니다 */
        var kind = it.type === 'note' ? 'note' : 'mark';
        var text = String(it.type === 'note' ? (it.text || '') : (it.quote || ''));
        out.push({
          group: kind, id: String(it.id), key: key, path: path,
          title: clip(text, 70) || (kind === 'note' ? '(빈 메모)' : '(표시한 글)'),
          sub: path + (when(it.u || it.t) ? ' · ' + when(it.u || it.t) : '')
        });
      });
    }
    return out;
  }
  function removeMarks(ids) {
    var byKey = {};
    ids.forEach(function (x) { (byKey[x.key] = byKey[x.key] || []).push(x.id); });
    var n = 0;
    Object.keys(byKey).forEach(function (key) {
      var data = readJ(key, null);
      if (!data || !Array.isArray(data.items)) return;
      var gone = byKey[key];
      var keep = data.items.filter(function (it) { return gone.indexOf(String(it && it.id)) < 0; });
      n += data.items.length - keep.length;
      data.items = keep;
      /* 같은 표시가 계정 사본에서 되살아나지 않게 «지운 표시»를 함께 남긴다(자료실 공통 규칙) */
      data.del = (Array.isArray(data.del) ? data.del : []).concat(gone).slice(-500);
      try {
        LS().setItem(key, JSON.stringify(data));      /* 동기화 층이 이 쓰기를 보고 계정에도 반영한다 */
        window.dispatchEvent(new StorageEvent('storage', { key: key, newValue: JSON.stringify(data), storageArea: LS() }));
      } catch (e) {}
    });
    return n;
  }

  /* ---------- ② 비서 대화 (계정 기록함 + 이 브라우저 손님 대화) ---------- */
  function localThreads() {
    var o = readJ(HIST_KEY, null);
    return (o && Array.isArray(o.list)) ? o.list : [];
  }
  function removeLocalThread(ids) {
    var o = readJ(HIST_KEY, null);
    if (!o || !Array.isArray(o.list)) return 0;
    var before = o.list.length;
    o.list = o.list.filter(function (x) { return !x || ids.indexOf(String(x.id)) < 0; });
    try {
      LS().setItem(HIST_KEY, JSON.stringify({ v: 1, list: o.list }));
      window.dispatchEvent(new StorageEvent('storage', { key: HIST_KEY, newValue: get(HIST_KEY), storageArea: LS() }));
    } catch (e) {}
    /* 지금 열어 둔 대화가 지운 방의 것이면 그 사본도 비운다 */
    var chat = readJ(CHAT_KEY, null);
    if (chat && (ids.indexOf(String(chat.id)) >= 0 || ids.some(function (id) { return String(chat.key || '').indexOf(id) >= 0; }))) {
      try { LS().removeItem(CHAT_KEY); } catch (e) {}
    }
    return before - o.list.length;
  }

  /* ---------- ③ 저장한 키 ---------- */
  function keyItems(keys) {
    return (keys || []).map(function (k) {
      return {
        group: 'key', id: String(k.provider || 'gemini'),
        title: 'Gemini 키 ' + String(k.masked || ''),
        sub: k.updated_at ? when(Date.parse(k.updated_at)) + ' 등록' : '등록됨'
      };
    });
  }

  /* ---------- ④ 마이덱 ---------- */
  function localDecks() {
    var o = readJ(DECK_LOCAL, null);
    var list = (o && Array.isArray(o.decks)) ? o.decks : [];
    return list.filter(function (x) { return x && x.where !== 'server'; });
  }
  function removeLocalDecks(ids) {
    var o = readJ(DECK_LOCAL, null);
    if (!o || !Array.isArray(o.decks)) return 0;
    var before = o.decks.length;
    o.decks = o.decks.filter(function (x) { return !x || ids.indexOf(String(x.id)) < 0; });
    try {
      LS().setItem(DECK_LOCAL, JSON.stringify(o));
      window.dispatchEvent(new StorageEvent('storage', { key: DECK_LOCAL, newValue: get(DECK_LOCAL), storageArea: LS() }));
    } catch (e) {}
    return before - o.decks.length;
  }

  /* ---------- 섹터 이동 기록 (assets/linkload.js 가 다음 자료를 미리 받는 데 쓰는 이 기기의 기록) ---------- */
  function pathStore() {
    var o = readJ(PATH_KEY, null);
    return o && o.vis ? o : null;
  }
  function pathItems() {
    var o = pathStore();
    if (!o) return [];
    return Object.keys(o.vis).map(function (id) {
      var v = o.vis[id] || {};
      return { group: 'path', id: 'p:' + id, title: clip(v.title || id, 50), sub: '이 기기 · ' + (v.n || 0) + '번' + (v.t ? ' · ' + when(v.t) : '') };
    }).filter(function (x) { return x.title; });
  }
  function removePaths(ids) {
    var o = pathStore();
    if (!o) return 0;
    var before = Object.keys(o.vis).length;
    ids.forEach(function (id) {
      delete o.vis[id];
      Object.keys(o.tr || {}).forEach(function (k) {
        var i = k.indexOf('>');
        if (i < 0) return;
        if (k.slice(0, i) === id || k.slice(i + 1) === id) delete o.tr[k];
      });
      if (o.last && o.last.id === id) o.last = { id: '', t: 0 };
    });
    try { LS().setItem(PATH_KEY, JSON.stringify(o)); } catch (e) {}
    return before - Object.keys(o.vis).length;
  }

  /* ---------- 목록 만들기 ---------- */
  var GROUPS = [
    { id: 'note', name: '포스트잇 메모', why: '지면에 붙인 메모' },
    { id: 'mark', name: '형광펜', why: '지면에 칠한 표시' },
    { id: 'chat', name: '비서 대화', why: '내 대화 기록함' },
    { id: 'key', name: '저장한 키', why: '내가 등록한 Gemini 키' },
    { id: 'deck', name: '마이덱', why: '저장한 상담 덱' },
    { id: 'path', name: '섹터 이동 기록', why: '이 기기 · 다음 자료 미리 받기' }
  ];

  var st = { items: [], sel: {}, busy: false, msg: '', confirm: false, loading: true, err: '' };

  function load() {
    st.loading = true; st.err = ''; render();
    var items = readMarks().map(function (x) {
      return { group: x.group, id: x.id, key: x.key, title: x.title, sub: x.sub, server: false };
    });
    localThreads().forEach(function (x) {
      if (!x || !x.id) return;
      var turns = Array.isArray(x.turns) ? x.turns.length : (+x.turns || 0);
      items.push({ group: 'chat', id: 'l:' + x.id, title: clip(x.title || '대화', 60), sub: '이 브라우저 · ' + turns + '문답' });
    });
    localDecks().forEach(function (x) {
      items.push({ group: 'deck', id: 'l:' + x.id, title: clip(x.name || '이름 없는 덱', 50), sub: '이 브라우저 · ' + ((x.steps || []).length) + '단계' });
    });
    pathItems().forEach(function (x) { items.push(x); });

    if (!loggedIn()) { st.items = items; st.loading = false; render(); return Promise.resolve(); }
    return Promise.all([
      proxyCall('assistant-proxy', { action: 'history_list' }).catch(function () { return { threads: [] }; }),
      proxyCall('assistant-proxy', { action: 'list_keys' }).catch(function () { return { keys: [] }; }),
      proxyCall('my-decks-proxy', { action: 'list' }).catch(function () { return { decks: [] }; })
    ]).then(function (out) {
      ((out[0] && out[0].threads) || []).forEach(function (x) {
        if (!x || !x.id) return;
        items.push({ group: 'chat', id: 's:' + x.id, title: clip(x.title || '대화', 60), sub: '내 계정 · ' + (x.turns || 0) + '문답' });
      });
      keyItems(out[1] && out[1].keys).forEach(function (x) {
        items.push({ group: x.group, id: 's:' + x.id, title: x.title, sub: x.sub, single: true });
      });
      ((out[2] && out[2].decks) || []).forEach(function (x) {
        if (!x || !x.id) return;
        items.push({ group: 'deck', id: 's:' + x.id, title: clip(x.name || '이름 없는 덱', 50), sub: '내 계정 · ' + ((x.steps || []).length) + '단계' });
      });
      st.items = items; st.loading = false; render();
    }, function () {
      st.items = items; st.loading = false;
      st.err = '계정 기록 일부를 불러오지 못했어요. 이 브라우저 기록만 보입니다.';
      render();
    });
  }

  function itemsOf(group) { return st.items.filter(function (x) { return x.group === group; }); }
  function selKey(x) { return x.group + '|' + x.id; }
  function countSel() { return Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).length; }

  /* ---------- 지우기 ---------- */
  function removeSelected() {
    var picked = st.items.filter(function (x) { return st.sel[selKey(x)]; });
    if (!picked.length || st.busy) return;
    st.busy = true; st.confirm = false; st.msg = ''; render();

    var jobs = [];
    var markIds = picked.filter(function (x) { return x.group === 'note' || x.group === 'mark'; });
    if (markIds.length) jobs.push(Promise.resolve(removeMarks(markIds)));

    var localChat = picked.filter(function (x) { return x.group === 'chat' && x.id.indexOf('l:') === 0; });
    if (localChat.length) jobs.push(Promise.resolve(removeLocalThread(localChat.map(function (x) { return x.id.slice(2); }))));
    var serverChat = picked.filter(function (x) { return x.group === 'chat' && x.id.indexOf('s:') === 0; });
    serverChat.forEach(function (x) {
      jobs.push(proxyCall('assistant-proxy', { action: 'history_delete', thread_id: x.id.slice(2) }).then(function () { return 1; }, function () { return 0; }));
    });

    var localDeck = picked.filter(function (x) { return x.group === 'deck' && x.id.indexOf('l:') === 0; });
    if (localDeck.length) jobs.push(Promise.resolve(removeLocalDecks(localDeck.map(function (x) { return x.id.slice(2); }))));
    var serverDeck = picked.filter(function (x) { return x.group === 'deck' && x.id.indexOf('s:') === 0; });
    serverDeck.forEach(function (x) {
      jobs.push(proxyCall('my-decks-proxy', { action: 'delete', id: x.id.slice(2) }).then(function () { return 1; }, function () { return 0; }));
    });

    picked.filter(function (x) { return x.group === 'key'; }).forEach(function () {
      jobs.push(proxyCall('assistant-proxy', { action: 'delete_key' }).then(function () { return 1; }, function () { return 0; }));
    });

    var paths = picked.filter(function (x) { return x.group === 'path' && x.id.indexOf('p:') === 0; });
    if (paths.length) jobs.push(Promise.resolve(removePaths(paths.map(function (x) { return x.id.slice(2); }))));

    Promise.all(jobs).then(function (counts) {
      var done = counts.reduce(function (n, c) { return n + (Number(c) || 0); }, 0);
      var failed = picked.length - done;
      st.busy = false;
      st.sel = {};
      st.msg = failed
        ? done + '건을 지웠어요. ' + failed + '건은 지우지 못했어요(연결을 확인해 주세요).'
        : (done ? done + '건을 지웠어요.' : '지운 기록이 없어요.');
      /* 비서 화면이 열려 있으면 목록을 새로 읽게 한다 */
      window.dispatchEvent(new CustomEvent('jc-records-change'));
      load();
    });
  }

  /* ---------- 그리기 ---------- */
  var host, sr, lastFocus = null;

  var CSS = [
    ':host{all:initial;--ink:#2a2521;--muted:#6b6158;--panel:#fffdf8;--line:#e6dccb;--soft:#f5efe4;--acc:#0f766e;--acc-ink:#fff;--bad:#b42318;--shadow:0 30px 80px -20px rgba(60,40,20,.5);font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;color:var(--ink)}',
    ':host([data-dark]){--ink:#e6e9ef;--muted:#9aa2b4;--panel:#111621;--line:#2a3243;--soft:#182030;--acc:#2dd4bf;--acc-ink:#08221f;--bad:#fda29b;--shadow:0 30px 80px -20px rgba(0,0,0,.8)}',
    '*{box-sizing:border-box;font:inherit;color:inherit;margin:0}',
    '.box:focus,.box:focus-visible{outline:none}',
    'button{cursor:pointer;background:none;border:0;padding:0}',
    ':focus-visible{outline:2px solid var(--acc);outline-offset:2px;border-radius:8px}',
    '.ov{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:flex-start;justify-content:center;padding:max(10px,5vh) 12px 12px;background:rgba(40,30,20,.42);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);overflow:auto}',
    ':host([data-dark]) .ov{background:rgba(3,4,7,.7)}',
    '.box{position:relative;width:min(560px,100%);max-height:86vh;display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow);animation:pop .18s cubic-bezier(.2,1.2,.4,1)}',
    '@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}',
    '@media (prefers-reduced-motion:reduce){.box{animation:none}}',
    '.hd{padding:20px 18px 10px;border-bottom:1px solid var(--line)}',
    'h2{font-size:19px;font-weight:780;letter-spacing:-.02em}',
    '.sub{margin-top:5px;font-size:12.5px;line-height:1.55;color:var(--muted);word-break:keep-all}',
    '.sub b{color:var(--ink);font-weight:700}',
    '.x{position:absolute;top:8px;right:8px;width:44px;height:44px;border-radius:12px;font-size:20px;color:var(--muted)}',
    '.x:hover{background:var(--soft)}',
    '.bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--soft) 60%,var(--panel))}',
    '.bar .sp{flex:1 1 auto}',
    '.btn{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);font-size:13.5px;font-weight:650;background:var(--panel)}',
    '.btn:hover{border-color:var(--acc)}',
    '.btn:disabled{opacity:.5;cursor:default}',
    '.btn.bad{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 45%,var(--line))}',
    '.btn.bad.solid{background:var(--bad);border-color:var(--bad);color:#fff}',
    '.cnt{font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums}',
    '.msg{padding:8px 16px;font-size:12.5px;line-height:1.5;color:var(--acc);border-bottom:1px solid var(--line)}',
    '.msg.err{color:var(--bad)}',
    '.list{overflow:auto;-webkit-overflow-scrolling:touch;padding:6px 8px 12px}',
    '.g{margin-top:8px}',
    '.gh{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 8px;border-radius:10px;cursor:pointer}',
    '.gh:hover{background:var(--soft)}',
    '.gh b{font-size:13px;font-weight:750}',
    '.gh small{font-size:11.5px;color:var(--muted);font-weight:500}',
    '.gh .n{margin-left:auto;font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums}',
    '.i{display:flex;align-items:flex-start;gap:10px;min-height:44px;padding:7px 8px 7px 30px;border-radius:10px;cursor:pointer}',
    '.i:hover{background:var(--soft)}',
    '.i input,.gh input{width:20px;height:20px;flex:none;accent-color:var(--acc);margin-top:1px;cursor:pointer}',
    '.i .t{min-width:0}',
    '.i b{display:block;font-size:12.5px;font-weight:600;line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}',
    '.i small{display:block;margin-top:1px;font-size:11px;color:var(--muted);line-height:1.4}',
    '.empty{padding:26px 18px 30px;font-size:13px;line-height:1.6;color:var(--muted);text-align:center;word-break:keep-all}',
    '.act{display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--line);background:var(--panel)}',
    '.act .cnt{margin-left:auto;text-align:right}',
    '.foot{padding:10px 16px 14px;border-top:1px solid var(--line);font-size:11.5px;line-height:1.55;color:var(--muted);word-break:keep-all}',
    '@media (max-width:430px){.ov{padding:8px 8px 8px}.box{max-height:92vh;border-radius:16px}.hd{padding:18px 14px 8px}.bar{padding:8px 10px}.i{padding-left:22px}}'
  ].join('\n');

  function isDark() {
    var t = root.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t) return false;
    return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function syncTheme() { if (host) { if (isDark()) host.setAttribute('data-dark', ''); else host.removeAttribute('data-dark'); } }

  function build() {
    host = d.createElement('div');
    host.id = 'jc-records';
    host.hidden = true;
    host.style.cssText = 'position:fixed!important;z-index:2147483600!important;left:0;top:0;width:0;height:0';
    sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = '<style>' + CSS + '</style><div class="ov" id="ov"><div class="box" role="dialog" aria-modal="true" aria-label="내 기록 관리" tabindex="-1"></div></div>';
    d.body.appendChild(host);
    /* 테마를 여는 도중에 바꿔도 같은 톤으로 보이게 한다 */
    try {
      new MutationObserver(function () { syncTheme(); })
        .observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-jc-tone'] });
    } catch (e) {}
    sr.getElementById('ov').addEventListener('click', function (e) { if (e.target.id === 'ov') close(); });
    sr.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    sr.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'close') close();
      else if (a === 'all') { st.items.forEach(function (x) { st.sel[selKey(x)] = true; }); st.confirm = false; render(); }
      else if (a === 'none') { st.sel = {}; st.confirm = false; render(); }
      else if (a === 'del') {
        if (!countSel() || st.busy) return;
        if (!st.confirm) { st.confirm = true; st.msg = ''; render(); return; }
        removeSelected();
      } else if (a === 'cancel') { st.confirm = false; render(); }
    });
    sr.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || el.tagName !== 'INPUT' || el.type !== 'checkbox') return;
      var g = el.getAttribute('data-g');
      if (g) {
        itemsOf(g).forEach(function (x) { st.sel[selKey(x)] = el.checked; });
      } else {
        var k = el.getAttribute('data-k');
        if (k) st.sel[k] = el.checked;
      }
      st.confirm = false;
      render();
    });
  }

  function render() {
    if (!sr) return;
    var box = sr.querySelector('.box');
    var sel = countSel();
    var total = st.items.length;
    var body = '';

    body += '<div class="hd"><h2>내 기록</h2>' +
      '<p class="sub">남아 있는 기록을 <b>하나씩 골라</b> 지울 수 있어요. 지운 기록은 되돌릴 수 없습니다.</p>' +
      '<button class="x" data-act="close" aria-label="닫기">×</button></div>';

    body += '<div class="bar">' +
      '<button class="btn" data-act="all"' + (total ? '' : ' disabled') + '>전체 선택</button>' +
      '<button class="btn" data-act="none"' + (sel ? '' : ' disabled') + '>선택 해제</button>' +
      '<span class="sp"></span><span class="cnt">' + (total ? total + '건 남음 · ' + sel + '건 선택' : '기록 없음') + '</span></div>';


    if (st.msg) body += '<p class="msg' + (/못했어요/.test(st.msg) ? ' err' : '') + '" role="status">' + esc(st.msg) + '</p>';
    if (st.err) body += '<p class="msg err" role="status">' + esc(st.err) + '</p>';

    body += '<div class="list">';
    if (st.loading) body += '<p class="empty">기록을 불러오는 중…</p>';
    else if (!total) body += '<p class="empty">지울 기록이 없어요.' + (loggedIn() ? '' : '<br>로그인하면 계정에 저장된 대화·키·마이덱도 여기서 지울 수 있어요.') + '</p>';
    else {
      GROUPS.forEach(function (g) {
        var list = itemsOf(g.id);
        if (!list.length) return;
        var allOn = list.every(function (x) { return st.sel[selKey(x)]; });
        body += '<div class="g"><label class="gh"><input type="checkbox" data-g="' + g.id + '"' + (allOn ? ' checked' : '') + ' aria-label="' + esc(g.name) + ' 모두 고르기">' +
          '<b>' + esc(g.name) + '</b><small>' + esc(g.why) + '</small><span class="n">' + list.length + '</span></label>';
        list.slice(0, 300).forEach(function (x) {
          var k = selKey(x);
          body += '<label class="i"><input type="checkbox" data-k="' + esc(k) + '"' + (st.sel[k] ? ' checked' : '') + ' aria-label="' + esc(x.title) + ' 지우기 고르기">' +
            '<span class="t"><b>' + esc(x.title) + '</b><small>' + esc(x.sub) + '</small></span></label>';
        });
        body += '</div>';
      });
    }
    body += '</div>';
    /* 지우는 단추는 목록 아래에 — 손이 닿는 자리, 되돌릴 수 없는 일은 한 번 더 묻는다 */
    if (st.confirm) {
      body += '<div class="act"><button class="btn bad solid" data-act="del">' + sel + '건 지우기</button>' +
        '<button class="btn" data-act="cancel">취소</button><span class="cnt">되돌릴 수 없어요</span></div>';
    } else {
      body += '<div class="act"><button class="btn bad" data-act="del"' + (sel && !st.busy ? '' : ' disabled') + '>' +
        (st.busy ? '지우는 중…' : '선택 삭제') + '</button><span class="cnt">' + (st.busy ? '잠시만요' : (sel ? sel + '건 고름' : '고른 기록만 지웁니다')) + '</span></div>';
    }
    body += '<p class="foot">' + (loggedIn()
      ? '계정에 저장된 기록은 로그인한 내 계정에서만 지워집니다. 이 브라우저에 남은 기록은 이 기기에서 지웁니다.'
      : '지금은 이 브라우저에 남은 기록만 보입니다. 로그인하면 계정에 저장된 대화·키·마이덱도 함께 지울 수 있어요.') + '</p>';
    box.innerHTML = body;
  }

  function open() {
    if (!host) build();
    lastFocus = d.activeElement;
    host.hidden = false;
    d.documentElement.style.overflow = 'hidden';
    syncTheme();
    st.sel = {}; st.confirm = false; st.msg = '';
    render();
    load();
    setTimeout(function () { var b = sr.querySelector('.box'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} } }, 30);
  }
  function close() {
    if (!host || host.hidden) return;
    host.hidden = true;
    d.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  window.JCRecords = { open: open, close: close, reload: load, count: function () { return st.items.length; } };
})();
