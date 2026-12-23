# 2027년 기준연도 전환 대비 6개 파일 사전 대조표

- 조사일: 2026-12-24 (KST) · 조사자: 피클(선임 대리) · 근거: 공식 고시·법령 원문·부처 보도자료·공고(각 표의 출처 URL)
- 대상: `data/legal-constants.json`, `first-year/data/first-year.json`, `kdt-calc/data/rules-2026.json`, `policy-match/data/policy.json`, `posting/data/meta.json`, `triage/data/triage.json`
- 이 보고서는 **대조표만**이다. 실제 6개 파일(2026년 판)은 한 글자도 바꾸지 않았다. 2027-01-01 전환은 값이 확정된 뒤 아래 체크리스트대로 한 번에 갈아끼운다.
- 상태 표기
  - **확정** — 고시·법령·공고·부처 의결로 2027년 값이 정해진 것. `확정(파생)`은 확정값에서 산식으로 계산한 값.
  - **변동 없음** — 2027년에도 같은 값임이 공식 자료로 확인된 것.
  - **미확정** — 12-24 기준으로 공포·고시·공고·지침이 나오지 않았다. 옆에 어느 단계인지 적었다(공고 대기 / 고시 대기 / 행정예고 / 입법예고 / 예산안).
  - **재수집·갱신** — 금액이 아니라 연도·날짜·법령 목록처럼 다시 수집해야 하는 필드.
- 임박 미확정 4건은 아래 「2. 1월 1일에 값이 비어 있을 수 있는 4가지」에 모아 두었다. **추정치를 파일에 넣지 말 것.**

---

## 1. 한눈에 보기 — 파일별 요약

| 파일 | 총 대조 항목 | 확정(변동) | 변동 없음 | 미확정 | 재수집·갱신 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `data/legal-constants.json` | 20 | 8 | 7 | 5 | 0 |
| `first-year/data/first-year.json` | 6 | 5 | 1 | 0 | 0 |
| `kdt-calc/data/rules-2026.json` | 10 | 1 | 7 | 1 | 1 |
| `policy-match/data/policy.json` | 31 | 8 | 10 | 11 | 2 |
| `posting/data/meta.json` | 8 | 5 | 0 | 0 | 3 |
| `triage/data/triage.json` | 15 | 6 | 4 | 4 | 1 |
| **합계** | **90** | **33** | **29** | **21** | **7** |

핵심 확정 변동(숫자만):
- 최저임금 시간급 10,320원 → **10,700원**(+3.7%), 월 환산 2,156,880원 → **2,236,300원**(고시 제2026-60호, 2026-08-05)
- 최저임금 90% 수습 하한 9,288원 → **9,630원**, 8시간 일급 82,560원 → **85,600원**
- 구직급여 하한(8시간) 66,048원 → **68,480원** — **상한(현행 68,100원)보다 380원 높은 역전**이 생긴다
- 국민연금 근로자 부담 4.75% → **5.0%**(총 9.5% → 10.0%)
- 장기요양보험료율(건강보험료 대비) 13.14% → **13.90%**(소득 대비 0.9994%)
- 기준 중위소득 4인 6,494,738원 → **6,929,885원**(+6.70%), 1인 2,564,238원 → **2,736,042원**
- 국민취업지원제도 구직촉진수당 월 60만원 → **65만원**(6개월 360만 → 390만원)

---

## 2. 1월 1일에 값이 비어 있을 수 있는 4가지 (임박 미확정)

| # | 항목 | 12-24 현재 상태 | 확인해야 할 곳 | 값이 그대로일 때 처리 |
| --- | --- | --- | --- | --- |
| A | 구직급여 **상한**·기초일액 상한 (`고용보험법 시행령` 제68조) | **입법예고(공포 전)** — 공고 제2026-446호(2026-09-22), 기초일액 상한 = 최저임금×8h×1.374 → 2027년 117,614.4원, 구직급여 상한 **70,568원 안**. 12-22·12-23 기준 공포 확인 안 됨 | 국가법령정보센터 「고용보험법 시행령」 제68조 시행일 / 고용노동부 보도자료 | 현행 68,100원 유지 → **고용보험법 제46조제2항에 따라 하한 68,480원이 우선 적용**되어 8시간 근무자는 전원 68,480원. 개정 공포 시 68,480~70,568원 |
| B | 고용보험 실업급여 보험료율 (`고용산재보험료징수법 시행령` 제12조) | **입법예고(공포 전)** — 공고 제2026-450호(2026-09-22), 1,000분의 18 → 1,000분의 20(근로자 0.9% → 1.0%). 12-22 기준 공포 전 | 국가법령정보센터 시행령 제12조 / 고용노동부 | 현행 0.9% 유지. 공포되면 1월분부터 1.0% |
| C | 건강보험료 **하한·상한** (`월별 건강보험료액의 상한과 하한에 관한 고시`) | **고시 대기** — 2026년 고시(제2025-222호, 하한 20,160원·상한 9,183,480원)의 재검토기한이 2026-12-31. 12-15·12-21 기준 2027년 고시 미게시 | 국가법령정보센터 행정규칙 / 국민건강보험공단(1577-1000) | 새 고시가 나오기 전에는 2026년 값이 그대로 적용된다. 고시 발표 즉시 하한·상한 두 값만 교체 |
| D | 긴급복지 생계지원 금액 (2027년 지급분) | **고시 대기** — 2026년 고시 제2025-210호(1인 783,000원·4인 1,994,600원)만 확인. 2027년 지급분 금액은 12-24 기준 확인 안 됨(소득기준 75%는 2027년 중위소득으로 자동 상승) | 보건복지부 긴급복지지원 안내(`mohw.go.kr/menu.es?mid=a10708010100`) / 보건복지상담센터 129 | `triage.json` L1 문구의 생계비 금액은 2027년 고시가 나올 때까지 2026년 값을 «2026년 기준»으로 표기한 채 두거나 문구를 뺀다 |

그 밖에 1월 중에 나올 것으로 보는 것: 청년도전성장지원사업 참여수당(2027년 지침·지역 공고), K-청년 뉴딜 일경험 프로젝트형·경량형 단가(2027년 시행지침), 중장년 경력지원제 2027년 단가(운영지침), 새일여성인턴 2027년 지침, 2027년 고용촉진장려금 사업 공고, 2027년 산대특·KDT 훈련 지침(특별훈련수당 인상 여부), 국민연금 기준소득월액 2027.7~2028.6 고시(매년 7월).

---

## 3. 파일별 대조표

### 3-1. `data/legal-constants.json` — 공용 법정 수치 (총 20항목 · 확정 8 · 변동 없음 7 · 미확정 5)

