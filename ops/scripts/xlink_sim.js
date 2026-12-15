#!/usr/bin/env node
/* 크로스링크 전수 시뮬레이터 — 지면 사이 하이퍼링크(?cat=·?q=·?date=·#)가 실제로 결과를 여는지 센다.
 *
 *   node ops/scripts/xlink_sim.js            # 요약
 *   node ops/scripts/xlink_sim.js --json     # 카드별 표를 JSON으로
 *   node ops/scripts/xlink_sim.js --verbose  # 헛방·비직관 전부 나열
 *
 * 매칭 규칙은 **각 지면의 app.js 원본에서 그대로 떼어내 eval** 한다(EMG_TAGS·EMG_THEME·CAT_ALIAS·BKEYS).
 * 규칙을 코드에서 고치면 이 스크립트도 따라 움직인다 — 여기에 표를 다시 적지 않는다.
 * 남는 차이는 규칙 자체가 아니라 그 주변(정확 일치 직무 → 세부분류 → 대분류 → 제목 검색 순서)이라
 * urlQuery()의 순서만 아래에 옮겨 적었고, 그 순서가 바뀌면 이 파일도 같이 고쳐야 한다.
 *
 * 재는 것
 *   ① 브리핑 카드 → 신산업 칩 전수(지난 호 400여 호 포함): 목적지가 기사 모음인지, 직무 하나로 갇히는지, 0건인지
 *   ② 신산업 기사 → 브리핑 칩: 매칭된 카드가 그 호에 실제로 있는지(#카드 딥링크가 열리는지)
 *   ③ 다른 지면(온도계·데칼코마니) → 신산업 ?q=: 0건이 나는 낱말
 *   ④ 브리핑 → 노동시장 산책: labor-walk 짝이 실제로 있는지
 *   ⑤ 일자리 전망(outlook) 칼럼 → 브리핑·신산업 칩: 카드 id·분류 id가 실재하는지
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const VERBOSE = args.includes('--verbose');

const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const src = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const arr = (x) => (Array.isArray(x) ? x : []);

/* ── app.js에서 규칙 표를 떼어낸다 ─────────────────────────────────── */
function cut(text, name) {
  const i = text.indexOf('var ' + name + ' =');
  if (i < 0) throw new Error('규칙 표를 찾지 못했습니다: ' + name);
  const start = text.indexOf('=', i) + 1;
  let j = start; while (/\s/.test(text[j])) j++;
  const open = text[j], close = open === '[' ? ']' : '}';
  let depth = 0, str = null;
  for (let k = j; k < text.length; k++) {
    const c = text[k];
    if (str) { if (c === '\\') k++; else if (c === str) str = null; continue; }
    if (c === '"' || c === "'") { str = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return text.slice(j, k + 1);
  }
  throw new Error('닫는 괄호를 찾지 못했습니다: ' + name);
}
function ev(expr) { return eval('(' + expr + ')'); }

const B_SRC = src('briefing/app.js');
const EMG_TAGS = ev(cut(B_SRC, 'EMG_TAGS'));
const EMG_THEME = ev(cut(B_SRC, 'EMG_THEME'));
const E_SRC = src('emerging/app.js');
const CAT_ALIAS = ev(cut(E_SRC, 'CAT_ALIAS'));
const BKEYS = ev(cut(E_SRC, 'BKEYS'));

/* ── 데이터 ───────────────────────────────────────────────────────── */
const E = read('emerging/data/emerging.json');
const today = read('briefing/data/briefing.json');
const nq0 = (s) => String(s || '').toLowerCase().replace(/[\s·・ㆍ._\-()]/g, '');

const editions = [{ file: 'briefing.json', date: (today.edition || {}).date, cards: arr(today.cards) }];
const archDir = path.join(ROOT, 'briefing/data/archive');
fs.readdirSync(archDir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  try {
    const d = read('briefing/data/archive/' + f);
    editions.push({ file: f, date: (d.edition || {}).date, cards: arr(d.cards) });
  } catch (e) { /* 깨진 호는 다른 검사가 잡는다 */ }
});

