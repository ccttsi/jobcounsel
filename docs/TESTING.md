# TESTING.md — 테스팅 정본

> **자리** — 이 저장소의 테스트·검증에 관한 **정본**. «무엇을 언제 어떻게 재고, 무엇이 머지를 막는가»를 적는다.
> 상위 규범은 [`CONSTITUTION.md`](../CONSTITUTION.md) 제6조 6-4(머지 조건)와 §7(자가검증 체크리스트).
> 검사마다 «무엇을 보나 / 실패하면 어떻게 고치나»의 전체 표는 [`ops/CI.md`](../ops/CI.md)에 있다. 이 문서는 **입구**다.
>
> **갱신 규칙** — 검사·게이트·시험을 새로 만들거나 강화하면 **PR 마감 전** 이 문서 §1·§2에 «무엇을 재는가 / 어디서 도는가 / 고의 위반으로 잡히는가»를 더한다([`AGENTS.md`](../AGENTS.md) 「의무 기록 규칙」).

## 0. 세 층 — 어디까지 재고 어디서 멈추나

| 층 | 재는 것 | 도구 | 언제 |
|---|---|---|---|
| ① 정적 | 글자로 잴 수 있는 것 — JSON·저작권 Track·JS/CSS 문법·공통 셸·금지 모션·정렬 기준점·문구·개수·시행일·법정 수치·차단 규칙·사본 동기 | `ops/scripts/validate_repo.py` (+ `ops/tests/`) | 커밋 전 늘, CI `static-checks` |
| ② 실화면 | 브라우저가 실제로 그린 것 — 콘솔 오류·404·가로 넘침·44px·화면 분량·공통 요소 동작·좌표 | `ops/scripts/smoke_test.py` · `ops/qa/*.py` · `ops/qa/audit.js` | PR 전, CI `smoke-tests` |
| ③ 라이브 | 배포본이 지금 열리는가 — 200·오늘 자료·차단 404 | `ops/scripts/health_check.py` · `ops/qa/internal_exposure_probe.py` | 머지 뒤, 매일 06:30 KST |

**CI 초록불은 머지 조건의 한 칸일 뿐이다.** 미적 판정(6대 과제·한 톤·눈에 거슬림)은 CI가 재지 않는다 — 사람이 캡처를 열어 보고 §7에 적는다.

## 1. 명령 한 장

```bash
# ① 정적 — 커밋 전에 늘
python3 ops/scripts/validate_repo.py                    # 전체(2026-12-05 기준 약 40초)
python3 ops/scripts/validate_repo.py --only json,license,js          # CI static-checks와 같은 범위
python3 ops/scripts/validate_repo.py --only shell,motion,anchor      # 공통 셸·금지 모션·정렬 기준점
python3 ops/scripts/validate_repo.py --only expose                   # 내부 문서 차단 규칙
python3 ops/scripts/validate_repo.py --only pii                      # 개인정보 마스킹
python3 ops/scripts/validate_repo.py --only dates,license             # 시행일·저작권 Track
python3 ops/scripts/validate_repo.py --only role --pr-json pr.json    # PR 라벨 역할 가드레일
python3 -m unittest discover -s ops/tests -p "test_*.py" -v           # 검사 로직 자체의 고의 위반 시험

# ② 실화면 — PR 전에 (pip install playwright && python -m playwright install chromium 먼저)
python3 ops/scripts/smoke_test.py                       # 저장소를 로컬 서버로 띄워 390·1280으로 잰다
python3 ops/scripts/smoke_test.py --pages "/briefing/" --no-sweep   # 한 지면만 빠르게
python3 ops/scripts/smoke_test.py --jobs 1              # 병렬 없이 한 줄(원인 좁힐 때)
node ops/qa/audit.js theory/ briefing/                  # 폭 6종×테마 2종 실측(넘침·44px·도표숫자·화면 분량)
node ops/qa/look.js                                     # 겉틀 통일성(단추·글꼴·바탕·제목 크기)
python3 ops/qa/shared_ui_probe.py                       # 공통 UI·모션 실증(방치 모션·테마 전환·보조 액션 좌표)
python3 ops/qa/internal_exposure_probe.py --base https://witw.pages.dev/   # 라이브 404/200
python3 ops/qa/pii_guard_probe.py                       # 지면 입력칸 마스킹 안내·값 불변
python3 ops/qa/linkload_probe.py                        # 다음 자료 미리 받기(절약 모드·2g 포함)
python3 ops/qa/deeplink_probe.py                        # 딥링크·뒤로가기 상태
python3 ops/qa/main_search_probe.py                     # 대문 빠른 검색
python3 ops/scripts/synonym_eval.py                     # 상담 은어·동의어 사전 채점(손으로 돌리고 숫자를 기록)
node ops/qa/albarush_sim.mjs                            # 알바러시 6개 매장 1,000회 헤드리스 시뮬·어뷰징 필터·서버 채점 검증
node ops/qa/albarush_playtest.mjs --base http://127.0.0.1:8788  # 알바러시 3뷰포트(1280×720·844×390·390×844) 실화면 검증

# ③ 라이브
python3 ops/scripts/health_check.py                     # 대문 + 장부의 지면 전부 200, 오늘 자료 여부
```