| # | 항목 (경로) | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | `groups.baseYear.values.year.value` | 2026 | **2027** · 확정 | — (연도 표기) | `applies.from/to` 4개 그룹 모두 `2027-01-01`~`2027-12-31`로 함께 이동. `updated_at` 갱신 |
| 2 | `minimumWage.values.hourly` | 10,320 | **10,700** · 확정 | 고용노동부고시 제2026-60호(2026-08-05) https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000283564 · https://www.korea.kr/briefing/pressReleaseView.do?newsId=156773394 | `notice` → 「고용노동부고시 제2026-60호」, `title` → 「2027년 적용 최저임금 고시」, `period` → 2027. 1. 1.~12. 31., `source` 키 `moel-minimum-wage-2027`로 교체(URL·published 2026-08-05) |
| 3 | `minimumWage.values.daily8h` | 82,560 | **85,600** · 확정(파생) | 상동 (10,700×8) | `derived: hourly*8` 그대로 |
| 4 | `minimumWage.values.monthly` | 2,156,880 | **2,236,300** · 확정(파생) | 상동 (10,700×209) | 고시 월 환산액과 일치 확인됨 |
| 5 | `minimumWage.values.monthlyHours` | 209 | **209** · 변동 없음 | 상동 | — |
| 6 | `minimumWage.values.probationHourly` | 9,288 | **9,630** · 확정(파생) | 최저임금법 시행령 제3조 (10,700×0.9) | `ensure` 설명문에 박힌 «9,288» «10,320원» 산문도 함께 고쳐야 한다(아래 주의) |
| 7 | `jobSeeking.values.baseDailyCap` | 113,500 | **미확정(입법예고)** — 현행 113,500 유지 / 개정안 117,614.4 | 고용보험법 시행령 제68조 https://www.law.go.kr/lsLinkProc.do?joNo=006800&lsClsCd=L&lsNm=%EA%B3%A0%EC%9A%A9%EB%B3%B4%ED%97%98%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11 · https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19866 | 1/1 공포 확인 후 결정. 개정안 부칙: 시행 전 이직자는 종전 규정(2026년 값) 적용 |
| 8 | `jobSeeking.values.dailyCap` | 68,100 | **미확정(입법예고)** — 현행 68,100 / 개정안 70,568.64(원 단위 처리 공포문 확인) | 상동 | 현행 유지 시 **하한 68,480원보다 낮아 역전**. 고용보험법 제46조제2항에 따라 하한 우선. `note`에 「상한<하한 역전 시 하한 지급」 문구 추가 권고 |
| 9 | `jobSeeking.values.rate` | 0.6 | **0.6** · 변동 없음 | 고용보험법 제46조(시행 2027-01-01, 법률 제21699호) | — |
| 10 | `jobSeeking.values.floorRate` | 0.8 | **0.8** · 변동 없음 | 상동 | — |
| 11 | `jobSeeking.values.floorDaily8h` | 66,048 | **68,480** · 확정(파생) | 고용보험법 제45조④·제46조② + 최저임금 고시 (10,700×8×0.8) | `note`의 「10,320원」 문구도 10,700원으로 |
| 12 | `socialInsurance.values.pensionRateWorker` | 0.0475 | **0.05** · 확정 | 국민연금법 부칙(법률 제20903호, 2026년부터 매년 0.5%p, 2027년 10.0%) https://www.law.go.kr/법령/국민연금법 | 사업주 몫 동일 5.0%. 지역·임의가입자는 10.0% |
| 13 | `socialInsurance.values.pensionBaseMin` | 410,000 (2026.7~2027.6) | **410,000** · 변동 없음(2027-06-30까지) | 국민연금공단 기준소득월액 고시 (2026.7.1~2027.6.30) | 개별 `applies` 유지(2027-01-01~06-30). 2027.7~2028.6은 2027년 7월 고시 → 그때 별도 갱신 |
| 14 | `socialInsurance.values.pensionBaseMax` | 6,590,000 (2026.7~2027.6) | **6,590,000** · 변동 없음(2027-06-30까지) | 상동 | 상동 |
| 15 | `socialInsurance.values.healthRateTotal` | 0.0719 | **0.0719** · 변동 없음(동결 확정) | 보건복지부 제15차 건정심(2026-09-08) https://www.korea.kr/news/policyNewsView.do?newsId=148971474 | 시행령 제44조 1만분의 719 그대로 |
| 16 | `socialInsurance.values.healthRateWorker` | 0.03595 | **0.03595** · 변동 없음 | 상동 | `derived: healthRateTotal/2` |
| 17 | `socialInsurance.values.healthPremiumMin` | 20,160 | **미확정(고시 대기)** | 월별 건강보험료액 상한·하한 고시 제2025-222호 https://www.law.go.kr/LSW/admRulLsInfoR.do?admRulSeq=2100000270472 | 연말 고시 확인. 고시 전에는 2026년 값이 계속 적용 |
| 18 | `socialInsurance.values.healthPremiumMax` | 9,183,480 | **미확정(고시 대기)** | 상동 | 상동 |
| 19 | `socialInsurance.values.ltcRateOnHealth` | 0.1314 | **0.1390** · 확정 | 노인장기요양보험법 시행령 개정안 국무회의 의결(2026-12-22), 2027-01-01 시행 https://www.korea.kr/briefing/pressReleaseView.do?newsId=156794935 · https://eiec.kdi.re.kr/policy/materialView.do?num=291878 | 소득 대비 0.9994%. `pay-calc/index.html` 문구 「건강보험료×13.14%」 → 13.90% (legal-constants consumers text 패턴) |
| 20 | `socialInsurance.values.employmentRateWorker` | 0.009 | **미확정(입법예고)** — 현행 0.009 / 정부안 0.010 | 고용산재보험료징수법 시행령 입법예고 공고 제2026-450호 https://www.moleg.go.kr/lawinfo/makingInfo.mo?lawCd=2000000331294&lawSeq=88792&lawType=TYPE5&mid=a10104010000 | 공포 전. 공포 시 실업급여분 총 2.0% |

주의(이 파일만의 것):
- `ensure` 배열의 `why` 문장에 2026년 숫자(`9,288`, `10,320`)가 박혀 있다 — 값 교체 시 산문도 함께.
- `label` 「2026년 최저임금」「4대보험 요율(2026년)」, `notice`/`period`/`title`/`sourceName` 4그룹 머리말 전부 연도 표기다.
- `consumers`의 `text` 패턴이 `pay-calc/index.html`·`posting/index.html`·`first-year/index.html`의 금액 문자열과 맞물린다 → 값 변경 뒤 `python3 ops/scripts/build_legal_constants.py` 후 `validate_repo.py`가 잡아 준다.
- `scan: true` 항목(2·3·4·6·7·8·11·17·18)이 여러 섹터 JSON·JS·HTML에 박힌 금액과 대조된다. 2026 판은 `applies`가 2026-12-31에 끝나므로 **2027-01-01 00:00 이후에는 검사가 실패**한다(의도된 장치).

출처 요약(이 파일): 최저임금 고시 — law.go.kr 행정규칙 2100000283564 / 최저임금위원회 http://minimumwage.go.kr/customer/notice/view.do?bultnId=4774 / 보도자료 korea.kr newsId=156773394. 고용보험법 — 법률 제21699호(시행 2027-01-01). 고용보험법 시행령 제68조 — 대통령령 제36588호(시행 2026-09-18) 현행. 보험료율 — 건정심 2026-09-08 / 국무회의 2026-12-22 / 국민연금법 부칙.

---

### 3-2. `first-year/data/first-year.json` — 재직 첫해 근로조건 시간축 (총 6항목 · 확정 5 · 변동 없음 1 · 미확정 0)