/* ── 신산업 쪽 해석 (emerging/app.js urlQuery 순서) ─────────────────── */
function sectorResults(sec, cat) {
  let n = 0;
  const byCat = cat && cat !== 'all';   /* emerging/app.js와 같은 규칙: 세부분류를 고르면 분류만 본다 */
  arr(E.archive_index).forEach((d) => d.items.forEach((it) => {
    if (byCat) { if (it.cat !== cat) return; }
    else if (sec !== 'all' && it.sector !== sec) return;
    n++;
  }));
  return n;
}
function catOf(key) {
  const nq = nq0(key);
  if (!nq) return null;
  const id = CAT_ALIAS[nq] || nq;
  const hit = arr(E.categories).filter((c) => nq0(c.id) === nq0(id))[0];
  if (hit) return hit;
  return arr(E.categories).filter((c) => { const n = nq0(c.name); return n === nq || (nq.length > 1 && n.indexOf(nq) === 0); })[0] || null;
}
function sectorOf(key) {
  const nq = nq0(key);
  if (!nq) return null;
  return arr(E.sectors).filter((s) => {
    const n = nq0(s.name), sn = nq0(s.sub);
    return nq0(s.id) === nq || (s.no && nq0(s.no) === nq) || n === nq || n.replace('산업', '') === nq ||
      (nq.length > 1 && sn.indexOf(nq) >= 0);
  })[0] || null;
}
function jobByName(q, exact) {
  const nq = nq0(q);
  if (!nq) return null;
  return arr(E.jobs).filter((j) => {
    const n = nq0(j.name);
    return exact ? n === nq : (n === nq || n.indexOf(nq) >= 0 || (nq.length > 2 && nq.indexOf(n) === 0));
  })[0] || null;
}
function titleHits(q) {
  const nq = nq0(q), out = [];
  if (!nq) return out;
  arr(E.archive_index).forEach((d) => arr(d.items).forEach((it) => { if (nq0(it.title).indexOf(nq) >= 0) out.push({ date: d.date, it }); }));
  return out;
}
/* cat/sector 파라미터를 먼저, 그다음 q — emerging/app.js urlQuery와 같은 순서 */
function resolve(q, catKey, secKey) {
  if (catKey) { const c = catOf(catKey); if (c) return { kind: 'cat', id: c.id, name: c.name, n: sectorResults(c.sector, c.id) }; }
  if (secKey) { const s = sectorOf(secKey); if (s) return { kind: 'sector', id: s.id, name: s.name, n: sectorResults(s.id, 'all') }; }
  q = String(q || '').trim();
  if (!q) return { kind: 'none', name: '', n: 0 };
  const exact = jobByName(q, true); if (exact) return { kind: 'job', id: exact.id, name: exact.name, n: 1 };
  const cat = catOf(q); if (cat) return { kind: 'cat', id: cat.id, name: cat.name, n: sectorResults(cat.sector, cat.id) };
  const sec = sectorOf(q); if (sec) return { kind: 'sector', id: sec.id, name: sec.name, n: sectorResults(sec.id, 'all') };
  const hits = titleHits(q), loose = jobByName(q, false);
  if (hits.length && loose) return { kind: 'sheet', name: q, n: hits.length, job: loose.name };
  if (hits.length) return { kind: 'sheet', name: q, n: hits.length };
  if (loose) return { kind: 'sheet', name: q, n: 0, job: loose.name };
  return { kind: 'list', name: q, n: 0 };          /* 갈래 20가지 제안 시트 — 빈 화면은 없다 */
}

