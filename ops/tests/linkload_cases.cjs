#!/usr/bin/env node
/* 링크 선로딩 단위 시험 — assets/linkload.js (ops/tests/linkload-cases.json)

   node ops/tests/linkload_cases.cjs             # 검사
   node ops/tests/linkload_cases.cjs --verbose   # 실패한 케이스의 실제 결과까지 본다

무엇을 보나
   rank   — 내용 상관관계·이동 기록·질문 맥락을 합친 점수가 기대한 순서인가
   visit  — 섹터를 열 때 남기는 기록(방문 수·이동 한 줄)이 맞는가
   caps   — 기록이 정해 둔 수를 넘지 않는가
   decay  — 오래된 이동의 힘이 반감기대로 줄어드는가
   guard  — Save-Data·2g·끊김·가려진 화면·상한에서 실제로 멈추는가
   plan   — 상한·중복·크기를 지키며 무엇을 받을지 고르는가
   same   — 같은 입력이면 같은 결과인가(결정론)
   data   — 진짜 data/sector-affinity.json 이 섹터 장부·JC_LINKS 와 맞는가(자기 안에서 어긋나지 않는가)

점수는 «고정된 작은 판»(cases.fixture)으로 잰다 — 자료가 늘어도 시험이 흔들리지 않게.
종료 코드 0 = 전부 통과, 1 = 실패.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const L = require(path.join(ROOT, 'assets', 'linkload.js'));
const CASES = JSON.parse(fs.readFileSync(path.join(ROOT, 'ops', 'tests', 'linkload-cases.json'), 'utf8'));
const verbose = process.argv.includes('--verbose');

let pass = 0, fails = [];

function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function limitsOf(name) { return name === '3g' || name === 'mid' ? L.LIMITS.mid : L.LIMITS.fast; }

function runCase(c) {
  const errs = [];
  const F = CASES.fixture;
  if (c.kind === 'rank') {
    const out = L.rank(F, c.cur, { now: c.now, store: c.store, search: c.search });
    const ids = out.map((x) => x.id);
    if (c.expect.count != null && out.length !== c.expect.count) errs.push(`개수 ${out.length} ≠ ${c.expect.count}`);
    if (c.expect.top && ids[0] !== c.expect.top) errs.push(`1순위 ${ids[0]} ≠ ${c.expect.top}`);
    if (c.expect.order) {
      const want = c.expect.order;
      if (!eq(ids.slice(0, want.length), want)) errs.push(`순서 [${ids.join(', ')}] ≠ [${want.join(', ')}]`);
    }
    if (c.expect.score) {
      for (const id of Object.keys(c.expect.score)) {
        const got = (out.find((x) => x.id === id) || {}).s;
        const [lo, hi] = c.expect.score[id];
        if (got == null || got < lo || got > hi) errs.push(`${id} 점수 ${got} ∉ [${lo}, ${hi}]`);
      }
    }
    return { errs, out: ids.map((id, i) => `${id}:${out[i].s}`).join(' ') };
  }
  if (c.kind === 'visit') {
    const st = L.recordVisit(c.store, c.id, c.now, '제목');
    const visits = {};
    Object.keys(st.vis).forEach((k) => { visits[k] = st.vis[k].n; });
    const tr = {};
    Object.keys(st.tr).forEach((k) => { tr[k] = st.tr[k][0]; });
    if (c.expect.visits && !eq(visits, c.expect.visits)) errs.push(`방문 ${JSON.stringify(visits)} ≠ ${JSON.stringify(c.expect.visits)}`);
    if (c.expect.transition && !eq(tr, c.expect.transition)) errs.push(`이동 ${JSON.stringify(tr)} ≠ ${JSON.stringify(c.expect.transition)}`);
    (c.expect.absent || []).forEach((k) => { if (st.tr[k]) errs.push(`없어야 할 이동이 있다: ${k}`); });
    return { errs, out: JSON.stringify(visits) + ' / ' + JSON.stringify(tr) };
  }
  if (c.kind === 'caps') {
    let st = L.blank(), now = 1000000;
    for (let i = 0; i < 80; i++) st = L.recordVisit(st, 's' + i, now + i, '');
    if (Object.keys(st.vis).length > c.expect.visits_max) errs.push(`방문 ${Object.keys(st.vis).length} > ${c.expect.visits_max}`);
    for (let i = 1; i < 80; i++) st = L.recordVisit(st, 's' + (i - 1), now + 1000 + i, '');
    if (Object.keys(st.tr).length > c.expect.tr_max) errs.push(`이동 ${Object.keys(st.tr).length} > ${c.expect.tr_max}`);
    return { errs, out: `방문 ${Object.keys(st.vis).length} · 이동 ${Object.keys(st.tr).length}` };
  }
  if (c.kind === 'decay') {
    const D = 86400000;
    const half = L.decay(c.now - 14 * D, c.now), fresh = L.decay(c.now, c.now);
    const [h0, h1] = c.expect.half, [f0, f1] = c.expect.fresh;
    if (half < h0 || half > h1) errs.push(`14일 ${half.toFixed(4)} ∉ [${h0}, ${h1}]`);
    if (fresh < f0 || fresh > f1) errs.push(`방금 ${fresh.toFixed(4)} ∉ [${f0}, ${f1}]`);
    return { errs, out: `14일 ${half.toFixed(4)} · 방금 ${fresh.toFixed(4)}` };
  }
  if (c.kind === 'guard') {
    const lim = limitsOf(c.limits);
    const got = L.guard(Object.assign({}, c.state), lim);
    if ((got || null) !== (c.expect || null)) errs.push(`가드 ${got} ≠ ${c.expect}`);
    return { errs, out: String(got) };
  }
  if (c.kind === 'plan') {
    const lim = limitsOf(c.limits);
    const ranked = L.rank(F, c.cur, { now: 1000000, store: null });
    const out = L.plan(ranked, F, Object.assign({ seen: {} }, c.state), lim);
    const ids = out.map((x) => x.id);
    if (c.expect.ids && !eq(ids, c.expect.ids)) errs.push(`고른 곳 [${ids.join(', ')}] ≠ [${c.expect.ids.join(', ')}]`);
    (c.expect.not_ids || []).forEach((id) => { if (ids.includes(id)) errs.push(`고르면 안 되는 섹터를 골랐다: ${id}`); });
    if (c.expect.urls) {
      for (const id of Object.keys(c.expect.urls)) {
        const job = out.find((x) => x.id === id);
        const got = job ? job.urls.map((u) => u.u) : null;
        if (!eq(got, c.expect.urls[id])) errs.push(`${id} 주소 ${JSON.stringify(got)} ≠ ${JSON.stringify(c.expect.urls[id])}`);
      }
    }
    return { errs, out: JSON.stringify(out.map((x) => x.id + ':' + x.urls.map((u) => u.u).join('+'))) };
  }
  if (c.kind === 'same') {
    const a = L.rank(F, c.cur, { now: c.now, store: c.store });
    const b = L.rank(F, c.cur, { now: c.now, store: c.store });
    if (!eq(a, b)) errs.push('같은 입력에서 다른 결과가 나왔다');
    return { errs, out: a.map((x) => x.id).join(' ') };
  }
  errs.push(`모르는 검사 종류: ${c.kind}`);
  return { errs, out: '' };
}

for (const c of CASES.cases) {
  const r = runCase(c);
  if (r.errs.length) fails.push({ name: c.name, errs: r.errs, out: r.out });
  else pass += 1;
}

/* ---------- data — 진짜 연관 지도가 원본들과 맞는가 ---------- */
function dataChecks() {
  const errs = [];
  const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'sector-affinity.json'), 'utf8'));
  const ctx = { window: {}, navigator: {}, document: undefined };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets', 'tools.js'), 'utf8'), ctx, { timeout: 4000 });
  const tools = ctx.window.JC_TOOLS || [], links = ctx.window.JC_LINKS || [];
  const ids = new Set(tools.map((t) => t.id));
  const have = new Set(Object.keys(D.sectors));
  if (ids.size !== have.size) errs.push(`섹터 수 ${have.size} ≠ 장부 ${ids.size}`);
  tools.forEach((t) => { if (!have.has(t.id)) errs.push(`연관 지도에 없는 섹터: ${t.id}`); });
  const score = {};
  Object.keys(D.sectors).forEach((id) => {
    const s = D.sectors[id];
    if (!s.p) errs.push(`${id}: 경로 없음`);
    if (!s.b || s.b <= 0) errs.push(`${id}: 지면 크기 없음`);
    if (!Array.isArray(s.n) || !s.n.length) errs.push(`${id}: 이어질 섹터 줄이 비었다`);
    let prev = 1001;
    (s.n || []).forEach((p) => {
      if (!have.has(p.to)) errs.push(`${id} → 없는 섹터 ${p.to}`);
      if (p.to === id) errs.push(`${id}: 자기 자신을 가리킨다`);
      if (!(p.s > 0 && p.s <= 1000)) errs.push(`${id} → ${p.to}: 점수 ${p.s} 가 0~1000 밖`);
      if (p.s > prev) errs.push(`${id}: 줄이 점수 순서가 아니다`);
      prev = p.s;
      score[id + '>' + p.to] = p.s;
    });
  });
  Object.keys(score).forEach((k) => {
    const [a, b] = k.split('>');
    if (!score[b + '>' + a]) errs.push(`한쪽에만 있는 짝: ${a} → ${b}`);
    else if (score[b + '>' + a] !== score[k]) errs.push(`점수가 비대칭: ${a}↔${b} (${score[k]} ≠ ${score[b + '>' + a]})`);
  });
  let weak = 0;
  links.forEach((pair) => {
    const [a, b] = pair;
    if (!ids.has(a) || !ids.has(b) || a === b) return;
    if (!score[a + '>' + b]) { errs.push(`자료실이 이은 짝이 연관 지도에 없다: ${a}↔${b}`); weak += 1; }
    else if (score[a + '>' + b] < 250) { errs.push(`이은 짝인데 너무 약하다: ${a}↔${b} (${score[a + '>' + b]})`); weak += 1; }
  });
  const st = D.stats || {};
  if (st.sectors !== have.size) errs.push(`stats.sectors ${st.sectors} ≠ ${have.size}`);
  if (D.digest == null || String(D.digest).length !== 16) errs.push('원본 지문(digest)이 없다');
  return { errs, out: `섹터 ${have.size} · 짝 ${st.pairs} · 이은 짝 ${(links || []).length}${weak ? '' : ' 모두 실림'}` };
}

const d = dataChecks();
if (d.errs.length) fails.push({ name: 'data — 진짜 연관 지도 정합성', errs: d.errs.slice(0, 8), out: d.out });
else pass += 1;

const total = CASES.cases.length + 1;
if (fails.length) {
  console.error(`✗ 링크 선로딩 검사 ${total}건 중 ${fails.length}건 실패 (통과 ${pass}건)`);
  for (const f of fails) {
    console.error(`\n  · ${f.name}`);
    f.errs.forEach((e) => console.error(`    - ${e}`));
    if (verbose) console.error(`    실제: ${f.out}`);
  }
  process.exit(1);
}
console.log(`✓ 링크 선로딩 검사 ${total}건 통과 — ${d.out}`);