| # | 항목 (경로/위치) | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | `wage.year` | 2026 | **2027** · 확정 | 고시 제2026-60호 | `built` 갱신 |
| 2 | `wage.hourly` | 10,320 | **10,700** · 확정 | 상동 | — |
| 3 | `wage.monthly` | 2,156,880 | **2,236,300** · 확정 | 상동 | `legal-constants`의 `minimumWage.monthly`와 값 대조(consumer) |
| 4 | `wage.source`, `wage.note` | 「고용노동부고시 제2025-47호(2025.8.5.)」 / 「2026.1.1.~12.31. 적용」 | 「고용노동부고시 제2026-60호(2026.8.5.)」 / 「2027.1.1.~12.31. 적용」 · 확정 | 상동 | `mention` 검사가 `first-year.json` 안의 10,320·9,288 언급 0건을 요구 → 아래 5번과 세트 |
| 5 | 본문 문구 3곳: `stages[before].rules[1].d`, `stages[before].qs[1].a[0]`, `stages[month1].qs[0].a[1]` | 「2026년 … 10,320원 … 9,288원」 | 「2027년 … 10,700원 … 9,630원」 · 확정 | 최저임금 고시 · 최저임금법 시행령 제3조 | `10,320` 3회, `9,288` 3회, `2026년` 3회가 본문에 있다. 한 곳만 고치면 `mention` 검사 실패 |
| 6 | 각 단계 `refs` 조문(근로기준법·최저임금법·기간제법·퇴직급여법·고용보험법·산재법·남녀고용평등법) | 2026-11 시행본 기준 | **변동 없음**(조문 번호 유지) · 법령 시행본만 재수집 | law.go.kr (first-year/data/laws.json) | 고용보험법은 2027-01-01 법률 제21699호 시행 — 제45조 제목 개정 등이 인용문에 걸리는지 재수집 후 확인. `laws.json`은 이 6개 파일 밖(아래 5장) |

---

### 3-3. `kdt-calc/data/rules-2026.json` — 국비지원 자부담 계산기 (총 10항목 · 확정 1 · 변동 없음 7 · 미확정 1 · 갱신 1)

근거 규정: 「국민내일배움카드 운영규정」 현행 고용노동부고시 제2026-39호(2026-05-11, 원고시 제2026-101호·제2026-216호). 2027-01-01 시행 예정 개정안이 **행정예고**(공고 제2026-565호, 2026-12-07, 의견제출 2026-12-28) 중이다.

| # | 항목 | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | 파일명 `rules-2026.json` + `meta.appliesFrom` | 2026-01-01 | **rules-2027.json · 2027-01-01** · 확정(전환 대상) | ops/immune/config.json `year_filename_patterns: rules-(\d{4})` | 이름을 바꾸면 `kdt-calc/app.js:456` fetch 경로, `assistant/scripts/build_graph.py`(10곳), `assistant/data/chunks.json`·`graph.json`, `supabase/functions/assistant-proxy/calc-data.js` 등 파생물을 함께 다시 빌드(5장) |
| 2 | `meta.basis`·`checkedOn`·`sources`·`notes` | 고시 제2026-101호→제2026-39호, 2026-11-20 확인, 「행정예고 제2026-565호 … 확정 전」 | **갱신** — 개정 고시 번호·시행일 확정 후 `basis` 교체, `notes`의 「확정 전」 문구 삭제 | https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20261200295 · https://k-onegov.kr/doc/01c10960-e527-4c77-b4bb-a09581b0dc02 | 12-28 이후 공포 여부 확인. 개정안 부칙 시행일 2027-01-01 |
| 3 | `processes[].cardCap` 6종 (KDT 300만·국기 200만·산대특 200만·KDT단기 150만·산대특단기 100만·일반 300만) | 그대로 | **변동 없음** · 개정안에 한도 변경 없음(제14조 「현행과 같음」) | 행정예고 개정안 전문(제14조·별지) | 개정 고시 공포문에서 숫자 재확인 |
| 4 | `special.minSupportRate` 0.9, `special.selfPayMax` 600,000 | 그대로 | **변동 없음** | 운영규정 제46조② (90% 이상 지원·자부담 최대 60만) | — |
| 5 | `special.tiers` 5구간 (300만↓ 10% / 600만↓ 30만 / 1,200만↓ 40만 / 1,800만↓ 50만 / 초과 60만) | 그대로 | **변동 없음** | 운영규정 제46조② · 2026년 고용노동부 변경사항 안내 | 2027년 산대특 지침이 바뀌는지 1월 확인 |
| 6 | `general.cardLimit` 3,000,000 · `cardLimitExtra` 2,000,000 (총 500만) | 그대로 | **변동 없음** | 운영규정 제14조 | K-디지털 기초역량훈련 50만 추가(제14조④)는 이 파일에 없음 |
| 7 | `general.bands` 5구간×4지원율 (0.85/0.85/0.925/1.0 … 0.45/0.5/0.725/0.8) | 그대로 | **변동 없음** | 운영규정 [별표 4] | — |
| 8 | `allowance`: `minHours` 140, `attendance` 0.8, `special` 10,000/4,300/200,000/86,000, `general` 5,800/2,500/116,000/50,000, `selfEmployed` 18,000/9,000/360,000/180,000 | 그대로 | **변동 없음** · 단가 변경 없음 | 행정예고 개정안 제49조·제50조 대비표 | 개정안은 **급식 동의 시 월 5만원 상한 단서 삭제**(일 3,300원 감액은 유지), 출석인정 사유에 본인·배우자 부모 추가. 이 파일에는 급식 상한 항목이 없다 |
| 9 | `specialAllowance`: `minHours` 350, `boostedProcesses` [kdt], `base` 수도권 5,000/10만·비수도권 10,000/20만·인구감소 15,000/30만, `boosted` 10,000/20만·20,000/40만·30,000/60만 | 그대로 | **변동 없음(현행)** + **미확정(예산안 인상안)** — 2027 정부안: AI 캠퍼스 비수도권 50만·인구감소 80만, 선도기업 비수도권 30만·인구감소 50만(수도권 동결) | 2026 산대특 운영지침 https://sbiz.cepa.or.kr/common/downloadBoardFile.do?seq=8853 · 2027 예산안 https://www.korea.kr/news/policyFocusView.do?newsId=148971325&pkgId=49500845 · 행정예고(특별훈련수당 지급수준 개편 서식 언급) | 국회 의결(12-03) 보도참고에는 인상 금액이 따로 명시되지 않았다. **2027년 훈련 지침이 나와야 확정** — 지침 전에는 2026 단가 유지 |
| 10 | `presets` 4종 (입력 예시: fee 900만·426만·1,200만·1,500만, balance 3,000,000 등) | 그대로 | **변동 없음** | — | 법정 수치가 아닌 시나리오 입력값. `balance`는 카드 한도 그대로 |

추가: 개정안의 새 조문 제46조의3(돌봄서비스 훈련과정 본인부담 훈련비 환급 — 요양보호사·아이돌보미 양성 등, 1년 내 180일 취업)은 이 계산기가 다루지 않는 항목. 2027년 신설 「청년 첫취업지원제도」 명칭 정비도 개정안에 포함.

---

### 3-4. `policy-match/data/policy.json` — 지원제도 매칭기 (총 31항목 · 확정 8 · 변동 없음 10 · 미확정 11 · 갱신 2)