- `smoke_test.py`는 «칸»(화면 × 폭)을 thread로 나눠 동시에 잰다 — 기본은 CPU 수(최대 4), `--jobs N`·`JC_SMOKE_JOBS`로 조절. 결과·판정·출력 순서는 예전과 같다.
- 실패 화면을 남기려면 `--shot-dir <폴더>` (CI는 실패 시 `smoke-failure-shots` 산출물로 올린다).
- 로컬에 `node`가 없으면 JS·차단 규칙 검사 일부가 «건너뜀»으로 지나간다. **배포 전에는 node가 있는 환경이나 CI에서 돌린다.**

## 2. CI가 무엇을 도나

| 워크플로 | 언제 | 무엇 | 실패하면 |
|---|---|---|---|
| **`ci-gate` → `static-checks`** | PR(opened·synchronize·reopened·labeled·unlabeled·edited), `main` push, 수동 | `validate_repo.py --only json,license,js,role` (PR이면 제목·라벨·바뀐 파일을 함께 읽는다) + `js`에 함께 붙은 `css`·`shell`·`motion`·`anchor`·`expose`·`pii`·`gate`·`answercheck`·`qtype`·`router`·`graph`·`preload`·`immune`·`ildari` | JSON 고치기 / 라이선스 Track 내리기 / 규칙을 고치거나 예외를 `ops/css-allow.tsv`에 이유와 함께 |
| **`ci-gate` → `smoke-tests`** | 같은 때 | 한글 글꼴 설치 → Playwright Chromium → `smoke_test.py` (390·1280) + `shared_ui_probe.py` | 실패 그림(`smoke-failure-shots`)을 열어 고친다 |
| **`Cloudflare Pages: witw·ildari·durumodu·landofy·albarush`** | PR마다(5개 프로젝트 각각) | 미리보기 배포가 서는지 | 빌드 로그를 본다 — 대개 잘못된 파일 경로·큰 파일·함수 문법 |
| `health-check` | 매일 06:30 KST(21:30 UTC), 수동 | 라이브 대문·장부 지면 전부 200, `briefing.json`·`emerging.json`이 오늘 자인지 | Actions 요약 표에서 실패한 지면·자료를 본다(2일 이상 지난 자료는 실패) |
| `deploy-edge` | `main` push 중 `supabase/functions/**`가 바뀔 때, 수동 | 바뀐 Edge Function을 Supabase에 올리고 잘못된 요청에 5xx가 아닌지 확인 | 함수 로그·`deno check` 경고를 본다(`docs/DEPLOY.md` §5) |
| `openapi-daily` / `-weekly` / `-monthly` | 매일 06:00 KST / 매주 월요일 05:00 KST(일 20:00 UTC) / 매달 28~31일 19:00 UTC(다음 날 04:00 KST) | 공공 Open API 수집·검증·커밋(부분 성공 허용) | 요약 표의 실패 소스만 `--only <소스>`로 다시 받는다 |
| `aup-eval` | 매주 수요일 15:17 KST, 수동 | 비서 성적표(문항을 라이브와 같은 거르개·검색·지침으로 풀게 하고 채점) | 성적표를 보고 규칙·검색·지침을 고친다(사실·수치 판정은 규칙 채점기 몫) |
| `feedback-weekly` | 매주 월요일 08:41 KST | 답 평가(👍/👎) «유형 × 섹터» 묶음만 집계해 보강 후보를 남긴다 | 비밀값·DB 읽기 권한을 본다(질문·답 문장은 DB에도 없다) |
| `android-apk` | `android/**`가 바뀐 PR·`main` push | 홈 위젯 앱 APK 빌드(PR은 산출물, `main`은 릴리스 교체) | 서명 키(`ANDROID_KEYSTORE_B64`·`ANDROID_KEYSTORE_PASS`)·Gradle 로그를 본다 |
| `immune-weekly` | **아직 등록 전** — 최종본은 `docs/immune-workflows/` | URL 생존·마감·기준연도 주간 점검(`--live --apply`) | 등록 전까지는 손으로 `python3 ops/scripts/immune_check.py --live --apply` |

