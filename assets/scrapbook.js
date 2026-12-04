/* 모아보기(스크랩북) & AI 통합 인사이트 — Today's Briefing · Emerging Industry · Job Outlook 공통
   - 로그인 사용자 전용: 비로그인 시 로그인 창(JCSync.open('login'))을 연다.
   - 계정 연동: localStorage 'jc-scraps' 키를 assets/sync.js(SYNC_RE + mergeable)가 Supabase 계정에 자동 동기화한다.
   - AI 통합 분석: 로그인 세션 토큰으로 /api/scrap-insight 를 호출해 선택한 기사들을 꿰뚫는 논점·흐름·연결고리를 통합한다.
   - 내보내기(저장·인쇄·복사) 없음 — 화면 안에서 읽고 통합하는 용도. */
(function () {
  'use strict';
  if (window.JCScrap) return;

  var KEY = 'jc-scraps';
  var SESS = 'jc-sync-session';
  var SEC_NAMES = {
    briefing: 'Today’s Briefing',
    emerging: 'Emerging Industry',
    outlook: 'Job Outlook'
  };
  var REG = {};
  var state = { filter: 'all', lens: 'thread', focus: '', selected: {}, busy: false, result: null, err: '' };
  var ov = null, hbtn = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function getSession() {
    try {
      var raw = localStorage.getItem(SESS);
      if (!raw) return null;
      var s = JSON.parse(raw);
      return (s && s.token) ? s : null;
    } catch (e) { return null; }
  }

  function currentUser() {
    if (window.JCSync && typeof window.JCSync.user === 'function') {
      var u = window.JCSync.user();
      if (u) return u;
    }
    var s = getSession();
    return s && s.user ? s.user : null;
  }

  function isLoggedIn() {
    return !!(currentUser() && getSession());
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { v: 1, items: [], del: [] };
      var j = JSON.parse(raw);
      return {
        v: 1,
        items: Array.isArray(j.items) ? j.items : [],
        del: Array.isArray(j.del) ? j.del : []
      };
    } catch (e) { return { v: 1, items: [], del: [] }; }
  }

  function writeStore(st) {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1,
        items: st.items.slice(0, 120),
        del: (st.del || []).slice(-300)
      }));
    } catch (e) {}
  }

  function hasScrap(id) {
    if (!isLoggedIn()) return false;
    var items = readStore().items;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return true;
    return false;
  }

  function notify(msg) {
    var old = document.getElementById('jcs-toast');
    if (old) old.remove();
    var t = document.createElement('div');
    t.id = 'jcs-toast';
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483610;padding:10px 16px;border-radius:12px;background:var(--ink);color:var(--bg);font-size:13px;font-weight:750;box-shadow:0 10px 30px rgba(0,0,0,.28);max-width:min(92vw,420px);text-align:center';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 2800);
  }

  function requireLogin(reason) {
    if (isLoggedIn()) return true;
    notify(reason || '로그인하면 기사를 계정에 모아두고 AI로 통합 인사이트를 만들 수 있어요.');
    if (window.JCSync && typeof window.JCSync.open === 'function') {
      window.JCSync.open('login');
    }
    return false;
  }

  function toggleScrap(id) {
    if (!requireLogin('로그인 후 기사를 내 계정에 스크랩할 수 있어요.')) return false;
    var item = REG[id];
    var st = readStore();
    var idx = -1;
    for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) { idx = i; break; }
    var now = Date.now();
    if (idx >= 0) {
      st.items.splice(idx, 1);
      if (st.del.indexOf(id) < 0) st.del.push(id);
      delete state.selected[id];
      writeStore(st);
      notify('모아보기에서 뺐어요.');
    } else if (item) {
      var cleanDel = st.del.filter(function (x) { return x !== id; });
      var rec = {
        id: id,
        sec: item.sec || 'briefing',
        secName: SEC_NAMES[item.sec] || item.secName || '브리핑',
        date: String(item.date || ''),
        cat: String(item.cat || ''),
        title: String(item.title || '').slice(0, 160),
        summary: String(item.summary || '').replace(/\s+/g, ' ').trim().slice(0, 550),
        url: String(item.url || ''),
        t: now,
        u: now
      };
      st.items.unshift(rec);
      st.del = cleanDel;
      state.selected[id] = true;
      writeStore(st);
      notify('내 모아보기에 담았어요. (계정 자동 연동)');
    }
    refresh();
    if (ov && !ov.hidden) renderDrawer();
    return true;
  }

  function removeScrap(id) {
    if (!isLoggedIn()) return;
    var st = readStore();
    st.items = st.items.filter(function (x) { return x.id !== id; });
    if (st.del.indexOf(id) < 0) st.del.push(id);
    delete state.selected[id];
    writeStore(st);
    refresh();
    renderDrawer();
  }

  function iconBm(filled) {
    return '<svg viewBox="0 0 24 24" fill="' + (filled ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg>';
  }

  /* 각 지면의 기사 상단에 넣는 스크랩 버튼 HTML */
  function btn(item) {
    if (!item || !item.id) return '';
    REG[item.id] = item;
    var on = hasScrap(item.id);
    return '<button type="button" class="jcs-btn" data-jc-scrap="' + esc(item.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? '모아보기에서 빼기' : '모아보기에 스크랩') + '">' +
      iconBm(on) + '<span>' + (on ? '스크랩됨' : '스크랩') + '</span></button>';
  }

  function refresh() {
    var authed = isLoggedIn();
    var count = authed ? readStore().items.length : 0;
    if (hbtn) {
      hbtn.innerHTML = iconBm(count > 0) + '<span class="jcs-lbl">모아보기</span>' +
        (authed ? '<span class="jcs-cnt">' + count + '</span>' : '');
      hbtn.setAttribute('aria-label', authed ? '내 모아보기 ' + count + '건 열기' : '로그인하고 모아보기 열기');
    }
    var btns = document.querySelectorAll('[data-jc-scrap]');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-jc-scrap');
      var on = authed && hasScrap(id);
      btns[i].setAttribute('aria-pressed', String(on));
      btns[i].setAttribute('aria-label', on ? '모아보기에서 빼기' : '모아보기에 스크랩');
      btns[i].innerHTML = iconBm(on) + '<span>' + (on ? '스크랩됨' : '스크랩') + '</span>';
    }
  }

  function filteredItems() {
    var all = readStore().items.slice().sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    if (state.filter === 'all') return all;
    return all.filter(function (x) { return x.sec === state.filter; });
  }

  function selectedList() {
    var list = filteredItems();
    return list.filter(function (x) { return !!state.selected[x.id]; });
  }

  function ensureSelection() {
    var list = filteredItems();
    var any = list.some(function (x) { return !!state.selected[x.id]; });
    if (!any && list.length) {
      list.slice(0, 12).forEach(function (x) { state.selected[x.id] = true; });
    }
  }

  function renderResult() {
    if (state.err) {
      return '<div class="jcs-res"><p style="margin:0;color:var(--acc);font-size:13.5px;font-weight:750">' + esc(state.err) + '</p></div>';
    }
    var r = state.result;
    if (!r) return '';
    var h = '<section class="jcs-res" aria-label="AI 통합 인사이트 결과">';
    h += '<div class="jcs-res-hd"><span class="jcs-k">AI 통합 논점 · ' + esc(r.count) + '건 종합</span><h3>' + esc(r.data.headline) + '</h3><p>' + esc(r.data.thesis) + '</p></div>';
    if (r.data.flow && r.data.flow.length) {
      h += '<div class="jcs-sec"><h4>기사를 잇는 논리 · 흐름</h4><ol class="jcs-flow">' + r.data.flow.map(function (f, i) {
        return '<li><b>' + (i + 1) + '. ' + esc(f.step) + '</b>' + esc(f.detail) + '</li>';
      }).join('') + '</ol></div>';
    }
    if (r.data.connections && r.data.connections.length) {
      h += '<div class="jcs-sec"><h4>시야 확장 · 기사 간 숨은 연결고리</h4><ol class="jcs-flow">' + r.data.connections.map(function (c) {
        return '<li><b>' + esc(c.pair) + '</b>' + esc(c.insight) + '</li>';
      }).join('') + '</ol></div>';
    }
    if (r.data.blindspots && r.data.blindspots.length) {
      h += '<div class="jcs-sec"><h4>놓치기 쉬운 변수 · 반론</h4><ul class="jcs-bul">' + r.data.blindspots.map(function (b) {
        return '<li>' + esc(b) + '</li>';
      }).join('') + '</ul></div>';
    }
    if (r.data.actions && r.data.actions.length) {
      h += '<div class="jcs-sec"><h4>실전 시사점 · 다음 질문</h4><ul class="jcs-bul">' + r.data.actions.map(function (a) {
        return '<li>' + esc(a) + '</li>';
      }).join('') + '</ul></div>';
    }
    h += '<div class="jcs-meta">선택한 스크랩 기사 내용만을 종합한 AI 분석입니다. 의사결정 시 각 기사의 원문 출처를 함께 확인하세요.</div></section>';
    return h;
  }

  function renderDrawer() {
    if (!ov) return;
    var u = currentUser();
    var all = readStore().items;
    var list = filteredItems();
    ensureSelection();
    var sel = selectedList();
    var cBr = all.filter(function (x) { return x.sec === 'briefing'; }).length;
    var cEm = all.filter(function (x) { return x.sec === 'emerging'; }).length;
    var cOu = all.filter(function (x) { return x.sec === 'outlook'; }).length;

    var bodyHtml = '';
    if (!isLoggedIn()) {
      bodyHtml = '<div class="jcs-empty"><b>로그인 사용자 전용 모아보기</b>계정에 로그인하면 Today’s Briefing · Emerging Industry · Job Outlook 기사를 기기 간 연동해 모아두고, AI로 통합 논점과 흐름을 뽑아볼 수 있어요.<br><button type="button" data-jcs-login>로그인하기</button></div>';
    } else {
      bodyHtml += '<div class="jcs-flt" role="group" aria-label="지면별 모아보기 필터">' +
        '<button type="button" data-jcs-flt="all" aria-pressed="' + (state.filter === 'all') + '">전체 ' + all.length + '</button>' +
        '<button type="button" data-jcs-flt="briefing" aria-pressed="' + (state.filter === 'briefing') + '">Today’s Briefing ' + cBr + '</button>' +
        '<button type="button" data-jcs-flt="emerging" aria-pressed="' + (state.filter === 'emerging') + '">Emerging ' + cEm + '</button>' +
        '<button type="button" data-jcs-flt="outlook" aria-pressed="' + (state.filter === 'outlook') + '">Job Outlook ' + cOu + '</button>' +
        '</div>';

      if (all.length) {
        bodyHtml += '<section class="jcs-ai" aria-label="AI 통합 인사이트">' +
          '<div class="jcs-ai-h"><b>AI 통합 인사이트</b><span>선택 ' + sel.length + '건 (최대 12건)</span></div>' +
          '<div class="jcs-lens" role="group" aria-label="통합 분석 렌즈">' +
            '<button type="button" data-jcs-lens="thread" aria-pressed="' + (state.lens === 'thread') + '">관통 논점·흐름</button>' +
            '<button type="button" data-jcs-lens="career" aria-pressed="' + (state.lens === 'career') + '">상담·커리어 시야</button>' +
            '<button type="button" data-jcs-lens="cross" aria-pressed="' + (state.lens === 'cross') + '">산업·직무 교차</button>' +
          '</div>' +
          '<input type="text" class="jcs-inp" id="jcs-focus" maxlength="160" placeholder="추가 관점·질문 (선택 · 예: 반도체 구직자 시선으로 꿰어줘)" value="' + esc(state.focus) + '">' +
          '<button type="button" class="jcs-run" data-jcs-run' + (state.busy || !sel.length ? ' disabled' : '') + '>' +
            (state.busy ? '기사 ' + sel.length + '건을 꿰뚫는 논점을 정리하는 중…' : '선택한 ' + sel.length + '건 AI 통합 요약·인사이트 만들기') +
          '</button>' +
        '</section>';
        bodyHtml += renderResult();
      }

      if (!list.length) {
        bodyHtml += '<div class="jcs-empty"><b>아직 모아둔 기사가 없어요</b>기사 상단의 「스크랩」 버튼을 누르면 계정에 자동 저장되고, 여기서 여러 기사를 한 번에 AI로 통합 분석할 수 있습니다.</div>';
      } else {
        var allOn = list.length > 0 && sel.length === Math.min(list.length, 12);
        bodyHtml += '<div class="jcs-bar"><span>스크랩 ' + list.length + '건 · 체크한 기사를 AI가 함께 읽습니다</span>' +
          '<button type="button" data-jcs-all>' + (allOn ? '선택 해제' : '전체 선택(최대 12건)') + '</button></div>';
        bodyHtml += '<ul class="jcs-list">' + list.map(function (it) {
          var ck = !!state.selected[it.id];
          return '<li class="jcs-item">' +
            '<input type="checkbox" data-jcs-ck="' + esc(it.id) + '"' + (ck ? ' checked' : '') + ' aria-label="' + esc(it.title) + ' 분석에 포함">' +
            '<div><div class="jcs-it-m"><span class="jcs-it-sec">' + esc(it.secName) + '</span><span>' + esc(it.date) + '</span>' + (it.cat ? '<span>' + esc(it.cat) + '</span>' : '') + '</div>' +
            '<p class="jcs-it-t">' + esc(it.title) + '</p>' +
            (it.summary ? '<p class="jcs-it-s">' + esc(it.summary) + '</p>' : '') +
            '<div class="jcs-it-f">' + (it.url ? '<a href="' + esc(it.url) + '">원문 지면 열기 ↗</a>' : '') +
            '<button type="button" data-jcs-del="' + esc(it.id) + '">삭제</button></div></div></li>';
        }).join('') + '</ul>';
      }
    }

    ov.querySelector('.jcs-u').textContent = u ? '@' + u + ' 연동 중' : '로그인 필요';
    ov.querySelector('.jcs-body').innerHTML = bodyHtml;
  }

  function runInsight() {
    if (!requireLogin()) return;
    var sel = selectedList().slice(0, 12);
    if (!sel.length) { notify('분석할 기사를 1건 이상 체크해 주세요.'); return; }
    var sess = getSession();
    state.busy = true;
    state.err = '';
    renderDrawer();

    fetch('/api/scrap-insight', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-jc-session': sess ? sess.token : ''
      },
      body: JSON.stringify({
        items: sel.map(function (x) {
          return { secName: x.secName, date: x.date, cat: x.cat, title: x.title, summary: x.summary };
        }),
        lens: state.lens,
        focus: state.focus
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
    }).then(function (res) {
      state.busy = false;
      if (res.j && res.j.ok && res.j.data) {
        state.result = { count: sel.length, model: res.j.model, data: res.j.data };
      } else {
        state.err = (res.j && res.j.error) || 'AI 통합 분석을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
        if (res.j && res.j.auth && window.JCSync && window.JCSync.open) window.JCSync.open('login');
      }
      renderDrawer();
    }).catch(function () {
      state.busy = false;
      state.err = '네트워크 연결을 확인한 뒤 다시 시도해 주세요.';
      renderDrawer();
    });
  }

  function buildDrawer() {
    if (ov) return;
    ov = document.createElement('div');
    ov.className = 'jcs-ov';
    ov.hidden = true;
    ov.innerHTML = '<div class="jcs-pan" role="dialog" aria-modal="true" aria-label="내 모아보기 및 AI 통합 인사이트">' +
      '<div class="jcs-top"><h2>내 모아보기</h2><span class="jcs-u"></span><button type="button" class="jcs-x" data-jcs-close aria-label="닫기">×</button></div>' +
      '<div class="jcs-body"></div></div>';
    document.body.appendChild(ov);

    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-jcs-close]')) { close(); return; }
      var b;
      if ((b = e.target.closest('[data-jcs-login]'))) { close(); if (window.JCSync) window.JCSync.open('login'); return; }
      if ((b = e.target.closest('[data-jcs-flt]'))) { state.filter = b.getAttribute('data-jcs-flt'); renderDrawer(); return; }
      if ((b = e.target.closest('[data-jcs-lens]'))) { state.lens = b.getAttribute('data-jcs-lens'); renderDrawer(); return; }
      if ((b = e.target.closest('[data-jcs-run]'))) { runInsight(); return; }
      if ((b = e.target.closest('[data-jcs-del]'))) { removeScrap(b.getAttribute('data-jcs-del')); return; }
      if ((b = e.target.closest('[data-jcs-all]'))) {
        var list = filteredItems();
        var sel = selectedList();
        var uncheck = sel.length === Math.min(list.length, 12);
        list.forEach(function (x, i) { state.selected[x.id] = !uncheck && i < 12; });
        renderDrawer();
        return;
      }
    });
    ov.addEventListener('change', function (e) {
      var ck = e.target.closest('[data-jcs-ck]');
      if (!ck) return;
      var id = ck.getAttribute('data-jcs-ck');
      if (ck.checked && selectedList().length >= 12) {
        ck.checked = false;
        notify('한 번에 최대 12건까지 AI 통합 분석에 넣을 수 있어요.');
        return;
      }
      state.selected[id] = ck.checked;
      renderDrawer();
    });
    ov.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'jcs-focus') state.focus = e.target.value;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ov && !ov.hidden) close();
    });
  }

  function open() {
    if (!requireLogin('로그인하면 모아둔 기사들을 보고 AI 통합 인사이트를 만들 수 있어요.')) return;
    buildDrawer();
    renderDrawer();
    ov.hidden = false;
    document.documentElement.classList.add('is-locked');
    requestAnimationFrame(function () { ov.classList.add('open'); });
  }

  function close() {
    if (!ov || ov.hidden) return;
    ov.classList.remove('open');
    document.documentElement.classList.remove('is-locked');
    setTimeout(function () { if (ov) ov.hidden = true; }, 220);
  }

  function mountHeaderBtn() {
    var hd = document.querySelector('header.hd');
    if (!hd || hd.querySelector('.jcs-hbtn')) return;
    hbtn = document.createElement('button');
    hbtn.type = 'button';
    hbtn.className = 'jcs-hbtn';
    hbtn.addEventListener('click', open);
    var prefs = hd.querySelector('[data-jc-prefs]');
    if (prefs) hd.insertBefore(hbtn, prefs);
    else hd.appendChild(hbtn);
    refresh();
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jc-scrap]');
    if (b) { e.preventDefault(); e.stopPropagation(); toggleScrap(b.getAttribute('data-jc-scrap')); }
  });

  window.addEventListener('jc-sync-change', function () {
    refresh();
    if (ov && !ov.hidden) renderDrawer();
  });
  window.addEventListener('storage', function (e) {
    if (!e || e.key === KEY || e.key === SESS) {
      refresh();
      if (ov && !ov.hidden) renderDrawer();
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountHeaderBtn);
  else mountHeaderBtn();

  window.JCScrap = { btn: btn, open: open, close: close, refresh: refresh };
})();