| # | 항목 (경로) | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | `median.year` | 2026 | **2027** · 확정 | 보건복지부고시 제2026-157호(2026-07-29, 시행 2027-01-01) https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000283464&chrClsCd=010201 | — |
| 2 | `median.table` 1~7인 | 2,564,238 / 4,199,292 / 5,359,036 / 6,494,738 / 7,556,719 / 8,555,952 / 9,515,150 | **2,736,042 / 4,480,645 / 5,718,091 / 6,929,885 / 8,063,019 / 9,129,201 / 10,152,665** · 확정 | https://www.mohw.go.kr/menu.es?mid=a10708010900 · https://www.mohw.go.kr/gallery.es?act=view&bid=0003&list_no=380303&mid=a10605040000 | 모두 +6.70%. `triage.json`의 같은 표와 한 글자도 달라선 안 된다 |
| 3 | `median.over` (8인 이상) | 10,474,348 | **11,176,129** · 확정(파생: 7인+증가분) | 상동 | 7인−6인 = 1,023,464 |
| 4 | `median.per_person_add` | 959,198 | **1,023,464** · 확정(파생) | 상동 | 8인 이상 1인 추가 시 |
| 5 | `thresholds.type1_pct / type1_youth_pct / type2_pct` | 60 / 120 / 100 | **60 / 120 / 100** · 변동 없음 | 2027년도 국민취업지원제도 민간위탁기관 모집 공고(공고 제2026-552호, 2026-12-02) https://moel.go.kr/common/downloadFile.do?bbs_id=9&bbs_seq=20261200098&file_ext=pdf&file_seq=20261200296 | Ⅰ유형 중위 60% 1인 1,642천원(=2,736,042×0.6)을 공고가 명시 |
| 6 | `thresholds.type1_asset / type1_youth_asset` | 400,000,000 / 500,000,000 | **4억 / 5억** · 변동 없음 | 상동 | — |
| 7 | `systems[ui].give[0]`, `.one` — 구직급여 66,048~68,100원 | 66,048~68,100 | **하한 68,480 · 상한 미확정**(현행 68,100 역전 / 개정안 70,568) · 미확정 | 고용보험법 제45·46조 · 시행령 제68조 · 고시 제2026-60호 | 하한이 상한을 넘으므로 산문 「66,048~68,100원」을 그대로 두면 틀린다. 상한 공포 후 한 번에 |
| 8 | `systems[ui].give[1]` 조기재취업수당 1/2 | 1/2 | **변동 없음** | 고용보험법 제64조 | 상한 개정안에 「청구권 발생일부터 12개월 내 신청」 근거(안 제86조④)가 포함 — 공포 시 문구 추가 |
| 9 | `systems[kuk1].give[0]` 구직촉진수당 | 월 60만×6 (360만) | **월 65만×6 (390만)** · 확정 | 고용정책심의회 의결(2026-12-14~17) 보도자료 https://moel.go.kr/news/enews/report/enewsView.do?news_seq=20433 | 기존 참여자도 2027년 1월분부터 인상액. 2027년 신설 「청년 첫취업지원제도」도 같은 금액 |
| 10 | `systems[kuk1].give[1]` 부양가족수당 | 1인당 월 10만 (최대 40만) | **변동 없음** | 공고 제2026-552호 | 대상: 만 18세 이하·70세 이상·중증장애인 |
| 11 | `systems[kuk1].give[2]` 취업성공수당 | 최대 150만 (6개월 50 + 12개월 100) | **변동 없음** | 고용24 국민취업지원제도 안내 · 2027년 예산 자료 | 2027년 변경 보도 없음. 2027년 지침 공고문으로 재확인 |
| 12 | `systems[kuk1].dm.maxWon / amount`, `.one` | 3600000 / 「월 60만원 × 6개월」 | **3900000** / 「월 65만원 × 6개월」 · 확정 | 보도자료 news_seq=20433 | `dm.checked` 갱신 |
| 13 | `systems[kuk2].give[0]` 참여수당 | 15~25만원 (1회) | **미확정(2027 지침 공고 대기)** — 청년 첫취업지원 Ⅱ유형 「참여수당 최대 25만원」 안내 확인 | 고용노동부 카드뉴스(2026-12-15) · 공고 제2026-552호 | 2027년 지침 공고 후 「Ⅱ유형」과 「청년 첫취업지원제도 Ⅱ유형」을 구분해 쓸지 결정 |
| 14 | `systems[kuk2].give[1]·[2]` 참여장려수당 2만×5 / 취업성공수당 150만 | 그대로 | **미확정(지침 대기)** | 상동 | — |
| 15 | `systems[card].give[0]` 5년 300만+200만 | 그대로 | **변동 없음** | 행정예고 개정안 제14조 「현행과 같음」 | — |
| 16 | `systems[card].give[1]` 자부담 0~55%·특화 최대 60만 | 그대로 | **변동 없음** | 상동 제46조 | — |
| 17 | `systems[card].give[2]` 훈련장려금 월 20만(특화)·11.6만(일반) | 그대로 | **변동 없음** | 상동 제49조 | 급식 상한 단서 삭제만 |
| 18 | `systems[exp]` 이름·유형·`give[0]` 인턴형 주 37.5만 | 미래내일 일경험 · 인턴형 주 37.5만 | **K-청년 뉴딜 일경험**으로 개편(확정) · 인턴형 일반 **주 37.5만(10주 375만)** · 확정 | 2027년 미래내일 일경험(인턴형) 참여기업 모집 공고(2026-12-22) https://bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128496 · 2027 예산 보도참고 https://www.moel.go.kr/common/downloadFile.do?bbs_id=12&bbs_seq=20348&file_ext=pdf&file_seq=20261200428 | 2027년 4유형: 인턴형(일반) 2.6만, 인턴형(경력성형) 4~6개월 3천, 프로젝트형 1만, ESG맞춤지원형 3천. 공고는 「2027 시행지침에 따라 달라질 수 있음」 단서 |
| 19 | `systems[exp].give[1]` 프로젝트형 월 40만+팀 90만 | 그대로 | **미확정(2027 단가 미발표)** | 상동 | 2026년 단가는 참고용 |
| 20 | `systems[exp].give[2]` 사회적가치형(2026 신설) 월 170만 | 그대로 | **미확정(2027 별도 사업 72억·1,000명)** | 2027 예산 보도참고 | 별도 사업으로 남았는지 2027 공고 확인 |
| 21 | `systems[youth]` 청년도전지원사업 `give` | 참여수당 50/150/250 + 이수 20·구직 30·취업 50 | **미확정(지침·공고 대기)** — 2027년 「청년도전성장지원사업」으로 청년성장프로젝트와 통합(확정). 예산 903억·6.7만명(도전 1.5만·성장 5.2만) | 2027년 청년도전성장지원사업 지원기관 입찰 공고(공고 제2026-579호) https://moel.go.kr/common/downloadFile.do?bbs_id=9&bbs_seq=20261200603&file_ext=pdf&file_seq=20261201494 | 금액·과정(단기·중기·장기)은 2027년 시행지침과 1월 지역 공고에서 확정. `name`·`one`·`dm`의 사업명 변경 필요 |
| 22 | `systems[mid].give`·`age` 중장년 경력지원제 | 참여수당 4주 최대 150만(주 37.5만), 기업 월 40만, 1976~1961년생 | **미확정(운영지침 대기)** — 2027 예산안: 참여자 월 **125만**·기업 월 **30만**(제도개선·수당 조정), 2,000명. 연령은 **1977~1962년생**으로 이동 | 2027 정부안(나라예산한눈에) https://budget.moislab.net/api/open?id=MjAyNy_qs6Dsmqnrhbjrj5nrtoAvMDE0N1_spJHqnXrhYQg6rK966Cl7KeA7JuQ7KCcLm1k · 예산 보도참고 | 예산안 단가 인하가 지침에 살아 있는지 확인. 이 항목이 가장 크게 바뀔 수 있음 |
| 23 | `systems[saeil].give` 새일여성인턴 | 기업 월 80만×3 + 전환 후 6·12개월 각 80만 + 본인 60만(총 460만) | **미확정(2027 지침 대기)** — 기관 명칭 「여성새로일하기센터」 → **「여성경력온센터」**(2026-12-01, 2027년 말까지 병행) | 성평등가족부 https://www.mogef.go.kr/ji/jbg/ji_jbg_f001.do · 홍성센터 http://www.hongseong.go.kr/saeil/sub03_01.do | 2026 지침 기준 금액·주 35시간 이상(월 1,888,560원 이상, 2026 최저임금 기준 → 2027년 **1,958,100원**=10,700×183)은 2027 지침 확인 후 |
| 24 | `support[vet-pay]` 제대군인 전직지원금 | 장기 월 81만·중기 월 58만×최장 6개월 | **변동 없음** | 제대군인지원에 관한 법률 시행령 제20조의4(대통령령 제36749호, 시행 2026-10-22) https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261022&lsiSeq=291175 | 2027년 개정 조문 확인 안 됨 |
| 25 | `support[vet-train]` 위탁교육 120만(90% 환급)·직업능력개발 150만(80% 환급)·사이버 1,000과정 월 3과목 | 그대로 | **변동 없음** (2027 정부안 직업교육훈련 지원 예산 동일 4,765백만원) | https://www.vnet.go.kr/em/EmMemberInfo2.do · 2027 정부안 | — |
| 26 | `support[hug]` 법무보호 취업지원·허그일자리 | 참여수당 최대 25만 / 교육비 300만 / 훈련참여지원수당 월 28.4만 / 훈련장려금 월 11.6만 / 면접참여수당 18,000원×5 / 취업성공수당 최대 200만 | **미확정(2027 지침 확인 필요)** | https://www.koreha.or.kr/sub/02_01_4.do · https://www.koreha.or.kr/sub/02_03.do | 공단 누리집 02_03(허그일자리) 페이지가 면접참여수당 **20,000~50,000원**, 취업성공수당 **150~200만원(12개월 50~70만)**으로 바뀐 표기를 보인다. 2027년 개편인지 2026년 하반기 개편 반영인지 공단 확인 필요 |
| 27 | `support[leap]` 청년일자리도약장려금 | 수도권 기업 1년 최대 720만(월 60만)·대기업 360만. 비수도권 기업 720만 + 청년 근속 2년 최대 720만(일반 480·우대 600·특별 720) | **확정(2027 카드뉴스·공고)** — 기업 중소·중견 1년 720만(월 60만), 대기업 1년 360만(월 30만, 직무역량 프로그램 수료 청년 채용 시·수도권 대기업 제외). 청년: 비수도권 **2년 최대 1,800만(1년 900만)**, 수도권 **2년 480만(1년 240만)**. 졸업자 채용 기업 **1년 1,080만**, 건설·조선업 청년 비수도권 1년 **1,200만**·수도권 **540만**. 규모 16만명 | https://www.korea.kr/multi/visualNewsView.do?newsId=148977886 · https://www.korea.kr/news/policyFocusView.do?newsId=148977557&pkgId=49500845 · 공고 제2026-570호 https://www.moel.go.kr/local/busan/common/downloadFile.do?bbs_id=LOCAL1&bbs_seq=20261200465&file_seq=20261201203 | 세부요건(취업애로청년 정의, 직무역량 프로그램 범위)은 2027년 운영지침. `dm.basis`·`give`·`one` 전면 재작성 |
| 28 | `support[retain]` 고용유지지원금 | 유급 2/3(대규모 1/2, 단축 50%↑ 2/3), 무급 평균임금 50% 범위, **1일 68,100원**, 유급·무급 180일 | 비율·기간 **변동 없음**. 1일 상한: **68,480원**(현행 시행령 유지 시 — 고시 제5조 단서, 최저임금 일급 80%) / 70,568원(시행령 개정 시) · **미확정(공포 확인)** | 고용유지지원금 신청 및 지급에 관한 규정(고시 제2026-30호) https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000279010 | 고시는 숫자가 아니라 「기초일액 상한×60%와 최저임금 일급×80% 중 큰 쪽」 산식 → 2027년에는 최저임금 쪽이 이긴다. 2027 예산안 계획서의 68,100원은 2026년 값 |
| 29 | `support[promote]` 고용촉진장려금 | 우선지원·중견 연 720만(월 60만), 대규모 360만(월 30만), 6개월 단위·최대 2년 | **미확정(2027 사업 공고 대기)** — 현행 고시 제2026-52호 유지 예상 | 2026년 안내 https://www.moel.go.kr/common/downloadFile.do?bbs_id=9&bbs_seq=20260300763&file_ext=pdf&file_seq=20260301413 | 2026년 공고는 12-31에 났다 → 연말 공고 확인 |
| 30 | `plan`·`matrix`·`rules`·각 `why/tip/caveat` 산문 | 「월 60만원」「2026년 신청자부터」「2026년 최저임금」「2026년 기준」「1976~1961년생」 등 | **갱신** | — | 숫자만 바꾸면 산문에 2026년 값이 남는다. `grep -n "2026\|60만\|68,100\|66,048" policy-match/data/policy.json` 으로 전수 확인 |
| 31 | `updated_at`·`checked`·`notice`·`sources[]`·`dm.checked` | 2026-12-14 / 2026-11-21 | **갱신** — 2027년 자료 URL·확인일로 교체(최저임금 고시, 기준 중위소득 고시, 2027년 국취 공고, 2027년 일경험 공고) | — | `mohw-median` → 고시 제2026-157호, `moel-ui` → 2027년 고용보험 안내로 교체 |

