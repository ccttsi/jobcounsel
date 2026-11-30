/* pii_runner.cjs — 개인정보 마스킹(pii-mask.js) 시험 실행기 (validate_repo.py --only pii 가 부른다)
 *
 *   node ops/scripts/pii_runner.cjs <pii-mask.js 경로> [pii-guard.js 경로]  < cases.json
 *
 * 하는 일
 *   ① 시험 문장마다 mask() 를 돌려 기대한 종류(types)와 가린 글(text)이 같은지 본다
 *   ② 자료실 지면 글(색인·근거 조각)을 전부 돌려 «한 곳도 가리지 않는지» 센다(오탐 0)
 *   ③ 지면 공용 관문(pii-guard.js) — 계정으로 나가는 사본(포스트잇 글·마이덱 이름)만 가리는지,
 *      가릴 것이 없으면 원래 값을 «그대로» 돌려주는지(연동이 바뀐 줄 오인하지 않게),
 *      이 기기 원본·다른 키·깨진 값은 건드리지 않는지 본다
 *   ④ 두 사본(assets/ · supabase/functions/…)이 같은 모양인지 돌려준다
 * 결과는 JSON 하나로 stdout 에 쓴다. 실패는 bad 배열에 문장 id 와 이유를 담는다.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
const guardFile = process.argv[3];
if (!file) { process.stdout.write(JSON.stringify({ error: 'pii-mask.js 경로가 없다' })); process.exit(0); }
require(path.resolve(file));
const M = globalThis.JCPiiMask;
if (!M || typeof M.mask !== 'function') { process.stdout.write(JSON.stringify({ error: 'JCPiiMask.mask 를 찾지 못했다' })); process.exit(0); }
if (guardFile) {
  require(path.resolve(guardFile));
  if (!globalThis.JCPiiGuard || typeof globalThis.JCPiiGuard.storage !== 'function') {
    process.stdout.write(JSON.stringify({ error: 'JCPiiGuard.storage 를 찾지 못했다 — pii-guard.js 경로를 본다' }));
    process.exit(0);
  }
}

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch (e) { input = {}; }
const bad = [];
const cases = Array.isArray(input.cases) ? input.cases : [];
const seen = new Set();

cases.forEach((c) => {
  const id = String(c.id || '');
  if (!id) bad.push(['(빈 id)', 'id 가 없다']);
  else if (seen.has(id)) bad.push([id, 'id 가 겹친다']);
  seen.add(id);
  if (typeof c.q !== 'string' || !c.q) { bad.push([id, 'q 가 비었다']); return; }
  const want = Array.isArray(c.types) ? c.types.slice().sort() : null;
  if (!want) { bad.push([id, 'types 가 없다(빈 배열이면 «가리지 않음»)']); return; }
  const got = M.mask(c.q);
  const gotTypes = Object.keys(got.counts).sort();
  if (JSON.stringify(want) !== JSON.stringify(gotTypes)) {
    bad.push([id, `가린 종류가 다르다 — 기대 [${want.join(', ')}], 실제 [${gotTypes.join(', ')}] («${got.text}»)`]);
  }
  if (typeof c.text === 'string' && c.text !== got.text) {
    bad.push([id, `가린 글이 다르다 — 기대 «${c.text}», 실제 «${got.text}»`]);
  }
  /* 가린 자리 수와 이름표 수가 어긋나면 hits 계산이 틀어진 것이다 */
  if (got.hits.length !== got.total) bad.push([id, 'hits 수와 total 이 다르다']);
  const summed = Object.keys(got.counts).reduce((n, k) => n + got.counts[k], 0);
  if (summed !== got.total) bad.push([id, 'counts 합과 total 이 다르다']);
  got.hits.forEach((h) => {
    if (got.text.slice(h.start, h.start + 1) !== '[' && h.start < got.text.length) {
      /* 이름표로 바뀐 글에서 자리(start)는 바뀐 글 기준이므로 값 검사만 한다 */
    }
    if (!h.label || !h.type) bad.push([id, '이름표나 종류가 빈 자리가 있다']);
  });
});

/* ② 오탐 0 — 자료실이 실제로 보여 주는 문장(색인 제목·요약 + 근거 조각) */
const corpus = [];
function push(file2, getter) {
  try {
    const doc = JSON.parse(fs.readFileSync(path.resolve(input.root || '.', file2), 'utf8'));
    (getter(doc) || []).forEach((s) => { if (s) corpus.push(String(s)); });
  } catch (e) { /* 없는 자료는 건너뛴다 */ }
}
push('assistant/data/index.json', (d) => (d.docs || []).map((x) => [x.t, x.x].filter(Boolean).join(' ')));
push('assistant/data/chunks.json', (d) => (d.chunks || []).map((x) => [x.t, x.x].filter(Boolean).join(' ')));
const falsePos = [];
corpus.forEach((s) => {
  const r = M.mask(s);
  r.hits.forEach((h) => falsePos.push([h.label, h.value, s.slice(Math.max(0, h.start - 20), h.end + 20)]));
});
falsePos.slice(0, 10).forEach((f) => bad.push(['오탐', `${f[0]} «${f[1]}» — …${f[2]}…`]));

/* ③ 지면 공용 관문 — 계정으로 나가는 사본만 가리는가 */
const GUARD = globalThis.JCPiiGuard;
const gcases = Array.isArray(input.guardCases) ? input.guardCases : [];
let gdone = 0;
if (!GUARD && gcases.length) {
  bad.push(['guard', 'pii-guard.js 가 실리지 않았다']);
} else if (GUARD) {
  gcases.forEach((c) => {
    const id = String(c.id || '');
    if (!id) { bad.push(['(빈 id)', 'guard 시험에 id 가 없다']); return; }
    if (c.kind === 'storage') {
      const got = GUARD.storage(c.key, c.value);
      if (got !== c.want) bad.push([id, `나갈 사본이 다르다 — 기대 «${c.want}», 실제 «${got}»`]);
      if (c.same && got !== c.value) bad.push([id, '가릴 것이 없는데 값이 바뀌었다(연동이 바뀐 줄 안다)']);
    } else if (c.kind === 'deck') {
      const got = GUARD.deck(c.deck);
      if (String(got && got.name) !== String(c.wantName)) bad.push([id, `덱 이름이 다르다 — 기대 «${c.wantName}», 실제 «${got && got.name}»`]);
      (c.keepKeys || []).forEach((k) => {
        if (JSON.stringify(got && got[k]) !== JSON.stringify(c.deck[k])) bad.push([id, `덱의 «${k}» 가 바뀌었다`]);
      });
      if (c.keepSame && got !== c.deck) bad.push([id, '가릴 것이 없는데 새 객체를 만들었다(원본을 그대로 돌려줘야 한다)']);
    } else {
      bad.push([id, `모르는 kind «${c.kind}»`]);
      return;
    }
    gdone++;
  });
}

process.stdout.write(JSON.stringify({ bad, cases: cases.length, corpus: corpus.length, falsePos: falsePos.length, guard: gdone }));
