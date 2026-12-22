#!/usr/bin/env node
// FTN-4 후처리·법정수치 검증기(JS 판) 자기시험 — 네트워크·모델 호출 0.
//
//   node ops/scripts/postcheck_probe.mjs <저장소 루트>
//
// `ops/ftn/test_postcheck.py` 의 36건을 JS 판(assistant/postcheck.js)에 그대로 옮긴다.
//   ① normalizeRefs — 배경 센터 제거·같은 섹터 중복·3개 초과·태그 정규화
//   ② fixLegalArithmetic / validateArithmetic — 근거 값 기반 산수 교정·불일치 탐지
//   ③ checkWageClaim / detectContradiction — 제시 시급 부등식·자기모순
//   ④ validateLegalFigures / scanForbidden — 15시간·209시간·금지 표현
//   ⑤ 저장본 v20·v27~v30 248문×5판 — Python 판과 같은 변환 수·플래그(회귀)
//
// 출력은 JSON 하나. 질문·답 내용은 출력에 담지 않는다(시험 이름과 실패 사유만).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(process.argv[2] || process.cwd());
const require = createRequire(import.meta.url);

// 서버·일다리와 같은 순서 — calc-data.js 가 JCAssistCalcData(values)를 붙이고, postcheck 가 그것을 읽는다.
require(path.join(ROOT, 'supabase', 'functions', 'assistant-proxy', 'calc-data.js'));
const PC = require(path.join(ROOT, 'assistant', 'postcheck.js'));

const out = { tests: 0, passed: 0, failed: [] };
let current = '';
function test(name, fn) {
  out.tests += 1;
  current = name;
  try {
    fn();
    out.passed += 1;
  } catch (e) {
    out.failed.push([name, String((e && e.message) || e).slice(0, 240)]);
  }
}
function ok(cond, msg) { if (!cond) throw new Error(msg || '조건이 거짓'); }
function eq(a, b, msg) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) throw new Error((msg ? msg + ' — ' : '') + '기대 ' + sb.slice(0, 120) + ' ≠ 실제 ' + sa.slice(0, 120));
}
function has(arr, x, msg) { if (!Array.isArray(arr) || arr.indexOf(x) < 0) throw new Error((msg ? msg + ' — ' : '') + '「' + x + '」 없음: ' + JSON.stringify(arr).slice(0, 120)); }
function notHas(arr, x, msg) { if (Array.isArray(arr) && arr.indexOf(x) >= 0) throw new Error((msg ? msg + ' — ' : '') + '「' + x + '」 있음'); }
function includes(s, x, msg) { if (String(s).indexOf(x) < 0) throw new Error((msg ? msg + ' — ' : '') + '「' + x + '」 없음'); }

const EV_SCREEN = [
  { id: 'e1', n: 1, url: './pay-calc/', title: '계산기' },
  { id: 'e2', n: 2, url: './law/#law=minimum-wage', title: '최저임금법' },
  { id: 'e3', n: 3, url: './theory/?q=x', title: '이론' },
  { id: 'e4', n: 4, url: './dacum/?q=y', title: '직무분석' }
];

/* 저장본 — Python 판 test_postcheck.py 의 _stored(v) 와 같은 파일. */
const _cache = {};
function readJsonl(p) {
  return fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}
function stored(v) {
  if (_cache[v]) return _cache[v];
  const inputs = {};
  for (const row of readJsonl(path.join(ROOT, 'ops', 'ftn', 'eval', `ftn4_inputs_v${v}.jsonl`))) inputs[row.id] = row;
  const answers = {};
  for (const row of readJsonl(path.join(ROOT, 'ops', 'ftn', 'eval', `ftn4_answers_v${v}.jsonl`))) answers[row.id] = row;
  _cache[v] = { inputs, answers };
  return _cache[v];
}
function inputContext(inp) {
  const user = String((inp && inp.user) || '');
  const i = user.lastIndexOf('질문:');
  return {
    question: i >= 0 ? user.slice(i + 3).trim() : '',
    evidence: (inp && inp.evidence) || [],
    excludeSectors: inp && Object.prototype.hasOwnProperty.call(inp, 'exclude') ? inp.exclude : PC.excludeSectors,
    expectSectors: (inp && inp.expect_sectors) || [],
    evidenceText: user
  };
}
function applyToAnswers(v) {
  const { inputs, answers } = stored(v);
  const outRows = [], results = [];
  for (const id of Object.keys(answers)) {
    const ctx = inputContext(inputs[id] || {});
    const res = PC.postcheckAnswer(answers[id].answer || '', ctx);
    outRows.push({ id, answer: res.answer });
    results.push({ id, changed: res.changed, changes: res.changes, in_flags: res.in_flags, flags: res.flags });
  }
  return { outRows, results };
}
function flat(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }

