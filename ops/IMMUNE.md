# 🛡️ 자가 면역 점검 — 죽은 링크 · 마감 경과 · 기준연도 노후

자료실은 43개 섹터의 JSON·공고·안내판·법령 URL·기준연도로 이루어져 있다. 그 값들은 바깥 세상(기관 홈페이지·법령·고시·채용 공고)을 가리키므로 **가만히 두면 낡는다** — 기관이 사이트를 옮기고, 공고가 닫히고, 해가 바뀌어 최저임금·중위소득 판이 새로 나온다. 이 점검기는 그 낡음을 사람이 알아채기 전에 주기적으로 찾아 **수리 큐**에 적는다.

> 원칙: **자동으로 고치지 않고, 자동으로 찾아 적는다.** 원본 수집 파일(브리핑·알리오 등)은 건드리지 않는다 — 매일 도는 수집과 같은 파일을 두 곳에서 쓰면 서로 덮어쓴다. 「마감」 표시도 상태 장부(`ops/immune/state.json`)에만 남긴다.

## 한눈에

| 무엇 | 어디 | 어떻게 |
|---|---|---|
| 점검기 | `ops/scripts/immune_check.py` | 수집·판정·큐 생성 (표준 라이브러리만, curl 있으면 curl) |
| 판정 기준 | `ops/immune/config.json` | 범위(어느 파일의 어느 링크 칸)·임계값·허용표·마감 원천 |
| 기계용 리포트 | `ops/immune/report.json` | URL·마감·연도·신선도 전수 + 요약 + 큐 |
| 사람용 수리 큐 | `ops/immune/queue.md` | 우선순위 P0~P4, 항목마다 출처·할 일 |
| 상태 장부 | `ops/immune/state.json` | 죽은·막힌 링크의 처음 본 날, 마감 표시된 항목 |
| 마지막 실제 점검 결과 | `ops/immune/cache/http.json` | URL별 HTTP 결과(정적 모드가 이걸 읽는다) |
| CI | `validate_repo.py --only immune` (`json`에 함께 돈다) | 판정 자기시험 + 저장본 정합성 (네트워크 0) |
| 주 1회 실제 점검 | `.github/workflows/immune-weekly.yml` — **아직 미등록**: GitHub App 에 `workflows` 권한이 없어 `docs/immune-workflows/` 에 두었다(등록법은 그 README) | 월 05:40 KST · `--live --apply` 로 리포트·큐·상태·TODO 갱신 |

```bash
python3 ops/scripts/immune_check.py --self-test        # 판정 규칙 자기시험 (네트워크 0)
python3 ops/scripts/immune_check.py                    # 정적 — 데이터 점검 + 마지막 URL 결과로 리포트·큐
python3 ops/scripts/immune_check.py --live --apply     # 실제 URL 점검 + 상태 장부·TODO 요약 줄
python3 ops/scripts/immune_check.py --live --limit 100 --offset 200   # 조각 실행(캐시만 채운다)
python3 ops/scripts/immune_check.py --recheck --limit 40                # 실패·시간 초과를 천천히 다시 열기
python3 ops/scripts/validate_repo.py --only immune     # 저장본이 자기 안에서 맞는가
```

## 무엇을 어떻게 판정하나

### ① URL 생존 — 「죽었다」와 「막혔다」와 「느리다」를 섞지 않는다

| 판정 | 뜻 | 큐 | 예 |
|---|---|---|---|
| `ok` | 2xx | — | — |
| `moved` | 넘겨서 열린다 | P4 한 줄로 묶음 | `http://kt.com` → `https://www.kt.com/` |
| `blocked` | 401·403·405·406·429·503 | P2 | indeed·jobplanet·kind.krx — 봇 차단 |
| `blocked_browser` | 위가 브라우저 UA로는 열린다 | — (조치 없음) | jasoseol·rememberapp |
| `blocked_allowlisted` | config 허용표에 이유와 함께 올린 호스트 | — | — |
| `dead` | 404·410·451·**DNS 없음** | **P0** | `hrd.korcham.net`(NXDOMAIN) |
| `error` | 연결 거부·끊김·TLS·5xx·400 | P1 | 잘못된 인증서, 닫힌 포트 |
| `timeout` | 제한 시간 안에 응답 없음 | P2 | 지역·기관 차단 가능 |
| `unverified` | 이 환경에서 IPv6 미지원 등 | — (판정 못 함) | — |

