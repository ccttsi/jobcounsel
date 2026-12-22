/* 자료실 비서 — 결정론적 계산 툴 (assistant/calc-tools.js)

   앞단 라우터(assistant/router.js)가 「실업급여 얼마예요」 같은 정형 계산 질문을 골라내면,
   이 파일이 법정 산식으로 **LLM 없이** 답을 낸다. 같은 질문에는 언제나 같은 숫자가 나와야 하고,
   그 숫자는 data/legal-constants.json(금액·요율)·data/calc-tables.json(표·상수)과 한 치도 어긋나면 안 된다.
   간이세액표는 pay-calc/data/taxtable.js, 훈련장려금 단가는 kdt-calc/data/rules-2026.json — 이미 계산기가 쓰는 정본을
   ops/scripts/build_calc_data.py 가 그대로 읽어 사본(calc-data.js)에 싣는다.

   한 파일을 세 곳이 함께 쓴다(guard.js·scope.js 와 같은 방식).
     · 브라우저  지금은 불러오지 않는다. 화면에서도 계산을 쓰려면 calc-data.js 와 함께 불러 쓴다(서버와 같은 파일).
     · 서버      supabase/functions/assistant-proxy/calc-tools.js — 바이트까지 같은 사본, 실제 실행은 여기
     · 시험      ops/scripts/router_probe.mjs + assistant/test/router-cases.json

   지키는 것
     · 숫자를 이 파일에 적지 않는다 — 전부 calc-data.js(생성물)에서 읽는다.
     · 확실하지 않으면 «모른다»고 돌려준다(missing). 지어내서 채우지 않는다.
     · 산출 근거(공식·대입·조문·기준 기간)를 결과에 함께 담는다. 답만 던지지 않는다.
*/
(function (root) {
  'use strict';

  var VERSION = 'witw-assist-calc/1.1.0';

  function data() {
    var d = root.JCAssistCalcData;
    return d && d.values && d.tables && d.links ? d : null;
  }

  /* ── 숫자 도우미 ─────────────────────────────────────────────── */
  function num(v) {
    if (v == null || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function comma(n) {
    var s = String(Math.round(Number(n) || 0));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i && (s.length - i) % 3 === 0) out += ',';
      out += s.charAt(i);
    }
    return (neg ? '-' : '') + out;
  }
  function won(n) { return comma(n) + '원'; }
  function pct(v) {
    var x = Math.round(Number(v) * 100 * 1e4) / 1e4;
    return String(x) + '%';
  }
  /* 10원 미만 절사(국고금 관리법 제47조) — pay-calc 계산기와 같은 규칙. */
  function cut10(n) { return Math.floor(Math.round(Number(n) || 0) / 10) * 10; }
  function floor1(n) { return Math.floor(Number(n) || 0); }

  /* 값 읽기 — 없으면 null(지어내지 않는다). */
  function val(d, key) {
    var v = d.values[key];
    return typeof v === 'number' ? v : null;
  }
  function table(d, key) { return d.tables[key] || null; }
  function period(d, groupKey) {
    var g = d.groups[groupKey] || {};
    var a = g.applies || {};
    if (!a.from) return '';
    return String(a.from).slice(0, 7).replace('-', '. ') + ' ~ ' + String(a.to || '').slice(0, 7).replace('-', '. ');
  }
  function lawOf(d, groupKey) { return (d.groups[groupKey] || {}).law || ''; }
  function linkOf(d, key) {
    var l = d.links[key] || null;
    return l ? { url: l.url, title: l.title } : null;
  }

  /* 결과 뼈대 — 모든 툴이 같은 모양을 돌려준다. */
  function blank(tool, label) {
    return {
      ok: false, tool: tool, label: label, lead: '', values: {}, rows: [],
      notes: [], missing: [], assumptions: [], laws: [], link: null, years: null
    };
  }

  function finish(r) { r.ok = r.missing.length === 0; return r; }

  /* ── ① 최저임금 ──────────────────────────────────────────────── */
  function minimumWage(p) {
    var d = data();
    var r = blank('minimum-wage', '최저임금');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var mw = val(d, 'minimumWage.hourly');
    var daily8 = val(d, 'minimumWage.daily8h');
    var monthlyStd = val(d, 'minimumWage.monthly');
    var monthHours = val(d, 'minimumWage.monthlyHours');
    var probation = val(d, 'minimumWage.probationHourly');
    if (mw == null || monthHours == null) { r.missing.push('최저임금 값'); return finish(r); }

    r.laws.push({ law: lawOf(d, 'minimumWage'), period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'minimumWage');
    r.values = {
      hourly: mw, daily8h: daily8, monthly: monthlyStd, monthlyHours: monthHours, probationHourly: probation
    };
    r.rows = [
      { k: '시급', v: won(mw) },
      { k: '1일 8시간 일급', v: won(daily8) },
      { k: '월 환산(주 40시간·' + monthHours + '시간)', v: won(monthlyStd) },
      { k: '수습 시급(1년 이상 계약·시작 3개월 이내 10% 감액)', v: won(probation) }
    ];
    r.lead = d.baseYear + '년 최저임금 시급은 ' + won(mw) + '이고, 1일 8시간 일급은 ' + won(daily8) +
      ', 주 40시간·월 ' + monthHours + '시간 기준 월 환산은 ' + won(monthlyStd) + '입니다.';

    /* 사용자가 적은 시급·월급이 최저임금에 닿는지 — 이때만 판정을 붙인다.
       최저임금 값 자체를 묻는 질문(「최저임금 시급은 10,320원?」)은 판정하지 않는다. */
    if (num(p.hourly) != null && Math.abs(num(p.hourly) - mw) >= 0.5) {
      var h = num(p.hourly);
      var need = mw;
      var gap = h - need;
      r.values.givenHourly = h;
      r.values.shortfall = gap < 0 ? -gap : 0;
      if (gap < -0.5) {
        r.lead = '시급 ' + won(h) + '은 ' + d.baseYear + '년 최저임금 ' + won(mw) + '보다 ' + won(-gap) + ' 낮습니다 — 최저임금법 위반입니다.';
        r.notes.push('시간당 ' + won(-gap) + '씩 모자랍니다(월 ' + monthHours + '시간이면 ' + won(-gap * monthHours) + ').');
      } else {
        r.lead = '시급 ' + won(h) + '은 ' + d.baseYear + '년 최저임금 ' + won(mw) + ' 이상입니다(시간당 ' + won(gap) + ' 높음).';
      }
      r.assumptions.push('비교한 시급은 세전 기준으로 보았습니다.');
    } else if (num(p.monthly) != null) {
      var m = num(p.monthly);
      var hourly = m / monthHours;
      r.values.givenMonthly = m;
      r.values.hourlyEquivalent = Math.floor(hourly);
      if (hourly + 0.5 < mw) {
        r.lead = '세전 월급 ' + won(m) + '은 시급으로 환산하면 ' + won(Math.floor(hourly)) + '이라 ' + d.baseYear +
          '년 최저임금 ' + won(mw) + '보다 낮습니다 — 주 40시간·주휴 포함 ' + monthHours + '시간 기준입니다.';
      } else {
        r.lead = '세전 월급 ' + won(m) + '은 시급으로 환산하면 ' + won(Math.floor(hourly)) + '으로 ' + d.baseYear +
          '년 최저임금 ' + won(mw) + ' 이상입니다(주 40시간·주휴 포함 ' + monthHours + '시간 기준).';
      }
      r.notes.push('주 40시간 미만이면 월 소정근로시간이 달라져 시급 환산값도 달라집니다 — 근무시간을 알려 주시면 그 기준으로 다시 셉니다.');
    }
    r.notes.push('수습 감액은 1년 이상 계약하고 수습 시작 3개월 이내일 때만 됩니다(최저임금법 시행령 제3조).');
    return finish(r);
  }

  /* ── ② 주휴수당 ──────────────────────────────────────────────── */
  function weeklyHoliday(p) {
    var d = data();
    var r = blank('weekly-holiday', '주휴수당');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'weeklyHoliday');
    var mw = val(d, 'minimumWage.hourly');
    if (!t) { r.missing.push('주휴 표'); return finish(r); }
    var weekly = num(p.weeklyHours);
    var hourly = num(p.hourly);
    r.laws.push({ law: t.law, period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'weeklyHoliday');
    /* «주 몇 시간 이상 일하면 받나요?» — 금액이 아니라 받을 수 있는 기준·요건만 묻는 질문은
       시급·근무시간이 없어도 표의 기준값으로 바로 답한다(2026-12-22). 숫자는 전부 t 에서 읽는다. */
    if (p.weeklyRuleAsk === true && hourly == null && weekly == null && num(p.monthly) == null) {
      var minH = t.minWeeklyHours, full = t.fullWeeklyHours, holAt = t.holidayHoursAt40;
      r.values = { minWeeklyHours: minH, fullWeeklyHours: full, holidayHoursAt40: holAt };
      r.rows = [
        { k: '최소 주 소정근로시간', v: '4주를 평균한 주 ' + minH + '시간 이상' },
        { k: '조건', v: '1주 동안의 소정근로일 개근' },
        { k: '주휴 시간', v: '주 ' + full + '시간 이상은 ' + holAt + '시간 · ' + full + '시간 미만은 (주 소정근로시간 ÷ ' + full + ') × ' + holAt + '시간' }
      ];
      r.lead = '주휴수당은 4주를 평균한 1주 소정근로시간이 ' + minH + '시간 이상이고 1주 동안의 소정근로일을 개근하면 받습니다. ' +
        minH + '시간 미만이면 유급휴일이 적용되지 않아 주휴수당이 없습니다.';
      if (t.note) r.notes.push(t.note);
      return finish(r);
    }
    if (hourly == null && num(p.monthly) != null && weekly != null) {
      var monthHours = (weekly + (weekly >= t.fullWeeklyHours ? t.holidayHoursAt40 : weekly / t.fullWeeklyHours * t.holidayHoursAt40)) * t.weeksPerMonth;
      hourly = num(p.monthly) / monthHours;
      r.assumptions.push('월급을 주 ' + weekly + '시간·주휴 포함 월 ' + Math.round(monthHours) + '시간으로 나눠 시급을 구했습니다.');
    }
    if (hourly == null) r.missing.push('시급(또는 월급)');
    if (weekly == null) r.missing.push('1주 소정근로시간');
    if (r.missing.length) { if (t.note) r.notes.push(t.note); return finish(r); }

    var holHours = weekly >= t.fullWeeklyHours ? t.holidayHoursAt40
      : (weekly >= t.minWeeklyHours ? weekly / t.fullWeeklyHours * t.holidayHoursAt40 : 0);
    var holWeek = floor1(holHours * hourly);
    var holMonth = Math.round(holWeek * t.weeksPerMonth);
    r.values = { hourly: hourly, weeklyHours: weekly, holidayHours: Math.round(holHours * 100) / 100, weekly: holWeek, monthly: holMonth };
    if (weekly < t.minWeeklyHours) {
      r.lead = '1주 소정근로시간이 ' + weekly + '시간이면 주 ' + t.minWeeklyHours + '시간 미만이라 주휴수당이 없습니다.';
      r.rows = [{ k: '주 소정근로시간', v: weekly + '시간' }, { k: '주휴수당', v: won(0) }];
    } else {
      r.lead = '시급 ' + won(hourly) + '·주 ' + weekly + '시간이면 주휴수당은 주 ' + won(holWeek) +
        ', 한 달(평균 ' + t.weeksPerMonth + '주)로는 약 ' + won(holMonth) + '입니다.';
      r.rows = [
        { k: '주휴 시간', v: (Math.round(holHours * 100) / 100) + '시간(주 ' + weekly + '시간 ÷ ' + t.fullWeeklyHours + ' × ' + t.holidayHoursAt40 + '시간)' },
        { k: '주휴수당(1주)', v: won(holWeek) },
        { k: '주휴수당(월 평균)', v: won(holMonth) }
      ];
      r.notes.push('주휴수당은 1주 소정근로일을 개근해야 생기고, 결근한 주에는 나오지 않습니다.');
    }
    if (mw != null && hourly < mw - 0.5) r.notes.push('적어 주신 시급 ' + won(hourly) + '은 ' + d.baseYear + '년 최저임금 ' + won(mw) + '보다 낮습니다.');
    return finish(r);
  }

  /* ── ③ 구직급여(실업급여) ────────────────────────────────────── */
  function unemploymentBenefit(p) {
    var d = data();
    var r = blank('unemployment-benefit', '구직급여');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var mw = val(d, 'minimumWage.hourly');
    var baseCap = val(d, 'jobSeeking.baseDailyCap');
    var dailyCap = val(d, 'jobSeeking.dailyCap');
    var rate = val(d, 'jobSeeking.rate');
    var floorRate = val(d, 'jobSeeking.floorRate');
    var floor8 = val(d, 'jobSeeking.floorDaily8h');
    var csv = table(d, 'common');
    if (mw == null || dailyCap == null || rate == null || floorRate == null || !csv) {
      r.missing.push('구직급여 값');
      return finish(r);
    }
    var h = num(p.dailyHours) != null ? num(p.dailyHours) : csv.dailyHoursDefault;
    var quarterDays = num(p.quarterDays) != null ? num(p.quarterDays) : csv.quarterDaysDefault;
    var monthly = num(p.monthly);
    var quarterTotal = num(p.quarterTotal);
    var avgManual = num(p.avgDaily);

    var avg = avgManual;
    if (avg == null && quarterTotal != null) avg = quarterTotal / quarterDays;
    if (avg == null && monthly != null) avg = monthly * 3 / quarterDays;
    if (avg == null) {
      r.missing.push('이직 전 3개월 월평균 급여(또는 3개월 임금총액)');
      r.laws.push({ law: lawOf(d, 'jobSeeking'), period: period(d, 'jobSeeking') });
      r.link = linkOf(d, 'jobSeeking');
      return finish(r);
    }

    var lowest = mw * h;
    var floored = avg < lowest;
    var base = Math.max(avg, lowest);
    var capped = base > baseCap;
    if (capped) base = baseCap;
    var useRate = floored ? floorRate : rate;
    var daily = floor1(base * useRate);
    var floorDay = floor1(mw * h * floorRate);
    var byFloor = daily < floorDay;
    if (byFloor) daily = floorDay;
    var byCap = daily > dailyCap;
    if (byCap) daily = dailyCap;

    r.values = {
      avgDaily: Math.round(avg), lowestDaily: lowest, baseDaily: base, rate: useRate,
      daily: daily, dailyCap: dailyCap, floorDaily: floorDay
    };
    r.laws.push({ law: lawOf(d, 'jobSeeking'), period: period(d, 'jobSeeking') });
    r.link = linkOf(d, 'jobSeeking');
    r.rows = [
      { k: '1일 평균임금', v: won(Math.round(avg)) + (monthly != null && avgManual == null && quarterTotal == null ? ' (월평균×3÷' + quarterDays + '일)' : '') },
      { k: '최저기초일액(' + d.baseYear + '년 최저임금×' + h + '시간)', v: won(lowest) },
      { k: '적용 기초일액', v: won(base) + (capped ? ' (기초일액 상한 ' + won(baseCap) + ' 적용)' : (floored ? ' (최저기초일액 적용)' : '')) },
      { k: '지급률', v: pct(useRate) },
      { k: '1일 구직급여액', v: won(daily) }
    ];
    if (byCap) r.notes.push('1일액 상한 ' + won(dailyCap) + '을 넘어 상한액으로 셈했습니다.');
    if (byFloor) r.notes.push('하한액 ' + won(floorDay) + '이 더 커서 하한액으로 셈했습니다.');

    /* 소정급여일수 — 나이와 피보험기간이 있을 때만. */
    var tableDays = table(d, 'jobSeekingDays');
    var age = num(p.age);
    var over50 = p.ageGroup === 'over50' || (age != null && age >= 50) || p.disabled === true;
    var insYears = num(p.insuredYears) != null ? num(p.insuredYears) : num(p.years);
    if (tableDays && (age != null || p.ageGroup || p.disabled === true) && insYears != null) {
      var idx = 0;
      for (var i = 0; i < tableDays.bands.length; i++) {
        var b = tableDays.bands[i];
        if (insYears >= b.minYears && (b.maxYears == null || insYears < b.maxYears)) idx = i;
      }
      var ageIdx = over50 ? 1 : 0;
      var days = tableDays.days[ageIdx][idx];
      r.values.payDays = days;
      r.values.total = daily * days;
      r.years = insYears;
      r.rows.push({ k: '피보험기간', v: insYears + '년 (' + tableDays.bands[idx].label + ')' });
      r.rows.push({ k: '소정급여일수', v: days + '일 (' + tableDays.ages[ageIdx].label + ')' });
      r.rows.push({ k: '예상 총 수령액', v: won(daily * days) + ' (1일액×' + days + '일)' });
      r.lead = '1일 구직급여는 ' + won(daily) + '이고, 피보험기간 ' + insYears + '년·' + tableDays.ages[ageIdx].label +
        ' 기준 소정급여일수는 ' + days + '일이라 모두 받으면 ' + won(daily * days) + '입니다.';
      r.laws.push({ law: tableDays.law, period: period(d, 'baseYear') });
    } else {
      r.lead = '1일 구직급여는 ' + won(daily) + '입니다.';
      r.notes.push('소정급여일수(총 수령액)는 이직일 현재 나이와 피보험기간이 있어야 나옵니다 — 예: 50세 미만·3년 근무.');
    }
    r.notes.push('실제 수급은 이직 전 18개월 중 피보험단위기간 180일 이상, 비자발적 이직 같은 요건을 함께 봅니다.');
    return finish(r);
  }

  /* ── ④ 퇴직금 ────────────────────────────────────────────────── */
  function severance(p) {
    var d = data();
    var r = blank('severance', '퇴직금');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'severance');
    var csv = table(d, 'common');
    if (!t || !csv) { r.missing.push('퇴직금 표'); return finish(r); }
    var mw = val(d, 'minimumWage.hourly');

    var days = num(p.serviceDays);
    var years = num(p.years);
    if (days == null && num(p.months) != null && years == null) years = num(p.months) / 12;
    if (days == null && years != null) days = Math.round(years * 365);
    var monthly = num(p.monthly);
    var avgManual = num(p.avgDaily);
    r.laws.push({ law: t.law, period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'severance');
    /* «퇴직금 조건·요건»만 묻는 질문(금액·급여 없음)은 표의 기준값으로 바로 답한다(2026-12-22).
       「1년 차 80% 출근」은 연차유급휴가(근로기준법 제60조) 요건이고 퇴직금 지급 요건이 아니다 —
       근거 조각(first-year)이 두 제도를 한 줄에 적어 모델이 섞던 혼동을 표의 기준값으로 끊는다. */
    if (p.severanceRuleAsk === true && monthly == null && avgManual == null &&
        t.minServiceDays != null && t.minWeeklyHours != null) {
      var minDays = t.minServiceDays;
      var minWeek = t.minWeeklyHours;
      r.values = { minServiceDays: minDays, minWeeklyHours: minWeek, daysPerYear: t.daysPerYear };
      r.rows = [
        { k: '계속근로기간', v: comma(minDays) + '일(1년) 이상' },
        { k: '근로시간', v: '4주를 평균한 1주 소정근로시간 ' + minWeek + '시간 이상' },
        { k: '지급액', v: '1년에 ' + t.daysPerYear + '일분(1일 평균임금 × ' + t.daysPerYear + '일 × 재직일수 ÷ 365)' },
        { k: '연차 요건과 구분', v: t.annualLeaveAttendanceNote || '1년 차 80% 이상 출근 요건은 연차유급휴가 기준이며 퇴직금에는 적용되지 않습니다.' }
      ];
      r.lead = '퇴직금은 계속근로기간이 ' + comma(minDays) + '일(1년) 이상이고 4주를 평균한 1주 소정근로시간이 ' + minWeek +
        '시간 이상이면 받습니다. ' + (t.annualLeaveAttendanceNote || '1년 차 80% 이상 출근 요건은 연차유급휴가 기준이며 퇴직금에는 적용되지 않습니다.');
      r.notes.push('재직일수와 최근 3개월 월평균 급여를 알려 주시면 퇴직금(1년에 ' + t.daysPerYear + '일분)을 계산해 드립니다.');
      return finish(r);
    }
    if (days == null) r.missing.push('근속기간(입·퇴사일 또는 근속 연수)');
    if (monthly == null && avgManual == null) r.missing.push('월평균 급여(또는 1일 평균임금)');
    if (r.missing.length) { if (t.note) r.notes.push(t.note); return finish(r); }

    var avg = avgManual != null ? avgManual : monthly * 3 / csv.daysPerQuarter;
    var eligible = days >= t.minServiceDays;
    var pay = eligible ? floor1(avg * t.daysPerYear * days / 365) : 0;
    r.values = { serviceDays: days, avgDaily: Math.round(avg), eligible: eligible, severance: pay };
    r.rows = [
      { k: '재직일수', v: comma(days) + '일' },
      { k: '1일 평균임금', v: won(Math.round(avg)) + (avgManual != null ? '' : ' (월평균×3÷' + csv.daysPerQuarter + '일)') },
      { k: '퇴직금(1년에 30일분)', v: eligible ? won(pay) : '대상 아님' }
    ];
    if (!eligible) {
      r.lead = '계속근로가 ' + t.minServiceDays + '일(1년)에 못 미쳐 퇴직금 지급 대상이 아닙니다.';
      r.notes.push('1년 미만이어도 미사용 연차수당은 따로 정산받습니다.');
      if (t.annualLeaveAttendanceNote) r.notes.push(t.annualLeaveAttendanceNote);
    } else {
      r.lead = '재직 ' + comma(days) + '일·1일 평균임금 ' + won(Math.round(avg)) + '이면 퇴직금은 ' + won(pay) + '입니다.';
      r.notes.push('퇴직금 = 1일 평균임금 × 30일 × 재직일수 ÷ 365 — 상여·연차수당이 3개월 임금총액에 들어가는지에 따라 달라집니다.');
      if (t.annualLeaveAttendanceNote) r.notes.push(t.annualLeaveAttendanceNote);
    }
    if (years != null && num(p.serviceDays) == null && num(p.start) == null) {
      r.assumptions.push('근속 연수만 주셔서 365일×연수로 재직일수를 셈했습니다. 입사일·퇴사일을 주시면 일 단위로 다시 셉니다.');
    }
    if (mw != null) r.notes.push('주 15시간 미만 근로자는 퇴직금 대상이 아닙니다.');
    return finish(r);
  }

  /* ── ⑤ 연차수당 ──────────────────────────────────────────────── */
  function annualLeave(p) {
    var d = data();
    var r = blank('annual-leave', '미사용 연차수당');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'annualLeave');
    var mwHours = val(d, 'minimumWage.monthlyHours');
    if (!t || mwHours == null) { r.missing.push('연차 표'); return finish(r); }
    var years = num(p.years);
    var months = num(p.months);
    if (years == null && num(p.serviceDays) != null) years = num(p.serviceDays) / 365;
    if (years == null) r.missing.push('근속기간(연수 또는 개월)');
    var monthly = num(p.monthly);
    var hourly = num(p.hourly);
    var dailyOrdinary = num(p.avgDaily);
    if (dailyOrdinary == null) {
      if (monthly != null) dailyOrdinary = monthly / mwHours;
      else if (hourly != null) dailyOrdinary = hourly * 8;
    }
    if (dailyOrdinary == null) r.missing.push('월급(또는 시급·1일 통상임금)');
    r.laws.push({ law: t.law, period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'annual-leave');
    if (r.missing.length) return finish(r);

    var entitled;
    if (years < 1) {
      var mm = months != null ? months : Math.floor(years * 12);
      entitled = Math.min(t.firstYearMaxDays, Math.max(0, mm));
    } else {
      var y = Math.floor(years);
      entitled = t.baseDays + (y >= t.stepStartYears ? Math.floor((y - 1) / t.stepEveryYears) * t.stepDays : 0);
      if (entitled > t.maxDays) entitled = t.maxDays;
    }
    var unused = num(p.unusedDays) != null ? num(p.unusedDays) : entitled;
    var pay = floor1(dailyOrdinary * unused);
    r.values = { years: years, entitled: entitled, unusedDays: unused, dailyOrdinary: Math.round(dailyOrdinary), pay: pay };
    r.rows = [
      { k: '근속', v: (Math.round(years * 12) / 12) + '년' },
      { k: '연차 발생일수', v: entitled + '일 (' + (years < 1 ? '1개월 개근 1일' : '1년 15일부터 2년마다 1일 가산') + ')' },
      { k: '미사용 일수', v: unused + '일' },
      { k: '1일 통상임금', v: won(Math.round(dailyOrdinary)) + (num(p.avgDaily) != null ? '' : ' (월급÷' + mwHours + '시간)') },
      { k: '연차수당', v: won(pay) }
    ];
    r.lead = '근속 ' + (Math.round(years * 12) / 12) + '년이면 연차 ' + entitled + '일이 생깁니다. 1일 통상임금 ' +
      won(Math.round(dailyOrdinary)) + '에 미사용 ' + unused + '일을 곱하면 ' + won(pay) + '입니다.';
    if (num(p.unusedDays) == null) r.assumptions.push('미사용 일수를 따로 주지 않으셔서 발생한 연차를 모두 쓰지 않은 것으로 셈했습니다.');
    r.notes.push('1년 미만은 1개월 개근에 1일(최대 ' + t.firstYearMaxDays + '일), 1년 이상은 15일이며 3년 이상부터 2년마다 1일씩 늘어 최대 ' + t.maxDays + '일입니다.');
    return finish(r);
  }

  /* ── ⑥ 국민취업지원제도 Ⅰ유형 구직촉진수당 ──────────────────── */
  function kukchwiAllowance(p) {
    var d = data();
    var r = blank('kukchwi-allowance', '구직촉진수당');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'kukchwi');
    if (!t) { r.missing.push('구직촉진수당 표'); return finish(r); }
    var family = num(p.family) != null ? num(p.family) : 0;
    if (family < 0) family = 0;
    var familyCut = Math.min(family * t.familyPerMonth, t.familyMaxMonth);
    var perMonth = t.monthly + familyCut;
    var total = perMonth * t.months;
    var baseTotal = t.monthly * t.months;
    r.values = {
      monthly: t.monthly, family: family, familyCut: familyCut, perMonth: perMonth,
      months: t.months, total: total, baseTotal: baseTotal
    };
    r.rows = [
      { k: '기본 수당', v: won(t.monthly) + ' × ' + t.months + '개월' },
      { k: '가족수당', v: family ? won(familyCut) + ' (1명당 월 ' + won(t.familyPerMonth) + '·최대 월 ' + won(t.familyMaxMonth) + ')' : '없음' },
      { k: '월 지급액', v: won(perMonth) },
      { k: '6개월 합계', v: won(total) }
    ];
    r.lead = '국민취업지원제도 Ⅰ유형 구직촉진수당은 월 ' + won(t.monthly) + '×' + t.months + '개월로 ' + won(baseTotal) +
      (family ? '이고, 부양가족 ' + family + '명이면 가족수당 ' + won(familyCut) + '이 더해져 모두 ' + won(total) + '입니다.' : '입니다.');
    r.laws.push({ law: t.law, period: period(d, 'baseYear') });
    r.link = linkOf(d, 'kukchwi');
    r.notes.push('취업성공수당은 따로 6개월 근속 ' + won(t.success6Months) + '·12개월 근속 ' + won(t.success12Months) + '입니다(최대 150만원).');
    r.notes.push('Ⅰ유형은 소득·재산·취업경험 요건을 함께 봅니다. Ⅱ유형은 구직촉진수당 대신 참여수당이 나옵니다.');
    return finish(r);
  }

  /* ── 4대보험 근로자 부담 — four-insurance 와 net-pay 가 같은 산식을 쓴다 ── */
  function insuranceOf(d, monthly) {
    var pnRate = val(d, 'socialInsurance.pensionRateWorker');
    var pnMin = val(d, 'socialInsurance.pensionBaseMin');
    var pnMax = val(d, 'socialInsurance.pensionBaseMax');
    var hiTotalRate = val(d, 'socialInsurance.healthRateTotal');
    var hiMin = val(d, 'socialInsurance.healthPremiumMin');
    var hiMax = val(d, 'socialInsurance.healthPremiumMax');
    var ltRate = val(d, 'socialInsurance.ltcRateOnHealth');
    var eiRate = val(d, 'socialInsurance.employmentRateWorker');
    if ([pnRate, pnMin, pnMax, hiTotalRate, hiMin, hiMax, ltRate, eiRate].some(function (x) { return x == null; })) {
      return { ok: false };
    }
    var pnBase = Math.min(Math.max(monthly, pnMin), pnMax);
    var pn = cut10(pnBase * pnRate);
    var hiTotal = Math.min(Math.max(monthly * hiTotalRate, hiMin), hiMax);
    var hi = cut10(hiTotal / 2);
    var lt = cut10(hi * ltRate);
    var ei = cut10(monthly * eiRate);
    return { ok: true, pn: pn, hi: hi, lt: lt, ei: ei, sum: pn + hi + lt + ei, pnBase: pnBase, hiTotal: hiTotal };
  }

  /* ── ⑦ 4대보험 근로자 부담 ───────────────────────────────────── */
  function fourInsurance(p) {
    var d = data();
    var r = blank('four-insurance', '4대보험 근로자 부담');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var monthly = num(p.monthly);
    if (monthly == null) r.missing.push('세전 월급');
    r.laws.push({ law: lawOf(d, 'socialInsurance'), period: period(d, 'socialInsurance') });
    r.link = linkOf(d, 'socialInsurance');
    var ins = insuranceOf(d, monthly);
    if (!ins.ok) r.missing.push('4대보험 요율');
    if (r.missing.length) return finish(r);

    r.values = { monthly: monthly, pension: ins.pn, health: ins.hi, ltc: ins.lt, employment: ins.ei, sum: ins.sum, net: monthly - ins.sum };
    r.rows = [
      { k: '국민연금(4.75%)', v: '-' + won(ins.pn) },
      { k: '건강보험(3.595%)', v: '-' + won(ins.hi) },
      { k: '장기요양(건강보험료의 13.14%)', v: '-' + won(ins.lt) },
      { k: '고용보험(0.9%)', v: '-' + won(ins.ei) },
      { k: '근로자 부담 합계', v: '-' + won(ins.sum) },
      { k: '소득세를 빼기 전 금액', v: won(monthly - ins.sum) }
    ];
    r.lead = '세전 월급 ' + won(monthly) + '이면 근로자가 내는 4대보험은 한 달 ' + won(ins.sum) +
      '(국민연금 ' + won(ins.pn) + '·건강보험 ' + won(ins.hi) + '·장기요양 ' + won(ins.lt) + '·고용보험 ' + won(ins.ei) + ')입니다.';
    r.notes.push('소득세·지방소득세는 빼지 않았습니다 — 실수령액은 간이세액표까지 더해야 나오므로 계산기에서 확인하십시오.');
    return finish(r);
  }

  /* ── ⑧ 월급 실수령액 — 4대보험 + 간이세액표 소득세·지방소득세 ──────
     소득세는 「소득세법 시행령 별표 2」 근로소득 간이세액표의 칸을 그대로 찾는다(pay-calc 계산기와 같은 표).
     표에 없는 구간(770천원 미만·1,000만원 이상)은 값을 지어내지 않고 그 사실을 적는다. */
  function netPay(p) {
    var d = data();
    var r = blank('net-pay', '월급 실수령액');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'netPay');
    var tt = table(d, 'taxTable');
    var monthly = num(p.monthly);
    if (monthly == null) r.missing.push('세전 월급');
    if (!t || !tt || !tt.rows || !tt.rows.length) r.missing.push('간이세액표');
    r.laws.push({ law: t ? t.law : '소득세법 시행령 별표 2', period: period(d, 'baseYear') });
    r.laws.push({ law: lawOf(d, 'socialInsurance'), period: period(d, 'socialInsurance') });
    r.link = linkOf(d, 'netPay');
    if (!r.missing.length) {
      var ins = insuranceOf(d, monthly);
      if (!ins.ok) r.missing.push('4대보험 요율');
    }
    if (r.missing.length) return finish(r);

    /* 공제대상가족 수 — 본인 1명을 넣고, 부양가족(배우자·자녀 등)을 더한다. 최대 11명. */
    var dependents = num(p.dependents);
    if (dependents != null && dependents < 0) dependents = 0;
    var kids = num(p.children) != null ? Math.max(0, num(p.children)) : 0;
    var extra = dependents != null ? dependents : 0;
    if (kids > extra) extra = kids;
    var familyCount = Math.min(t.familyMax, 1 + extra);
    var childCount = Math.min(kids, t.familyMax);

    /* 소득세 — 표 범위 안에서만 찾는다. */
    var taxAmt = 0, taxFromTable = 0, childCut = 0, taxKnown = true, over = false, below = false;
    if (monthly < t.taxFreeBelow) {
      below = true;
    } else if (monthly >= t.tableOver) {
      over = true; taxKnown = false;
    } else {
      var rows = tt.rows;
      var k = Math.floor(monthly / 1000), lo = 0, hi = rows.length - 1, pos = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (rows[mid][0] <= k) { pos = mid; lo = mid + 1; } else { hi = mid - 1; }
      }
      if (pos < 0) { taxKnown = false; over = true; } else {
        taxFromTable = rows[pos][familyCount] || 0;
        childCut = childCount <= 0 ? 0
          : childCount === 1 ? t.childCut.one
            : childCount === 2 ? t.childCut.two
              : t.childCut.two + t.childCut.extra * (childCount - 2);
        taxAmt = cut10(Math.max(0, taxFromTable - childCut));
      }
    }
    var local = cut10(taxAmt * t.localRate);
    var deduct = ins.sum + taxAmt + local;
    var net = monthly - deduct;

    r.values = {
      monthly: monthly, pension: ins.pn, health: ins.hi, ltc: ins.lt, employment: ins.ei,
      insuranceSum: ins.sum, familyCount: familyCount, children: childCount,
      taxTable: taxFromTable, childCut: childCut, incomeTax: taxAmt, localTax: local,
      deduct: deduct, net: net, taxKnown: taxKnown
    };
    var taxCell = over ? '표 밖(월 1,000만원 이상)' : below ? '없음(월 770,000원 미만)' : '-' + won(taxAmt);
    var famText = familyCount + '명' + (childCount > 0 ? '·8~20세 자녀 ' + childCount + '명 공제' : '');
    r.rows = [
      { k: '국민연금(4.75%)', v: '-' + won(ins.pn) },
      { k: '건강보험(3.595%)', v: '-' + won(ins.hi) },
      { k: '장기요양(건강보험료의 13.14%)', v: '-' + won(ins.lt) },
      { k: '고용보험(0.9%)', v: '-' + won(ins.ei) },
      { k: '소득세(간이세액표·공제대상가족 ' + famText + ')', v: taxCell },
      { k: '지방소득세(소득세의 10%)', v: over ? '표 밖' : '-' + won(local) },
      { k: '공제 합계', v: '-' + won(deduct) },
      { k: '예상 실수령액', v: won(net) + (over ? ' (4대보험만 뺀 금액)' : '') }
    ];
    if (over) {
      r.lead = '월급여가 1,000만원을 넘어 간이세액표 범위 밖입니다 — 소득세는 빼지 않고, 세전 ' + won(monthly) +
        '에서 4대보험 ' + won(ins.sum) + '만 빼면 ' + won(net) + '입니다.';
      r.notes.push('1,000만원 이상 구간은 간이세액표 끝의 계산식으로 뽑는데, 그 식을 이 툴에 넣지 않았습니다 — 원천징수액은 급여 담당자나 국세청 근로소득 간이세액표 안내에서 확인하십시오.');
    } else {
      r.lead = '세전 월급 ' + won(monthly) + '이면 4대보험 ' + won(ins.sum) + '과 소득세 ' + won(taxAmt) +
        '·지방소득세 ' + won(local) + '을 빼고 실수령은 약 ' + won(net) + '입니다.';
    }
    if (below) r.notes.push('월급여 770,000원 미만은 간이세액표 구간이 아니라 소득세가 0원입니다.');
    if (!over && !below && childCut > 0) {
      r.notes.push('표 세액 ' + won(taxFromTable) + '에서 8세 이상 20세 이하 자녀 ' + childCount + '명 공제 ' + won(childCut) + '을 뺐습니다(뺀 값이 0보다 작으면 0원).');
    }
    if (dependents == null) {
      r.assumptions.push('부양가족을 말씀하지 않으셔서 본인 1명(공제대상가족 ' + familyCount + '명)으로 셈했습니다 — 배우자·부양가족이 있으면 1명당 세액이 줄어 실수령이 늘어납니다.');
    }
    r.notes.push('간이세액표의 월급여액은 비과세 소득과 학자금을 뺀 금액입니다 — 식대·차량유지비 같은 비과세가 있으면 그만큼 세액이 달라집니다.');
    r.notes.push('소득세는 매달 떼는 간이세액(표 100%)이라 연말정산에서 확정됩니다 — 실제 원천징수액과 다를 수 있습니다.');
    return finish(r);
  }

  /* ── ⑨ 훈련장려금·특별훈련수당(국민내일배움카드) ───────────────────
     단가·월 상한·훈련시간·출석률 기준은 kdt-calc 계산기와 같은 정본(고시 제49조·제49조의2)에서 온 값만 쓴다. */
  function trainingAllowance(p) {
    var d = data();
    var r = blank('training-allowance', '훈련장려금');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'training');
    if (!t || !t.rates || !t.rates.special || !t.rates.general || !t.rates.selfEmployed) {
      r.missing.push('훈련장려금 단가 표');
      return finish(r);
    }
    var rates = t.rates;
    var program = String(p.program || 'kdt').toLowerCase();
    var spec = null;
    for (var i = 0; i < rates.processes.length; i++) {
      if (String(rates.processes[i].id).toLowerCase() === program) spec = rates.processes[i];
    }
    var specialCourse = spec ? spec.kind === 'special' : true;   /* 과정을 말하지 않으면 KDT(특화훈련)로 본다 */
    var specialPay = spec ? spec.specialAllowance : true;
    var self = p.selfEmployed === true;
    var day5 = p.day5 !== false;
    var conf = self ? rates.selfEmployed : (specialCourse ? rates.special : rates.general);
    var dayRate = day5 ? conf.day5 : conf.dayShort;
    var cap = day5 ? conf.cap5 : conf.capShort;
    var hours = num(p.hours);
    var attend = num(p.attend);
    var days = num(p.days);
    var onUi = p.onUi === true;

    r.laws.push({ law: t.law, period: period(d, 'baseYear') });
    r.link = linkOf(d, 'training');

    var blocked = '';
    if (onUi) blocked = '구직급여(실업급여)를 받는 기간에는 훈련장려금·특별훈련수당이 지급되지 않습니다.';
    else if (hours != null && hours < t.minHours) blocked = '총 훈련시간이 ' + t.minHours + '시간 미만이라 훈련장려금 대상이 아닙니다(적어 주신 ' + hours + '시간).';
    else if (attend != null && attend < t.attendance * 100) blocked = '단위기간 출석률이 ' + Math.round(t.attendance * 100) + '% 미만이면 그 달 훈련장려금이 없습니다(적어 주신 ' + attend + '%).';

    var monthly = 0;
    if (!blocked) monthly = days != null ? Math.min(cut10(days * dayRate), cap) : cap;

    /* 특별훈련수당 — 총 350시간 이상 특화훈련, 자영업자 피보험자는 제외. */
    var specialMin = t.specialMinHours != null ? t.specialMinHours : 350;
    var spOk = specialCourse && specialPay && !self && !blocked && (hours == null || hours >= specialMin);
    var region = String(p.region || '');
    var regions = { metro: '수도권', nonmetro: '비수도권', declining: '인구감소지역' };
    var specialByRegion = {};
    ['metro', 'nonmetro', 'declining'].forEach(function (key) {
      var cfg = (rates.specialAllowance.base || {})[key];
      if (!cfg) return;
      specialByRegion[key] = spOk ? (days != null ? Math.min(cut10(days * cfg.day), cfg.cap) : cfg.cap) : 0;
    });
    var sp = regions[region] && specialByRegion[region] != null ? specialByRegion[region] : 0;

    var daysAtCap = dayRate > 0 ? Math.round(cap / dayRate) : 0;
    r.values = {
      dayRate: dayRate, cap: cap, days: days, monthly: monthly, special: sp,
      specialEligible: spOk, total: monthly + sp, onUi: onUi,
      specialMetro: specialByRegion.metro, specialNonmetro: specialByRegion.nonmetro, specialDeclining: specialByRegion.declining
    };
    var procLabel = spec ? spec.label : 'KDT(특화훈련)';
    r.rows = [
      { k: '과정', v: procLabel + (self ? ' · 고용보험 가입 자영업자' : '') + (day5 ? ' · 1일 5시간 이상' : ' · 1일 5시간 미만') },
      { k: '1일 단가', v: won(dayRate) },
      { k: '월 상한', v: won(cap) },
      { k: '훈련장려금(한 달)', v: blocked ? '지급 없음' : (days != null ? won(monthly) + ' (출석 ' + days + '일)' : won(monthly) + ' (월 상한·출석 ' + daysAtCap + '일 기준)') }
    ];
    if (specialCourse && specialPay && !self) {
      if (region && specialByRegion[region] != null) {
        r.rows.push({ k: '특별훈련수당(' + regions[region] + ')', v: spOk ? won(sp) + (days != null ? ' (출석 ' + days + '일)' : ' (월 상한)') : '대상 아님' });
      } else if (spOk) {
        r.rows.push({ k: '특별훈련수당(수도권)', v: won(specialByRegion.metro) });
        r.rows.push({ k: '특별훈련수당(비수도권)', v: won(specialByRegion.nonmetro) });
        r.rows.push({ k: '특별훈련수당(인구감소지역)', v: won(specialByRegion.declining) });
      }
      if (spOk && region && specialByRegion[region] != null) {
        r.rows.push({ k: '한 달 합계', v: won(monthly + sp) });
      }
    }

    if (blocked) {
      r.lead = blocked;
    } else if (spOk) {
      var meetText = hours != null ? '총 훈련시간 ' + hours + '시간이라 ' + specialMin + '시간 이상 요건을 채우고, 특별훈련수당이 '
        : '총 ' + specialMin + '시간 이상 과정이면 특별훈련수당이 ';
      r.lead = procLabel + ' 훈련장려금은 출석한 날마다 ' + won(dayRate) + '씩 쳐서 월 최대 ' + won(cap) + '이고, ' + meetText +
        (region && specialByRegion[region] != null
          ? regions[region] + ' 기준 월 최대 ' + won(specialByRegion[region]) + ' 더 붙어 합계 ' + won(monthly + sp) + '입니다.'
          : '지역에 따라 수도권 ' + won(specialByRegion.metro) + '·비수도권 ' + won(specialByRegion.nonmetro) + '·인구감소지역 ' + won(specialByRegion.declining) + ' 더 붙습니다.');
    } else {
      r.lead = procLabel + ' 훈련장려금은 출석한 날마다 ' + won(dayRate) + '씩 쳐서 월 최대 ' + won(cap) + '입니다.';
      if (self) r.notes.push('고용보험에 가입한 자영업자는 특별훈련수당 대상이 아닙니다.');
      else if (!specialCourse) r.notes.push('일반계좌제·과정평가형 같은 일반 과정은 특별훈련수당이 없습니다(특화훈련 350시간 이상에만 붙습니다).');
      else if (!specialPay) r.notes.push('단기 과정은 특별훈련수당이 지급되지 않습니다.');
      else if (hours != null && hours < specialMin) r.notes.push('총 훈련시간이 ' + specialMin + '시간 미만이라 특별훈련수당은 없습니다(적어 주신 ' + hours + '시간).');
    }
    if (days == null && !blocked) r.assumptions.push('출석일수를 적어 주지 않으셔서 월 상한으로 셈했습니다 — 실제 지급액은 그 달 출석일수 × ' + won(dayRate) + '입니다.');
    if (hours == null) r.assumptions.push('총 훈련시간을 적어 주지 않으셔서 ' + t.minHours + '시간 이상 과정으로 보고 셈했습니다 — 140시간 미만 과정이면 훈련장려금이 나오지 않습니다.');
    if (attend == null) r.assumptions.push('단위기간 출석률을 적어 주지 않으셔서 80% 이상인 달로 보고 셈했습니다.');
    r.notes.push('훈련장려금은 총 훈련시간 ' + t.minHours + '시간 이상 과정을 들으면서 단위기간 출석률 ' + Math.round(t.attendance * 100) + '% 이상일 때 지급되고, 원격훈련·법정직무·외국어 과정은 제외입니다.');
    r.notes.push('비대면 실시간 훈련은 수도권에서 하는 것으로 봅니다(운영규정 제49조의2 제3항).');
    r.notes.push('과정이 끝난 뒤 30일 안에 수강평을 넣지 않으면 마지막 달 훈련장려금을 받지 못합니다.');
    return finish(r);
  }

  /* ── ⑩ 국민취업지원제도 Ⅱ유형 참여수당 ───────────────────────────── */
  function kukchwiParticipation(p) {
    var d = data();
    var r = blank('kukchwi-participation', '국취 Ⅱ유형 참여수당');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var t = table(d, 'kukchwiParticipation');
    if (!t) { r.missing.push('참여수당 표'); return finish(r); }
    var add = num(p.programAdd);
    if (add != null) add = Math.min(Math.max(0, add), t.programAddMax);
    /* 「참여수당 20만원 나왔는데」처럼 금액을 직접 말하면 그 금액을 쓴다(기본 15만원~최대 25만원 범위 안에서). */
    var given = num(p.participation);
    if (given != null) {
      given = Math.min(Math.max(given, t.base), t.participationMax);
      add = given - t.base;
    }
    var count = num(p.encourageCount) != null ? Math.min(Math.max(0, num(p.encourageCount)), t.encourageMaxCount) : t.encourageMaxCount;
    var participation = add == null ? null : Math.min(t.base + add, t.participationMax);
    var encourage = t.encourageMonthly * count;
    var minTotal = t.base + encourage;
    var maxTotal = t.participationMax + encourage;

    r.values = {
      base: t.base, participationMax: t.participationMax, participation: participation,
      encourageMonthly: t.encourageMonthly, encourageCount: count, encourage: encourage,
      minTotal: minTotal, maxTotal: maxTotal, total: participation == null ? null : participation + encourage
    };
    r.laws.push({ law: t.law, period: period(d, 'baseYear') });
    r.link = linkOf(d, 'kukchwiParticipation');
    r.rows = [
      { k: '참여수당(1회)', v: participation == null
        ? won(t.base) + '~' + won(t.participationMax) + ' (프로그램별)'
        : won(participation) + ' (기본 ' + won(t.base) + ' + 프로그램 ' + won(add) + ')' },
      { k: '참여장려수당', v: won(t.encourageMonthly) + ' × ' + count + '회 = ' + won(encourage) },
      { k: '합계', v: participation == null ? won(minTotal) + '~' + won(maxTotal) : won(participation + encourage) }
    ];
    var leadRange = '국민취업지원제도 Ⅱ유형은 취업활동계획을 세우면 참여수당 ' + won(t.base) + '~' + won(t.participationMax) +
      '을 한 번 받고, 계획 뒤 방문 상담·일자리 소개 요건을 채우면 참여장려수당 ' + won(t.encourageMonthly) + '씩 ' +
      count + '회(' + won(encourage) + ')를 더 받습니다 — 합계 ' + won(minTotal) + '~' + won(maxTotal) + '입니다.';
    r.lead = participation == null ? leadRange
      : '국민취업지원제도 Ⅱ유형은 참여수당 ' + won(participation) + '을 한 번 받고, 참여장려수당 ' +
        won(t.encourageMonthly) + '씩 ' + count + '회(' + won(encourage) + ')를 더 받아 합계 ' + won(participation + encourage) + '입니다.';
    if (add == null) r.assumptions.push('프로그램별 추가금을 적어 주지 않으셔서 참여수당을 ' + won(t.base) + '~' + won(t.participationMax) + ' 범위로 보았습니다 — 확정 금액은 취업활동계획을 세울 때 정해집니다.');
    if (num(p.encourageCount) == null) r.assumptions.push('참여장려수당은 최대 횟수(' + t.encourageMaxCount + '회)로 셈했습니다 — 실제로는 방문 상담·일자리 소개를 받은 달만 나옵니다.');
    r.notes.push('2026년 1월 1일 이후 취업지원 신청자부터 Ⅱ유형 훈련참여지원수당은 폐지됐습니다 — 예전 안내의 월액을 그대로 계산하면 안 됩니다.');
    var succ = table(d, 'kukchwi');
    if (succ) {
      r.notes.push('구직촉진수당(월 ' + won(succ.monthly) + '×' + succ.months + '개월)은 Ⅰ유형에만 있고 Ⅱ유형에서는 나오지 않습니다.');
      r.notes.push('취업성공수당은 6개월 근속 ' + won(succ.success6Months) + '·12개월 근속 ' + won(succ.success12Months) +
        '(합계 ' + won(succ.success6Months + succ.success12Months) + ')으로 따로 주는 돈이고, 중위소득 60% 이하·특정계층 등 요건이 있습니다.');
    }
    r.notes.push('실업급여를 받는 동안에는 Ⅱ유형도 신청할 수 없습니다(수급 종료 다음 날부터 신청 가능).');
    return finish(r);
  }

  var TOOLS = {
    'minimum-wage': minimumWage,
    'weekly-holiday': weeklyHoliday,
    'unemployment-benefit': unemploymentBenefit,
    'severance': severance,
    'annual-leave': annualLeave,
    'kukchwi-allowance': kukchwiAllowance,
    'four-insurance': fourInsurance,
    'net-pay': netPay,
    'training-allowance': trainingAllowance,
    'kukchwi-participation': kukchwiParticipation
  };

  /* 툴 실행 — 모르는 툴은 missing 으로 돌려준다(예외를 던지지 않는다). */
  function run(tool, params) {
    var fn = TOOLS[tool];
    if (!fn) { var r = blank(String(tool || ''), ''); r.missing.push('계산 툴'); return finish(r); }
    try {
      return fn(params || {});
    } catch (e) {
      var fail = blank(String(tool), '');
      fail.missing.push('계산 실행');
      return finish(fail);
    }
  }

  /* 결과 → 답 문장(평문). 첫 문장 결론 → 표 → 근거 → 계산기 순서(prompt.ts 의 계산 답 틀과 같다). */
  function answer(r) {
    if (!r || !r.ok) return '';
    var lines = [r.lead, ''];
    (r.rows || []).forEach(function (row) { lines.push('· ' + row.k + ': ' + row.v); });
    if (r.assumptions && r.assumptions.length) {
      lines.push('');
      r.assumptions.forEach(function (a) { lines.push('※ ' + a); });
    }
    if (r.notes && r.notes.length) {
      lines.push('');
      r.notes.forEach(function (n) { lines.push('· ' + n); });
    }
    lines.push('');
    var laws = (r.laws || []).filter(function (x) { return x && x.law; });
    if (laws.length) {
      lines.push('근거: ' + laws.map(function (x) { return x.law + (x.period ? ' (' + x.period + ' 기준)' : ''); }).join(' · '));
    }
    if (r.link) lines.push('계산기: ' + r.link.url);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 3900);
  }

  /* 결과 → references(답에 실제로 쓴 자료만). */
  function references(r) {
    if (!r || !r.link) return [];
    var seg = String(r.link.url).replace(/^\.?\//, '').split('/')[0].split('#')[0];
    return [{ title: r.link.title, sector: seg, url: r.link.url }];
  }

  var api = {
    version: VERSION,
    tools: Object.keys(TOOLS),
    run: run,
    answer: answer,
    references: references,
    enabled: function () { return !!data(); }
  };
  root.JCAssistCalc = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
