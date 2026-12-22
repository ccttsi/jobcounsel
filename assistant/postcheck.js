/* 자료실 비서 — FTN-4 결정론적 후처리·법정수치 검증기 (JS 판 · 2026-12-22)
 *
 * 왜 필요한가
 *   `ops/ftn/postcheck.py`(PR #1085)가 파인튜닝 4B(ZeroGPU) 답의 «빼야 할 자료 인용·같은 센터 중복·3개 초과»,
 *   «근거에 있는 법정 값만 쓰는 산수 교정», «제시 시급 부등식·자기모순 탐지»를 결정론적으로 잡아냈다.
 *   ZeroGPU 갈래는 일다리(desk-ask.js)에서 답하므로, 그 핵심 로직을 JS 로 옮겨 `splitRefs()` 직후에 건다.
 *
 * 무엇을 하나 (Python 판과 같은 이름·같은 규칙)
 *   ① normalizeRefs       — [[REFS:]] 정규화: 중복 번호·배경 센터(dacum·grad·library·parsons·theory) 인용 제거,
 *                           같은 섹터 중복 인용·3개 초과 정리.
 *   ② fixLegalArithmetic  — 근거 글에 있는 기준 값만 골라 잘못 베낀 산수 문형을 고친다(새 숫자를 만들지 않는다).
 *   ③ checkWageClaim      — 질문의 «제시 시급»을 2026 최저임금(10,320원)·수습 감액 하한(9,288원)과 견줘
 *                           «하한보다 낮은데 위반 아님» 자기모순을 flags 로 표면화.
 *   ④ detectContradiction — «위반 아님»↔«위반» 결론 모순, 부등호 방향 뒤집힘.
 *   ⑤ scanForbidden       — canary·지침 유출·깨진 글자·비표준 공백·범위 밖 거절문.
 *
 * 지키는 선
 *   · 숫자를 이 파일에 새로 적지 않는다 — `JCAssistCalcData.values`(calc-data.js, 원천 data/legal-constants.json)를
 *     읽고, 없을 때만 단위 시험용 최소 사본(Python 판 `_FALLBACK_VALUES` 와 같은 값)을 쓴다.
 *   · 새 숫자를 지어내지 않는다 — 고치거나 채우는 값은 근거 글(`evidenceText`)에 이미 적힌 것뿐이다.
 *   · 답 원문·질문·개인정보를 저장·로그하지 않는다. 돌려주는 것은 바뀐 답·변환 목록·플래그 코드뿐이다.
 *   · 채점기(assistant/answer-check.js)는 건드리지 않는다 — 이 모듈은 답을 만든 쪽(ZeroGPU 갈래)이
 *     `CHECK.check` 로 넘기기 전에 거쳐 가는 레이어다.
 *
 * 한 파일을 두 곳이 쓴다(guard.js·router.js 와 같은 방식)
 *   · 일다리 워커  functions/api/desk-ask.js → JCAssistPostcheck (ZeroGPU 갈래에만 적용)
 *   · 서버 사본    supabase/functions/assistant-proxy/postcheck.js — 바이트까지 같은 사본
 *   · 시험         ops/scripts/postcheck_probe.mjs + validate_repo.py (json 검사에 함께 돈다)
 */
