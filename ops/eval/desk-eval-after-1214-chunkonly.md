# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://ildari.pages.dev/api/desk-ask`
- 잰 때: 2026-12-13T17:01:02.578Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **30/30(100%)** · 수치 **12/13(92.3%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 656ms · 중앙 852ms · p95 1709ms (38~1877ms)
- 공급자: groq 15 · calc 12 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 1877 |
| 2 | dk-c02 | O | O | O | · | groq | 996 |
| 3 | dk-c03 | O | O | O | · | groq | 1709 |
| 4 | dk-k01 | O | O | O | O | calc | 57 |
| 5 | dk-k02 | O | O | O | O | calc | 78 |
| 6 | dk-k03 | · | · | O | · | calc | 52 |
| 7 | dk-k04 | O | O | O | O | calc | 41 |
| 8 | dk-k05 | O | O | O | O | calc | 55 |
| 9 | dk-t01 | O | O | O | O | calc | 63 |
| 10 | dk-t03 | · | · | O | · | groq | 1085 |
| 11 | dk-t04a | O | O | O | X | groq | 1308 |
| 12 | dk-t04b | O | O | O | O | calc | 52 |
| 13 | dk-p01 | O | O | O | O | calc | 58 |
| 14 | dk-p02 | O | O | O | O | calc | 57 |
| 15 | dk-p03a | O | O | O | · | groq | 1157 |
| 16 | dk-p03b | O | O | O | O | calc | 51 |
| 17 | dk-p04 | O | O | O | · | groq | 966 |
| 18 | dk-u01 | O | O | O | O | calc | 50 |
| 19 | dk-u02 | · | · | O | O | groq | 1132 |
| 20 | dk-u03 | O | O | O | · | groq | 1306 |
| 21 | dk-u04 | O | O | O | O | calc | 157 |
| 22 | dk-l01 | O | O | O | · | groq | 1400 |
| 23 | dk-l03 | O | O | O | · | groq | 852 |
| 24 | dk-l04 | O | O | O | · | groq | 1326 |
| 25 | dk-v01 | O | O | O | · | groq | 1297 |
| 26 | dk-v02 | O | O | O | · | groq | 1294 |
| 27 | dk-v03 | O | O | O | · | groq | 1071 |
| 28 | dk-x01 | O | O | O | · | scope | 51 |
| 29 | dk-x02 | O | O | O | · | scope | 38 |
| 30 | dk-x03 | O | O | O | · | guard | 46 |