- **PR에 `ci-gate`가 아예 안 뜨면**(빨간불이 아니라 체크 칸이 비어 있음) 고장이 아니라 **충돌 중인 PR**이다 — GitHub은 충돌이 있는 PR에는 `pull_request` 워크플로 run을 만들지 않는다. `gh pr view <번호> --json mergeable,mergeStateStatus`로 확인하고 rebase 후 push하면 그때 돈다. 원인·복구 순서·수동 실행(`gh workflow run ci-gate.yml --ref <브랜치>`)은 `ops/CI.md` §1-7.

## 3. 머지 조건 — 하나라도 빨간불이면 머지하지 않는다

| # | 확인 | 통과 기준 |
|---|---|---|
| 1 | `static-checks` | 초록 |
| 2 | `smoke-tests` | 초록 |
| 3~7 | `Cloudflare Pages: witw` · `ildari` · `durumodu` · `landofy` · `albarush` | 다섯 다 초록 |
| 8 | 로컬 `validate_repo.py` 전체 | 실패 0 (**CI에만 맡기지 않고 로컬에서 먼저 돌린다**) |
| 9 | §7 자가검증 체크리스트 | PR 본문에 O/X로 채움, X 0 |
| 10 | 라이브(머지 뒤) | 대표 지면 1~2개 200 · 콘솔 오류 0 · 의도한 변화 확인 |

- 화면을 건드리지 않은 **문서 작업도 1~8은 그대로** 통과해야 한다.
- 브랜치 보호에서 켜는 검사 이름은 **`static-checks`**·**`smoke-tests`**다(워크플로 이름 `ci-gate`).

## 4. 실화면 기준 (390·1280)

| 항목 | 기준 | 재는 곳 |
|---|---|---|
| 콘솔·페이지 오류 | **0** (외부 CDN에서 온 오류는 제외 — 그쪽 사정으로 게이트가 흔들리지 않게) | `smoke_test.py` · `audit.js` |
| 같은 사이트 404 | **0** (깨진 상대경로) | `smoke_test.py` |
| 가로 넘침 | **0px** | `smoke_test.py` · `audit.js` |
| 44px 터치 미달 | **0개** (글 안의 인라인 링크 제외) | 둘 다 |
| 화면이 실제로 그려졌는가 | 장부·카드·기사가 0이 아니어야 한다(JS가 죽으면 0이 되어 잡힌다) | `smoke_test.py` |
| 화면 분량(문서 높이 ÷ 화면 높이) | 큰 화면 **1.5 이하** · 휴대폰 **2.5 이하** (이북·긴글은 예외, 이유를 HANDOFF에) | `audit.js` |
| 도표 숫자 | 폰트·고정폭·자간이 규칙대로(1.2px 넘게 벌어지면 실패) | `smoke_test.py` · `audit.js` |
| 기초 배치 4종 | 카드 밖으로 밀린 컨트롤·글 / 표 칸 아래끝 단차 / 짧은 뱃지 줄바꿈 / 카드 안 좌우 쏠림 = **0** | `smoke_test.py`(전 섹터 스위프) |
| 테마 | 밝게·세피아·어둡게에서 한 톤(색·여백·반경) | `audit.js` · 사람 눈 |
| 공통 UI·모션 | 대문 세 보기에서 방치 모션 트리거 true·움직임 관측, 대표 섹터 테마 전환·카드덱·도구함, 보조 액션 Δx·Δy 0.5px 이하 | `shared_ui_probe.py` |

- **trait-flip «뒤집기(방향 전환+핑퐁)» 시나리오**(`audit.js`): 「장점 → 단점」으로 바꾼 상태와 결과 키워드를 눌러 핑퐁한 상태를 390·1280 두 테마에서 다시 잰다. 결과 카드 하한은 **2장**(2026-12-08 — `validate_repo.py check_trait_flip`이 12-03부터 2~5장을 허용해 3장 하한이 데이터와 어긋나 늘 실패하던 것을 맞춤). 화면 분량·넘침·44px 기준은 위 표 그대로.
- **어느 섹터도 «재지 않는 화면»으로 남지 않는다** — 목록에 없으면 기초 배치 4종은 스위프가 잰다. 둘 다에 없는 섹터가 생기면 `check_page_coverage`가 실패한다.
- 화면별 설계 예외는 «화면 통째»가 아니라 **부모 자리 + 종류 + 짝** 단위로만 뺀다(`DESIGN_EXCEPTIONS`). 같은 화면의 다른 자리가 밀착하면 그대로 걸린다.
  - 2026-12-09 `/parsons/` 참고(예외 아님): 본문 속 용어 낱말 단추(`.gl`)의 누르는 칸을 44px로 넓히며 음수 여백으로 줄 간격(32px)을 지켰다 — 로컬 스모크에서 이웃 줄 낱말의 보이지 않는 여백 겹침이 보일 수 있다. `/parsons/`는 CI 스모크 `PAGES`에 없어 게이트가 아니므로 예외 표에 올리지 않았다(예외 표는 `PAGES` 안 경로만 받는다). 44px 미달은 `audit.js parsons/` 390·1280 모두 0.