/* ── 브리핑 카드 → 신산업 칩 ─────────────────────────────────────── */
function emgOf(c) {
  const bag = arr(c.tags).join(' ') + ' ' + (c.title || '') + ' ' + (c.category || '');
  for (let i = 0; i < EMG_TAGS.length; i++) if (EMG_TAGS[i][0].test(bag)) return { cat: EMG_TAGS[i][1], label: EMG_TAGS[i][2], how: 'tag' };
  const t = EMG_THEME[c.theme_key];
  return t ? { cat: t[0], label: t[1], how: 'theme' } : null;
}
const emgRows = [];
editions.forEach((ed) => ed.cards.forEach((c) => {
  const e = emgOf(c);
  if (!e) return;
  const hit = e.cat ? resolve('', e.cat, '') : resolve(e.label, '', '');
  emgRows.push({ date: ed.date, card: c.id, label: e.label, cat: e.cat, q: e.cat ? '' : e.label, hit });
}));

/* ── 신산업 기사 → 브리핑 칩 ─────────────────────────────────────── */
const cardsToday = new Set(arr(today.cards).map((c) => c.id));
function briefFor(it) {
  const keys = BKEYS[it.cat] || [];
  if (!keys.length) return null;
  for (const c of arr(today.cards)) {
    const text = [c.category, c.theme_label, c.title].concat(arr(c.tags)).join(' ');
    if (keys.some((k) => text.indexOf(k) >= 0)) return c;
  }
  return null;
}
const briefRows = [];
let emgItems = 0;
arr(E.archive_index).forEach((d) => arr(d.items).forEach((it) => {
  emgItems++;
  const c = briefFor(it);
  briefRows.push({ date: d.date, item: it.id, cat: it.cat, card: c && c.id, ok: !c || cardsToday.has(c.id), noKeys: !(BKEYS[it.cat] || []).length });
}));

/* ── 온도계·데칼코마니 → 신산업 ?q= ──────────────────────────────── */
const outsideRows = [];
try {
  const T = read('thermometer/data/thermometer.json');
  arr(T.industries).forEach((r) => {
    const q = String(r.name).replace(/·.*$/, '').trim();
    outsideRows.push({ from: 'thermometer', q, hit: resolve(q) });
  });
} catch (e) { /* 없으면 넘어간다 */ }
try {
  const L = read('decalcomania/data/links.json');
  const seen = new Set();
  ['majors', 'jobs'].forEach((k) => Object.keys(L[k] || {}).forEach((id) => {
    const q = (L[k][id] || {}).emg && L[k][id].emg.q;
    if (q && !seen.has(q)) { seen.add(q); outsideRows.push({ from: 'decalcomania', q, hit: resolve(q) }); }
  }));
} catch (e) { /* 없으면 넘어간다 */ }

/* ── 브리핑 → 노동시장 산책 ──────────────────────────────────────── */
let lwLinked = 0, lwBroken = 0;
try {
  const LW = read('briefing/data/labor-walk.json');
  const have = new Set(arr(LW.articles).map((a) => a.date + ':' + a.card_id));
  editions.forEach((ed) => ed.cards.forEach((c) => {
    if (c.labor_walk !== true) return;
    lwLinked++;
    if (have.size && !have.has(ed.date + ':' + c.id)) lwBroken++;
  }));
} catch (e) { lwBroken = -1; }

/* ── 일자리 전망 → 브리핑·신산업 ─────────────────────────────────── */
const OUT = (() => { try { return read('outlook/data/outlook.json'); } catch (e) { return null; } })();
const DKEY = (() => { try { return ev(cut(src('outlook/app.js'), 'DKEY')); } catch (e) { return {}; } })();
let outRows = [];
if (OUT) {
  const cards = arr(today.cards);
  arr(OUT.items).forEach((it) => {
    const k = DKEY[it.driver] || { brief: [], xl: '' };
    const b = cards.find((c) => { const t = [c.category, c.theme_label, c.title].concat(arr(c.tags)).join(' '); return arr(k.brief).some((w) => t.indexOf(w) >= 0); });
    const emgId = String(k.xl || '').indexOf('emg:') === 0 ? k.xl.slice(4) : '';
    outRows.push({ id: it.id, driver: it.driver, card: b && b.id, cardOk: !b || cardsToday.has(b.id), emg: emgId, emgOk: !emgId || !!catOf(emgId) });
  });
}