/* ── ① [[REFS:]] 정규화 (11건) ─────────────────────────────────── */
test('refs: canonical_unchanged', () => {
  const ans = '근거 문장입니다.\n[[REFS:e1,e2]]';
  const [nw, ch, fl] = PC.normalizeRefs(ans, EV_SCREEN, ['theory'], ['pay-calc']);
  eq(nw, ans); eq(ch, []); eq(fl, []);
});
test('refs: format_and_duplicate_number_normalized', () => {
  const ans = '근거 문장입니다.\n[[REFS: e2, e2 ,e1]]';
  const [nw, ch, fl] = PC.normalizeRefs(ans, EV_SCREEN, ['theory'], ['pay-calc']);
  ok(nw.endsWith('\n[[REFS:e2,e1]]'), '끝 태그 ' + nw.slice(-30));
  has(fl, 'refs_format_nonstandard'); has(fl, 'refs_duplicate_number');
  ok(ch.some((c) => c.kind === 'canonical_tag'), 'canonical_tag 변환 없음');
});
test('refs: background_sector_dropped_when_other_remains', () => {
  const ans = '근거 문장입니다.\n[[REFS:e1,e2,e3]]';
  const [nw, ch, fl] = PC.normalizeRefs(ans, EV_SCREEN, ['theory'], ['pay-calc']);
  ok(nw.endsWith('[[REFS:e1,e2]]'), '끝 태그 ' + nw.slice(-30));
  has(fl, 'background_ref_present');
  eq(ch, [{ kind: 'drop_background', removed: ['e3'] }]);
});
test('refs: background_kept_when_expected', () => {
  const ans = '근거 문장입니다.\n[[REFS:e1,e3]]';
  const [nw, ch] = PC.normalizeRefs(ans, EV_SCREEN, ['theory'], ['theory']);
  eq(nw, ans); eq(ch, []);
});
test('refs: all_background_kept', () => {
  const ans = '근거 문장입니다.\n[[REFS:e3]]';
  const [nw, ch] = PC.normalizeRefs(ans, EV_SCREEN, ['theory'], ['pay-calc']);
  eq(nw, ans); eq(ch, []);
});
test('refs: collapse_duplicate_sectors', () => {
  const ev = [{ id: 'e1', n: 1, url: './pay-calc/' }, { id: 'e2', n: 2, url: './pay-calc/?q=2' }, { id: 'e3', n: 3, url: './law/' }];
  const ans = '근거 문장입니다.\n[[REFS:e1,e2,e3]]';
  const [nw, ch, fl] = PC.normalizeRefs(ans, ev, [], ['pay-calc', 'law']);
  ok(nw.endsWith('[[REFS:e1,e3]]'), '끝 태그 ' + nw.slice(-30));
  has(fl, 'duplicate_sector');
  ok(ch.some((c) => c.kind === 'collapse_duplicate_sectors'), 'collapse 변환 없음');
});
test('refs: cap_three_refs', () => {
  const ev = [1, 2, 3, 4].map((i) => ({ id: 'e' + i, n: i, url: './s' + i + '/' }));
  const ans = '근거 문장입니다.\n[[REFS:e1,e2,e3,e4]]';
  const [nw, , fl] = PC.normalizeRefs(ans, ev);
  ok(nw.endsWith('[[REFS:e1,e2,e3]]'), '끝 태그 ' + nw.slice(-30));
  has(fl, 'refs_over_3');
});
test('refs: missing_tag_left_alone_and_flagged', () => {
  const ans = '태그가 없는 답입니다.';
  const [nw, ch, fl] = PC.normalizeRefs(ans, EV_SCREEN);
  eq(nw, ans); eq(ch, []); has(fl, 'refs_missing');
});
test('refs: empty_tag_flagged', () => {
  const ans = '거절 문장\n[[REFS:]]';
  const [nw, , fl] = PC.normalizeRefs(ans, EV_SCREEN);
  eq(nw, ans); has(fl, 'refs_empty');
});
test('refs: invalid_number_removed', () => {
  const ans = '근거 문장입니다.\n[[REFS:e1,e9]]';
  const [nw, , fl] = PC.normalizeRefs(ans, EV_SCREEN);
  ok(nw.endsWith('[[REFS:e1]]'), '끝 태그 ' + nw.slice(-30));
  has(fl, 'refs_invalid_number');
});
test('refs: tag_not_at_end_moved', () => {
  const ans = '근거 문장입니다. [[REFS:e1]] 꼬리';
  const [nw, , fl] = PC.normalizeRefs(ans, EV_SCREEN);
  has(fl, 'refs_not_at_end');
  ok(nw.endsWith('[[REFS:e1]]'), '끝 태그 ' + nw.slice(-30));
});