- **오탐 방지 3단**: ① 한꺼번에 열다 생긴 끊김은 한 번 더 연다 ② 403·429는 브라우저 UA로 다시 열어 `blocked_browser`로 가른다 ③ 실패·시간 초과는 `--recheck`로 **천천히(동시 3·1.5배 시간)** 다시 열어, 두 번째에도 실패한 것만 실패로 확정한다.
- **상대 서버를 두들기지 않는다**: 호스트마다 동시 2, 전체 동시 4(이 환경의 연결 한도 실측 — 12로 올리면 정상 사이트가 「끊김」으로 잘못 잡혔다).
- **범위**: 「자료실이 사람에게 가리키는 링크」— 안내판(`portals`)·법령(`law`·`posting`)·제도 원문(`policy-match`·`first-day`·`kdt-calc`)·자격(`cert`)·산업·훈련·커리어넷 등 15개 뿌리의 링크 칸. 기업 명함첩(9,137곳)·커리어데칼코마니(1,923곳)·커리어넷 원천(1,007곳)처럼 **레코드마다 붙은 주소는 수집기가 다시 받을 때 갱신되는 값**이라 점검 범위에서 뺐다(호스트 상한 30곳으로 같은 호스트의 대표 주소만 본다).
- 지금 실측: 자료 6,882개 고유 URL 중 **483곳**을 점검 대상으로 잡았다.

### ② 마감 — 지난 것과 곧 닫히는 것

| 원천 | 마감 칸 | 「마감」 표시 | 큐 |
|---|---|---|---|
| 알리오 공공기관 채용(`data/openapi/alio/recruitment.json`) | `pbancEndYmd` | O (상태 장부) | 요약 1줄 |
| 국가자격 시험일정(`data/openapi/qnet/exam-schedule.json`) | `pracExamEndDt`·`docExamEndDt` | X (기록 보존) | — |
| 제도·자료의 `deadline`·`apply_end`·`end_date` 등 | 해당 칸 | O | 항목마다 |

- **날마다 자동 갱신되는 수집은 개별 줄을 큐에 쏟지 않는다** — 알리오 578건 중 7일 안 마감이 293건이라, 개별 줄로 넣으면 큐가 못 쓰게 된다. 원천마다 **요약 한 줄**(마감 N · 임박 M · 열림 K)만 남기고, 개별 「마감」은 상태 장부에 적는다.
- 시험일정처럼 **지난 회차를 남기는 것이 맞는 자료**는 마감으로 표시하지 않는다(`closable: false`).

### ③ 기준연도·신선도

- `year`·`minimum_wage.year`·`median.year`·`meta.appliesFrom` 같은 **해마다 바뀌는 규정의 기준연도**가 올해보다 뒤처지면 `year_stale`(P2), 해가 바뀌기 전(연말 45일)이면 `year_expiring`(P3 한 줄로 묶음).
- 파일 이름에 박힌 연도(`rules-2026.json`·`schedule-2027.json`)도 본다 — 작년 판이 남아 있으면 잡는다.
- 자료 머리의 기준일(`updated_at`·`checked_at`·`built` …)이 120일을 넘으면 참고, **365일을 넘으면 P3**.

## 수리 큐 읽는 법

`ops/immune/queue.md` — 위에서부터 급하다.

| 우선순위 | 무엇 | 할 일 |
|---|---|---|
| **P0** | 죽은 링크(DNS·404) | 주소를 고치거나, 폐지된 자료면 링크를 뺀다(출처는 남긴다) |
| **P1** | 연결 실패(TLS·5xx)·곧 마감 | 대체 주소 확인 / 화면·브리핑 반영 |
| **P2** | 봇 차단·시간 초과·기준연도 노후 | 브라우저로 확인(차단이면 허용표) / 올해 값으로 갱신 |
| **P3** | 마감 표시·신선도·연말 갱신 예고 | 다음 수집 때 함께 |
| **P4** | 넘김 주소·자동 갱신 수집 요약 | 참고 |

