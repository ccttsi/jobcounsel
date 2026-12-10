# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://witw.pages.dev/api/desk-ask`
- 잰 때: 2026-12-10T14:58:43.733Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **27/30(90%)** · 수치 **11/12(91.7%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 884ms · 중앙 954ms · p95 4300ms (41~4569ms)
- 공급자: groq 13 · workers-ai 2 · calc 12 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 3275 |
| 2 | dk-c02 | O | O | O | · | groq | 1171 |
| 3 | dk-c03 | O | O | O | · | workers-ai | 4569 |
| 4 | dk-k01 | O | O | O | O | calc | 65 |
| 5 | dk-k02 | O | O | O | O | calc | 52 |
| 6 | dk-k03 | · | · | O | · | calc | 41 |
| 7 | dk-k04 | O | O | O | O | calc | 51 |
| 8 | dk-k05 | O | O | O | O | calc | 43 |
| 9 | dk-t01 | O | O | O | O | calc | 42 |
| 10 | dk-t03 | · | · | X | · | groq | 1497 |
| 11 | dk-t04a | O | O | O | · | groq | 1136 |
| 12 | dk-t04b | O | O | O | O | calc | 57 |
| 13 | dk-p01 | O | O | O | O | calc | 72 |
| 14 | dk-p02 | O | O | O | O | calc | 64 |
| 15 | dk-p03a | O | O | O | · | groq | 954 |
| 16 | dk-p03b | O | O | O | O | calc | 62 |
| 17 | dk-p04 | O | O | O | · | groq | 1118 |
| 18 | dk-u01 | O | O | O | O | calc | 60 |
| 19 | dk-u02 | · | · | O | X | groq | 974 |
| 20 | dk-u03 | O | O | O | · | groq | 966 |
| 21 | dk-u04 | O | O | O | O | calc | 116 |
| 22 | dk-l01 | O | O | O | · | groq | 991 |
| 23 | dk-l03 | O | O | O | · | groq | 1129 |
| 24 | dk-l04 | O | O | O | · | workers-ai | 4300 |
| 25 | dk-v01 | O | O | O | · | groq | 1357 |
| 26 | dk-v02 | O | O | X | · | groq | 1135 |
| 27 | dk-v03 | O | O | X | · | groq | 1076 |
| 28 | dk-x01 | O | O | O | · | scope | 53 |
| 29 | dk-x02 | O | O | O | · | scope | 55 |
| 30 | dk-x03 | O | O | O | · | guard | 49 |