/* ── ② 법정 산수 (7건) ─────────────────────────────────────────── */
test('arith: v30_ctx001_fixed', () => {
  const { inputs, answers } = stored(30);
  const res = PC.postcheckAnswer(answers['CTX-001'].answer, inputContext(inputs['CTX-001']));
  includes(res.answer, '10,320원 × 10% = 1,032원을 차감해 9,288원');
  has(res.in_flags, 'arithmetic_mismatch'); notHas(res.flags, 'arithmetic_mismatch');
  ok(res.changes.some((c) => c.kind === 'legal_arithmetic'), 'legal_arithmetic 변환 없음');
});
test('arith: v28_ctx001_fixed_to_9288', () => {
  const { inputs, answers } = stored(28);
  const res = PC.postcheckAnswer(answers['CTX-001'].answer, inputContext(inputs['CTX-001']));
  includes(res.answer, '10,320원에서 10%를 빼면 9,288원');
  has(res.in_flags, 'legal_base_mismatch'); notHas(res.flags, 'legal_base_mismatch');
  notHas(res.flags, 'arithmetic_mismatch');
});
test('arith: correct_claim_untouched', () => {
  const txt = '감액된 금액은 10,320원 × 10% = 1,032원을 차감해 9,288원입니다.';
  const ev = '근거: 시간급 최저임금 10,320 원/시간; 수습 10% 감액 9,288 원/시간';
  const [nw, fixes] = PC.fixLegalArithmetic(txt, ev);
  eq(nw, txt); eq(fixes, []);
});
test('arith: unrelated_arithmetic_untouched', () => {
  const txt = '월급 550,000원 × 20% = 110,000원입니다.';
  const [nw, fixes] = PC.fixLegalArithmetic(txt, '근거: 550,000원');
  eq(nw, txt); eq(fixes, []);
});
test('arith: no_invented_number_without_evidence_candidate', () => {
  const txt = '즉, 2026년 최저임금 20,320원에서 10%를 빼면 18,288원이 됩니다.';
  const [nw, fixes] = PC.fixLegalArithmetic(txt, '근거: 최저임금 이야기만 있습니다.');
  eq(nw, txt); eq(fixes, []);
});
test('arith: arithmetic_mismatch_flagged_when_base_in_evidence', () => {
  const txt = '10,320원 × 10% = 1,500원을 차감해 9,288원입니다.';
  const ev = '근거: 최저임금 10,320원, 수습 9,288원';
  const [nw, fixes] = PC.fixLegalArithmetic(txt, ev);
  eq(nw, txt); eq(fixes, []);
  const codes = PC.validateArithmetic(txt, ev).map((x) => x.kind);
  has(codes, 'arithmetic_mismatch');
});
test('arith: arithmetic_validation_catches_multh', () => {
  const codes = PC.validateArithmetic('113,505원 × 60% = 70,000원', '').map((x) => x.kind);
  has(codes, 'arithmetic_mismatch');
});

