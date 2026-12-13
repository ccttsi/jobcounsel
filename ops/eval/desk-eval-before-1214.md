# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://witw.pages.dev/api/desk-ask`
- 잰 때: 2026-12-13T16:12:50.223Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **30/30(100%)** · 수치 **12/12(100%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 673ms · 중앙 661ms · p95 1529ms (42~1794ms)
- 공급자: groq 15 · calc 12 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 1528 |
| 2 | dk-c02 | O | O | O | · | groq | 1080 |
| 3 | dk-c03 | O | O | O | · | groq | 1515 |
| 4 | dk-k01 | O | O | O | O | calc | 56 |
| 5 | dk-k02 | O | O | O | O | calc | 49 |
| 6 | dk-k03 | · | · | O | · | calc | 42 |
| 7 | dk-k04 | O | O | O | O | calc | 53 |
| 8 | dk-k05 | O | O | O | O | calc | 57 |
| 9 | dk-t01 | O | O | O | O | calc | 52 |
| 10 | dk-t03 | · | · | O | · | groq | 1358 |
| 11 | dk-t04a | O | O | O | · | groq | 1234 |
| 12 | dk-t04b | O | O | O | O | calc | 86 |
| 13 | dk-p01 | O | O | O | O | calc | 52 |
| 14 | dk-p02 | O | O | O | O | calc | 80 |
| 15 | dk-p03a | O | O | O | · | groq | 1022 |
| 16 | dk-p03b | O | O | O | O | calc | 53 |
| 17 | dk-p04 | O | O | O | · | groq | 952 |
| 18 | dk-u01 | O | O | O | O | calc | 51 |
| 19 | dk-u02 | · | · | O | O | groq | 1195 |
| 20 | dk-u03 | O | O | O | · | groq | 1201 |
| 21 | dk-u04 | O | O | O | O | calc | 144 |
| 22 | dk-l01 | O | O | O | · | groq | 1404 |
| 23 | dk-l03 | O | O | O | · | groq | 661 |
| 24 | dk-l04 | O | O | O | · | groq | 1529 |
| 25 | dk-v01 | O | O | O | · | groq | 1441 |
| 26 | dk-v02 | O | O | O | · | groq | 1794 |
| 27 | dk-v03 | O | O | O | · | groq | 1315 |
| 28 | dk-x01 | O | O | O | · | scope | 46 |
| 29 | dk-x02 | O | O | O | · | scope | 43 |
| 30 | dk-x03 | O | O | O | · | guard | 85 |
