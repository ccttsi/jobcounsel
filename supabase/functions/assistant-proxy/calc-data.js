/* 자동 생성 — 손으로 고치지 않는다.
   원천: data/legal-constants.json (금액·요율) + data/calc-tables.json (표·산식 상수) + assets/tools.js (섹터 주소)
   다시 만들기: python3 ops/scripts/build_calc_data.py
   원천과 같은지: python3 ops/scripts/build_calc_data.py --check
   앞단 라우터(assistant/router.js)·계산 툴(assistant/calc-tools.js)이 이 값만 읽는다. 값은 원천에 있는 그대로다. */
globalThis.JCAssistCalcData = {
 "v": "witw-assist-calc-data/1.0.0",
 "updatedAt": "2026-11-30",
 "baseYear": 2026,
 "legalUpdatedAt": "2026-11-22",
 "values": {
  "baseYear.year": 2026,
  "minimumWage.hourly": 10320,
  "minimumWage.daily8h": 82560,
  "minimumWage.monthly": 2156880,
  "minimumWage.monthlyHours": 209,
  "minimumWage.probationHourly": 9288,
  "jobSeeking.baseDailyCap": 113500,
  "jobSeeking.dailyCap": 68100,
  "jobSeeking.rate": 0.6,
  "jobSeeking.floorRate": 0.8,
  "jobSeeking.floorDaily8h": 66048,
  "socialInsurance.pensionRateWorker": 0.0475,
  "socialInsurance.pensionBaseMin": 410000,
  "socialInsurance.pensionBaseMax": 6590000,
  "socialInsurance.healthRateTotal": 0.0719,
  "socialInsurance.healthRateWorker": 0.03595,
  "socialInsurance.healthPremiumMin": 20160,
  "socialInsurance.healthPremiumMax": 9183480,
  "socialInsurance.ltcRateOnHealth": 0.1314,
  "socialInsurance.employmentRateWorker": 0.009
 },
 "units": {
  "baseYear.year": "년",
  "minimumWage.hourly": "원/시간",
  "minimumWage.daily8h": "원/일(8시간)",
  "minimumWage.monthly": "원/월",
  "minimumWage.monthlyHours": "시간/월",
  "minimumWage.probationHourly": "원/시간",
  "jobSeeking.baseDailyCap": "원/일",
  "jobSeeking.dailyCap": "원/일",
  "jobSeeking.rate": "비율",
  "jobSeeking.floorRate": "비율",
  "jobSeeking.floorDaily8h": "원/일(8시간)",
  "socialInsurance.pensionRateWorker": "비율",
  "socialInsurance.pensionBaseMin": "원/월",
  "socialInsurance.pensionBaseMax": "원/월",
  "socialInsurance.healthRateTotal": "비율",
  "socialInsurance.healthRateWorker": "비율",
  "socialInsurance.healthPremiumMin": "원/월",
  "socialInsurance.healthPremiumMax": "원/월",
  "socialInsurance.ltcRateOnHealth": "비율",
  "socialInsurance.employmentRateWorker": "비율"
 },
 "labels": {
  "baseYear.year": "화면에 「2026년 기준」으로 적히는 수",
  "minimumWage.hourly": "시간급 최저임금",
  "minimumWage.daily8h": "1일 8시간 기준 일급",
  "minimumWage.monthly": "주 40시간·유급주휴 8시간을 포함한 209시간 환산",
  "minimumWage.monthlyHours": "주 40시간 + 유급주휴 8시간의 월 기준시간(고시의 월 환산 기준)",
  "minimumWage.probationHourly": "수습 시작 3개월 이내·1년 이상 계약일 때의 하한(10% 감액)",
  "jobSeeking.baseDailyCap": "급여기초임금일액 상한(고용보험법 시행령 제68조)",
  "jobSeeking.dailyCap": "구직급여일액 상한 = 기초일액 상한의 60%",
  "jobSeeking.rate": "구직급여일액 = 기초일액의 60%",
  "jobSeeking.floorRate": "최저구직급여일액 = 최저임금×1일 소정근로시간×80%",
  "jobSeeking.floorDaily8h": "최저임금 10,320원·1일 8시간 기준 하한액",
  "socialInsurance.pensionRateWorker": "국민연금 근로자 부담(사업주와 같은 몫)",
  "socialInsurance.pensionBaseMin": "기준소득월액 하한(2026.7.~2027.6.)",
  "socialInsurance.pensionBaseMax": "기준소득월액 상한(2026.7.~2027.6.)",
  "socialInsurance.healthRateTotal": "건강보험료율(노사 합산)",
  "socialInsurance.healthRateWorker": "건강보험료 근로자 부담 = 합산 요율의 절반",
  "socialInsurance.healthPremiumMin": "월 보험료 하한(합산)",
  "socialInsurance.healthPremiumMax": "월 보험료 상한(합산)",
  "socialInsurance.ltcRateOnHealth": "장기요양보험료 = 건강보험료의 13.14%",
  "socialInsurance.employmentRateWorker": "고용보험(실업급여분) 근로자 부담"
 },
 "groups": {
  "baseYear": {
   "label": "자료실 기준년도",
   "law": "—",
   "applies": {
    "from": "2026-01-01",
    "to": "2026-12-31"
   }
  },
  "minimumWage": {
   "label": "2026년 최저임금",
   "law": "최저임금법 제5조·제10조, 최저임금법 시행령 제3조(수습 10% 감액)",
   "applies": {
    "from": "2026-01-01",
    "to": "2026-12-31"
   }
  },
  "jobSeeking": {
   "label": "구직급여(실업급여) 일액 상한·하한",
   "law": "고용보험법 제45조·제46조, 고용보험법 시행령 제68조",
   "applies": {
    "from": "2026-01-01",
    "to": "2026-12-31"
   }
  },
  "socialInsurance": {
   "label": "4대보험 요율(2026년)",
   "law": "국민연금법, 국민건강보험법 시행령, 노인장기요양보험법 시행령, 고용보험법 시행령(요율 조문 번호는 고시 원문에서 확인하지 못해 법령 이름까지만 적었다)",
   "applies": {
    "from": "2026-01-01",
    "to": "2026-12-31"
   }
  }
 },
 "tables": {
  "jobSeekingDays": {
   "label": "구직급여 소정급여일수",
   "law": "고용보험법 시행령 별표 1",
   "source": "ei-decree-schedule1",
   "note": "이직일 현재 연령과 피보험기간(고용보험 가입·보수 지급 기간)으로 정해진다. 50세 이상 또는 장애인은 한 단계 더 길다.",
   "ages": [
    {
     "key": "under50",
     "label": "50세 미만"
    },
    {
     "key": "over50",
     "label": "50세 이상·장애인"
    }
   ],
   "bands": [
    {
     "key": "lt1",
     "label": "1년 미만",
     "minYears": 0,
     "maxYears": 1
    },
    {
     "key": "y1to3",
     "label": "1년 이상 3년 미만",
     "minYears": 1,
     "maxYears": 3
    },
    {
     "key": "y3to5",
     "label": "3년 이상 5년 미만",
     "minYears": 3,
     "maxYears": 5
    },
    {
     "key": "y5to10",
     "label": "5년 이상 10년 미만",
     "minYears": 5,
     "maxYears": 10
    },
    {
     "key": "y10plus",
     "label": "10년 이상",
     "minYears": 10,
     "maxYears": null
    }
   ],
   "days": [
    [
     120,
     150,
     180,
     210,
     240
    ],
    [
     120,
     180,
     210,
     240,
     270
    ]
   ]
  },
  "weeklyHoliday": {
   "label": "주휴수당",
   "law": "근로기준법 제55조·같은 법 시행령 제30조",
   "source": "lsa-holiday",
   "note": "1주 소정근로일을 개근하고 주 소정근로시간이 15시간 이상이면 주휴수당이 생긴다. 주 40시간 미만은 (주 근로시간÷40)×8시간만큼을 주휴로 본다.",
   "minWeeklyHours": 15,
   "fullWeeklyHours": 40,
   "holidayHoursAt40": 8,
   "weeksPerMonth": 4.3452
  },
  "severance": {
   "label": "퇴직금",
   "law": "근로자퇴직급여 보장법 제4조·제8조",
   "source": "lrtak-severance",
   "note": "계속근로 1년 이상이면 1일 평균임금의 30일분에 재직일수÷365를 곱해 지급한다. 주 15시간 미만 근로자는 대상이 아니다.",
   "minServiceDays": 365,
   "daysPerYear": 30
  },
  "annualLeave": {
   "label": "연차 유급휴가",
   "law": "근로기준법 제60조",
   "source": "lsa-annual",
   "note": "1년 미만은 1개월 개근에 1일(최대 11일), 1년 이상은 15일이며 3년 이상부터 2년마다 1일씩 늘어 최대 25일이다.",
   "firstYearMaxDays": 11,
   "baseDays": 15,
   "maxDays": 25,
   "stepStartYears": 3,
   "stepEveryYears": 2,
   "stepDays": 1
  },
  "kukchwi": {
   "label": "국민취업지원제도 Ⅰ유형 구직촉진수당",
   "law": "구직자 취업촉진 및 생활안정지원에 관한 법률 제18조·제19조",
   "source": "kuk-2026",
   "note": "2026년 기준 월 60만원을 6개월 준다. 부양가족이 있으면 1명당 월 10만원을 더해 월 100만원까지 오른다. 취업성공수당은 따로 6개월 근속 50만원·12개월 근속 100만원이다.",
   "monthly": 600000,
   "familyPerMonth": 100000,
   "familyMaxMonth": 400000,
   "months": 6,
   "success6Months": 500000,
   "success12Months": 1000000
  },
  "common": {
   "label": "계산 공통 상수",
   "law": "—",
   "source": "—",
   "note": "3개월 임금총액을 나눌 때 쓰는 91.25일과 하루 소정근로시간 기본값 8시간은 법이 정한 값이 아니라 자료실 계산기가 쓰는 어림 상수다. 화면 입력으로 바꿀 수 있다.",
   "dailyHoursDefault": 8,
   "daysPerQuarter": 91.25,
   "quarterDaysDefault": 91
  }
 },
 "sources": {
  "ei-decree-schedule1": {
   "name": "고용보험법 시행령 별표 1(소정급여일수)",
   "org": "국가법령정보센터",
   "url": "https://www.law.go.kr/법령/고용보험법시행령",
   "checked_at": "2026-11-30",
   "rights": "저작권법 제7조(법령은 보호 대상 아님)"
  },
  "lsa-holiday": {
   "name": "근로기준법 제55조(휴일)·같은 법 시행령 제30조(주휴일)",
   "org": "국가법령정보센터",
   "url": "https://www.law.go.kr/법령/근로기준법",
   "checked_at": "2026-11-30",
   "rights": "저작권법 제7조(법령은 보호 대상 아님)"
  },
  "lsa-annual": {
   "name": "근로기준법 제60조(연차 유급휴가)",
   "org": "국가법령정보센터",
   "url": "https://www.law.go.kr/법령/근로기준법",
   "checked_at": "2026-11-30",
   "rights": "저작권법 제7조(법령은 보호 대상 아님)"
  },
  "lrtak-severance": {
   "name": "근로자퇴직급여 보장법 제8조(퇴직금 지급)",
   "org": "국가법령정보센터",
   "url": "https://www.law.go.kr/법령/근로자퇴직급여보장법",
   "checked_at": "2026-11-30",
   "rights": "저작권법 제7조(법령은 보호 대상 아님)"
  },
  "kuk-law": {
   "name": "구직자 취업촉진 및 생활안정지원에 관한 법률 제18조·제19조(구직촉진수당)",
   "org": "국가법령정보센터",
   "url": "https://www.law.go.kr/법령/구직자취업촉진및생활안정지원에관한법률",
   "checked_at": "2026-11-30",
   "rights": "저작권법 제7조(법령은 보호 대상 아님)"
  },
  "kuk-2026": {
   "name": "고용24 국민취업지원제도 안내 · 고용노동부 2026년 제도 변경 안내",
   "org": "고용노동부·고용24",
   "url": "https://www.work24.go.kr/cm/c/f/1100/selecSystInfo.do?systClId=SC00000371&systId=SI00000316",
   "checked_at": "2026-11-30",
   "rights": "공공기관 공개 안내의 사실 수치(문장은 옮기지 않음)"
  }
 },
 "links": {
  "minimumWage": {
   "url": "/pay-calc/#net",
   "title": "실업급여·근로조건 계산기 — 실수령액·주휴수당"
  },
  "weeklyHoliday": {
   "url": "/pay-calc/#net",
   "title": "실업급여·근로조건 계산기 — 주휴수당"
  },
  "jobSeeking": {
   "url": "/pay-calc/#ben",
   "title": "실업급여·근로조건 계산기 — 구직급여"
  },
  "severance": {
   "url": "/pay-calc/#leave",
   "title": "실업급여·근로조건 계산기 — 퇴직금"
  },
  "annualLeave": {
   "url": "/pay-calc/#leave",
   "title": "실업급여·근로조건 계산기 — 미사용 연차수당"
  },
  "socialInsurance": {
   "url": "/pay-calc/#net",
   "title": "실업급여·근로조건 계산기 — 4대보험"
  },
  "kukchwi": {
   "url": "/hud/",
   "title": "실무 상담 HUD — 구직촉진수당"
  }
 }
};