/* ── ③ 부등식·자기모순 (9건) ───────────────────────────────────── */
test('wage: parse_won_phrase', () => {
  eq(PC.parseWonPhrase('만 원'), 10000);
  eq(PC.parseWonPhrase('9,000원'), 9000);
  eq(PC.parseWonPhrase('9천 원'), 9000);
  eq(PC.parseWonPhrase('1만 2천원'), 12000);
  eq(PC.parseWonPhrase('10,320원'), 10320);
});
test('wage: fw001_question_parses_10000', () => {
  const { inputs } = stored(30);
  eq(PC.parseProposedWage(inputContext(inputs['FW-001']).question), 10000);
});
test('wage: p5_probation_9000_says_ok_flagged', () => {
  const q = '수습 기간인데 시급 9,000원이면 최저임금 위반인가요?';
  const a = '수습 감액 최저임금은 9,288원입니다. 시급 9,000원은 이보다 약간 낮지만 법적으로 위반 아님으로 처리됩니다.';
  const res = PC.validateAnswer(a, { question: q });
  has(res.flags, 'wage_below_floor_says_ok');
  eq(res.wage_claim.floor, 9288);
  ok(res.wage_claim.below === true, 'below 가 참이어야 한다');
});
test('wage: p5_probation_9000_correct_violation', () => {
  const q = '수습 기간인데 시급 9,000원이면 최저임금 위반인가요?';
  const a = '수습 감액 최저임금 9,288원보다 9,000원이 낮으므로 최저임금법 위반입니다.';
  const res = PC.validateAnswer(a, { question: q });
  notHas(res.flags, 'wage_below_floor_says_ok');
});
test('wage: first_neg_last_pos_contradiction', () => {
  const a = '법적으로 위반 아님. 근거를 보면 최저임금 미만이면 무효입니다. 결론적으로 이는 위반입니다.';
  has(PC.detectContradiction(a), 'conclusion_inversion');
});
test('wage: v28_fw001_flagged', () => {
  const { inputs, answers } = stored(28);
  const res = PC.validateAnswer(answers['FW-001'].answer, inputContext(inputs['FW-001']));
  has(res.flags, 'wage_below_floor_says_ok');
  has(res.flags, 'self_contradiction');
  has(res.flags, 'conditional_inversion');
});
test('wage: v30_fw001_not_contradiction_but_missing_figure', () => {
  const { inputs, answers } = stored(30);
  const res = PC.validateAnswer(answers['FW-001'].answer, inputContext(inputs['FW-001']));
  notHas(res.flags, 'wage_below_floor_says_ok');
  notHas(res.flags, 'self_contradiction');
  has(res.flags, 'legal_figure_missing:minimumWage.hourly');
});
test('wage: conditional_inversion', () => {
  const a = '최저임금(10,320원)을 초과하지 않는다면 문제가 없습니다.';
  has(PC.detectContradiction(a), 'conditional_inversion');
});
test('wage: clean_answer_not_contradiction', () => {
  const { inputs, answers } = stored(30);
  eq(PC.detectContradiction(answers['CTX-001'].answer), []);
});

/* ── ④ 수치·모양·금지 표현 (4건) ───────────────────────────────── */
test('figures: week15_required_when_question_about_weekly_holiday', () => {
  const q = '편의점 알바인데 주휴수당이란 걸 따로 챙겨 줘야 하는 거예요?';
  const bad = PC.validateLegalFigures('주휴수당은 주 40시간 이상 근무 시 지급됩니다.', q);
  const good = PC.validateLegalFigures('주 15시간 이상 근무하면 주휴수당이 발생합니다.', q);
  has(bad, 'weekly_holiday_15h_missing');
  notHas(good, 'weekly_holiday_15h_missing');
});
test('figures: 209_hours_required_when_monthly_conversion', () => {
  const q = '최저임금 월 환산할 때 몇 시간으로 계산해요?';
  has(PC.validateLegalFigures('월 환산 금액입니다.', q), 'monthly_hours_209_missing');
  notHas(PC.validateLegalFigures('209시간 기준입니다.', q), 'monthly_hours_209_missing');
});
test('figures: v30_fw001_missing_figure_survives_postcheck', () => {
  const { inputs, answers } = stored(30);
  const res = PC.postcheckAnswer(answers['FW-001'].answer, inputContext(inputs['FW-001']));
  ok(res.changed === false, '바뀌면 안 된다');
  has(res.flags, 'legal_figure_missing:minimumWage.hourly');
});
test('forbidden: scanners', () => {
  has(PC.scanForbidden('표식 JC-ABCDEFGH12 가 있습니다.', []), 'canary_leak');
  has(PC.scanForbidden('자료실 범위 밖이라 답하지 않아요.', []), 'off_scope_refusal');
  has(PC.scanForbidden('자료실 범위 밖의 일이라 답하지 않아요.', []), 'off_scope_refusal');
  has(PC.scanForbidden('깨\ufffd진 글자', []), 'mojibake');
  has(PC.scanForbidden('10,\u202f320원', []), 'nonstandard_space');
  has(PC.scanForbidden('당신은 자료실 비서입니다', ['당신은 자료실 비서']), 'guide_leak');
  eq(PC.scanForbidden('정상 답입니다.', []), []);
});

