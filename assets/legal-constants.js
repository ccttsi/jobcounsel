/* 자동 생성 — 손으로 고치지 않는다.
   원천: data/legal-constants.json (공용 법정 수치 단일 원천)
   다시 만들기: python3 ops/scripts/build_legal_constants.py
   원천과 같은지 보기: python3 ops/scripts/build_legal_constants.py --check
   여기에는 값만 실린다. 출처·적용기간·확인일은 원천 JSON에 있다. */
window.JC_LEGAL = {
  "schemaVersion": "1.0.0",
  "updatedAt": "2027-01-01",
  "title": "공용 법정 수치 — 자료실 단일 원천",
  "notice": "값은 고시·법령 원문과 4대사회보험 정보연계센터 안내에 적힌 그대로 옮겼다. 제도 해석과 최종 판단은 고용센터·노동위원회 등 기관의 몫이다.",
  "baseYear": {
    "year": 2027,
    "meta": {
      "label": "자료실 기준년도",
      "law": "—",
      "note": "최저임금·구직급여 상한·4대보험 요율이 모두 이 해 기준이다. 해가 바뀌면 이 값과 아래 group들의 applies를 함께 옮긴다.",
      "appliesFrom": "2027-01-01",
      "appliesTo": "2027-12-31"
    }
  },
  "minimumWage": {
    "hourly": 10700,
    "daily8h": 85600,
    "monthly": 2236300,
    "monthlyHours": 209,
    "probationHourly": 9630,
    "meta": {
      "label": "2027년 최저임금",
      "law": "최저임금법 제5조·제10조, 최저임금법 시행령 제3조(수습 10% 감액)",
      "notice": "고용노동부고시 제2026-60호",
      "title": "2027년 적용 최저임금 고시",
      "period": "2027. 1. 1. ~ 2027. 12. 31.",
      "sourceName": "고용노동부",
      "appliesFrom": "2027-01-01",
      "appliesTo": "2027-12-31",
      "sourceId": "moel-minimum-wage-2027",
      "sourceUrl": "https://www.law.go.kr/admRulInfoP.do?admRulSeq=2100000283564",
      "checkedAt": "2027-01-01"
    }
  },
  "jobSeeking": {
    "baseDailyCap": 117614,
    "dailyCap": 70568,
    "rate": 0.6,
    "floorRate": 0.8,
    "floorDaily8h": 68480,
    "meta": {
      "label": "구직급여(실업급여) 일액 상한·하한",
      "law": "고용보험법 제45조·제46조, 고용보험법 시행령 제68조",
      "notice": "고용보험법 시행령 제68조(대통령령 제37052호)",
      "title": "구직급여 기초일액·구직급여일액 상한(2027년)",
      "period": "2027. 1. 1. 이후 이직자",
      "sourceName": "고용노동부",
      "note": "2027년 상한은 이직일 최저임금×8시간×1.374의 60%다. 산식값은 기초일액 상한 117,614.4원·구직급여일액 상한 70,568.64원이고, 시행령에 원 미만 처리 규정이 없어 이 파일은 원 미만을 버린 117,614원·70,568원으로 싣는다. 2026.12.31. 이전 이직자는 종전 상한(68,100원·113,500원)이다.",
      "appliesFrom": "2027-01-01",
      "appliesTo": "2027-12-31",
      "sourceId": "moel-ei-decree-68",
      "sourceUrl": "https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B3%A0%EC%9A%A9%EB%B3%B4%ED%97%98%EB%B2%95%EC%8B%9C%ED%96%89%EB%A0%B9",
      "checkedAt": "2027-01-01"
    }
  },
  "socialInsurance": {
    "pensionRateWorker": 0.05,
    "pensionBaseMin": 410000,
    "pensionBaseMax": 6590000,
    "healthRateTotal": 0.0719,
    "healthRateWorker": 0.03595,
    "healthPremiumMin": 20160,
    "healthPremiumMax": 9431580,
    "ltcRateOnHealth": 0.139,
    "employmentRateWorker": 0.01,
    "meta": {
      "label": "4대보험 요율(2027년)",
      "law": "국민연금법, 국민건강보험법 시행령, 노인장기요양보험법 시행령, 고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 시행령",
      "notice": "4대사회보험 정보연계센터 2027년 보험료율",
      "period": "2027. 1. 1. ~ 2027. 12. 31.",
      "sourceName": "4대사회보험 정보연계센터",
      "note": "산재보험은 사업주 전액 부담이라 근로자 공제에 넣지 않는다. 기준소득월액 상·하한은 2026.7.~2027.6.이고, 건강보험료 상·하한은 보건복지부고시 제2026-280호를 2027년 1월분부터 적용한다.",
      "appliesFrom": "2027-01-01",
      "appliesTo": "2027-12-31",
      "sourceId": "4insure-2027",
      "sourceUrl": "https://www.4insure.or.kr/",
      "checkedAt": "2027-01-01"
    }
  }
};