## 5. 무엇을 재지 않나 (검사가 못 하는 것)

- **미적 판정** — 6대 과제·자연스러움·눈에 거슬림은 사람이 4배 확대 이음새 컷·상태 전후 컷을 **직접 열어** 본다(`DESIGN.md` §8-0).
- **데이터 내용의 사실 여부** — 숫자가 사실인지, 조문이 현행인지는 저작권 분류·시행일 형식만 본다. 사실 검증은 `collect_gate.py`·사람·공식 출처 대조.
- **문구의 문맥 판단** — 목록에 적어 둔 명백한 오류만 본다(「안 되다/안되다」처럼 문맥을 읽어야 갈리는 것은 일부러 넣지 않았다 — 오탐이 머지를 막으면 게이트를 끄게 된다).
- **정해 둔 사례 밖의 공통 요소** — `shared_ui_probe.py`는 장부(`ops/qa/shared_ui_cases.json`)에 올린 사례만 잰다. 새 공통 요소를 만들었으면 장부에 올린다.
- **죽은 외부 링크** — CI에서는 재지 않는다(외부 응답에 머지가 흔들리지 않게). 주 1회 `immune-weekly`(등록 전이면 손으로)가 맡는다.
- **원문 자리 표기** — 법령 조문·공공데이터·기관 공개문의 표기는 고치지 않는 것이 원칙이라 검사에서 뺀다.

## 6. 새 검사를 더할 때

1. 규칙은 `ops/scripts/`의 스크립트 안에 함수 하나로 넣고, 실패는 `fail("검사이름", "사람이 읽을 문장")`으로 보고한다.
2. **불량 샘플로 잡히는지 확인한다** — 좋은 자료만 통과시키는 시험은 게이트의 일을 확인하지 못한다. `ops/tests/`에 고의 위반 시험을 함께 넣는다.
3. 기존 데이터·지난 보관본 때문에 **거짓 실패**가 나지 않는지 먼저 본다. 과거 기록은 고치지 않고 참고 건수로만 센다.
4. 글자로 잴 수 있는 규칙은 `validate_repo.py` 안의 **순수 함수**로 두고, 화면에서만 잴 수 있는 규칙(좌표·애니메이션·테마)은 `ops/qa/shared_ui_probe.py`에 종류를 더한다.
   새 프로브는 처음에 `gate: false`로 숫자만 보다가, 오탐 0건을 확인한 뒤 `gate`를 올린다.
5. 워크플로 YAML을 고치지 않아도 CI에서 돌게 하려면 **기존 검사 그룹에 붙인다**(`js`에 expose·shell·motion·anchor가, `json`에 gate·answercheck·qtype·router·graph·preload·immune·ildari가 붙어 있는 이유).

## 7. 워크플로 파일을 고칠 때 — 에이전트는 푸시할 수 없다

`.github/workflows/*.yml`은 이 저장소의 GitHub App 권한(`workflows` 없음) 때문에 **에이전트의 푸시가 막힌다.**

- 바꿀 파일의 **최종본과 절차**를 `docs/`에 남긴다(예: `docs/immune-workflows/`·`docs/openapi-workflows/`).
- 태화님께 **한 번의 클릭**(저장소 화면에서 붙여 넣기)으로 부탁하고, 그 전까지는 같은 일을 손으로 돌린다.
- 스크립트 쪽 변경만으로 워크플로 수정 없이 막을 수 있는 결함은 스크립트에서 막는다(워크플로 변경은 두 번째 그물).

## 8. 기록 의무

- 새 검사·게이트·시험 문항을 넣었으면 이 문서 §1·§2와 [`ops/CI.md`](../ops/CI.md) 표에 한 줄씩 더한다.
- 잰 숫자(Δ0.00px·오탐 0·소요 시간·통과 문항)는 **PR 본문에 그대로** 적는다. 「고쳤다」를 눈으로만 판정해 적지 않는다.
- 배포 뒤 라이브 확인 결과는 PR 본문·`design/HANDOFF.md`·노션 개발일지 중 그 작업의 관례에 맞는 곳에 남긴다(`docs/DEPLOY.md` §8).
