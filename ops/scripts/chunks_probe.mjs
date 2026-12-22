#!/usr/bin/env node
// 근거 첫자리 시험 러너 — validate_repo.py 가 부른다(모델 호출 0, 네트워크 0).
//
//   node ops/scripts/chunks_probe.mjs <저장소 루트>
//
// 무엇을 보나 — 일다리 화면(desk/app.js)·실측 러너(ops/eval/desk_eval.mjs)와 같은 차례
//  ① assistant/search.js 의 선참조 지도(route) 순서를 lead 로 넘기고
//  ② 검색 결과(12개)를 score 와 함께 hits 로 넘겨
//  ③ assistant/chunks.js 의 evidence(field: true)가 고른 근거 6개의 섹터 차례를 잰다.
// 시험 문항은 assistant/test/chunks-cases.json — expect_first(1번 자리 섹터)·forbid_first(1번 자리 금지)·
// expect_within(몇 번째 안에 있어야 하는 섹터).
//
// 「근거 첫자리 문턱」(2026-12-13) — 지도가 집은 섹터라도 검색이 훨씬 낮게 보면(검색 1위 점수의 3/4 미만)
// 앞세우지 않고, 지도 1순위는 지키며, 검색 결과가 아예 없는 섹터는 검색이 «반대한 것»이 아니므로 지킨다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(process.argv[2] || process.cwd());
const require = createRequire(import.meta.url);

globalThis.window = globalThis.window || { JCA_BASE: '' };
globalThis.location = globalThis.location || { pathname: '/desk/' };
/* 저장소 파일만 읽는다 — 네트워크 없음. search.js 는 fetch 로 색인을 받으므로 로컬 파일로 바꿔 준다. */
globalThis.fetch = (u) => {
  const p = path.join(ROOT, String(u).replace(/^\.?\//, '').split('?')[0]);
  if (!fs.existsSync(p)) return Promise.resolve({ ok: false, status: 404, json: async () => null, text: async () => '' });
  const t = fs.readFileSync(p, 'utf8');
  return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t });
};

require(path.join(ROOT, 'assistant', 'search.js'));
require(path.join(ROOT, 'assistant', 'chunks.js'));
const SEARCH = globalThis.window.JCAssistSearch || globalThis.JCAssistSearch;
const CHUNKS = globalThis.window.JCAssistChunks || globalThis.JCAssistChunks;

const sectorOf = (u) => { const m = /^\.?\/([a-z0-9-]+)\//.exec(String(u || '')); return m ? m[1] : ''; };

const out = { version: CHUNKS && CHUNKS.version, cases: [], counts: {} };
if (!SEARCH || !CHUNKS) {
  out.cases.push(['-', '-', 'search.js·chunks.js 를 읽지 못했다']);
  console.log(JSON.stringify(out));
  process.exit(0);
}

await SEARCH.load();
CHUNKS.use(JSON.parse(fs.readFileSync(path.join(ROOT, 'assistant', 'data', 'chunks.json'), 'utf8')));

const file = path.join(ROOT, 'assistant', 'test', 'chunks-cases.json');
const cases = JSON.parse(fs.readFileSync(file, 'utf8')).cases || [];
out.counts.cases = cases.length;

for (const c of cases) {
  const q = String(c.q || '');
  const lead = SEARCH.route(q, { limit: 4 }).map((x) => x.id || '');
  const hits = SEARCH.search(q, { limit: 12 }).map((x) => ({
    title: x.title, sector: x.sectorTitle || x.sector, sid: x.sector, url: x.url, snippet: x.snippet || '', score: x.score,
  }));
  const ev = CHUNKS.evidence(q, hits, 6, { field: true, lead });
  const sectors = ev.map((e) => e.sid || sectorOf(e.url) || e.sector);
  const first = sectors[0] || '';
  const problems = [];
  if (Array.isArray(c.expect_first) && c.expect_first.length && !c.expect_first.includes(first)) {
    problems.push(`1번 자리 ${first || '(없음)'} — 기대 ${c.expect_first.join('·')}`);
  }
  (c.forbid_first || []).forEach((s) => { if (first === s) problems.push(`1번 자리에 «${s}» 가 서면 안 된다`); });
  const w = c.expect_within;
  if (w && Array.isArray(w.sectors) && w.sectors.length) {
    const top = Number(w.top) || 3;
    const head = sectors.slice(0, top);
    if (!w.sectors.some((s) => head.includes(s))) problems.push(`앞 ${top}칸에 ${w.sectors.join('·')} 가 없다 — ${head.join('·') || '(없음)'}`);
  }
  /* 2026-12-22 — 근거 조각 커버리지 회귀: 찾기 결과(find)와 실제 근거(evidence)의 제목. */
  const found = CHUNKS.find(q, 12).map((x) => String(x.title || ''));
  for (const s of c.expect_find || []) {
    if (!found.some((t) => t.includes(s))) problems.push(`찾기 결과에 「${s}」 없음`);
  }
  const evTitles = ev.map((e) => String(e.title || ''));
  for (const s of c.expect_evidence_title || []) {
    if (!evTitles.some((t) => t.includes(s))) problems.push(`근거 제목에 「${s}」 없음`);
  }
  if (problems.length) out.cases.push([c.id, q.slice(0, 40), problems.join(' · ')]);
}

console.log(JSON.stringify(out));