---

### 3-5. `posting/data/meta.json` — 채용공고 법령 수집 메타 (총 8항목 · 확정 5 · 재수집 3)

| # | 항목 (경로) | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | `minimum_wage.year` | 2026 | **2027** · 확정 | 고시 제2026-60호 | `legal-constants`의 `baseYear.year` consumer |
| 2 | `minimum_wage.hourly` | 10,320 | **10,700** · 확정 | 상동 | consumer: `minimumWage.hourly` |
| 3 | `minimum_wage.daily` | 82,560 | **85,600** · 확정 | 상동 | consumer: `minimumWage.daily8h` |
| 4 | `minimum_wage.monthly` | 2,156,880 | **2,236,300** · 확정 | 상동 | consumer: `minimumWage.monthly` |
| 5 | `minimum_wage.notice / title / period / source / url / checked_at` | 「고용노동부고시 제2025-47호」/「2026년 적용 최저임금 고시」/「2026.1.1.~12.31.」/ 2025-08-05 공고 URL | 「고용노동부고시 제2026-60호」/「2027년 적용 최저임금 고시」/「2027.1.1.~12.31.」/ https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000283564 · 확정 | 상동 | `posting/app.js`가 `minimumWage.meta.notice/title/period/sourceName`을 화면에 읽는다 |
| 6 | `law_list` 14개 법령과 `effective` 날짜 | 예: 고용보험법 20261127, 국민연금법 20261020 | **재수집** — 2027-01-01 시행본 기준(고용보험법은 2027-01-01 시행 법률 제21699호) | law.go.kr | 12월 말~1월 초 수집 스크립트 재실행 후 `validate_repo.py` |
| 7 | `laws`·`chunks`·`verified`·`chars` 집계 | 14 / 1,095 / 1,094 / 500,581 | **재수집** — 수집 결과에 따라 변동 | — | — |
| 8 | `collected_at` | 2026-11-21 | **재수집일** | — | `freshness` 경고 기준(120일)도 함께 해소 |

