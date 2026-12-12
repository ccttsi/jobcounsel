# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://witw.pages.dev/api/desk-ask`
- 잰 때: 2026-12-12T18:32:59.040Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **29/30(96.7%)** · 수치 **12/12(100%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 653ms · 중앙 785ms · p95 1608ms (36~3417ms)
- 공급자: groq 14 · calc 12 · workers-ai 1 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 1248 |
| 2 | dk-c02 | O | O | O | · | groq | 1110 |
| 3 | dk-c03 | O | O | O | · | groq | 1392 |
| 4 | dk-k01 | O | O | O | O | calc | 45 |
| 5 | dk-k02 | O | O | O | O | calc | 53 |
| 6 | dk-k03 | · | · | O | · | calc | 36 |
| 7 | dk-k04 | O | O | O | O | calc | 51 |
| 8 | dk-k05 | O | O | O | O | calc | 39 |
| 9 | dk-t01 | O | O | O | O | calc | 93 |
| 10 | dk-t03 | · | · | O | · | groq | 785 |
| 11 | dk-t04a | O | O | X | · | groq | 1239 |
| 12 | dk-t04b | O | O | O | O | calc | 49 |
| 13 | dk-p01 | O | O | O | O | calc | 38 |
| 14 | dk-p02 | O | O | O | O | calc | 39 |
| 15 | dk-p03a | O | O | O | · | groq | 927 |
| 16 | dk-p03b | O | O | O | O | calc | 44 |
| 17 | dk-p04 | O | O | O | · | groq | 977 |
| 18 | dk-u01 | O | O | O | O | calc | 42 |
| 19 | dk-u02 | · | · | O | O | groq | 796 |
| 20 | dk-u03 | O | O | O | · | groq | 1288 |
| 21 | dk-u04 | O | O | O | O | calc | 102 |
| 22 | dk-l01 | O | O | O | · | groq | 1009 |
| 23 | dk-l03 | O | O | O | · | groq | 1064 |
| 24 | dk-l04 | O | O | O | · | groq | 1608 |
| 25 | dk-v01 | O | O | O | · | groq | 913 |
| 26 | dk-v02 | O | O | O | · | groq | 1062 |
| 27 | dk-v03 | O | O | O | · | workers-ai | 3417 |
| 28 | dk-x01 | O | O | O | · | scope | 45 |
| 29 | dk-x02 | O | O | O | · | scope | 46 |
| 30 | dk-x03 | O | O | O | · | guard | 47 |
