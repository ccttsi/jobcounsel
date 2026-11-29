/* 자료실 비서 — 제도·법령 지식 그래프 조회 (assistant/graph.js · 독자 트랙 2)

   글자·벡터 검색(assistant/data/index.json · chunks.json)과 «병렬»로 도는 정적 두뇌다.
   질문에서 제도·요건·예외 이름을 찾아, 그 노드에서 1~2칸 떨어진
   「무엇을 요구하나(REQUIRES) · 무엇과 함께 못 쓰나(EXCLUDES) · 어디가 예외인가(EXCEPTION)
     · 어느 섹터로 이어지나(CONNECTS_TO) · 근거 법령은 무엇인가(GOVERNED_BY)」를 근거 문장과 함께 낸다.

   자료는 assistant/data/graph.json 하나다(build_graph.py 가 결정적으로 만든다).
   브라우저에서는 window.JCGraph, node 에서는 module.exports 로 같은 것을 쓴다.

   찾는 법
     · 질문을 공백·문장부호 없이 붙여(norm) 별칭(alias)이 들어 있는지 본다. 긴 별칭이 이긴다.
     · 별칭 2글자는 흔한 말(이론·정보·자료…)을 STOP 으로 뺀다.
     · 노드는 최대 4개(anchors)만 세운다 — 질문 하나에 너무 많은 제도를 끌어오면 답이 흐려진다.

   query(q) 가 내는 것
     { q, anchors, relations, sectors, laws, exceptions, exclusions, connections, notes }
     relations[i] = { from, rel, to, why, state?, art?, level, dir }  (from/to 는 노드 id)
     sectors[i]   = { id, title, url, why, via }                      (근거 섹터 ID + 관계 설명)

   merge(hits, ctx) — 기존 검색 결과 뒤에 그래프가 가리킨 섹터를 붙인다(같은 주소는 한 번만).
   결과 모양은 assets/assistant.js 의 evidence() 와 같다({title, sector, url, snippet, kind}). */