---

### 3-6. `triage/data/triage.json` — 내담자 트리아지 보드 (총 15항목 · 확정 6 · 변동 없음 4 · 미확정 4 · 갱신 1)

| # | 항목 (경로) | 2026 현재값 | 2027 값 · 상태 | 공식 출처 | 반영 시 주의점 |
| ---: | --- | --- | --- | --- | --- |
| 1 | `median.year` | 2026 | **2027** · 확정 | 고시 제2026-157호 | — |
| 2 | `median.table` 1~7인 | (3-4 표 2와 동일) | **2,736,042 / 4,480,645 / 5,718,091 / 6,929,885 / 8,063,019 / 9,129,201 / 10,152,665** · 확정 | https://www.mohw.go.kr/menu.es?mid=a10708010900 | `policy.json`과 동일 값 |
| 3 | `median.over` (8인 이상) | 10,474,348 | **11,176,129** · 확정(파생) | 상동 | — |
| 4 | `median.per_person_add` | 959,198 | **1,023,464** · 확정(파생) | 상동 | — |
| 5 | `thresholds` (hardship 75, type1 60, youth 120, midlife 100, asset 4억/5억, 경험 100일/800시간) | 그대로 | **변동 없음** | 공고 제2026-552호 · 긴급복지법 시행령(중위 75%) | 75%의 절대금액만 중위소득과 함께 오른다 |
| 6 | `levels[1].route.support[0]` 긴급복지 생계비 | 1인 78만 3,000원 · 4인 199만 4,600원 | **미확정(고시 대기)** | 보건복지부 긴급복지지원 https://mohw.go.kr/menu.es?mid=a10708010100 · 2026년 고시 제2025-210호 | 2026년 값에는 「2026년」을 붙여 두고, 2027년 고시가 나오면 교체. 소득 75% 계산값(1인 2,052,032원·4인 5,197,414원)은 산식값이라 공식 안내 전에는 쓰지 않는다 |
| 7 | `levels[2].route.support[0]` 구직촉진수당 | 월 60만원 × 6개월 | **월 65만원 × 6개월** · 확정 | 보도자료 news_seq=20433 | `ladder.amount`·`trigger` 산문도 함께 |
| 8 | `levels[2].route.support[1]·[2]` 부양가족 10만~40만 / 취업성공수당 최대 150만 | 그대로 | **변동 없음** | 공고 제2026-552호 · 고용24 | — |
| 9 | `levels[3].route.support[0]·[1]` 참여수당 15~25만 / 참여장려수당 2만×5 | 그대로 | **미확정(2027 지침 대기)** | 카드뉴스(2026-12-15) | — |
| 10 | `levels[4].route.support[0]·[1]·[2]·[3]` 카드 300만+200만 / 자부담 0~55% / KDT·국기 1회 전액 / 140시간 진단상담 | 그대로 | **변동 없음** | 행정예고 개정안(변경 없음) | — |
| 11 | `levels[5].route.support[0]` 구직급여 하한(8시간) | 66,048원 | **68,480원** · 확정 | 고용보험법 제45·46조 + 고시 제2026-60호 | 「2026년 1월 1일 이후 이직」 문구 → 「2027년 1월 1일 이후 이직」 |
| 12 | `levels[5].route.support[0]` 구직급여 상한 / `route.law` 기초일액 상한 11만 3,500원 | 68,100원 / 113,500원 | **미확정(입법예고)** — 현행 68,100(→하한 68,480이 우선) / 개정안 70,568 | 시행령 제68조 · news_seq=19866 | 「1일 66,048~68,100원」을 「1일 68,480원(현행 시행령이면 하한 우선)」으로 바꿔야 틀리지 않는다. 공포 후 확정 |
| 13 | `levels[5].route.support[1]` 소정급여일수 120~270일 | 그대로 | **변동 없음** | 고용보험법 제50조 별표 1 | 주 6일 지급·반복수급 감액은 국회 계류(미확정) |
| 14 | `levels[3].warn` 희망리턴패키지 국민취 연계수당 월 20만·최대 6개월 | 그대로 | **미확정(2027 확인 필요)** | 이번 조사에서 2027년 근거 확인 안 됨 | 2027년 희망리턴패키지 지침 확인 전에는 현행 표기 유지 |
| 15 | `updated_at`·`notice`·`sources[]` | 2026-11-20 | **갱신** — `mohw-median` → 고시 제2026-157호(2026-07-29), `moel-1350` → 2027년 상·하한 안내, `work24-kukchwi`·`work24-card` 최종수정일 재확인 | — | `notice`의 「금액과 기준은 2026-11-20에 확인한 값」 갱신 |

---

## 4. 2027-01-01~01-02 전환 체크리스트

순서를 지킨다. 값 하나만 먼저 바꾸면 `validate_repo.py`의 `consumers`/`scan` 대조가 중간에 깨진다.

**0) 12월 말 (1/1 전에 미리)**
- [ ] 1/1 전환 전용 브랜치(`docs/2027-constants-check-…` 또는 `chore/2027-constants`)와 워크트리 생성
- [ ] 연말 고시·공고 6건 발표 확인: ① 고용보험법 시행령 제68조 공포(상한) ② 고용산재보험료징수법 시행령 제12조 공포(2.0%) ③ 월별 건강보험료 상한·하한 고시 ④ 2027년 긴급복지 생산비 고시 ⑤ 국민내일배움카드 개정 고시 공포(행정예고 끝) ⑥ 2027년 고용촉진장려금 사업 공고
- [ ] 위 6건은 이 보고서 3장 표의 상태 칸을 「확정」으로 바꿔 끼운다. 아직 없으면 **그 항목만 보류**하고 나머지를 먼저 머지하는 2단계로 간다