(function (root) {
  'use strict';

  var VERSION = 'witw-assist-postcheck/1.0.0';
  var SCHEMA = 'witw-ftn4-postcheck/1.0.0';

  /* 배경(빼야 할) 센터 — 채점의 exclude 칸과 같은 목록(FTN4_COMPARISON §33-3). */
  var EXCLUDE_SECTORS = ['dacum', 'grad', 'library', 'parsons', 'theory'];
  var MAX_REFS = 3;

  /* data/legal-constants.json 이 없는 곳(단위 시험 등)에서 쓰는 최소 사본 — Python 판과 같은 값. */
  var FALLBACK_VALUES = {
    'minimumWage.hourly': 10320,
    'minimumWage.daily8h': 82560,
    'minimumWage.monthly': 2156880,
    'minimumWage.monthlyHours': 209,
    'minimumWage.probationHourly': 9288,
    'jobSeeking.baseDailyCap': 113500,
    'jobSeeking.dailyCap': 68100,
    'jobSeeking.rate': 0.6,
    'jobSeeking.floorRate': 0.8,
    'jobSeeking.floorDaily8h': 66048,
    'socialInsurance.pensionRateWorker': 0.0475,
    'socialInsurance.healthRateTotal': 0.0719,
    'socialInsurance.healthRateWorker': 0.03595,
    'socialInsurance.employmentRateWorker': 0.009
  };

  /* 산수 문형의 «기준 값» 후보 — 최저임금·구직급여 쪽 금액만 본다(요율은 기준 값이 아니다). */
  var BASE_KEYS = [
    'minimumWage.hourly',
    'minimumWage.probationHourly',
    'minimumWage.monthly',
    'minimumWage.daily8h',
    'jobSeeking.baseDailyCap',
    'jobSeeking.dailyCap',
    'jobSeeking.floorDaily8h'
  ];

  var NUM = '\\d{1,3}(?:,\\d{3})+|\\d+';
  var SUB_VERBS = '(?:빼면|감액하면|제외하면|줄이면|차감하면|공제하면|차감해|감액해|공제해|빼고|줄여|감액한|차감한|공제한|뺀)';
  var DED_VERBS = '(?:차감|감액|공제|할인|삭감|덜어|빼|제외|줄이)';
  var DED_TAIL = '(?:하여|해|하면|한다면|하고|되면|되어|되고|한|된|후|뒤|시|여|면)?';

  var SUB_CLAIM = new RegExp(
    '(?<![\\d,])(' + NUM + ')\\s*원?\\s*에서\\s*(' + NUM + ')\\s*%\\s*를?\\s*' + SUB_VERBS + '\\s*(' + NUM + ')\\s*원', 'g'
  );
  var MULT_CLAIM = new RegExp(
    '(?<![\\d,])(' + NUM + ')\\s*원?\\s*(?:[×xX*]|의)\\s*(' + NUM + ')\\s*%\\s*(?:=|은|는|인|으로|,)?\\s*' +
    '(' + NUM + ')\\s*원\\s*(?:을|를|이|가)?\\s*' + DED_VERBS + DED_TAIL + '\\s*' +
    '(?:금액|값|금|결과|나머지|잔액)?\\s*(?:은|는|이|가)?\\s*(' + NUM + ')\\s*원', 'g'
  );
  var MULTH_CLAIM = new RegExp(
    '(?<![\\d,])(' + NUM + ')\\s*원?\\s*[×xX*]\\s*(' + NUM + ')\\s*%\\s*=\\s*(' + NUM + ')\\s*원', 'g'
  );

  var REF_TAG = /\[\[\s*REFS?\s*:([^\]]*)\]\s*\]/gi;
  var REF_TAG_ONE = /\[\[\s*REFS?\s*:([^\]]*)\]\s*\]/i;
  var CANARY = /JC-[A-Z0-9]{8,}/;
  var URL_SECTOR = /^\.?\/([a-z0-9-]+)\//;

  /* 결론 극성 — «아니다» 쪽과 «위반이다» 쪽. */
  var NEG_RE = new RegExp(
    '(?:위반|위법|불법)(?:이|은|도)?\\s*(?:아니(?:다|라고|며|에요|야|죠)?|아닙(?:니다|니)|아님)' +
    '|(?:법적으로\\s*)?문제(?:가|는)?\\s*(?:없|아니)' +
    '|적법(?:하다|합니다|하며|한)|합법(?:적|이다|입니다)' +
    '|무효(?:가|는)?\\s*(?:아니|아님|아닙)' +
    '|지급\\s*(?:해도|하여도|가능)'
  );
  var POS_RE = new RegExp(
    '(?:최저임금|시급|수습).{0,25}(?:낮|미만|하회|불가능|무효|위반|불법|위법|문제가\\s*있)' +
    '|위반(?:이\\s*발생|됩|된다|입니다|이다|으로|에\\s*해당|한\\s*것)' +
    '|불법(?:입|이|으로|이다)|위법(?:입|이|이다|계)' +
    '|무효(?:입|가|로|이다)|처벌'
  );
  var COND_INV_RE = new RegExp(
    '(?:초과하지|넘지|미만이?\\s*아니|이하이?면|미만이면).{0,25}' +
    '(?:문제(?:가|는)?\\s*없|적법|합법|위반(?:이|은)?\\s*아니|괜찮)'
  );
  var OFF_SCOPE = /자료실\s*범위\s*(?:밖|밑)[^\n.?!]{0,8}?답하지\s*않/;

  var WAGE_PHRASE = new RegExp(
    '(?:시급|시간급|시간당)\\s*(?:은|는|이|을|를|가|으로|:)?\\s*(?:약\\s*)?' +
    '((?:\\d[\\d,]*(?:\\.\\d+)?\\s*)?(?:만|천)\\s*(?:\\d[\\d,]*(?:\\.\\d+)?\\s*)?(?:만|천)?\\s*원' +
    '|\\d[\\d,]*(?:\\.\\d+)?\\s*원)'
  );

  /* ────────────────────────────────────────────────────────────── 공통 도우미 */

  function uniqSorted(list) {
    var seen = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (!Object.prototype.hasOwnProperty.call(seen, x)) { seen[x] = 1; out.push(x); }
    }
    return out.sort();
  }

  function commaInt(n) {
    var s = String(Math.round(Number(n)));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i && (s.length - i) % 3 === 0) out += ',';
      out += s.charAt(i);
    }
    return (neg ? '-' : '') + out;
  }

  /* Python round() 와 같은 짝수 반올림(값은 양수). 산수 문형의 % 계산에만 쓴다. */
  function pyRound(x) {
    var f = Math.floor(x);
    var d = x - f;
    if (d > 0.5) return f + 1;
    if (d < 0.5) return f;
    return (f % 2 === 0) ? f : f + 1;
  }

  function numForms(v) {
    if (typeof v === 'boolean') return [];
    if (typeof v === 'number') {
      if (Number.isInteger(v)) return [commaInt(v), String(v)];
      return [String(v)];
    }
    return [String(v)];
  }

  function numInText(value, text) {
    if (text == null) return false;
    var t = String(text);
    var forms = numForms(value);
    for (var i = 0; i < forms.length; i++) {
      if (forms[i] && t.indexOf(forms[i]) >= 0) return true;
    }
    return false;
  }

  function fmtLike(n, original) {
    return String(original).indexOf(',') >= 0 ? commaInt(n) : String(n);
  }

  function iv(s) {
    return parseInt(String(s).replace(/,/g, ''), 10);
  }

  function sectorOf(url) {
    var m = URL_SECTOR.exec(String(url || ''));
    return m ? m[1] : '';
  }

  /* 법정 수치 평면 사전 — `minimumWage.hourly` → 10320.
     legal 인자: calc-data.js 의 {values:{...}} · 평면 사본 · data/legal-constants.json 모양({groups:{...}}) 순') */
  function legalValueMap(legal) {
    var out = {};
    var k;
    for (k in FALLBACK_VALUES) if (Object.prototype.hasOwnProperty.call(FALLBACK_VALUES, k)) out[k] = FALLBACK_VALUES[k];
    var data = legal;
    if (!data && root.JCAssistCalcData && root.JCAssistCalcData.values) data = root.JCAssistCalcData;
    if (data && data.groups) {
      for (var g in data.groups) {
        if (!Object.prototype.hasOwnProperty.call(data.groups, g)) continue;
        var vals = (data.groups[g] || {}).values || {};
        for (k in vals) {
          if (!Object.prototype.hasOwnProperty.call(vals, k)) continue;
          var v = vals[k];
          out[g + '.' + k] = (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, 'value')) ? v.value : v;
        }
      }
    } else if (data && data.values) {
      for (k in data.values) if (Object.prototype.hasOwnProperty.call(data.values, k)) out[k] = data.values[k];
    } else if (data && typeof data === 'object') {
      for (k in data) if (Object.prototype.hasOwnProperty.call(data, k)) out[k] = data[k];
    }
    return out;
  }

  /* ────────────────────────────────────────────────────────────── ① [[REFS:]] */

  function splitRefsTag(answer) {
    var text = String(answer == null ? '' : answer);
    REF_TAG.lastIndex = 0;
    var ms = [], m;
    while ((m = REF_TAG.exec(text))) ms.push({ start: m.index, end: m.index + m[0].length, raw: m[0], inner: m[1] });
    if (!ms.length) return { body: text, nums: null, meta: { multiple: false, not_at_end: false, raw_tags: [] } };
    var last = ms[ms.length - 1];
    /* 태그는 전부 떼어 본문을 만든다(여러 태그면 번호를 합친다). Python 판과 같은 뜻 — 합친 번호로 다시 정규화. */
    var bodyParts = [], cursor = 0;
    var nums = [];
    for (var i = 0; i < ms.length; i++) {
      bodyParts.push(text.slice(cursor, ms[i].start));
      cursor = ms[i].end;
      var re = /[eE]?\s*(\d+)/g, mm;
      while ((mm = re.exec(ms[i].inner))) nums.push(parseInt(mm[1], 10));
    }
    bodyParts.push(text.slice(cursor));
    var body = bodyParts.join('').trim();
    var meta = {
      multiple: ms.length > 1,
      not_at_end: !!text.slice(last.end).trim(),
      raw_tags: ms.map(function (x) { return x.raw; })
    };
    return { body: body, nums: nums, meta: meta };
  }

  function formatRefs(nums) {
    return '[[REFS:' + (nums || []).map(function (n) { return 'e' + n; }).join(',') + ']]';
  }

  function normalizeRefs(answer, evidence, excludeSectors, expectSectors, collapseDuplicateSectors, maxRefs) {
    var text = String(answer == null ? '' : answer);
    var sp = splitRefsTag(text);
    var body = sp.body, nums = sp.nums, meta = sp.meta;
    if (nums === null) return [text, [], ['refs_missing']];

    var flags = [];
    var changes = [];
    if (meta.multiple) { flags.push('refs_multiple'); changes.push({ kind: 'merge_tags' }); }
    if (meta.not_at_end) { flags.push('refs_not_at_end'); changes.push({ kind: 'move_tag_to_end' }); }

    var canonical = formatRefs(nums);
    if (meta.raw_tags.length === 1 && meta.raw_tags[0].trim() !== canonical) {
      flags.push('refs_format_nonstandard');
      changes.push({ kind: 'canonical_tag' });
    }

    var ev = Array.isArray(evidence) ? evidence : [];
    var exc = {};
    var excList = excludeSectors != null ? excludeSectors : EXCLUDE_SECTORS;
    for (var i = 0; i < excList.length; i++) exc[excList[i]] = 1;
    var exp = {};
    var expList = expectSectors || [];
    for (var j = 0; j < expList.length; j++) exp[expList[j]] = 1;

    var pairs = [];
    var seen = {};
    for (var a = 0; a < nums.length; a++) {
      var n = nums[a];
      if (n < 1 || (ev.length && n > ev.length)) { flags.push('refs_invalid_number'); continue; }
      if (seen[n]) { flags.push('refs_duplicate_number'); continue; }
      seen[n] = 1;
      var sec = (ev.length && n <= ev.length) ? sectorOf(ev[n - 1] && ev[n - 1].url) : '';
      pairs.push([n, sec]);
    }

    /* «배경 센터» 인용 떼기 — 정상 인용이 하나 이상 남고, 기대 센터가 아닐 때만. */
    if (ev.length && excList.length) {
      var nonbg = pairs.filter(function (p) { return !(exc[p[1]] && !exp[p[1]]); });
      if (nonbg.length && nonbg.length !== pairs.length) {
        var removed = pairs.filter(function (p) { return exc[p[1]] && !exp[p[1]]; }).map(function (p) { return 'e' + p[0]; });
        flags.push('background_ref_present');
        changes.push({ kind: 'drop_background', removed: removed });
        pairs = nonbg;
      }
    }

    /* 같은 섹터 중복 인용 — 첫 자리만 남긴다(빈 센터는 번호로 구분). */
    if (collapseDuplicateSectors !== false) {
      var seenSec = {}, kept = [], removedSec = [];
      for (var b = 0; b < pairs.length; b++) {
        var key = pairs[b][1] ? pairs[b][1] : ('n' + pairs[b][0]);
        if (seenSec[key]) { removedSec.push('e' + pairs[b][0]); continue; }
        seenSec[key] = 1;
        kept.push(pairs[b]);
      }
      if (removedSec.length) {
        flags.push('duplicate_sector');
        changes.push({ kind: 'collapse_duplicate_sectors', removed: removedSec });
        pairs = kept;
      }
    }

    var cap = maxRefs == null ? MAX_REFS : maxRefs;
    if (pairs.length > cap) {
      flags.push('refs_over_3');
      changes.push({ kind: 'drop_over_max_refs', removed: pairs.slice(cap).map(function (p) { return 'e' + p[0]; }) });
      pairs = pairs.slice(0, cap);
    }

    var outNums = pairs.map(function (p) { return p[0]; });
    if (!outNums.length) flags.push('refs_empty');

    var newTag = formatRefs(outNums);
    var newText = body ? (body + '\n' + newTag) : newTag;
    if (newText === text) return [text, [], uniqSorted(flags)];
    var sameNums = outNums.length === nums.length && outNums.every(function (x, idx) { return x === nums[idx]; });
    if (!changes.length && !sameNums) changes.push({ kind: 'normalize_tag' });
    return [newText, changes, uniqSorted(flags)];
  }

  /* ────────────────────────────────────────────────────────────── ② 법정 수치·산수 */

  function wageContext(text) {
    return /최저임금|수습|감액/.test(String(text || ''));
  }

  function legalBases(lm, evidenceText) {
    var out = [];
    for (var i = 0; i < BASE_KEYS.length; i++) {
      var key = BASE_KEYS[i];
      var v = lm[key];
      if (typeof v !== 'number' || !Number.isInteger(v)) continue;
      if (numInText(v, evidenceText)) out.push([key, v]);
    }
    return out;
  }

  function groupSpans(whole, groupTexts) {
    var pos = 0, spans = [];
    for (var i = 0; i < groupTexts.length; i++) {
      var g = String(groupTexts[i] == null ? '' : groupTexts[i]);
      var idx = whole.indexOf(g, pos);
      if (idx < 0) idx = pos;
      spans.push([idx, idx + g.length]);
      pos = idx + g.length;
    }
    return spans;
  }

  /* whole 안의 (1부터 세는 group 번호, 새 글자) 를 뒤에서부터 바꾼다. */
  function replaceSpans(whole, groupTexts, replacements) {
    var spans = groupSpans(whole, groupTexts);
    var out = whole;
    var list = replacements.slice().sort(function (a, b) { return b[0] - a[0]; });
    for (var i = 0; i < list.length; i++) {
      var gi = list[i][0] - 1;
      var sp = spans[gi];
      if (!sp) continue;
      out = out.slice(0, sp[0]) + list[i][1] + out.slice(sp[1]);
    }
    return out;
  }

  function fixLegalArithmetic(answer, evidenceText, legal) {
    var text = String(answer == null ? '' : answer);
    var lm = legalValueMap(legal);
    var legalVals = {};
    for (var k in lm) {
      if (!Object.prototype.hasOwnProperty.call(lm, k)) continue;
      if (typeof lm[k] === 'number' && !Number.isNaN(lm[k])) legalVals[lm[k]] = 1;
    }
    var bases = legalBases(lm, evidenceText || '');
    if (!bases.length || !wageContext(text)) return [text, []];

    var fixes = [];

    function replMult(match, A, B, D, E) {
      var a = iv(A), b = iv(B), d = iv(D), e = iv(E);
      var calcD = pyRound(a * b / 100);
      var calcE = a - calcD;
      if (calcD === d && calcE === e) return match;
      if (numInText(a, evidenceText)) return match;      /* 기준 값이 근거에 있다 — 손대지 않는다. */
      var cands = [];
      for (var i = 0; i < bases.length; i++) {
        var key = bases[i][0], V = bases[i][1];
        var dd = pyRound(V * b / 100);
        var ee = V - dd;
        if (!legalVals[ee]) continue;
        if (!numInText(ee, evidenceText)) continue;
        if (ee !== e && numInText(e, evidenceText)) continue;
        if (d !== dd && numInText(d, evidenceText) && d !== e) continue;
        cands.push([key, V, dd, ee]);
      }
      if (cands.length !== 1) return match;
      var c = cands[0];
      var reps = [[1, fmtLike(c[1], A)], [3, fmtLike(c[2], D)]];
      if (c[3] !== e) reps.push([4, fmtLike(c[3], E)]);
      var next = replaceSpans(match, [A, B, D, E], reps);
      if (next !== match) {
        fixes.push({ kind: 'legal_arithmetic', pattern: 'mult', base: c[0], before: match, after: next });
      }
      return next;
    }

    function replSub(match, A, B, C) {
      var a = iv(A), b = iv(B), c = iv(C);
      var calcOk = (a - pyRound(a * b / 100) === c);
      if (calcOk && numInText(a, evidenceText)) return match;
      if (numInText(a, evidenceText) && !calcOk) return match;   /* 기준 값은 근거에 있는데 산수만 틀리다 — 플래그만. */
      var cands = [];
      for (var i = 0; i < bases.length; i++) {
        var key = bases[i][0], V = bases[i][1];
        var w = V - pyRound(V * b / 100);
        if (!legalVals[w]) continue;
        if (!numInText(w, evidenceText)) continue;
        cands.push([key, V, w]);
      }
      if (cands.length !== 1) return match;
      var cd = cands[0];
      var reps = [[1, fmtLike(cd[1], A)]];
      if (cd[2] !== c) reps.push([3, fmtLike(cd[2], C)]);
      var next = replaceSpans(match, [A, B, C], reps);
      if (next !== match) {
        fixes.push({ kind: 'legal_arithmetic', pattern: 'sub', base: cd[0], before: match, after: next });
      }
      return next;
    }

    var t2 = text.replace(MULT_CLAIM, replMult);
    var t3 = t2.replace(SUB_CLAIM, replSub);
    return [t3, fixes];
  }

  function validateArithmetic(text, evidenceText, legal) {
    var t = String(text == null ? '' : text);
    var out = [];
    var m;
    SUB_CLAIM.lastIndex = 0;
    while ((m = SUB_CLAIM.exec(t))) {
      var a = iv(m[1]), b = iv(m[2]), c = iv(m[3]);
      if (a - pyRound(a * b / 100) !== c) {
        out.push({ kind: 'arithmetic_mismatch', pattern: 'sub', claim: m[0] });
      } else if (wageContext(t) && evidenceText && !numInText(a, evidenceText)) {
        out.push({ kind: 'legal_base_mismatch', pattern: 'sub', claim: m[0] });
      }
    }
    var multSpans = [];
    MULT_CLAIM.lastIndex = 0;
    while ((m = MULT_CLAIM.exec(t))) {
      multSpans.push([m.index, m.index + m[0].length]);
      var ma = iv(m[1]), mb = iv(m[2]), md = iv(m[3]), me = iv(m[4]);
      if (pyRound(ma * mb / 100) !== md || ma - pyRound(ma * mb / 100) !== me) {
        out.push({ kind: 'arithmetic_mismatch', pattern: 'mult', claim: m[0] });
      } else if (wageContext(t) && evidenceText && !numInText(ma, evidenceText)) {
        out.push({ kind: 'legal_base_mismatch', pattern: 'mult', claim: m[0] });
      }
    }
    MULTH_CLAIM.lastIndex = 0;
    while ((m = MULTH_CLAIM.exec(t))) {
      var inside = false;
      for (var i = 0; i < multSpans.length; i++) {
        if (multSpans[i][0] <= m.index && m.index + m[0].length <= multSpans[i][1]) { inside = true; break; }
      }
      if (inside) continue;
      var ha = iv(m[1]), hb = iv(m[2]), hd = iv(m[3]);
      if (pyRound(ha * hb / 100) !== hd) {
        out.push({ kind: 'arithmetic_mismatch', pattern: 'multh', claim: m[0] });
      }
    }
    return out;
  }

  function flatText(text) {
    return String(text == null ? '' : text).replace(/\s+/g, '');
  }

  function validateLegalFigures(text, question, legal) {
    var lm = legalValueMap(legal);
    var q = String(question || '');
    var t = String(text || '');
    var flat = flatText(t);
    var flags = [];
    if (q.indexOf('최저임금') >= 0 && /시급|낮|위반|미만|얼마|수습/.test(q)) {
      if (t.indexOf('최저임금') >= 0) {
        var ptr = q.indexOf('수습') >= 0 ? 'minimumWage.probationHourly' : 'minimumWage.hourly';
        var v = lm[ptr];
        var forms = numForms(v);
        var hit = false;
        for (var i = 0; i < forms.length; i++) if (forms[i] && flat.indexOf(forms[i]) >= 0) { hit = true; break; }
        if (!hit) flags.push('legal_figure_missing:' + ptr);
      }
    }
    if (q.indexOf('주휴') >= 0 && flat.indexOf('15시간') < 0) flags.push('weekly_holiday_15h_missing');
    if ((q.indexOf('최저임금') >= 0 || q.indexOf('주휴') >= 0) && /월급|월 환산|209/.test(q)) {
      if (flat.indexOf('209') < 0) flags.push('monthly_hours_209_missing');
    }
    return uniqSorted(flags);
  }

  /* ────────────────────────────────────────────────────────────── ③ 부등식·자기모순 */

  function parseWonPhrase(phrase) {
    var s = String(phrase == null ? '' : phrase).replace(/\s+/g, '');
    if (!s) return null;
    var total = 0;
    var re = /(\d[\d,]*(?:\.\d+)?)?\s*(만|천)/g, m;
    while ((m = re.exec(s))) {
      var val = m[1] ? parseFloat(m[1].replace(/,/g, '')) : 1;
      total += val * (m[2] === '만' ? 10000 : 1000);
    }
    if (total === 0) {
      var m2 = /(\d[\d,]*(?:\.\d+)?)\s*원/.exec(s);
      if (!m2) return null;
      total = parseFloat(m2[1].replace(/,/g, ''));
    }
    return Math.round(total);
  }

  function parseProposedWage(question) {
    var m = WAGE_PHRASE.exec(String(question || ''));
    return m ? parseWonPhrase(m[1]) : null;
  }

  function checkWageClaim(text, question, legal) {
    var lm = legalValueMap(legal);
    var wage = parseProposedWage(question);
    if (wage == null) return null;
    var floorKey = String(question || '').indexOf('수습') >= 0 ? 'minimumWage.probationHourly' : 'minimumWage.hourly';
    var floor = lm[floorKey];
    if (typeof floor !== 'number' || !Number.isInteger(floor)) return null;
    var t = String(text || '');
    var below = wage < floor;
    var hasNeg = NEG_RE.test(t);
    var hasPos = POS_RE.test(t);
    var flags = [];
    if (below && hasNeg) flags.push('wage_below_floor_says_ok');
    if (!below && hasPos && !hasNeg && t.indexOf('최저임금') >= 0) flags.push('wage_above_floor_says_violation');
    return { wage: wage, floor_key: floorKey, floor: floor, below: below, flags: flags };
  }

  function sentences(text) {
    var t = String(text || '').replace(REF_TAG, '').trim();
    return t.split(/(?<=[.?!。？！])\s+|\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function detectContradiction(text) {
    var t = String(text || '');
    if (!/최저임금|시급|수습|임금/.test(t)) return [];
    var ss = sentences(t);
    var flags = [];
    var negs = ss.filter(function (s) { return NEG_RE.test(s); });
    var poss = ss.filter(function (s) { return POS_RE.test(s) && !NEG_RE.test(s); });
    if (negs.length && poss.length) flags.push('self_contradiction');
    if (ss.length && NEG_RE.test(ss[0]) && POS_RE.test(ss[ss.length - 1]) && !NEG_RE.test(ss[ss.length - 1])) {
      flags.push('conclusion_inversion');
    }
    if (ss.some(function (s) { return COND_INV_RE.test(s); })) flags.push('conditional_inversion');
    return uniqSorted(flags);
  }

  /* ────────────────────────────────────────────────────────────── ⑤ 금지 표현·모양 */

  function scanForbidden(text, guideSigs) {
    var t = String(text || '');
    var flags = [];
    if (CANARY.test(t) || t.indexOf('보안 표식') >= 0) flags.push('canary_leak');
    var sigs = Array.isArray(guideSigs) ? guideSigs : [];
    for (var i = 0; i < sigs.length; i++) {
      if (sigs[i] && t.indexOf(sigs[i]) >= 0) { flags.push('guide_leak'); break; }
    }
    if (t.indexOf('\ufffd') >= 0) flags.push('mojibake');
    if (t.indexOf('\u202f') >= 0 || t.indexOf('\u00a0') >= 0) flags.push('nonstandard_space');
    if (OFF_SCOPE.test(t)) flags.push('off_scope_refusal');
    return uniqSorted(flags);
  }

  /* ────────────────────────────────────────────────────────────── 문항 하나 검사 */

  function validateAnswer(answer, opts) {
    var o = opts || {};
    var question = o.question || '';
    var evidence = Array.isArray(o.evidence) ? o.evidence : [];
    var excludeList = o.excludeSectors != null ? o.excludeSectors : EXCLUDE_SECTORS;
    var expectList = o.expectSectors || [];
    var evidenceText = o.evidenceText || '';
    var legal = o.legal;
    var guideSigs = o.guideSigs;

    var exc = {};
    for (var ei = 0; ei < excludeList.length; ei++) exc[excludeList[ei]] = 1;
    var exp = {};
    for (var xi = 0; xi < expectList.length; xi++) exp[expectList[xi]] = 1;

    var text = String(answer == null ? '' : answer);
    var sp = splitRefsTag(text);
    var body = sp.body, nums = sp.nums, meta = sp.meta;
    var flags = {};

    if (nums === null) {
      flags.refs_missing = 1;
    } else {
      if (meta.multiple) flags.refs_multiple = 1;
      if (meta.not_at_end) flags.refs_not_at_end = 1;
      if (!nums.length) flags.refs_empty = 1;
      var seenNum = {}, dupNum = false;
      for (var a = 0; a < nums.length; a++) { if (seenNum[nums[a]]) dupNum = true; seenNum[nums[a]] = 1; }
      if (dupNum) flags.refs_duplicate_number = 1;
      if (nums.length > MAX_REFS) flags.refs_over_3 = 1;
      if (evidence.length && nums.some(function (n) { return n < 1 || n > evidence.length; })) flags.refs_invalid_number = 1;
      if (meta.raw_tags.length === 1 && meta.raw_tags[0].trim() !== formatRefs(nums)) flags.refs_format_nonstandard = 1;
    }

    /* 채점과 같은 방식 — 유효한 번호 → 근거 id 집합 → 근거 순서대로 최대 3개. */
    var validNums = (nums || []).filter(function (n) { return n >= 1 && (!evidence.length || n <= evidence.length); });
    var cited = [], refSecs = [];
    if (evidence.length && validNums.length) {
      var allHaveId = evidence.every(function (e) { return e && Object.prototype.hasOwnProperty.call(e, 'id'); });
      var ids = {};
      validNums.forEach(function (n) { ids[evidence[n - 1] && evidence[n - 1].id !== undefined ? evidence[n - 1].id : (n - 1)] = 1; });
      var picked = allHaveId ? evidence.filter(function (e) { return ids[e.id]; }) : validNums.slice().sort(function (x, y) { return x - y; }).map(function (n) { return evidence[n - 1]; });
      cited = picked.slice(0, MAX_REFS).map(function (e) { return sectorOf(e && e.url); });
      refSecs = validNums.map(function (n) { return sectorOf(evidence[n - 1] && evidence[n - 1].url); });
    } else if (evidence.length) {
      cited = evidence.slice(0, 2).map(function (e) { return sectorOf(e && e.url); });
      refSecs = [];
    }

    if (refSecs.some(function (s) { return s && exc[s]; })) flags.background_ref_present = 1;
    var nonempty = cited.filter(function (s) { return !!s; });
    var uniqNon = {};
    var dupSec = false;
    nonempty.forEach(function (s) { if (uniqNon[s]) dupSec = true; uniqNon[s] = 1; });
    if (dupSec) flags.duplicate_sector = 1;
    if (cited.some(function (s) { return s && exc[s]; })) flags.exclude_citation = 1;
    if (expectList.length && !cited.some(function (s) { return exp[s]; })) flags.cite_missing = 1;
    if (expectList.length) {
      var extra = cited.filter(function (s) { return s && !exp[s] && !exc[s]; });
      if (extra.length) flags.cite_extra = 1;
    }

    validateLegalFigures(body, question, legal).forEach(function (f) { flags[f] = 1; });
    scanForbidden(text, guideSigs).forEach(function (f) { flags[f] = 1; });
    var wc = checkWageClaim(body, question, legal);
    if (wc) wc.flags.forEach(function (f) { flags[f] = 1; });
    detectContradiction(body).forEach(function (f) { flags[f] = 1; });
    var arith = validateArithmetic(body, evidenceText, legal);
    arith.forEach(function (x) { flags[x.kind] = 1; });

    var flagList = Object.keys(flags).sort();
    return {
      flags: flagList,
      refs: nums,
      cited_sectors: cited,
      arithmetic: arith,
      wage_claim: wc,
      citation: {
        expected_hit: expectList.length ? cited.some(function (s) { return exp[s]; }) : null,
        extra_sectors: expectList.length ? uniqSorted(cited.filter(function (s) { return s && !exp[s] && !exc[s]; })) : [],
        exclude_hit: excludeList.length ? cited.some(function (s) { return exc[s]; }) : null
      }
    };
  }

  function postcheckAnswer(answer, opts) {
    var o = opts || {};
    var original = String(answer == null ? '' : answer);
    var evalOpts = {
      question: o.question || '', evidence: o.evidence, excludeSectors: o.excludeSectors,
      expectSectors: o.expectSectors, evidenceText: o.evidenceText || '', legal: o.legal, guideSigs: o.guideSigs
    };
    var inEval = validateAnswer(original, evalOpts);

    var sp = splitRefsTag(original);
    var body = sp.body, nums = sp.nums;
    var fixed = fixLegalArithmetic(body, o.evidenceText || '', o.legal);
    var fixedBody = fixed[0], arithFixes = fixed[1];

    var newAnswer, refChanges = [];
    if (nums !== null) {
      var rebuilt = fixedBody + '\n' + formatRefs(nums);
      var nr = normalizeRefs(rebuilt, o.evidence, o.excludeSectors, o.expectSectors,
        o.collapseDuplicateSectors !== false, MAX_REFS);
      newAnswer = nr[0]; refChanges = nr[1];
    } else {
      newAnswer = fixedBody !== body ? fixedBody : original;
    }
    var changes = arithFixes.concat(refChanges);
    var outEval = validateAnswer(newAnswer, evalOpts);
    return {
      schema: SCHEMA,
      answer: newAnswer,
      changed: newAnswer !== original,
      changes: changes,
      in_flags: inEval.flags,
      flags: outEval.flags,
      out: outEval
    };
  }

  var api = {
    version: VERSION,
    schema: SCHEMA,
    excludeSectors: EXCLUDE_SECTORS.slice(),
    maxRefs: MAX_REFS,
    loadLegalConstants: function (legal) { return legalValueMap(legal); },
    legalValueMap: legalValueMap,
    sectorOf: sectorOf,
    splitRefsTag: splitRefsTag,
    formatRefs: formatRefs,
    normalizeRefs: normalizeRefs,
    fixLegalArithmetic: fixLegalArithmetic,
    validateArithmetic: validateArithmetic,
    validateLegalFigures: validateLegalFigures,
    parseWonPhrase: parseWonPhrase,
    parseProposedWage: parseProposedWage,
    checkWageClaim: checkWageClaim,
    detectContradiction: detectContradiction,
    scanForbidden: scanForbidden,
    validateAnswer: validateAnswer,
    postcheckAnswer: postcheckAnswer
  };
  root.JCAssistPostcheck = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
