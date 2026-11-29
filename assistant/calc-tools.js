/* 자료실 비서 — 결정론적 계산 툴 (assistant/calc-tools.js)

   앞단 라우터(assistant/router.js)가 「실업급여 얼마예요」 같은 정형 계산 질문을 골라내면,
   이 파일이 법정 산식으로 **LLM 없이** 답을 낸다. 같은 질문에는 언제나 같은 숫자가 나와야 하고,
   그 숫자는 data/legal-constants.json(금액·요율)·data/calc-tables.json(표·상수)과 한 치도 어긋나면 안 된다.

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

  var VERSION = 'witw-assist-calc/1.0.0';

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
    if (hourly == null && num(p.monthly) != null && weekly != null) {
      var monthHours = (weekly + (weekly >= t.fullWeeklyHours ? t.holidayHoursAt40 : weekly / t.fullWeeklyHours * t.holidayHoursAt40)) * t.weeksPerMonth;
      hourly = num(p.monthly) / monthHours;
      r.assumptions.push('월급을 주 ' + weekly + '시간·주휴 포함 월 ' + Math.round(monthHours) + '시간으로 나눠 시급을 구했습니다.');
    }
    if (hourly == null) r.missing.push('시급(또는 월급)');
    if (weekly == null) r.missing.push('1주 소정근로시간');
    r.laws.push({ law: t.law, period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'weeklyHoliday');
    if (r.missing.length) return finish(r);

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
    if (days == null) r.missing.push('근속기간(입·퇴사일 또는 근속 연수)');
    if (monthly == null && avgManual == null) r.missing.push('월평균 급여(또는 1일 평균임금)');
    r.laws.push({ law: t.law, period: period(d, 'minimumWage') });
    r.link = linkOf(d, 'severance');
    if (r.missing.length) return finish(r);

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
    } else {
      r.lead = '재직 ' + comma(days) + '일·1일 평균임금 ' + won(Math.round(avg)) + '이면 퇴직금은 ' + won(pay) + '입니다.';
      r.notes.push('퇴직금 = 1일 평균임금 × 30일 × 재직일수 ÷ 365 — 상여·연차수당이 3개월 임금총액에 들어가는지에 따라 달라집니다.');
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

  /* ── ⑦ 4대보험 근로자 부담 ───────────────────────────────────── */
  function fourInsurance(p) {
    var d = data();
    var r = blank('four-insurance', '4대보험 근로자 부담');
    if (!d) { r.missing.push('계산 값 원천(calc-data.js)'); return finish(r); }
    var monthly = num(p.monthly);
    if (monthly == null) r.missing.push('세전 월급');
    var pnRate = val(d, 'socialInsurance.pensionRateWorker');
    var pnMin = val(d, 'socialInsurance.pensionBaseMin');
    var pnMax = val(d, 'socialInsurance.pensionBaseMax');
    var hiTotalRate = val(d, 'socialInsurance.healthRateTotal');
    var hiMin = val(d, 'socialInsurance.healthPremiumMin');
    var hiMax = val(d, 'socialInsurance.healthPremiumMax');
    var ltRate = val(d, 'socialInsurance.ltcRateOnHealth');
    var eiRate = val(d, 'socialInsurance.employmentRateWorker');
    if ([pnRate, pnMin, pnMax, hiTotalRate, hiMin, hiMax, ltRate, eiRate].some(function (x) { return x == null; })) {
      r.missing.push('4대보험 요율');
    }
    r.laws.push({ law: lawOf(d, 'socialInsurance'), period: period(d, 'socialInsurance') });
    r.link = linkOf(d, 'socialInsurance');
    if (r.missing.length) return finish(r);

    var pnBase = Math.min(Math.max(monthly, pnMin), pnMax);
    var pn = cut10(pnBase * pnRate);
    var hiTotal = Math.min(Math.max(monthly * hiTotalRate, hiMin), hiMax);
    var hi = cut10(hiTotal / 2);
    var lt = cut10(hi * ltRate);
    var ei = cut10(monthly * eiRate);
    var sum = pn + hi + lt + ei;
    r.values = { monthly: monthly, pension: pn, health: hi, ltc: lt, employment: ei, sum: sum, net: monthly - sum };
    r.rows = [
      { k: '국민연금(4.75%)', v: '-' + won(pn) },
      { k: '건강보험(3.595%)', v: '-' + won(hi) },
      { k: '장기요양(건강보험료의 13.14%)', v: '-' + won(lt) },
      { k: '고용보험(0.9%)', v: '-' + won(ei) },
      { k: '근로자 부담 합계', v: '-' + won(sum) },
      { k: '소득세를 빼기 전 금액', v: won(monthly - sum) }
    ];
    r.lead = '세전 월급 ' + won(monthly) + '이면 근로자가 내는 4대보험은 한 달 ' + won(sum) +
      '(국민연금 ' + won(pn) + '·건강보험 ' + won(hi) + '·장기요양 ' + won(lt) + '·고용보험 ' + won(ei) + ')입니다.';
    r.notes.push('소득세·지방소득세는 빼지 않았습니다 — 실수령액은 간이세액표까지 더해야 나오므로 계산기에서 확인하십시오.');
    return finish(r);
  }

  var TOOLS = {
    'minimum-wage': minimumWage,
    'weekly-holiday': weeklyHoliday,
    'unemployment-benefit': unemploymentBenefit,
    'severance': severance,
    'annual-leave': annualLeave,
    'kukchwi-allowance': kukchwiAllowance,
    'four-insurance': fourInsurance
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