**1) 법정 수치 원천 (`data/legal-constants.json`) — 1/1 오전**
- [ ] `updated_at` → `2027-01-01`, `groups.*.applies` 4개 → `from 2027-01-01, to 2027-12-31`
- [ ] `baseYear.year` 2027 · `minimumWage` 5값(10,700 / 85,600 / 2,236,300 / 209 / 9,630) · `jobSeeking.floorDaily8h` 68,480
- [ ] `jobSeeking.baseDailyCap`·`dailyCap`: 공포문 값(확정 시 117,614.4 / 70,568계열, 미공포 시 현행 유지 + 하한 우선 문구)
- [ ] `socialInsurance`: `pensionRateWorker` 0.05 · `ltcRateOnHealth` 0.1390 · `employmentRateWorker`(공포 시 0.01) · `healthPremiumMin/Max`(고시 시 교체)
- [ ] `sources`에 `moel-minimum-wage-2027`, `4insure-2027` 추가·교체, `notice/title/period` 4그룹 갱신, `ensure` 산문의 9,288·10,320 교체
- [ ] `python3 ops/scripts/build_legal_constants.py` → `assets/legal-constants.js` 재생성

**2) 소비 화면 문구 (`pay-calc/index.html`, `posting/index.html`, `first-year/index.html`)**
- [ ] `validate_repo.py`의 legal `text` 패턴이 가리키는 금액(시간급 10,700원, 월 환산 2,236,300원, 상한·하한, 국민연금 5.0%, 건강보험 3.595%, 노사 합산 7.19%, 장기요양 13.90%, 고용보험 1.0%/0.9%, 가입 하한 41만·상한 659만, 보험료 하한·상한)을 패턴에 맞춰 수정

**3) 섹터 JSON 5개**
- [ ] `first-year/data/first-year.json`: `wage` 3값 + `source/note` + 본문 3곳(2026년→2027년, 10,320→10,700, 9,288→9,630) + `built`
- [ ] `posting/data/meta.json`: `minimum_wage` 블록 일괄 교체, `collected_at`; `law_list`·집계는 수집 스크립트 재실행 결과로 교체
- [ ] `policy-match/data/policy.json`: 3-4 표의 확정 8행 + `thresholds` 확인 + 산문(30번) + `sources`/`checked`/`updated_at`
- [ ] `triage/data/triage.json`: `median` 4행 + L2 구직촉진수당 + L5 하한 + 산문 + `sources`
- [ ] `kdt-calc/data/rules-2026.json` → `rules-2027.json` 이름 변경, `meta` 갱신. **2027년 훈련 지침이 안 나왔으면 수치·`appliesFrom`만 2027로 옮기고 `notes`에 「2027년 지침 대기」를 남긴다**

**4) 파생물 재빌드 (5장 목록)**
- [ ] `python3 ops/scripts/build_chunks.py` · `build_calc_data.py` · `build_legal_constants.py` · `assistant/scripts/build_graph.py` · `build_answer_check.py`(관련 시)
- [ ] `supabase/functions/assistant-proxy/`의 `calc-data.js`·`check-data.js` 동기화 스크립트 확인
- [ ] `python3 ops/scripts/immune_check.py --live --apply` 로 `queue.md`의 「기준연도 6곳」 줄이 2027년 판으로 바뀌는지 확인

**5) 검증·머지**
- [ ] `python3 ops/scripts/validate_repo.py` 통과 (legal·consumers·scan·mention·immune 6종)
- [ ] `python3 -m pytest ops/tests -q` 중 immune·legal 관련
- [ ] PR(제목에 「2027년 기준연도 전환」) → CI → 스쿼시 머지
- [ ] 라이브에서 `pay-calc`·`posting`·`first-year`·`policy-match`·`triage`·`kdt-calc` 6개 화면의 「2027년 기준」 표기와 금액 1건씩 눈으로 확인

주의: `legal-constants.json`의 `applies`는 2026-12-31에 끝나므로 **1/1 이후 첫 push·CI는 반드시 위 1~3단계를 마친 뒤**에 한다. 12/31 23:59 이전에 머지되면 안 되고, 1/1에 올린다(또는 1/1 시행 시각 전에 머지하고 1/1 00:00 이후 CI 재실행).

---

## 5. 6개 파일 밖 참조·파생 경로 메모

**연도 필터가 보는 파일**
- `ops/immune/config.json` `year_sources`(위 6곳과 필드: `kdt-rules: meta.appliesFrom`, `first-year: wage.year`, `posting-minwage: minimum_wage.year`, `policy-median: median.year`, `triage: median.year`, `legal-constants: groups.baseYear.values.year.value`). `year_end_warn_days` 45, `expiring_days` 7 → 1/1 00:00 이후 6줄이 일제히 `year_stale`로 큐에 오른다.
- `year_filename_roots`: `kdt-calc/data`, `cert/data`, `first-year/data`, `policy-match/data`, `triage/data` · 패턴 `rules-(\d{4})`, `schedule-(\d{4})` → `rules-2026.json`은 이름 자체가 연도다. `cert/data`·`schedule-YYYY` 계열 파일이 있으면 같이 본다.

**`legal-constants.json`을 읽는 곳**
- 생성물: `assets/legal-constants.js` (`ops/scripts/build_legal_constants.py`)
- 직접 읽기: `pay-calc/app.js`, `posting/app.js`, `labor/app.js`, `assets/tools.js`
- 화면 문자열 대조: `pay-calc/index.html`, `posting/index.html`, `first-year/index.html`
- JSON 소비: `first-year/data/first-year.json`(wage.year/hourly/monthly), `posting/data/meta.json`(year/hourly/daily/monthly), `posting/data/signals.json`(hourly 언급), `labor/data/concepts.json`(hourly 언급), `first-year/data/first-year.json`(hourly·probationHourly 언급)
- `scan` 대상 폴더: `pay-calc`, `first-year`, `posting`, `kdt-calc`, `labor`, `assets` — 이 폴더의 HTML·JS·JSON에 2026년 금액이 박혀 있으면 검사 실패

**6개 파일에서 파생된 것**
- `data/calc-tables.json` (`build_calc_data.py`) — `legal-constants.json`·`rules-2026.json`에서 계산표 생성
- `assistant/data/chunks.json` · `assistant/data/graph.json` · `assistant/data/index.json` (`build_chunks.py`, `build_graph.py`) — `rules-2026.json` 경로와 금액 문장이 들어간다. `build_graph.py`가 `rules-2026.json`을 하드코딩(파일명 변경 시 필수 수정)
- `assistant/calc-tools.js`, `assistant/postcheck.js`, `assistant/answer-check.js` 및 `supabase/functions/assistant-proxy/` 사본(`calc-data.js`, `calc-tools.js`, `check-data.js`, `postcheck.js`, `answer-check.js`) — 법정 수치·계산 규칙 사본
- `first-year/data/laws.json` · `law/data/*` — 법령 조문 수집본(2027-01-01 시행본으로 재수집). `posting/data/meta.json`의 `law_list`와 같은 원천
- `data/openapi/*` — 공고 수집물(최저임금은 영향 없음)
- `ops/immune/queue.md`·`report.json`·`state.json` — `immune_check.py --live --apply`로만 갱신

**연도와 무관하게 2027년에 값이 움직이는 별도 파일**
- `first-year/data/first-year.json`의 조문 인용(`laws.json`) — 고용보험법 2027-01-01 시행 법률 제21699호
- `policy-match/data/policy.json`의 `dm` 블록 — 두루모두 화면이 읽는다. 금액 변경 시 `dm.amount`·`dm.basis`·`dm.maxWon`을 같은 커밋에서
- `triage/data/triage.json` L1·L2·L3·L5 산문 — `ladder.amount`·`trigger`에 숫자가 박혀 있다

