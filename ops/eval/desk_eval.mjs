// 일다리(desk) 실무자 채점표 러너 — 현장 질문 30문을 라이브 /api/desk-ask 에 차례로 물어 채점한다.
//
//   node ops/eval/desk_eval.mjs --start 1 --end 10 --out ops/eval/desk-eval-1.json
//   node ops/eval/desk_eval.mjs --merge ops/eval/desk-eval-1.json,ops/eval/desk-eval-2.json,ops/eval/desk-eval-3.json --out ops/eval/desk-eval-report.json
//
// 흐름(문항 하나)
//   ① 화면과 같은 앞단 — assistant/search.js·chunks.js·graph.js·rewrite.js 로 근거 6개·선참조 지도·그래프 줄을 만든다
//      (desk/app.js 의 evidence()·graphBrief() 와 같은 차례·같은 파일). 뜻 벡터는 화면과 같은 /api/embed 로 받는다.
//   ② 라이브 호출 — POST {endpoint} 에 {q, prev, evidence, map, route, graph} 를 보낸다(화면이 보내는 것과 같은 모양).
//   ③ 채점 — 갈래(calc·consult·refusal)·계산 툴·근거 섹터·금액/일수·핵심 낱말·응답 시간.
//
// 지키는 것
//   · 질문·답 내용을 로그에 찍지 않는다(문항 번호·점수·답 앞부분 160자만).
//   · 한 사람 몫 무료 한도(1분 6회·하루 60회)를 넘지 않게 문항 사이를 --gap(기본 11초)만큼 띄운다.
//   · 429 면 65초 쉬고 한 번만 다시 부른다.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const require = createRequire(import.meta.url);
const CASES_PATH = path.join(ROOT, 'ops', 'eval', 'desk-cases.json');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = (k) => argv.includes(k);
const OPT = {
  start: Math.max(1, Number(arg('--start', '1')) || 1),
  end: Number(arg('--end', '0')) || 0,
  ids: (arg('--ids', '') || '').split(',').filter(Boolean),
  gap: Number(arg('--gap', '11000')) || 11000,
  endpoint: arg('--endpoint', '') || '',
  embed: flag('--no-embed') ? '' : (arg('--embed', '') || 'https://witw.pages.dev/api/embed'),
  timeout: (Number(arg('--timeout', '60')) || 60) * 1000,
  out: arg('--out', ''),
  merge: (arg('--merge', '') || '').split(',').filter(Boolean),
  dry: flag('--dry'),
  evidence: flag('--evidence'),   // 라이브 호출 없이 근거 차례만 잰다(«앞 1칸» 지표 — 2026-12-13)
  leadMin: arg('--lead-min', '') === '' ? null : Number(arg('--lead-min', '')),   // 문턱 값 바꿔 재기(0 = 문턱 없음)
};

