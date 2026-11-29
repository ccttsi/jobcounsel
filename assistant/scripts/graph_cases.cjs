#!/usr/bin/env node
/* 제도·법령 지식 그래프 회귀 검사 (assistant/test/graph-cases.json)

   node assistant/scripts/graph_cases.cjs            # 검사
   node assistant/scripts/graph_cases.cjs --verbose  # 실패한 케이스의 실제 결과까지 본다

케이스 하나가 보는 것
   anchors    — 이 노드들이 전부 앵커(질문에서 잡힌 노드)에 있어야 한다
   facts      — [출발, 관계, 도착, (state)] 중 하나 이상이 결과 relations 에 있어야 한다
                (EXCLUDES·EXCEPTION·CONNECTS_TO 는 방향이 뒤집힌 중복을 같은 것으로 본다)
   sectors    — 이 섹터 id 들이 근거 섹터에 있어야 한다
   why_any    — 관계 설명(ctx 전체)에 이 말 중 하나가 들어 있어야 한다
   not_anchors— 이 노드가 앵커가 되면 안 된다
   검사를 하나도 적지 않은 케이스(빈 질문 등)는 실패로 본다 — 통과를 「아무것도 안 봤다」로 만들지 않는다.

종료 코드 0 = 전부 통과, 1 = 실패.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const G = require(path.join(ROOT, 'assistant', 'graph.js'));
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'assistant', 'data', 'graph.json'), 'utf8'));
const CASES = JSON.parse(fs.readFileSync(path.join(ROOT, 'assistant', 'test', 'graph-cases.json'), 'utf8'));

if (!G.use(DATA)) {
  console.error('✗ graph.json 을 읽지 못했다');
  process.exit(1);
}

const verbose = process.argv.includes('--verbose');
const SYM = { EXCLUDES: 1, EXCEPTION: 1, CONNECTS_TO: 1 };

function findRel(rels, f) {
  const [a, rel, b, state] = f;
  for (const r of rels) {
    // REQUIRES·GOVERNED_BY 도 되짚어 볼 수 있다(요건 → 그 요건을 쓰는 제도). 방향은 ctx.relations[i].dir 가 말한다.
    const same = (r.from === a && r.to === b) || (r.from === b && r.to === a);
    if (!same || r.rel !== rel) continue;
    if (state && r.state !== state) continue;
    return r;
  }
  return null;
}

let pass = 0;
const fails = [];
for (const c of CASES.cases) {
  const ctx = G.query(c.q);
  const anchorIds = ctx.anchors.map((a) => a.id);
  const sectorIds = ctx.sectors.map((s) => s.id);
  const whys = ctx.relations.map((r) => r.why || '').join(' \n ');
  const errs = [];

  for (const id of c.anchors || []) {
    if (!anchorIds.includes(id)) errs.push(`앵커에 ${id} 가 없다 (잡힌 것: ${anchorIds.join(', ') || '없음'})`);
  }
  for (const f of c.facts || []) {
    if (!findRel(ctx.relations, f)) errs.push(`관계 ${f.join(' ')} 가 결과에 없다`);
  }
  for (const id of c.sectors || []) {
    if (!sectorIds.includes(id)) errs.push(`근거 섹터에 ${id} 가 없다 (모인 것: ${sectorIds.slice(0, 12).join(', ')})`);
  }
  if (c.why_any) {
    const wanted = Array.isArray(c.why_any) ? c.why_any : [c.why_any];
    if (!wanted.some((w) => whys.includes(w))) errs.push(`관계 설명에 «${wanted.join(' / ')}» 가 없다`);
  }
  for (const id of c.not_anchors || []) {
    if (anchorIds.includes(id)) errs.push(`${id} 가 앵커가 되면 안 되는데 잡혔다`);
  }
  const checks = (c.anchors || []).length + (c.facts || []).length + (c.sectors || []).length +
    (c.why_any ? 1 : 0) + (c.not_anchors || []).length;
  if (!checks) errs.push('검사를 하나도 적지 않았다');

  if (errs.length) {
    fails.push({ q: c.q, errs, ctx });
  } else {
    pass += 1;
  }
}

const total = CASES.cases.length;
if (fails.length) {
  console.error(`✗ 그래프 회귀 검사 ${total}건 중 ${fails.length}건 실패 (통과 ${pass}건)`);
  for (const f of fails) {
    console.error(`\n  · ${f.q}`);
    f.errs.forEach((e) => console.error(`    - ${e}`));
    if (verbose) {
      console.error('    앵커:', f.ctx.anchors.map((a) => a.id).join(', '));
      console.error('    관계:', f.ctx.relations.map((r) => `${r.from}-${r.rel}->${r.to}`).join(' | '));
    }
  }
  process.exit(1);
}
console.log(`✓ 그래프 회귀 검사 ${total}건 통과 (노드 ${DATA.nodes.length} · 엣지 ${DATA.edges.length})`);