---

## 6. 부록 — 파생값 검산

| 값 | 산식 | 결과 |
| --- | --- | ---: |
| 2027 최저임금 일급(8h) | 10,700 × 8 | 85,600 |
| 2027 최저임금 월 환산 | 10,700 × 209 | 2,236,300 (고시와 일치) |
| 수습 감액 하한 | 10,700 × 0.9 | 9,630 |
| 구직급여 하한(8h) | 10,700 × 8 × 0.8 | 68,480 |
| 구직급여 상한 — 현행 | 113,500 × 0.6 | 68,100 (하한보다 380원 낮음 → 역전) |
| 구직급여 상한 — 개정안 | 10,700 × 8 × 1.374 × 0.6 | 70,568.64 (원 단위 처리 공포문 확인) |
| 고용유지지원금 1일 상한 — 현행 시행령 | max(68,100, 10,700×8×0.8) | 68,480 |
| 기준 중위소득 8인 이상 | 10,152,665 + (10,152,665 − 9,129,201) | 11,176,129 |
| 8인 이상 1인 추가분 | 10,152,665 − 9,129,201 | 1,023,464 |
| 국취 Ⅰ유형 6개월 합계 | 650,000 × 6 | 3,900,000 |
| 국취 Ⅰ유형 중위 60% (1인) | 2,736,042 × 0.6 | 1,641,625 (공고 표기 164.2만원) |
| 새일여성인턴 전일제 최저 월급 | 10,700 × 183h | 1,958,100 (2026년 1,888,560원) |
| 긴급복지 소득 75% (참고, 비공식) | 2,736,042×0.75 / 6,929,885×0.75 | 2,052,032 / 5,197,414 |

---

## 7. 공식 출처 목록 (확인일 2026-12-24)

- 2027년 적용 최저임금 고시(고용노동부고시 제2026-60호, 2026-08-05): https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000283564 · http://minimumwage.go.kr/customer/notice/view.do?bultnId=4774 · https://www.korea.kr/briefing/pressReleaseView.do?newsId=156773394
- 고용보험법(시행 2027-01-01, 법률 제21699호) 제45·46·40·50조: https://www.law.go.kr/법령/고용보험법
- 고용보험법 시행령 제68조(현행 113,500원): https://www.law.go.kr/lsLinkProc.do?joNo=006800&lsClsCd=L&lsNm=%EA%B3%A0%EC%9A%A9%EB%B3%B4%ED%97%98%EB%B2%95+%EC%8B%9C%ED%96%89%EB%A0%B9&mode=11
- 고용보험 제도개편 방안(상한 연동·보험료율 2.0% 정부안, 2026-09-01): https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=19866 · 시행령 입법예고 제2026-446호
- 고용산재보험료징수법 시행령 입법예고 제2026-450호(2026-09-22): https://www.moleg.go.kr/lawinfo/makingInfo.mo?lawCd=2000000331294&lawSeq=88792&lawType=TYPE5&mid=a10104010000
- 2027년 기준 중위소득(보건복지부고시 제2026-157호, 2026-07-29): https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000283464&chrClsCd=010201 · https://www.mohw.go.kr/menu.es?mid=a10708010900 · https://www.mohw.go.kr/gallery.es?act=view&bid=0003&list_no=380303&mid=a10605040000
- 국민연금법 부칙(법률 제20903호, 2027년 10.0%): https://www.law.go.kr/법령/국민연금법
- 2027년 건강보험료율 7.19% 동결(제15차 건정심, 2026-09-08): https://www.korea.kr/news/policyNewsView.do?newsId=148971474 · https://mohw.go.kr/gallery.es?act=view&bid=0003&list_no=380402&mid=a10605040000
- 2027년 장기요양보험료율 0.9994%(국무회의 2026-12-22): https://www.korea.kr/briefing/pressReleaseView.do?newsId=156794935 · https://eiec.kdi.re.kr/policy/materialView.do?num=291878
- 월별 건강보험료액 상한·하한 고시 제2025-222호(2026년 값, 2027년 미고시): https://www.law.go.kr/LSW/admRulLsInfoR.do?admRulSeq=2100000270472
- 국민취업지원제도 구직촉진수당 65만원(고용정책심의회, 2026-12-17): https://moel.go.kr/news/enews/report/enewsView.do?news_seq=20433
- 2027년도 국민취업지원제도 민간위탁기관 모집 공고(공고 제2026-552호, 2026-12-02): https://moel.go.kr/common/downloadFile.do?bbs_id=9&bbs_seq=20261200098&file_ext=pdf&file_seq=20261200296
- 국민내일배움카드 운영규정 일부개정안 행정예고(공고 제2026-565호, 2026-12-07): https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20261200295 · https://k-onegov.kr/doc/01c10960-e527-4c77-b4bb-a09581b0dc02 · 현행 고시 https://law.go.kr/LSW/admRulLsInfoR.do?admRulSeq=2100000279150
- 2027년 청년도전성장지원사업 지원기관 입찰 공고(공고 제2026-579호, 2026-12-14): https://moel.go.kr/common/downloadFile.do?bbs_id=9&bbs_seq=20261200603&file_ext=pdf&file_seq=20261201494
- 2027년 미래내일 일경험(인턴형) 참여기업 모집 공고(2026-12-22): https://bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128496
- 2027년도 고용노동부 예산 국회 의결 보도참고(2026-12-03): https://www.moel.go.kr/common/downloadFile.do?bbs_id=12&bbs_seq=20348&file_ext=pdf&file_seq=20261200428
- 청년일자리도약장려금 2027 카드뉴스(2026-12-14): https://www.korea.kr/multi/visualNewsView.do?newsId=148977886 · https://www.korea.kr/news/policyFocusView.do?newsId=148977557&pkgId=49500845 · 공고 제2026-570호 https://www.moel.go.kr/local/busan/common/downloadFile.do?bbs_id=LOCAL1&bbs_seq=20261200465&file_seq=20261201203
- 중장년 경력지원제 2027 정부안: https://budget.moislab.net/api/open?id=MjAyNy_qs6Dsmqnrhbjrj5nrtoAvMDE0N1_spJHqnXrhYQg6rK966Cl7KeA7JuQ7KCcLm1k
- 고용유지지원금 신청 및 지급에 관한 규정(고시 제2026-30호): https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000279010
- 제대군인지원에 관한 법률 시행령(시행 2026-10-22): https://www.law.go.kr/LSW/lsInfoR.do?ancYnChk=0&chrClsCd=010202&efYd=20261022&lsiSeq=291175 · https://www.vnet.go.kr/em/EmMemberInfo2.do
- 한국법무보호복지공단 허그일자리: https://www.koreha.or.kr/sub/02_01_4.do · https://www.koreha.or.kr/sub/02_03.do
- 2026년 산업구조변화대응 등 특화훈련 운영 지침: https://sbiz.cepa.or.kr/common/downloadBoardFile.do?seq=8853
- 성평등가족부(새일여성인턴·여성경력온센터): https://www.mogef.go.kr/ji/jbg/ji_jbg_f001.do
- 보건복지부 긴급복지지원(2026년 기준): https://mohw.go.kr/menu.es?mid=a10708010100