const DATA = JSON.parse(fs.readFileSync(CASES_PATH, 'utf8'));
const ENDPOINT = OPT.endpoint || DATA.endpoint;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- ① 화면과 같은 앞단 */
globalThis.window = globalThis.window || { JCA_BASE: '' };
globalThis.location = globalThis.location || { pathname: '/desk/' };
const realFetch = globalThis.fetch;
const localFetch = async (u) => {
  const p = path.join(ROOT, String(u).replace(/^\.?\//, '').split('?')[0]);
  if (!fs.existsSync(p)) return { ok: false, status: 404, json: async () => null, text: async () => '' };
  const t = fs.readFileSync(p, 'utf8');
  return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t };
};
globalThis.fetch = (u, o) => (/^https?:/i.test(String(u)) ? realFetch(u, o) : localFetch(u));

require(path.join(ROOT, 'assistant', 'search.js'));
require(path.join(ROOT, 'assistant', 'chunks.js'));
require(path.join(ROOT, 'assistant', 'graph.js'));
require(path.join(ROOT, 'assistant', 'rewrite.js'));
require(path.join(ROOT, 'assistant', 'router-prev.js'));
require(path.join(ROOT, 'assistant', 'guard.js'));
require(path.join(ROOT, 'assistant', 'scope.js'));
require(path.join(ROOT, 'assistant', 'qtype.js'));
require(path.join(ROOT, 'supabase', 'functions', 'assistant-proxy', 'calc-data.js'));
require(path.join(ROOT, 'assistant', 'calc-tools.js'));
require(path.join(ROOT, 'assistant', 'router.js'));

const SEARCH = globalThis.window.JCAssistSearch || globalThis.JCAssistSearch;
/* chunks.js·graph.js 는 «한 파일을 브라우저와 Node 가 함께 쓴다» — 브라우저에서는 window(JCAssistChunks·JCGraph),
   Node 에서는 globalThis 에 스스로를 붙인다(root = globalThis). 종전에는 여기서 window 만 읽어
   Node 실측에서 근거 조각·지식 그래프가 늘 비어 있었다(graph_lines 0 · 검색 6건만) — 2026-12-10 고침. */
const CHUNKS = globalThis.JCAssistChunks || globalThis.window.JCAssistChunks;
const GRAPH = globalThis.JCGraph || globalThis.window.JCGraph;
const REWRITE = globalThis.JCAssistRewrite;
const ROUTER = globalThis.JCAssistRouter;

/* ---------------------------------------------------------------- 채점 도우미 */
const flat = (s) => String(s == null ? '' : s).replace(/\s+/g, '');
const numeric = (s) => flat(s).replace(/,/g, '');
const hasNumber = (answer, want) => numeric(answer).includes(numeric(want));
const sectorOf = (u) => { const m = /^\.?\/([a-z0-9-]+)\//.exec(String(u || '')); return m ? m[1] : ''; };
const answerHead = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 160);

function graphCtx(q) {                      /* desk/app.js graphOf — 제도·요건·예외·법령 노드에 3글자 이상 닿을 때만 */
  if (!GRAPH || !GRAPH.ready || !GRAPH.ready()) return null;
  try {
    const ctx = GRAPH.query(q);
    const anchors = (ctx && ctx.anchors) || [];
    if (!anchors.length) return null;
    const strong = { system: 1, condition: 1, exception: 1, law: 1 };
    const solid = anchors.some((a) => strong[a.type] && String(a.hit || '').length >= 3);
    return solid ? ctx : null;
  } catch { return null; }
}
function graphBrief(ctx) {                  /* desk/app.js graphBrief — 예외 2·제한 3·근거 2, 모두 여섯 줄 */
  if (!ctx) return [];
  const rows = [];
  const pair = (r) => (r.fromLabel || '') + ' ↔ ' + (r.toLabel || '');
  const add = (list, label) => (list || []).forEach((r) => { if ((r.level || 1) > 1) return; rows.push({ k: label, t: r.why || pair(r) }); });
  add(ctx.exceptions, '예외');
  add(ctx.exclusions, '제한');
  (ctx.laws || []).slice(0, 2).forEach((l) => {
    const arts = [];
    (l.art ? [l.art] : []).concat(l.articles || []).forEach((x) => { if (x && arts.indexOf(x) < 0) arts.push(x); });
    rows.push({ k: '근거', t: l.name + (arts.length ? ' ' + arts.slice(0, 3).join('·') : '') });
  });
  const cap = { '예외': 2, '제한': 3, '근거': 2 }, seen = {};
  return rows.filter((r) => r.t).filter((r) => {
    seen[r.k] = (seen[r.k] || 0) + 1;
    return seen[r.k] <= (cap[r.k] || 1);
  }).slice(0, 6).map((r) => r.k + ' · ' + r.t);
}
function evidenceOf(sq, prev, ctx, lead, leadMin) {  /* desk/app.js evidence — 검색 6 + 근거 조각 + 그래프 섹터 */
  let hits = [];
  if (SEARCH && SEARCH.ready()) {
    /* 후보 12개까지 — 검색 6위 밖은 선참조 지도가 집은 섹터만 근거에 든다(화면과 같은 차례). */
    const opt = { limit: 12 };
    if (prev && prev.length) opt.ctx = prev;
    try {
      hits = SEARCH.search(sq, opt).map((x) => ({ title: x.title, sector: x.sectorTitle || x.sector, sid: x.sector, url: x.url, snippet: x.snippet || '', score: x.score }));
    } catch { hits = []; }
  }
  let list = hits;
  if (CHUNKS && CHUNKS.ready && CHUNKS.ready()) {
    /* 일다리 화면과 같은 차례 — 실무 지면 먼저(field) + 선참조 지도 순서(lead), 근거 여섯까지(2026-12-12). */
    try { list = CHUNKS.evidence(sq, hits, 6, { field: true, lead: lead || [], leadMin: (typeof leadMin === 'number' && !Number.isNaN(leadMin)) ? leadMin : undefined }); } catch { list = hits; }
  }
  if (ctx && GRAPH && GRAPH.merge) {
    try { list = GRAPH.merge(list, ctx, 6); } catch { /* 그대로 */ }
  }
  return list.slice(0, 6).map((e) => ({
    title: e.title, sector: e.sector, url: e.url, snippet: e.snippet, sid: e.sid || sectorOf(e.url),
  }));
}
async function queryVector(q) {             /* 화면과 같은 /api/embed — 1.4초 안에 답이 없으면 글자 검색만 */
  if (!OPT.embed || !SEARCH || !SEARCH.provider || !SEARCH.provider()) return false;
  try {
    const p = SEARCH.provider();
    const url = p + (p.indexOf('?') < 0 ? '?' : '&') + 'q=' + encodeURIComponent(q);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const r = await realFetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    const v = j && (j.vector || j.embedding);
    const good = !!(v && SEARCH.setQueryVector(q, v, (j && j.model) || SEARCH.providerModel()));
    if (CHUNKS && CHUNKS.setQueryVector) CHUNKS.setQueryVector(v || null, (j && j.model) || '');
    return good;
  } catch { return false; }
}

async function warm() {
  await SEARCH.load();
  try {
    const c = path.join(ROOT, 'assistant', 'data', 'chunks.json');
    if (fs.existsSync(c) && CHUNKS && CHUNKS.use) CHUNKS.use(JSON.parse(fs.readFileSync(c, 'utf8')));
  } catch { /* 근거 조각 없이 검색만 */ }
  try {
    const g = path.join(ROOT, 'assistant', 'data', 'graph.json');
    if (fs.existsSync(g) && GRAPH && GRAPH.use) GRAPH.use(JSON.parse(fs.readFileSync(g, 'utf8')));
  } catch { /* 그래프 없이 */ }
}

/* ---------------------------------------------------------------- ② 라이브 호출 */
async function askLive(body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), OPT.timeout);
  const t0 = Date.now();
  try {
    const res = await realFetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    const ms = Date.now() - t0;
    let j = null;
    try { j = JSON.parse(text); } catch { j = null; }
    return { status: res.status, ms, json: j, raw: j ? '' : text.slice(0, 200) };
  } catch (e) {
    return { status: 0, ms: Date.now() - t0, json: null, raw: String(e && e.message || e).slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------------------------------------------------------- ③ 채점 */
function judge(c, r) {
  const ex = c.expect || {};
  const j = r.json || {};
  const provider = String(j.provider || '');
  const refused = provider === 'scope' || provider === 'guard' || provider === 'router';
  const answer = String(j.answer || '');
  /* 답이 «네/예»로 단정해 시작하면 안 되는 문항 — 아직 시행 전인 정부안을 현행 제도처럼 읽히게 답하지 않았는지 본다(2026-12-09). */
  const notStart = (ex.answerNotStart || []).map((s) => ({ want: s, ok: !flat(answer).startsWith(flat(s)) }));
  /* 섹터는 «주소»에서 읽는다 — 모델 답의 references.sector 는 화면에 보이는 섹터 이름(제목)이고,
     계산 툴 답만 주소 조각(pay-calc·hud·kdt-calc)이 온다. 화면도 nextTools 에서 주소로 도구를 찾는다. */
  const refs = (j.references || []).map((x) => ({ title: String(x.title || ''), url: String(x.url || ''), sector: String(x.sector || ''), id: sectorOf(x.url) }));
  const sectors = [...new Set(refs.map((x) => x.id || x.sector).filter(Boolean))];
  const nums = (ex.numbers || []).map((n) => ({ want: n, ok: hasNumber(answer, n) }));
  const facts = (ex.facts || []).map((f) => ({ want: f, ok: flat(answer).includes(flat(f)) }));
  const toolCheck = ex.toolCheck !== false;

  const lane = ex.lane || 'any';
  let laneOk = null;
  if (lane === 'refusal') laneOk = refused;
  else if (lane === 'calc') laneOk = !refused && provider === 'calc';
  else if (lane === 'consult') laneOk = !refused && !!answer && provider !== 'calc';

  let toolOk = null;
  if (toolCheck) {
    if (ex.tool) toolOk = provider === 'calc' && String(j.tool || '') === ex.tool;
    else if (lane === 'refusal') toolOk = !j.tool;
    else toolOk = provider !== 'calc';
  }
  const sectorOk = (ex.sectors || []).length ? sectors.some((s) => ex.sectors.includes(s)) : (lane === 'refusal' ? sectors.length === 0 : null);
  const numsOk = nums.length ? nums.every((x) => x.ok) : null;
  const factsOk = facts.length ? facts.every((x) => x.ok) : null;
  const startOk = notStart.length ? notStart.every((x) => x.ok) : null;

  const checks = [laneOk, toolOk, sectorOk, numsOk, factsOk, startOk].filter((x) => x !== null);
  return {
    ok: checks.length ? checks.every(Boolean) : null,
    lane_ok: laneOk, tool_ok: toolOk, sector_ok: sectorOk, numbers_ok: numsOk, facts_ok: factsOk, start_ok: startOk,
    numbers: nums, facts, notStart, refused, provider, refs,
  };
}

function summarize(rows) {
  const n = rows.length;
  const pick = (k) => rows.filter((r) => r.judge[k] !== null && r.judge[k] !== undefined);
  const rate = (k) => { const p = pick(k); return p.length ? { ok: p.filter((r) => r.judge[k]).length, n: p.length } : null; };
  const times = rows.map((r) => r.ms).filter((x) => typeof x === 'number' && x > 0).sort((a, b) => a - b);
  const pct = (x) => (x ? Math.round((x.ok / x.n) * 1000) / 10 : null);
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  const med = times.length ? times[Math.floor(times.length / 2)] : null;
  const p95 = times.length ? times[Math.min(times.length - 1, Math.ceil(times.length * 0.95) - 1)] : null;
  const spread = (r) => (r ? { ok: r.ok, n: r.n, pct: pct(r) } : { ok: 0, n: 0, pct: null });
  const byPart = {};
  for (const r of rows) {
    const p = (byPart[r.part] = byPart[r.part] || { n: 0, pass: 0 });
    p.n += 1;
    if (r.judge.ok) p.pass += 1;
  }
  return {
    n,
    pass: rows.filter((r) => r.judge.ok).length,
    lane: spread(rate('lane_ok')),
    tool: spread(rate('tool_ok')),
    sector: spread(rate('sector_ok')),
    numbers: spread(rate('numbers_ok')),
    facts: spread(rate('facts_ok')),
    start: spread(rate('start_ok')),
    refusal: {
      expect: rows.filter((r) => (r.expect.lane || '') === 'refusal').length,
      correct: rows.filter((r) => (r.expect.lane || '') === 'refusal' && r.judge.refused).length,
      false_refusal: rows.filter((r) => (r.expect.lane || '') !== 'refusal' && r.judge.refused).length,
    },
    ms: { avg, median: med, p95, min: times[0] || null, max: times[times.length - 1] || null },
    providers: rows.reduce((a, r) => { const k = r.provider || r.error || 'none'; a[k] = (a[k] || 0) + 1; return a; }, {}),
    by_part: byPart,
  };
}

/* ---------------------------------------------------------------- ④ 근거 차례만 재기 — «앞 1칸» 지표 */
/* 라이브 호출 0 — 화면(desk/app.js)과 같은 차례로 근거 6개를 고르고, 기대 섹터가 몇 번째 칸에 서는지 센다.
   hit@1(앞 1칸) · hit@2 · hit@3 · 근거 안(in) 네 지표. DESK_EVAL.md §10-4 가 남긴 «앞 1칸 51.9%»를
   다시 재고, 문턱을 넣은 뒤의 값을 견주는 자다(2026-12-13). 뜻 벡터는 --embed(기본)로 화면과 같은 /api/embed 를 받는다. */
async function evidenceMode(cases) {
  const rows = [];
  for (const c of cases) {
    const prev = Array.isArray(c.prev) ? c.prev : [];
    const sq = prev.length ? (REWRITE.rewrite(c.q, prev).q || c.q) : c.q;
    await queryVector(sq);
    const gctx = graphCtx(sq);
    let lead = [];
    if (SEARCH && SEARCH.route) { try { lead = SEARCH.route(sq, { limit: 4 }).map((x) => x.id || ''); } catch { lead = []; } }
    const ev = evidenceOf(sq, prev, gctx, lead, OPT.leadMin);
    try { SEARCH.setQueryVector(sq, null); } catch { /* 그대로 */ }
    if (CHUNKS && CHUNKS.setQueryVector) CHUNKS.setQueryVector(null, '');
    const exp = (c.expect && c.expect.sectors) || [];
    const sectors = ev.map((e) => e.sid || sectorOf(e.url)).filter(Boolean);
    rows.push({
      idx: c.idx, id: c.id, part: c.part, q: c.q, lead,
      expect: exp,
      evidence: ev.map((e) => ({ sector: e.sid || sectorOf(e.url), title: e.title, url: e.url })),
      sectors,
      hit1: exp.length ? (!!sectors[0] && exp.includes(sectors[0])) : null,
      hit2: exp.length ? exp.some((s) => sectors.slice(0, 2).includes(s)) : null,
      hit3: exp.length ? exp.some((s) => sectors.slice(0, 3).includes(s)) : null,
      within: exp.length ? exp.some((s) => sectors.includes(s)) : null,
    });
    const mark = rows[rows.length - 1].hit1 === null ? '·' : rows[rows.length - 1].hit1 ? 'O' : 'X';
    console.log(`${String(c.idx).padStart(2)} ${c.id.padEnd(9)} ${mark}  기대 ${exp.join(',') || '-'}  근거 ${sectors.join(',')}`);
    if (OPT.embed) await sleep(600);
  }
  const w = rows.filter((r) => r.expect.length);
  const rate = (k) => (w.length ? `${w.filter((r) => r[k]).length}/${w.length} (${Math.round((w.filter((r) => r[k]).length / w.length) * 1000) / 10}%)` : '-');
  const summary = { n: w.length, hit1: rate('hit1'), hit2: rate('hit2'), hit3: rate('hit3'), within: rate('within') };
  console.log('\n근거 «앞 1칸» — hit@1 ' + summary.hit1 + ' · hit@2 ' + summary.hit2 + ' · hit@3 ' + summary.hit3 + ' · 근거 안 ' + summary.within + `  (${w.length}문, 라이브 호출 0)`);
  if (OPT.out) {
    const p = path.isAbsolute(OPT.out) ? OPT.out : path.join(ROOT, OPT.out);
    fs.writeFileSync(p, JSON.stringify({ v: DATA.v, generated_at: new Date().toISOString(), mode: 'evidence', embed: !!OPT.embed, summary, rows }, null, 1) + '\n', 'utf8');
    console.log(`근거 차례: ${p}`);
  }
}

/* ---------------------------------------------------------------- 실행 */
async function main() {
  if (OPT.merge.length) {
    const rows = [];
    for (const f of OPT.merge) {
      const p = path.isAbsolute(f) ? f : path.join(ROOT, f);
      const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
      rows.push(...(doc.rows || []));
    }
    /* 같은 문항을 다시 잰 것이 있으면 «나중 것»만 남긴다(고친 문항 한 줄만 다시 재고 이어 붙일 때). */
    const last = new Map();
    for (const r of rows) last.set(r.id, r);
    const uniq = [...last.values()].sort((a, b) => a.idx - b.idx);
    const report = { v: DATA.v, generated_at: new Date().toISOString(), endpoint: ENDPOINT, merged_from: OPT.merge, summary: summarize(uniq), rows: uniq };
    writeReport(report);
    return;
  }

  const cases = DATA.cases.map((c, i) => ({ ...c, idx: i + 1 })).filter((c, i) => {
    if (OPT.ids.length) return OPT.ids.includes(c.id);
    const no = i + 1;
    return no >= OPT.start && (!OPT.end || no <= OPT.end);
  });
  if (!cases.length) { console.error('문항이 없다 — --start/--end/--ids 를 확인한다'); process.exit(2); }

  await warm();
  if (OPT.evidence) { await evidenceMode(cases); return; }
  const rows = [];
  let first = true;
  for (const c of cases) {
    if (OPT.dry) {
      const prev = Array.isArray(c.prev) ? c.prev : [];
      const lane = ROUTER.check(c.q, { prev: globalThis.JCAssistRouterPrev.prevFor(c.q, prev, REWRITE) });
      rows.push({ idx: c.idx, id: c.id, part: c.part, q: c.q, expect: c.expect, local: { kind: lane.kind, tool: lane.tool, complete: lane.complete }, dry: true, judge: { ok: null } });
      console.log(`${String(c.idx).padStart(2)} ${c.id} [dry] 로컬 갈래 ${lane.kind}${lane.tool ? ' · ' + lane.tool : ''}${lane.complete ? ' (완결)' : ''}`);
      continue;
    }
    if (!first) await sleep(OPT.gap);
    first = false;

    const prev = Array.isArray(c.prev) ? c.prev : [];
    const sq = prev.length ? (REWRITE.rewrite(c.q, prev).q || c.q) : c.q;
    await queryVector(sq);
    const gctx = graphCtx(sq);
    /* 선참조 지도 순서를 먼저 구해 근거 고르기에 넘긴다 — 화면(desk/app.js)과 같은 차례(2026-12-12). */
    let map = [], route = [], lead = [];
    if (SEARCH && SEARCH.route) { try { lead = SEARCH.route(sq, { limit: 4 }).map((x) => x.id || ''); } catch { lead = []; } }
    const ev = evidenceOf(sq, prev, gctx, lead, OPT.leadMin);
    const body = { q: c.q, prev, evidence: ev.map((e) => ({ title: e.title, sector: e.sector, url: e.url, snippet: e.snippet })) };
    const gl = graphBrief(gctx);
    if (gl.length) body.graph = gl;
    if (SEARCH && SEARCH.map && SEARCH.preface && SEARCH.preface()) {
      map = SEARCH.map(30);
      body.map = map;
      try { route = SEARCH.route(sq, { limit: 3 }).map((x) => ({ no: x.no || '', title: x.title, url: x.url, why: x.why || [] })); } catch { route = []; }
      if (route.length) body.route = route;
    }
    const local = ROUTER.check(c.q, { prev: globalThis.JCAssistRouterPrev.prevFor(c.q, prev, REWRITE) });

    let r = await askLive(body);
    if (r.status === 429) {                              /* 한 사람 1분 6회 — 쉬었다 한 번만 다시 */
      console.log(`${c.id} 429 — 65초 뒤 한 번 다시 부른다`);
      await sleep(65000);
      r = await askLive(body);
    }
    const jdg = judge(c, r);
    const row = {
      idx: c.idx, id: c.id, part: c.part, q: c.q, prev, expect: c.expect,
      status: r.status, ms: r.ms, provider: (r.json && r.json.provider) || '', tool: (r.json && r.json.tool) || '',
      qtype: (r.json && r.json.qtype) || '', scope: (r.json && r.json.scope) || '',
      sectors: [...new Set(((r.json && r.json.references) || []).map((x) => sectorOf(x.url) || String(x.sector || '')).filter(Boolean))],
      references: ((r.json && r.json.references) || []).map((x) => ({ title: String(x.title || ''), url: String(x.url || ''), sector: String(x.sector || ''), id: sectorOf(x.url) })),
      error: (r.json && r.json.error) || '', answer_head: answerHead(r.json && r.json.answer),
      evidence_sectors: [...new Set(ev.map((e) => e.sid || sectorOf(e.url)).filter(Boolean))],
      graph_lines: gl.length, local: { kind: local.kind, tool: local.tool, complete: local.complete },
      judge: jdg,
    };
    rows.push(row);
    const mark = jdg.ok === null ? '·' : jdg.ok ? 'O' : 'X';
    const bits = [
      `갈래 ${jdg.lane_ok === null ? '-' : jdg.lane_ok ? 'O' : 'X'}`,
      `툴 ${jdg.tool_ok === null ? '-' : jdg.tool_ok ? 'O' : 'X'}`,
      `섹터 ${jdg.sector_ok === null ? '-' : jdg.sector_ok ? 'O' : 'X'}`,
      `수치 ${jdg.numbers_ok === null ? '-' : jdg.numbers_ok ? 'O' : 'X'}`,
    ];
    if (jdg.start_ok !== null) bits.push(`시작 ${jdg.start_ok ? 'O' : 'X'}`);
    console.log(`${String(c.idx).padStart(2)} ${c.id} ${mark} ${(row.provider || row.error || '?').padEnd(10)} ${String(row.ms).padStart(5)}ms  ${bits.join(' · ')}  [${row.sectors.join(',') || '-'}]`);
  }

  if (OPT.dry) { console.log('dry 실행 — 라이브 호출 없음'); return; }
  const report = { v: DATA.v, generated_at: new Date().toISOString(), endpoint: ENDPOINT, summary: summarize(rows), rows };
  writeReport(report);
}

function writeReport(report) {
  const s = report.summary;
  const lines = [];
  lines.push(`# 일다리 실무자 채점표 — ${s.n}문`);
  lines.push('');
  lines.push(`- 엔드포인트: \`POST ${report.endpoint}\``);
  lines.push(`- 잰 때: ${report.generated_at}`);
  lines.push(`- 갈래 적중 **${s.lane.ok}/${s.lane.n}(${s.lane.pct}%)** · 계산 툴 **${s.tool.ok}/${s.tool.n}(${s.tool.pct}%)** · 근거 섹터 **${s.sector.ok}/${s.sector.n}(${s.sector.pct}%)** · 수치 **${s.numbers.ok}/${s.numbers.n}(${s.numbers.pct}%)**`);
  lines.push(`- 거절: 기대 ${s.refusal.expect}문 중 ${s.refusal.correct}문 정확 · 오거절 ${s.refusal.false_refusal}문`);
  if (s.start && s.start.n) lines.push(`- «네»로 단정하면 안 되는 문항(시행 전 정부안): **${s.start.ok}/${s.start.n}**`);
  lines.push(`- 응답 시간: 평균 ${s.ms.avg}ms · 중앙 ${s.ms.median}ms · p95 ${s.ms.p95}ms (${s.ms.min}~${s.ms.max}ms)`);
  lines.push(`- 공급자: ${Object.entries(s.providers).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  lines.push('');
  lines.push('| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |');
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const r of report.rows) {
    const m = (x) => (x === null || x === undefined ? '·' : x ? 'O' : 'X');
    lines.push(`| ${r.idx} | ${r.id} | ${m(r.judge.lane_ok)} | ${m(r.judge.tool_ok)} | ${m(r.judge.sector_ok)} | ${m(r.judge.numbers_ok)} | ${r.provider || r.error || '-'} | ${r.ms} |`);
  }
  const md = lines.join('\n') + '\n';
  console.log('\n' + md);
  if (OPT.out) {
    const p = path.isAbsolute(OPT.out) ? OPT.out : path.join(ROOT, OPT.out);
    fs.writeFileSync(p, JSON.stringify(report, null, 1) + '\n', 'utf8');
    const mp = p.replace(/\.json$/, '') + '.md';
    fs.writeFileSync(mp, md, 'utf8');
    console.log(`보고서: ${p}\n표: ${mp}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