/* ── 결과 ────────────────────────────────────────────────────────── */
const byQ = {};
emgRows.forEach((r) => {
  const key = r.cat ? 'cat:' + r.cat : 'q:' + r.q;
  const b = (byQ[key] = byQ[key] || { key, label: r.label, cards: 0, hits: {}, sample: [] });
  b.cards++;
  b.hits[r.hit.kind] = (b.hits[r.hit.kind] || 0) + 1;
  if (b.sample.length < 2) b.sample.push(r.date + ' ' + r.card);
});
const dead = emgRows.filter((r) => r.hit.kind === 'none' || r.hit.kind === 'list');
const jobOnly = emgRows.filter((r) => r.hit.kind === 'job');
const rows = Object.values(byQ).sort((a, b) => b.cards - a.cards);

if (AS_JSON) {
  console.log(JSON.stringify({ editions: editions.length, cards: editions.reduce((n, e) => n + e.cards.length, 0), emg: rows, dead, jobOnly, brief: briefRows, outside: outsideRows, laborWalk: { linked: lwLinked, broken: lwBroken }, outlook: outRows }, null, 1));
  process.exit(0);
}

const nCards = editions.reduce((n, e) => n + e.cards.length, 0);
console.log('브리핑 ' + editions.length + '호 · 카드 ' + nCards + '장\n');
console.log('[브리핑 → 신산업] 링크 ' + emgRows.length + '건 · 헛방 ' + dead.length + '건 · 직무 하나로 갇힘 ' + jobOnly.length + '건');
rows.forEach((b) => console.log('  ' + (b.key + '          ').slice(0, 13) + '「' + b.label + '」' + String(b.cards).padStart(4) + '장 → ' +
  Object.keys(b.hits).map((k) => k + ' ' + b.hits[k]).join(' · ')));
if (VERBOSE) {
  dead.forEach((r) => console.log('  ✗ 헛방 ' + r.date + ' ' + r.card + ' → ' + (r.cat ? '?cat=' + r.cat : '?q=' + r.q)));
  jobOnly.forEach((r) => console.log('  △ 직무 ' + r.hit.name + ' ← ' + r.date + ' ' + r.card));
}
console.log('\n[신산업 → 브리핑] 기사 ' + emgItems + '건 · 칩이 붙는 기사 ' + briefRows.filter((r) => r.card).length + '건 · 카드 주소 틀림 ' + briefRows.filter((r) => !r.ok).length + '건 · 범주 누락 ' + briefRows.filter((r) => r.noKeys).length + '건');
console.log('[바깥 → 신산업 ?q=] ' + outsideRows.length + '건 · 헛방 ' + outsideRows.filter((r) => r.hit.kind === 'none' || r.hit.kind === 'list').length + '건');
if (VERBOSE) outsideRows.forEach((r) => console.log('  ' + (r.hit.kind === 'none' || r.hit.kind === 'list' ? '✗' : '·') + ' ' + r.from + ' ' + r.q + ' → ' + r.hit.kind + (r.hit.name ? ' ' + r.hit.name : '') + ' ' + (r.hit.n || '')));
console.log('[브리핑 → 노동시장 산책] labor_walk 카드 ' + lwLinked + '건 · 짝 없음 ' + lwBroken + '건');
if (OUT) console.log('[일자리 전망 → 브리핑·신산업] 칼럼 ' + outRows.length + '편 · 브리핑 짝 ' + outRows.filter((r) => r.card).length + '편 · 신산업 짝 ' + outRows.filter((r) => r.emg).length + '편 · 주소 틀림 ' + outRows.filter((r) => !r.cardOk || !r.emgOk).length + '편');