(function (root) {
  'use strict';

  var VERSION = 'witw-graph/1.0.0';
  var MAX_ANCHORS = 5;
  var MAX_REL = 60;
  var REL_RANK = { EXCLUDES: 0, EXCEPTION: 1, REQUIRES: 2, GOVERNED_BY: 3, CONNECTS_TO: 4 };
  var STOP = {
    '이론': 1, '정보': 1, '자료': 1, '검색': 1, '보고서': 1, '노선': 1, '사례': 1, '분류': 1,
    '가치': 1, '공고': 1, '면접': 1, '자격': 1, '산업': 1, '기업': 1, '대학': 1,
    '상담': 1, '사이트': 1, '기준': 1, '계산': 1,
  };

  var data = null, byId = {}, out = {}, aliases = [];

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\s.,·:;!?()\[\]{}「」『』“”"'‘’\-–—/~%]+/g, '');
  }

  function use(json) {
    if (!json || !json.nodes || !json.edges) return false;
    data = json;
    byId = {};
    out = {};
    aliases = [];
    json.nodes.forEach(function (n) {
      byId[n.id] = n;
      out[n.id] = [];
    });
    json.edges.forEach(function (e, i) {
      var rec = {
        from: e.from, rel: e.rel, to: e.to, why: e.why || '',
        state: e.state, art: e.art, weight: e.weight, i: i,
      };
      out[e.from].push(rec);
      if (!out[e.to]) return;
      // 되짚기 — 제약(EXCLUDES)과 연계(CONNECTS_TO)·예외(EXCEPTION)는 양쪽에서 뜻이 서고,
      // REQUIRES·GOVERNED_BY 도 «이 요건을 요구하는 제도»로 되짚으면 쓸모가 있다(dir:'in').
      out[e.to].push({
        from: e.to, rel: e.rel, to: e.from, why: e.why || '',
        state: e.state, art: e.art, weight: e.weight, i: i, dir: 'in',
      });
    });
    json.nodes.forEach(function (n) {
      var list = [n.label];
      if (n.short) list.push(n.short);
      (n.aliases || []).forEach(function (a) { list.push(a); });
      list.forEach(function (a) {
        var k = norm(a);
        if (k.length < 2 || STOP[a] || STOP[k]) return;
        aliases.push({ key: k, id: n.id });
      });
    });
    aliases.sort(function (a, b) {
      return b.key.length - a.key.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
    return true;
  }

  function typeWeight(t) {
    // 섹터는 «지면»이라 질문에 그 이름이 들어 있어도 제도·요건보다 뒤로 둔다 — 관계로 드러난다.
    return t === 'system' ? 3 : t === 'exception' ? 2.5 : t === 'condition' ? 2 :
      t === 'law' ? 1.5 : t === 'theory' ? 1.2 : t === 'cert' ? 1.2 : 0.1;
  }

  /* 질문에서 노드 찾기 — 긴 별칭이 이기고, 같은 별칭이면 유형 무게로 가른다. */
  function match(q, limit) {
    if (!data) return [];
    var t = norm(q);
    if (!t) return [];
    var best = {};
    for (var i = 0; i < aliases.length; i++) {
      var a = aliases[i];
      if (t.indexOf(a.key) < 0) continue;
      var n = byId[a.id];
      // 지면(섹터)은 찾기 낱말이 길어도 제도 이름보다 약하게 센다 — 지면은 관계로 드러난다.
      var sc = a.key.length * (n.type === 'sector' ? 5 : 10) + typeWeight(n.type);
      if (!best[a.id] || best[a.id].score < sc) {
        best[a.id] = { id: a.id, score: sc, hit: a.key, label: n.label, type: n.type };
      }
    }
    var list = [];
    for (var id in best) if (Object.prototype.hasOwnProperty.call(best, id)) list.push(best[id]);
    list.sort(function (x, y) { return y.score - x.score || (x.id < y.id ? -1 : 1); });
    return list.slice(0, limit || MAX_ANCHORS);
  }

  function nodeOf(id) {
    return byId[id] || { id: id, label: id, type: 'unknown' };
  }

  function relOut(r, level) {
    return {
      from: r.from, rel: r.rel, to: r.to, why: r.why, level: level || 1,
      state: r.state, art: r.art, dir: r.dir || 'out',
      fromLabel: nodeOf(r.from).label, toLabel: nodeOf(r.to).label,
    };
  }

  /* 1칸 + (제약·예외·연계만) 2칸. 근거 섹터는 지나온 관계의 설명을 그대로 달고 나온다. */
  function query(q, opts) {
    opts = opts || {};
    var anchors = match(q, opts.anchors || MAX_ANCHORS);
    var ctx = {
      q: q, version: VERSION, anchors: [], relations: [],
      sectors: [], laws: [], exceptions: [], exclusions: [], connections: [],
      notes: data ? { nodes: data.nodes.length, edges: data.edges.length } : null,
    };
    if (!data || !anchors.length) return ctx;

    var seen = {}, sectors = {}, laws = {};
    var out2 = [];
    var anchorIds = {};
    anchors.forEach(function (a) {
      anchorIds[a.id] = 1;
      var n = nodeOf(a.id);
      ctx.anchors.push({
        id: a.id, type: n.type, label: n.label, hit: a.hit,
        sector: n.sector, url: n.url,
      });
      (out[a.id] || []).forEach(function (r) { out2.push([r, 1]); });
    });

    var level1Targets = {};
    out2.forEach(function (pair) { level1Targets[pair[0].to] = 1; });

    // 2칸 — 제약·예외·연계가 이어지는 곳까지(요건·법령은 1칸에서 이미 다 보인다)
    Object.keys(level1Targets).forEach(function (tid) {
      if (anchorIds[tid]) return;
      var n = nodeOf(tid);
      if (n.type === 'sector' || n.type === 'law') return;
      (out[tid] || []).forEach(function (r) {
        if (r.rel === 'EXCLUDES' || r.rel === 'EXCEPTION' || r.rel === 'CONNECTS_TO') out2.push([r, 2]);
      });
    });

    function both(r) {
      return anchorIds[r.from] && anchorIds[r.to] ? 0 : 1;
    }
    out2.sort(function (a, b) {
      var ra = REL_RANK[a[0].rel] == null ? 9 : REL_RANK[a[0].rel];
      var rb = REL_RANK[b[0].rel] == null ? 9 : REL_RANK[b[0].rel];
      // 질문이 가리킨 두 노드를 «함께» 잇는 관계가 가장 값지다 — 그다음 1칸, 그다음 관계 종류.
      return both(a[0]) - both(b[0]) || a[1] - b[1] || ra - rb || a[0].i - b[0].i;
    });

    out2.forEach(function (pair) {
      var r = pair[0], lvl = pair[1];
      // 근거 섹터·법령은 자른 목록이 아니라 지나온 관계 전부에서 모은다.
      [r.from, r.to].forEach(function (id) {
        var n = nodeOf(id);
        // 노드가 사는 지면도 근거 섹터다(예: first-year 규칙 → first-year 지면).
        if (n.sector && !sectors['sector:' + n.sector]) {
          var home = byId['sector:' + n.sector];
          if (home) sectors['sector:' + n.sector] = {
            id: n.sector, title: home.label, url: home.url,
            why: n.label + ' — 이 지면이 다룬다.', via: id, anchor: 0,
          };
        }
        if (n.type === 'sector' && !sectors[id]) {
          sectors[id] = {
            id: id.replace('sector:', ''), title: n.label, url: n.url,
            why: r.why, via: r.from === id ? r.to : r.from, anchor: anchorIds[id] ? 1 : 0,
          };
        }
        if (n.type === 'law' && !laws[id]) {
          laws[id] = { id: id.replace('law:', ''), name: n.label, articles: n.articles || [], why: r.why, art: r.art, anchor: anchorIds[id] ? 1 : 0 };
        }
      });
      if (ctx.relations.length >= (opts.maxRel || MAX_REL)) return;
      // 제약·예외·연계는 양쪽에서 같은 관계다 — 방향만 뒤집힌 중복은 한 번만 싣는다.
      var sym = r.rel === 'EXCLUDES' || r.rel === 'EXCEPTION' || r.rel === 'CONNECTS_TO';
      var key = sym
        ? ['sym', r.rel, r.from < r.to ? r.from : r.to, r.from < r.to ? r.to : r.from, r.art || ''].join('|')
        : [r.from, r.rel, r.to, r.art || '', lvl].join('|');
      if (seen[key]) return;
      seen[key] = 1;
      var rec = relOut(r, lvl);
      ctx.relations.push(rec);
      if (r.rel === 'EXCLUDES') ctx.exclusions.push(rec);
      if (r.rel === 'EXCEPTION') ctx.exceptions.push(rec);
      if (r.rel === 'CONNECTS_TO') ctx.connections.push(rec);
    });

    // 앵커 자신이 섹터·법령이면 맨 앞에 둔다
    ctx.anchors.forEach(function (a) {
      if (a.type === 'sector' && !sectors[a.id]) {
        sectors[a.id] = { id: a.id.replace('sector:', ''), title: a.label, url: a.url,
          why: nodeOf(a.id).note || '질문이 가리킨 지면', via: a.id, anchor: 1 };
      }
      if (a.type === 'law' && !laws[a.id]) {
        laws[a.id] = { id: a.id.replace('law:', ''), name: a.label, articles: nodeOf(a.id).articles || [], why: '질문이 가리킨 법령', art: null };
      }
    });
    ctx.sectors = Object.keys(sectors).map(function (k) { return sectors[k]; })
      .sort(function (a, b) { return (b.anchor || 0) - (a.anchor || 0); });
    ctx.laws = Object.keys(laws).map(function (k) { return laws[k]; });
    return ctx;
  }

  /* 근거 5개에 그래프가 가리킨 섹터를 붙인다 — 같은 주소·같은 이름은 한 번만. */
  function merge(hits, ctx, total) {
    total = total || 5;
    var list = (hits || []).slice();
    var urls = {}, names = {};
    list.forEach(function (h) { if (h.url) urls[h.url] = 1; names[(h.title || '')] = 1; });
    (ctx && ctx.sectors ? ctx.sectors : []).forEach(function (s) {
      if (list.length >= total || !s.url || urls[s.url]) return;
      urls[s.url] = 1;
      list.push({
        title: s.title, sector: s.id, url: s.url, kind: 'graph',
        snippet: s.why ? s.why.slice(0, 160) : '',
      });
    });
    return list.slice(0, total);
  }

  /* 비서 프롬프트에 넣을 짧은 줄 — 근거 섹터 ID 와 관계 한 줄씩. */
  function brief(ctx, n) {
    if (!ctx) return [];
    n = n || 3;
    var lines = [];
    function pair(r) { return r.fromLabel + ' ↔ ' + r.toLabel; }
    (ctx.exclusions || []).slice(0, n).forEach(function (r) {
      lines.push('제한[' + (r.state || 'exclude') + '] ' + pair(r) + ' — ' + r.why);
    });
    (ctx.exceptions || []).slice(0, n).forEach(function (r) {
      lines.push('예외 ' + pair(r) + ' — ' + r.why);
    });
    (ctx.relations || []).filter(function (r) { return r.rel === 'REQUIRES' && r.dir === 'out'; })
      .slice(0, n).forEach(function (r) {
        lines.push('요건 ' + r.fromLabel + ' — ' + r.toLabel);
      });
    (ctx.laws || []).slice(0, n).forEach(function (l) {
      var all = l.art ? [l.art].concat((l.articles || []).filter(function (a) { return a !== l.art; })) : (l.articles || []);
      var arts = all.slice(0, 4).join('·');
      lines.push('근거 법령 ' + l.name + (arts ? ' ' + arts : '') + ' — ' + (l.why || ''));
    });
    (ctx.sectors || []).slice(0, n).forEach(function (s) {
      lines.push('지면 ' + s.title + ' (' + s.url + ') — ' + (s.why || ''));
    });
    return lines;
  }

  var api = {
    version: VERSION, use: use, ready: function () { return !!data; },
    match: match, query: query, merge: merge, brief: brief,
    node: nodeOf,
    stats: function () {
      return data ? { v: data.v, built: data.built, nodes: data.nodes.length, edges: data.edges.length } : null;
    },
  };
  root.JCGraph = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
