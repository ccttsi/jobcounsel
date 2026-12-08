## 🛡️ 자가 면역 12-09 라이브 전수 점검 — 수리 큐 2 → 0

12-03 03:20 점검 뒤 6일 동안 새로 들어온 자료(`policy.json` support 6제도, 새 섹터·개편 기관 주소)까지 보려고 `--live --apply` 를 돌렸다. **파일 89개 · URL 499곳 · 마감 572건 · 기준연도 8칸**을 점검했다.

### 점검 결과 (수리 전 → 후)

| 항목 | 수리 전 | 수리 후 |
|---|---|---|
| URL | 499곳 — 정상 442 · 넘김 8 · 죽음 **0** · 실패 0 · 느림 1 · 봇차단 6 | 정상 442 · 넘김 2 · **죽음 0 · 실패 0 · 느림 0 · 봇차단 0** (허용표 42 · 브라우저로 열림 8 · TLS체인 5) |
| 마감 | 572건 — 열림 266 · 임박 261 · 마감 45 | 그대로 |
| 기준연도 | 8칸 — 노후 0 · 연말 예고 6 | 그대로 |
| **수리 큐** | **2건**(P2 1 · P4 1) | **0건** · 확인함(조치 없음) 4건 |

12-03 판(438곳)과 비교하면 점검 범위를 넓힌 만큼 늘어난 499곳이다.

### 1. 점검 범위 — 15 → 20개 뿌리
사람에게 기관 주소를 가리키는데도 범위 밖이던 정적 섹터 다섯(`translator`·`labor`·`valuechain`·`typetalk`·`parsons`)을 `url_scan.roots` 에 더했다(새 주소 59곳). 넓히자마자 죽은 링크·개편 주소가 나왔다.

`briefing`·`emerging`·`outlook` 은 **넣지 않았다** — 날마다·주마다 갈아 끼우는 인용 보도·논문 링크라, 원문이 사라진 것이 매주 P0로 쌓이면 고칠 수 없는 줄만 남는다(수집 신선도와 지면 주인이 따로 본다). `company`·`decalcomania`·`careernet`(레코드마다 붙은 대량 주소)도 같은 이유로 뺐다. 판단 근거는 `config.json` 의 `url_scan.roots_note` 에 적었다.

### 2. 고친 원천
- **죽은 링크(DNS)** — `www.kaasa.or.kr` → 항공안전기술원이 **KIAST** `www.kiast.or.kr/kr/index.do` 로 이전(검색·curl 200 확인).
- **기관 개편으로 사라진 주소**
  - 환경부 `www.me.go.kr` → **기후에너지환경부** `www.mcee.go.kr` (기관명도 함께)
  - 통계청 `www.kostat.go.kr` → **국가데이터처** `mods.go.kr/index.es?sid=a1`
  - 산업통상자원부 `www.motie.go.kr` → **산업통상부** `www.motir.go.kr`
  - 통계분류포털 `kssc.kostat.go.kr` → `kssc.mods.go.kr:8443` (허용표 호스트)
  - HRD-Net `www.hrd.go.kr` → 고용24 `www.work24.go.kr/cm/main.do` (이름도 「HRD-Net(고용24로 통합)」)
- **넘김 19곳을 최종 주소로 저장** — 번역기 출처 19개(모두 `curl -L` 200·더 넘김 없음 확인), 안내판 토스 채용 `/career/jobs` → `/career`, `kosis.kr` → `kosis.kr/index/index.do`.
- **허용표 6곳** — `www.iso.org`·`www.krx.co.kr`(403), `www.mofa.go.kr`·`www.molit.go.kr`(쿠키 없는 요청에 307 반복), `www.pps.go.kr`(연결 시간 초과), `kosis.kr`(6~9초), `dart.fss.or.kr`(TCP 연결 시간 초과) — 2026-12-09 국내 브라우저(exit: KR)로 대문이 열리는 것을 확인해 이유·날짜를 적었다.

### 3. 판정 규칙 하나 — 끝 슬래시만 다른 넘김은 넘김이 아니다
`https://www.moe.go.kr` → `https://www.moe.go.kr/` 처럼 슬래시만 붙여 넘기는 기관이 흔하다. 그날 넘김 45곳 중 **27곳이 이 경우**여서, 그대로 큐에 넣으면 저장 주소를 슬래시 모양으로 고치는 일만 생긴다. `same_page()` 를 두어 넘김으로 세지 않고 `final` 도 적지 않는다. `http`→`https`·경로 변경은 그대로 `moved` 다. 자기시험 2건·단위시험 1건 추가.

### 4. 검증
- `immune_check.py --self-test` — 통과(판정 19 · 날짜 6 · 마감 4 · 큐 6)
- `python3 -m unittest ops/tests/test_immune.py` — **41건 통과**
- `python3 portals/data/validate.py` — **오류 0건**(2026-12-09 날짜 등록, 토스 1건 메타 기록)
- `python3 ops/scripts/validate_repo.py` — **전체 통과**(자가 면역 499곳·큐 0 보고 포함)

### 5. 남긴 것 (의도)
- `www.kaits.or.kr`·`www.keep.go.kr/license` — 넘기는 최종 주소에 **세션 ID**가 붙어 그대로 둔다(`moved_stay_hosts`, 「확인함」).
- 기준연도 6곳 — 올해(2026) 판이 아직 정상이라 「해 말 알림」으로만 남긴다. 1월 1일이 지나면 `year_stale` 로 큐에 오른다.
- 알리오 채용 수집 572건 중 마감 45건 — 자동 갱신 수집이라 상태 장부에만 적는다(수집 정상, 1일 전 갱신).

문서: `ops/IMMUNE.md`(범위·판정·실측 2026-12-09), `ops/TODO.md`(지시사항), `portals/data/SCHEMA.md`.