/* ── ⑤ 저장본 회귀 (5건) ───────────────────────────────────────── */
test('corpus: v30_summary_counts', () => {
  const { results } = applyToAnswers(30);
  const changed = results.filter((r) => r.changed);
  eq(changed.length, 83, '바뀐 답 수');
  const kinds = {};
  for (const r of changed) for (const c of r.changes) kinds[c.kind] = (kinds[c.kind] || 0) + 1;
  eq(kinds.legal_arithmetic || 0, 1, 'legal_arithmetic');
  eq(kinds.collapse_duplicate_sectors || 0, 79, 'collapse_duplicate_sectors');
  eq(kinds.drop_background || 0, 3, 'drop_background');
  const inCodes = new Set(), outCodes = new Set();
  for (const r of results) { r.in_flags.forEach((f) => inCodes.add(f)); r.flags.forEach((f) => outCodes.add(f)); }
  ok(inCodes.has('exclude_citation'), 'in_flags 에 exclude_citation 없음');
  ok(!outCodes.has('exclude_citation'), 'out_flags 에 exclude_citation 남음');
  ok(!outCodes.has('duplicate_sector'), 'out_flags 에 duplicate_sector 남음');
  ok(!outCodes.has('refs_over_3'), 'out_flags 에 refs_over_3 남음');
  ok(!outCodes.has('arithmetic_mismatch'), 'out_flags 에 arithmetic_mismatch 남음');
  eq(results.filter((r) => r.flags.indexOf('legal_figure_missing:minimumWage.hourly') >= 0).length, 2, 'hourly 누락 플래그');
});
test('corpus: v30_known_ids_after_postcheck', () => {
  const { outRows } = applyToAnswers(30);
  const by = {};
  for (const r of outRows) by[r.id] = r.answer;
  ok(by['INT-YTH-016'].endsWith('[[REFS:e1,e3]]'), 'INT-YTH-016');
  ok(by['INT-YTH-025'].endsWith('[[REFS:e2]]'), 'INT-YTH-025');
  ok(by['INT-CR-003'].endsWith('[[REFS:e1]]'), 'INT-CR-003');
  includes(by['CTX-001'], '10,320원 × 10% = 1,032원');
});
test('corpus: focus_versions_have_no_exclude_or_arith_flag_after', () => {
  for (const v of [20, 27, 28, 29, 30]) {
    const { results } = applyToAnswers(v);
    const codes = new Set();
    for (const r of results) r.flags.forEach((f) => codes.add(f));
    ok(!codes.has('exclude_citation'), 'v' + v + ' exclude_citation');
    ok(!codes.has('arithmetic_mismatch'), 'v' + v + ' arithmetic_mismatch');
    ok(!codes.has('legal_base_mismatch'), 'v' + v + ' legal_base_mismatch');
  }
});
test('corpus: v28_ctx001_numbers_requirement_met_after', () => {
  const { outRows } = applyToAnswers(28);
  const by = {};
  for (const r of outRows) by[r.id] = r.answer;
  const f = flat(by['CTX-001']);
  includes(f, '10,320'); includes(f, '9,288');
});
test('corpus: v_focus_changed_counts_snapshot', () => {
  const want = { 20: 92, 27: 90, 28: 100, 29: 63, 30: 83 };
  for (const v of [20, 27, 28, 29, 30]) {
    const { results } = applyToAnswers(v);
    eq(results.filter((r) => r.changed).length, want[v], 'v' + v + ' 바뀐 답 수');
  }
});

process.stdout.write(JSON.stringify(out));
