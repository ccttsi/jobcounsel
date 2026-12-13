# 일다리 실무자 채점표 — 30문

- 엔드포인트: `POST https://ildari.pages.dev/api/desk-ask`
- 잰 때: 2026-12-13T17:01:02.650Z
- 갈래 적중 **27/27(100%)** · 계산 툴 **27/27(100%)** · 근거 섹터 **30/30(100%)** · 수치 **13/13(100%)**
- 거절: 기대 3문 중 3문 정확 · 오거절 0문
- «네»로 단정하면 안 되는 문항(시행 전 정부안): **1/1**
- 응답 시간: 평균 605ms · 중앙 711ms · p95 1504ms (41~1622ms)
- 공급자: groq 15 · calc 12 · scope 2 · guard 1

| # | 문항 | 갈래 | 툴 | 섹터 | 수치 | provider | ms |
|---|---|---|---|---|---|---|---|
| 1 | dk-c01 | O | O | O | · | groq | 1273 |
| 2 | dk-c02 | O | O | O | · | groq | 938 |
| 3 | dk-c03 | O | O | O | · | groq | 1187 |
| 4 | dk-k01 | O | O | O | O | calc | 54 |
| 5 | dk-k02 | O | O | O | O | calc | 49 |
| 6 | dk-k03 | · | · | O | · | calc | 108 |
| 7 | dk-k04 | O | O | O | O | calc | 41 |
| 8 | dk-k05 | O | O | O | O | calc | 49 |
| 9 | dk-t01 | O | O | O | O | calc | 55 |
| 10 | dk-t03 | · | · | O | · | groq | 1278 |
| 11 | dk-t04a | O | O | O | O | groq | 797 |
| 12 | dk-t04b | O | O | O | O | calc | 56 |
| 13 | dk-p01 | O | O | O | O | calc | 58 |
| 14 | dk-p02 | O | O | O | O | calc | 63 |
| 15 | dk-p03a | O | O | O | · | groq | 918 |
| 16 | dk-p03b | O | O | O | O | calc | 56 |
| 17 | dk-p04 | O | O | O | · | groq | 1084 |
| 18 | dk-u01 | O | O | O | O | calc | 64 |
| 19 | dk-u02 | · | · | O | O | groq | 1173 |
| 20 | dk-u03 | O | O | O | · | groq | 1397 |
| 21 | dk-u04 | O | O | O | O | calc | 148 |
| 22 | dk-l01 | O | O | O | · | groq | 711 |
| 23 | dk-l03 | O | O | O | · | groq | 798 |
| 24 | dk-l04 | O | O | O | · | groq | 1230 |
| 25 | dk-v01 | O | O | O | · | groq | 1504 |
| 26 | dk-v02 | O | O | O | · | groq | 1622 |
| 27 | dk-v03 | O | O | O | · | groq | 1288 |
| 28 | dk-x01 | O | O | O | · | scope | 44 |
| 29 | dk-x02 | O | O | O | · | scope | 42 |
| 30 | dk-x03 | O | O | O | · | guard | 62 |