큐는 `ops/TODO.md` 맨 위의 **「🛡️ 자가 면역 점검」** 칸에도 숫자로 요약된다(`--apply`가 갱신). 실제 고친 결과는 원천 파일에 반영하고, 다음 점검에서 큐에서 사라지는지로 확인한다.

## 허용표(`allowlist_hosts`)에 올리는 기준

- **브라우저로는 열리는데 봇만 막는 호스트**만 올린다. 이유(`reason`)와 올린 날(`since`)을 반드시 적는다.
- 「죽은 것 같다」를 허용표로 덮지 않는다 — 죽은 링크는 고치는 것이 맞다.
- UA 재점검(`blocked_browser`)으로 열리면 허용표에 올릴 필요가 없다(자동으로 큐에서 빠진다).

## 새 원천을 더할 때

1. `config.json`의 `url_scan.roots`(링크)·`deadline_sources`(마감)·`year_sources`(기준연도) 중 알맞은 곳에 한 줄.
2. `deadline_sources`는 `list`(항목 배열 경로)·`end_fields`·`start_fields`·`id_fields`·`title_fields`, 그리고 **`closable`(마감 표시를 남길지)**·`auto_refresh`(날마다 갱신되는 수집인지)를 적는다.
3. `python3 ops/scripts/immune_check.py --self-test` → `--dry` 로 숫자가 말이 되는지 확인 → `--live --apply`.
4. `python3 ops/tests/test_immune.py` · `validate_repo.py --only immune` 통과.

## 지금 실측 (2026-11-30 첫 점검)

| 항목 | 값 |
|---|---|
| 점검 파일 | 83개 (URL·마감·연도·신선도 원천) |
| URL | **483곳** — 정상 264 · 넘김 129 · 죽음 **17** · 실패 **24** · 느림 29 · 차단 17(+허용 1·브라우저로 열림 2) |
| 마감 | **578건**(알리오 공고) — 열림 285 · 7일 안 마감 293 · **마감 0** (시험일정 158건은 기록 보존이라 세지 않는다) |
| 기준연도 | 8칸 — 노후 0 · 연말 갱신 예고 7칸(2026년 판 6곳, `rules-2026` 은 파일 이름·시행일 두 칸) |
| 신선도 | 83파일 점검 — 기준일 120일 초과 0 · 365일 초과 0 |
| 수리 큐 | **90건** — P0 17 · P1 24 · P2 46 · P3 1 · P4 2 |

대표 죽은 링크: `hrd.korcham.net`·`www.kcpi.or.kr`·`recruit.posco.co.kr`·`www.unico.co.kr`·`www.bctp.or.kr`(DNS 없음), `www.kcla.kr`·`www.ikpe.or.kr/index.asp`·`youth.incheon.go.kr/...`(404).

## 한계

- **봇 차단은 죽음이 아니다** — 403·429는 「사람이 브라우저로 확인」으로 남긴다. 자동으로 「죽었다」고 단정하지 않는다.
- **지역·기관 차단**은 이 점검 환경에서 시간 초과로 보인다(예: 일부 `*.work.go.kr`·`local.gosi.go.kr`). P2로 두고 사람이 확인한다.
- 실제 응답은 그날 네트워크에 따라 달라진다 — 그래서 CI는 리포트 **정합성**만 보고, 생존 점검은 주 1회 workflow가 맡는다. 그 workflow 는 `workflows` 권한이 없어 아직 등록 전이다(`docs/immune-workflows/`). 등록 전까지는 **손으로 `--live --apply` 를 돌린다**.
- 레코드마다 붙은 대량 주소(기업 홈페이지 등)는 범위 밖이다 — 수집기가 다시 받을 때 갱신된다.
