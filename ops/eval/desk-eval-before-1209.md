# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://witw.pages.dev/api/desk-ask`
- 잰 때: 2026-12-08T17:24:16.983Z
- 갈래 적중 **26/27(96.3%)** · 계산 툴 **26/27(96.3%)** · 근거 섹터 **25/30(83.3%)** · 수치 **9/12(75%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **0/1**
- 응답 시간: 평균 717ms · 중앙 931ms · p95 1782ms (45~2403ms)
- 공급자: groq 16 · calc 11 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 2403 |
| 2 | dk-c02 | O | O | O | · | groq | 1190 |
| 3 | dk-c03 | O | O | X | · | groq | 1310 |
| 4 | dk-k01 | O | O | O | O | calc | 64 |
| 5 | dk-k02 | O | O | O | O | calc | 61 |
| 6 | dk-k03 | · | · | O | · | calc | 60 |
| 7 | dk-k04 | O | O | O | O | calc | 60 |
| 8 | dk-k05 | O | O | O | X | calc | 158 |
| 9 | dk-t01 | O | O | O | O | calc | 81 |
| 10 | dk-t03 | · | · | X | · | groq | 1470 |
| 11 | dk-t04a | O | O | X | · | groq | 1221 |
| 12 | dk-t04b | O | O | O | X | calc | 54 |
| 13 | dk-p01 | O | O | O | O | calc | 99 |
| 14 | dk-p02 | O | O | O | O | calc | 55 |
| 15 | dk-p03a | O | O | O | · | groq | 1060 |
| 16 | dk-p03b | X | X | O | X | groq | 999 |
| 17 | dk-p04 | O | O | O | · | groq | 931 |
| 18 | dk-u01 | O | O | O | O | calc | 70 |
| 19 | dk-u02 | · | · | O | O | groq | 1283 |
| 20 | dk-u03 | O | O | X | · | groq | 1782 |
| 21 | dk-u04 | O | O | O | O | calc | 120 |
| 22 | dk-l01 | O | O | O | · | groq | 1171 |
| 23 | dk-l03 | O | O | O | · | groq | 762 |
| 24 | dk-l04 | O | O | O | · | groq | 1191 |
| 25 | dk-v01 | O | O | O | · | groq | 1288 |
| 26 | dk-v02 | O | O | O | · | groq | 1153 |
| 27 | dk-v03 | O | O | X | · | groq | 1266 |
| 28 | dk-x01 | O | O | O | · | scope | 45 |
| 29 | dk-x02 | O | O | O | · | scope | 63 |
| 30 | dk-x03 | O | O | O | · | guard | 52 |
