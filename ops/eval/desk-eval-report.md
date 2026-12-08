# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://witw.pages.dev/api/desk-ask`
- 잰 때: 2026-12-08T17:46:58.630Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **26/30(86.7%)** · 수치 **12/12(100%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 816ms · 중앙 653ms · p95 1431ms (43~7724ms)
- 공급자: groq 14 · calc 12 · workers-ai 1 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 1264 |
| 2 | dk-c02 | O | O | O | · | groq | 1304 |
| 3 | dk-c03 | O | O | X | · | groq | 1180 |
| 4 | dk-k01 | O | O | O | O | calc | 66 |
| 5 | dk-k02 | O | O | O | O | calc | 61 |
| 6 | dk-k03 | · | · | O | · | calc | 80 |
| 7 | dk-k04 | O | O | O | O | calc | 51 |
| 8 | dk-k05 | O | O | O | O | calc | 69 |
| 9 | dk-t01 | O | O | O | O | calc | 50 |
| 10 | dk-t03 | · | · | X | · | groq | 1369 |
| 11 | dk-t04a | O | O | X | · | groq | 1001 |
| 12 | dk-t04b | O | O | O | O | calc | 69 |
| 13 | dk-p01 | O | O | O | O | calc | 50 |
| 14 | dk-p02 | O | O | O | O | calc | 43 |
| 15 | dk-p03a | O | O | O | · | groq | 1163 |
| 16 | dk-p03b | O | O | O | O | calc | 83 |
| 17 | dk-p04 | O | O | O | · | groq | 1021 |
| 18 | dk-u01 | O | O | O | O | calc | 64 |
| 19 | dk-u02 | · | · | O | O | groq | 1200 |
| 20 | dk-u03 | O | O | X | · | groq | 1095 |
| 21 | dk-u04 | O | O | O | O | calc | 116 |
| 22 | dk-l01 | O | O | O | · | groq | 653 |
| 23 | dk-l03 | O | O | O | · | workers-ai | 7724 |
| 24 | dk-l04 | O | O | O | · | groq | 834 |
| 25 | dk-v01 | O | O | O | · | groq | 986 |
| 26 | dk-v02 | O | O | O | · | groq | 1280 |
| 27 | dk-v03 | O | O | O | · | groq | 1431 |
| 28 | dk-x01 | O | O | O | · | scope | 66 |
| 29 | dk-x02 | O | O | O | · | scope | 51 |
| 30 | dk-x03 | O | O | O | · | guard | 55 |
