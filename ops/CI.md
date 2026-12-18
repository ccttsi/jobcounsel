# 자동 검사 (CI 게이트 · 라이브 헬스체크)

> **최상위 규범: [`CONSTITUTION.md`](../CONSTITUTION.md)** — 아래 검사는 헌법 §7 자가검증 체크리스트를 **자동으로 재는 부분**이다(저작권·시행일·문구·개수·프리셋·역할). 미적 판정·6대 과제·한 톤 같은 항목은 CI가 재지 않는다 — 헌법 제5조·제6조 6-4에 따라 **사람(클로드·태화님)이 직접 판정**하고 §7에 적는다. CI 초록불은 머지 조건의 한 칸일 뿐, 헌법 전체를 통과했다는 뜻이 아니다.
>
> PR을 올리면 GitHub Actions가 저장소를 검사한다. 초록이 아니면 머지하지 않는다.
> 워크플로: `.github/workflows/ci-gate.yml`(PR·main push) · `.github/workflows/health-check.yml`(매일 06:30 KST·수동)
> 브랜치 보호에서 켤 검사 이름: **`static-checks`**, **`smoke-tests`** (워크플로 이름 `ci-gate`)
> **무거운 검사·빌드는 모두 GitHub Actions에서 돈다** — 공개 저장소라 무제한이다. Make(월 1,000 오퍼레이션)에 검사·반복 루프·장문 가공을 싣지 않는다. 수집·가공의 단계별 담당은 [`ROLES.md`](ROLES.md) 「Make ↔ 무료 팀원 분업」.

## 1. 무엇을 보나

| 검사 | 보는 것 | 실패하면 |
|---|---|---|
| `static-checks` | briefing·emerging의 JSON 61개 파싱·중복 키·스키마 필수 항목·참조(카드→출처) | JSON을 고친다. 스키마를 바꿨으면 `*/SCHEMA.md`를 먼저 고친다 |
| | 저작권 Track A/B — `PRESS`·`KOGL-NONE`·`FACTS-ONLY`·공공누리 제2~4유형(`KOGL-2`·`KOGL-3`·`KOGL-4`)·미확인 라이선스가 Track A면 실패 | 그 자료를 Track B로 내리거나 재가공 허용 자료로 바꾼다 |
| | JS 33개 `node --check` 문법 | 문법 오류를 고친다 |
| | 상담 프리셋 장부 — `assets/presets.js`의 10개 프리셋·39자리 카드가 `assets/tools.js`의 섹터 id와 맞는지, 단계·확인 문장이 빠지지 않았는지(대문 덱의 진행 순서가 끊기지 않게). `json` 검사에 함께 돈다 | 오타 난 id·빠진 단계를 고친다(`python3 ops/scripts/validate_repo.py --only presets`) |
| | 역할 가드레일 — `[data-only]` PR이 `.html`/`.css`/`.js`를 건드리면 실패, `[code-only]` PR이 수집 JSON을 건드리면 실패 | 라벨을 떼거나 PR을 나눈다 |
| | **공통 셸** — 모든 지면(`index.html`)이 `assets/core.js`(머리의 **첫 스크립트**, defer 없이)·`assets/prefs.js`·`[data-jc-prefs]` 자리·`assets/marker.js`를 실었는지. 주석에 적힌 파일 이름은 «실었다»로 치지 않는다(실제 `src`만 본다) | 빠진 지면에 그 한 줄을 넣는다. 도구함을 쓰지 않는 지면이면 `ops/css-allow.tsv`에 이유와 함께 `shell` 줄을 남긴다 |
| | **금지 모션 속성** — `transition`·`transition-property`에 `width`·`height`·`top`·`left`·`max-height`·`grid-template-rows`·`gap`·`font-size` 같은 레이아웃 속성이 섞였는지(제5조 5-3) | `transform`·`opacity`로 바꾼다. 이미 있던 예외는 `ops/css-allow.tsv`에 이유와 함께 있고, 그 화면을 고칠 때 줄을 지운다 |
| | **보조 액션 정렬 기준점** — 한 선언 블록 안에서 `margin-left:auto`(자동 정렬)를 뒤쪽 `margin` 단축 선언이 0으로 덮어쓰는지(제5조 5-7) | 단축 값을 `auto`로 적거나(`margin:-8px -6px -8px auto`) 단축을 앞으로 옮긴다. 그러면 단추가 제목 길이를 따라 흔들리지 않는다 |
| | **숫자 칸 줄바꿈** — 숫자 자리를 `width: Nch`로 «고정»한 규칙에 `white-space:nowrap`이 없는지(11-28 갤럭시에서 대문 「37 / 41」이 「3」·「7 / 41」 두 줄로 쪼개져 겹친 결함). 폭은 `min-width: Nch` + `white-space:nowrap`으로 잡는다 | `width`를 `min-width`로 바꾸고 같은 블록에 `white-space:nowrap`을 적는다(`python3 ops/scripts/validate_repo.py --only js`) |
| | **화면 문구** — `.html`·`.css`·`.js` 문자열과 `.json` 값의 맞춤법·이웃 중복 어구(`몇일→며칠`, `되요→돼요`, `웬지→왠지`, `역활→역할`, `같은 같은` 등 23종). 원문 자리(국가법령정보센터 조문·공공데이터·기관 공개문)는 빼고 본다 | 고치거나, 원문이 아닌 고유명사면 `ops/text-lint-allow.tsv`에 이유와 함께 한 줄 적는다 |
| | **자료 개수** — 대문 `index.html`의 「N가지 … 자료」와 `data-count` 칸에 그려 둔 수가 `assets/tools.js`의 `JC_TOOLS` 길이와 같은지, 개수를 장부에서 세는 치환(`renderCounts`·`[data-count]`)이 살아 있는지. 주석의 `01~N`이 어긋나면 참고로만 알린다 | 숫자를 손으로 적지 말고 `<span data-count>`로 두어 장부 길이를 따르게 한다 |
| | **법령 시행일** — 법령 데이터(`efYd`·`effective`·`시행일자`)가 날짜 모양인지, 오늘(KST)보다 뒤(아직 시행되지 않은 개정본)는 아닌지. 수집 원문(`data/openapi/` 등)의 미래 날짜는 경고, 우리가 옮겨 적은 조문(`law/`·`posting/`·`first-year/`)의 미래 날짜는 실패 | 현행 시행본으로 바꾸거나 그 조문을 뺀다. 30일 안에 시행되는 날짜는 참고로 알린다 |
| | **수집 게이트 단위 검사** (`json`에 함께 돈다 — `--only gate`로 따로) — 자료를 적재하기 전에 도는 관문(`ops/scripts/collect_gate.py`)이 정상 자료를 통과시키고, 일부러 만든 불량 샘플(라이선스 미표기·공공누리 제4유형을 Track A로·미래 시행일 `20280101`·출처 URL 누락)을 실제로 막는지 | 게이트 규칙을 고친다. 저장소의 실제 자료를 막기 시작하면(오탐) 규칙이 너무 좁은 것이므로 정책표부터 다시 본다 |
| | **비서 답 검사기** (`json`에 함께 돈다 — `--only answercheck`로 따로) — 서버가 답을 내보내기 전에 쓰는 규칙(`supabase/functions/assistant-proxy/check-data.js`)이 원천(`data/legal-constants.json`·`assets/tools.js`)과 같은지, `assistant/answer-check.js`와 서버 사본이 바이트까지 같은지, 시험 문항 21개(고쳐야 할 것·건드리면 안 되는 것)가 기대대로인지, 자료실 지면 글 8천여 문장이 하나도 바뀌지 않는지(오탐 0) | 규칙을 고쳤으면 `python3 ops/scripts/build_answer_check.py`로 다시 만들고, 사본은 `cp assistant/answer-check.js supabase/functions/assistant-proxy/answer-check.js` |
| | **비서 질문 유형 판정기** (`json`에 함께 돈다 — `--only qtype`로 따로) — 질문을 계산·제도·안내·상담 진행으로 나누는 `assistant/qtype.js`와 서버 사본이 바이트까지 같은지, 시험 문장 42개(구어·줄임말)가 기대대로인지, 성적표 문항 248개의 사람이 적은 정답표(`ops/eval/qtype-labels.json`)와 견준 정확도가 문턱(훈련 98%·시험 85%·전체 90%·유형마다 80%)을 넘는지, `prompt.ts`에 네 유형의 답 틀·공통 원칙이 있고 `typeBrief`가 질문·앞 질문을 따라 골라 주는지 | 판정 낱말을 고쳤으면 `cp assistant/qtype.js supabase/functions/assistant-proxy/qtype.js`로 사본을 맞춘다. 정확도가 떨어지면 어느 문항이 틀렸는지(최대 3개) 실패 줄에 함께 나온다 |
| | **앞단 라우터·결정론적 계산 툴** (`json`에 함께 돈다 — `--only router`로 따로) — 비서가 모델을 부르기 전에 질문을 거절·계산·상담으로 나누는 `assistant/router.js`와 계산 툴 `assistant/calc-tools.js`·값 사본 `supabase/functions/assistant-proxy/calc-data.js` 가 서버 사본(`supabase/functions/assistant-proxy/`)과 바이트까지 같은지, 값 사본이 원천(`data/legal-constants.json`·`data/calc-tables.json`)과 같은지(`build_calc_data.py --check`), 시험 44문(거절 12·계산 24·상담 8)이 기대 갈래·툴·완결 여부와 같은지, 계산 값이 법정 수치와 같은지, 계산 답이 AUP-5 답 검사기를 고치지 않고 지나가는지, `index.ts` 가 **키를 꺼내기 전에** 라우터를 부르고 거절은 즉시·계산은 `provider: 'calc'` 로 답하는지, 화면(`assets/assistant.js`)이 그 `provider` 를 받아 계산 답에 「계산 결과 · 법정 산식」 꼬리표를 다는지. 부수 검사로 `assistant/test/answer-check-cases.json` 의 «계산 결과 기초일액은 건드리지 않는다» 문항이 상한 오탐을 막는다 | 판정 낱말·산식을 고쳤으면 `cp assistant/router.js assistant/calc-tools.js supabase/functions/assistant-proxy/` 로 사본을 맞추고, 값은 원천만 고친 뒤 `python3 ops/scripts/build_calc_data.py`. 기대값을 고칠 때는 원천 수치로 다시 손계산해 `router-cases.json` 에 적는다 |
| | **제도·법령 지식 그래프** (`json`에 함께 돈다 — `--only graph`로 따로) — `assistant/data/graph.json` 이 원천 8곳(`policy-match`·`law`·`first-year`·`kdt-calc`·`manual`·`flow`·`index`·`cert`)에서 결정적으로 구운 것과 같은지(`--check`), 복합 질문 회귀 36케이스가 통과하는지, **화면 배선** — `assets/assistant.js` 가 `assistant/graph.js`·`assistant/data/graph.json` 을 받아 `window.JCGraph.query`·`merge` 로 부르고, `index.ts` 가 `cleanGraph` 로 그 줄을 지침에 싣는지 | `python3 assistant/scripts/build_graph.py --write` 로 다시 굽고, `node assistant/scripts/graph_cases.cjs` 로 회귀를 본다. 그래프를 다시 구우면 `build_chunks.py --write`·`build_sector_affinity.py`·`ops/ftn/split.py` 도 같은 커밋에서 다시 만든다 |
| | **개인정보 자동 마스킹** (`json`에 함께 돈다 — `--only pii`로 따로) — `assets/pii-mask.js` 와 사본 세 장(`assistant-proxy`·`my-decks-proxy`)이 바이트까지 같은지, 시험 53문(가려야 할 것 + **법정 수치·연도·4자리 코드처럼 가리면 안 되는 것**), 자료실 지면 글 8,283문 **오탐 0**, 지면 관문(나갈 사본만 가림) 11문, 비서 화면(`assets/assistant.js`)·서버(`index.ts`)·지면 공용 로더(`assets/marker.js` → `pii-guard`)·연동(`sync.js`)·마이덱(`mydeck-store.js`·`my-decks-proxy`)이 실제로 부르는지, **자유 입력칸이 있는 지면이 모두 공용 로더를 쓰는지**. **네트워크 0** | 사본은 `cp assets/pii-mask.js supabase/functions/assistant-proxy/pii-mask.js && cp assets/pii-mask.js supabase/functions/my-decks-proxy/pii-mask.js`. 오탐이 나면 규칙을 좁힌다 — 정상 상담 수치를 가리면 답이 망가진다. §1-5 |
| | **자가 면역 점검** (`json`에 함께 돈다 — `--only immune`로 따로) — 죽은 링크·마감 경과·기준연도 노후를 찾는 `ops/scripts/immune_check.py` 의 판정 규칙 자기시험(네트워크 0), `ops/immune/config.json` 의 원천 파일이 실제로 있는지·허용표에 이유와 날짜가 있는지, `ops/immune/report.json` 의 요약 숫자가 목록 길이와 같은지, `queue.md`·`state.json`·`ops/TODO.md` 요약 줄이 리포트와 같은 수를 말하는지. **실제 URL 생존 점검은 CI에서 하지 않는다**(외부 응답에 머지가 흔들리지 않게) — 주 1회 `immune-weekly` 워크플로가 `--live --apply` 로 돌린다 | `python3 ops/scripts/immune_check.py --live --apply` 로 리포트·큐를 다시 만든다. 숫자가 계속 어긋나면 `ops/tests/test_immune.py` 가 어느 칸인지 알려 준다. §1-4 |
| | **내부 문서 노출 차단** (`js`에 함께 돈다 — `--only expose`로 따로) — 배포 루트에 있는 것이 «공개 화면»인지 «내부 문서»인지 정해져 있는지, `functions/_middleware.js`의 규칙(`INTERNAL_DIRS`·`INTERNAL_EXTS`)이 내부 파일 **80곳**을 빠짐없이 막고 화면이 받는 공개 파일 **187곳**은 막지 않는지, `_routes.json`이 모든 요청을 함수로 보내는지. 판정은 middleware를 **node로 실제로 불러** 받고, 검사 쪽 사본과 어긋나면 실패한다 | 규칙을 고치거나 새 폴더를 `INTERNAL_DIRS`에 넣는다(화면이면 `assets/tools.js` 장부에). §1-3 |
| | **섹터 연관 지도·미리 받기** (`json`에 함께 돈다 — `--only preload`로 따로) — `data/sector-affinity.json` 이 원천(`assets/tools.js`의 JC_TOOLS·JC_LINKS · `flow/data/graph.json` · `assistant/data/graph.json`)에서 결정적으로 구운 것과 같은지(`--check`), 점수·이동 기록(한 방향·상한·반감기)·가드레일 9종·고르기(중복·크기·상한)·진짜 지도 정합성(양쪽 줄 대칭·이은 짝이 다 실렸는지) 시험이 통과하는지, `assets/core.js` 가 `assets/linkload.js` 를 부르는지. **네트워크 0** | `python3 ops/scripts/build_sector_affinity.py` 로 지도를 다시 굽는다. 섹터를 더하고 JC_LINKS를 이었으면 같은 커밋에서 굽는다. §1-6 |
| `smoke-tests` | 대문·`/briefing/`·`/emerging/` 을 Chromium으로 390·1280에서 열어 콘솔 오류 0 · 같은 사이트 404 0 · 가로 넘침 0 · 44px 미달 0 · 화면이 실제로 그려졌는지 | 실패한 화면 그림(Actions artifact `smoke-failure-shots`)을 보고 고친다 |
| | **공통 UI·모션 실증**(`ops/qa/shared_ui_probe.py`가 같은 게이트에서 돈다) — 대문 **기본·시드·매치** 세 보기에서 방치 유도 트리거(`JC_HINT.run`)가 걸리고 로고가 **실제로 움직이는지**, 시드·매치 대표 섹터(`/theory/`·`/talk/`)에서 테마 단추를 눌러 `data-theme`이 바뀌고 카드덱 단추·도구함이 붙는지, 카드 보조 액션의 좌표가 항목 전환에서 흔들리지 않는지 | 게이트가 선 사례(`gate`)가 어긋나면 실패한다. 숫자·이유·재는 법은 아래 §1-2 |
| `live-check` (매일) | 대문 + `assets/tools.js`의 지면 전부 200, `briefing.json`·`emerging.json`의 오늘 자 여부 | Actions 요약 표에서 실패한 지면을 본다. 2일 이상 지난 자료는 실패 |

## 1-1. 수집 게이트 — 자료를 적재하기 전에 (`collect_gate.py`)

위 표의 `json`·`license`·`dates`는 **이미 저장소에 들어온 자료**를 사후에 훑는 그물이다.
`ops/scripts/collect_gate.py`는 그보다 한 단계 앞, **수집 스크립트가 파일을 쓰기 직전**에 도는
관문이다. 잘못된 자료가 저장소에 한 번도 들어오지 않게 하고, Actions 요약에는 「실패」가 아니라
「차단」으로 이유가 남는다. (MLC 보완 4순위, 2026-11-22)

| 검사 | 보는 것 | 차단 조건 |
|---|---|---|
| 라이선스 | 레코드마다 `license.type`·`license.name`의 **재가공 허용 여부** | 표기 없음·빈 칸, 판정할 수 없는 표기, All Rights Reserved·무단 복제 금지, 재가공 불허(공공누리 2~4유형·미부착·언론·CC BY-NC/ND·FACTS-ONLY)를 **Track A로** 실은 경우, Track B인데 원문 몸통(`body`·`body_original`)을 담은 경우 |
| 시행일 | `efYd`·`effective`·`effective_date`·`enforced_at`·`시행일자` | 날짜 모양이 아님, **오늘(KST)보다 뒤**(아직 시행되지 않은 개정본) |
| 형식·메타 | 출처 URL, 기준일, 문서 종류별 필수 항목 | URL 없음, 기준일 없음, `count` 불일치, 브리핑 `three_step` 빈 칸, 원문 뉴스의 Track A·`rights.full_text_allowed`·`body_original`, 법전 `law_url`·`effective`·`articles[].paras`, 신산업 `edition.date`·`items[].source_id`, 아웃룩 `edition.date`·`items[].source_ids`(배열의 id가 모두 `sources`에 있는지) |
| 브리핑 회차·이월 (2026-12-19~) | `edition.date`와 카드의 `run_id`·`updated_at`·`runs` | 23:00 해외판(`global-2300`) 수집이 빠진 사이 옛 카드가 다음 호로 넘어가는 **이월**(호 날짜보다 2일 이상 전 회차), 한 권역에 회차(`run_id`) 혼재·오늘 23:00 성공 뒤 전날 회차 잔존, 다른 날 `kr-0700` 카드, `runs.status=ok`인데 `last_ok`가 오래됨, 같은 기사 중복 사본, `edition`·`run_id` 모양 오류. `status=failed`로 선언한 해외판 이월과 2026-12-19 전 보관본은 참고만 — 자세한 규칙은 `briefing/data/SCHEMA.md` §10-4 |

**허용 표기(A)** — 공공누리 제0·1유형, 퍼블릭 도메인, CC BY 3.0·4.0, 공공데이터포털 이용허락범위 제한 없음,
OpenDART 공식 OpenAPI, 법령 원문(저작권법 제7조).
**Track B로만 통과(B)** — 공공누리 제2~4유형, 공공누리 미부착, 언론사 기사, CC BY-NC/ND, FACTS-ONLY, OECD·WEF·IAEA.
`usage`에 「사실·수치만 인용」이 적혀 있어야 하고, 카드가 아닌 출처 목록(`sources[]`)은 track을 카드가 들고 있으므로 이 문장으로 판정한다.

**도는 자리**
- `ops/scripts/sync_openapi_common.py` — `write_source()`가 쓰기 직전에 `check_items()`로 항목을,
  `validate_outputs()`가 저장된 산출물을 `check_document()`로 다시 본다. 막히면 그 소스는 실패로 보고되고 **파일을 쓰지 않는다**.
- `briefing/data/tools/build_index.py` — `save()`가 쓰기 직전에 문서를 본다(브리핑·원문·보관본 전부).
- 밖에서 만드는 자료(피클의 브리핑 수집 등)는 커밋 전에 CLI로 통과시킨다.
- **게이트 자체 검사**(`ops/tests/test_collect_gate.py`)는 `validate_repo.py --only json`에 함께 붙여 둔다
  (`--only gate`로 따로). 워크플로를 고치지 않아도 CI에서 돌게 하려는 것이고, 프리셋 장부를 `json`에 붙인 것과 같은 이유다.

```bash
python3 ops/scripts/collect_gate.py briefing/data/briefing.json
python3 ops/scripts/collect_gate.py data/openapi/law/revisions.json --kind openapi
python3 ops/scripts/collect_gate.py briefing/data/*.json emerging/data/emerging.json --json
```

- 종료코드 **0 통과 · 1 차단 · 2 파일을 읽지 못함**. 차단 사유는 「어디(경로)」와 「무엇을 하면 되는지」를 함께 적는다.
- 출처 참조는 섹터마다 계약이 다르다 — 신산업은 항목마다 `source_id`(단수), 아웃룩은 `source_ids`(배열). 게이트는 두 모양을 모두 읽어 가리킨 id가 `sources`에 있는지 본다(2026-12-05).
- `--kind`를 주지 않으면 구조로 문서 종류(`openapi`·`briefing`·`news`·`emerging`·`law`·`thermometer`)를 알아낸다.
- 새 라이선스 표기를 만나면 `LICENSE_PATTERNS`에 근거와 함께 한 줄 넣고, `A_TYPES`·`B_TYPES` 중 어디인지 정한다.
  판정할 수 없는 표기를 통과시키는 대신 **막고 정책표에 더하게** 만들었다(모르는 것을 허용하지 않는다).

## 1-2. 공통 UI·모션 실증 — 화면에서 재는 게이트 (`ops/qa/shared_ui_probe.py`)

글자만 읽어서는 알 수 없는 것 — **「공통 요소가 이 보기에서도 살아 있는가」**와 **「보조 액션이 항목을 바꿔도 같은 자리에 있는가」** — 를 Chromium으로 열어 좌표·애니메이션으로 잰다.
(2026-11-22 태화님 지시: 로고 방치 모션이 대문 한 보기에서만 돌고 시드·매치에서 빠졌고, `/casecon/` 카드의 `이론 위키` 단추가 제목 길이에 따라 좌우로 흔들렸다. 둘 다 «대문 한 곳·한 항목»만 보고 끝내서 생겼다.)

| 종류 | 재는 것 | 통과 기준 |
|---|---|---|
| `idle` | 대문의 세 보기(기본·시드·매치) × 폭 390·1280에서 `JC_HINT.run()`이 `true`를 돌려주고, **로고(마름모 겹)의 합성 변환 값이 프레임마다 바뀌는가** | 트리거 `true` · 움직임 관측 · 로고가 그려져 있음 |
| `shell` | 시드·매치 **대표 섹터**(`/theory/`·`/talk/`)에서 화면 설정의 테마 단추를 세 번 눌러 테마가 실제로 바뀌는지, 카드덱 단추(`.jcf-launch`)·도구함(`#jc-marker-ui`)이 붙는지, 페이지 오류 0 | 세 가지 모두 참 |
| `anchor` | 카드·패널 보조 액션(`/casecon/`의 `.p-head .p-who`)의 bounding box가 틀·항목을 바꿀 때 | **Δx·Δy 0.5px 이하**(목표 0.00px — 소수점 반올림만 봐준다) |

**사례 장부 — `ops/qa/shared_ui_cases.json`**
- `gate`가 `true`(또는 `["기본 보기"]`처럼 목록)이면 그 항목이 어긋날 때 `smoke-tests`가 **실패**한다.
- `gate`가 `false`인 사례는 **아직 고치는 중**이라는 뜻이다. 숫자와 이유(`known_gap`)만 표에 남기고 게이트를 세우지 않는다 — CI가 그 결함을 «없는 것처럼» 지나가지 않도록 매번 출력에 남긴다.
- 그 화면을 고쳤으면 **장부에서 `gate`를 올리고 `known_gap`을 지운다.** 그러지 않으면 다음에 같은 자리가 어긋나도 게이트가 서지 않는다.
- 새 공통 요소·새 대표 섹터를 만들었으면 여기에 사례를 더한다. 사례가 없으면 아무도 재지 않는다.

```bash
python3 ops/qa/shared_ui_probe.py                    # 모든 사례(로컬 서버를 스스로 띄운다)
python3 ops/qa/shared_ui_probe.py --only anchor      # 한 종류만(idle·shell·anchor)
python3 ops/qa/shared_ui_probe.py --strict           # known_gap까지 실패로 본다(고친 뒤 확인용)
python3 ops/qa/shared_ui_probe.py --base https://witw.pages.dev/   # 배포본을 잰다
```

- 종료코드 **0 통과 · 1 게이트가 선 항목이 있음**. 사례를 못 재면(화면 구조 변경) 그것도 실패다 — 조용히 건너뛰지 않는다.
- `smoke-tests`에서는 같은 저장소를 자기 서버로 띄워 돌므로 로컬·CI 모두 추가 설정이 필요 없다.
- **고칠 때의 순서** — ① 화면을 고친다 ② `validate_repo.py --only motion,anchor`로 글자로 잴 수 있는 원인을 지운다(예: `margin-left:auto`를 덮는 단축 선언) ③ `shared_ui_probe.py`로 숫자를 다시 잰다 ④ 0.00px이면 장부의 `gate`를 올리고 `known_gap`을 지운다 ⑤ PR 본문에 숫자를 적는다.

## 1-3. 내부 문서 노출 차단 — 배포본에서 404인가 (`functions/_middleware.js`)

저장소는 Actions 무료 한도 때문에 Public이고, 배포는 **저장소 루트를 빌드 없이 그대로 올리는** Cloudflare Pages다.
그래서 `/ops/CONNECTORS.md`·`/CONSTITUTION.md`·`/design/HANDOFF.md`가 **URL만 알면 200 + text/markdown으로 열렸다**
(2026-11-22 실측 — 연결 ID·역할 헌장·설계 핸드오프까지 그대로). 헌법 제3조 3-2에 따라 배포본에서 막는다.

| 무엇 | 어디 |
|---|---|
| 차단 규칙 | `functions/_middleware.js` — `INTERNAL_DIRS`(폴더째) · `INTERNAL_EXTS`(어느 폴더든 .md·.py·.sql·.tsv·.yml·.yaml·.sh·.toml) · 루트의 점·밑줄 파일(`.nojekyll`·`_headers`·`_routes.json` — Pages 설정 파일도 배포 뒤 `/_headers`로 200이었다) |
| 함수 호출 범위 | `_routes.json` — `include: ["/*"]`. 깊은 폴더의 `.md`까지 잡히게 모든 요청을 함수로 보낸다 |
| 라이브 확인 | `python3 ops/qa/internal_exposure_probe.py --base <주소>` — 막혀야 할 40여 곳이 **404가 아니면 실패**, 열려야 할 50여 곳이 **200이 아니면 실패** |
| 저장소 안 확인 | `python3 ops/scripts/validate_repo.py --only expose` (CI에서는 `js`에 함께 돈다) |

- **`_redirects`로는 안 된다** — Cloudflare Pages의 `_redirects`는 301·302 같은 넘김만 되고
  404·403 같은 «되돌림»은 지원하지 않는다(공식 문서 Advanced redirects 표). Functions는 정적 파일보다 먼저 돌아
  상태 코드를 그대로 정할 수 있다.
- **200도 403도 차단이 아니다** — 이 프로젝트는 없는 경로에 대문을 200으로 돌려주는 SPA 폴백 설정이라,
  "200이 왔다"를 «열렸다»로 읽지 않으면 안 된다. 그래서 확인은 **404**로만 한다.
- **막지 않는 것** — 화면(`.html`·`.css`·`.js`)과 화면이 읽는 공개 데이터(`.json`·이미지·글꼴), `robots.txt`.
- **새 폴더·새 문서를 만들 때** — 내부면 `INTERNAL_DIRS`, 화면이면 `assets/tools.js` 장부에 넣는다.
  어느 쪽도 아니면 `validate_repo.py --only expose`가 «어느 쪽인지 정해지지 않았다»로 실패한다.
- **한계** — Functions 무료 한도(하루 10만 요청)가 다하면 프로젝트 설정(§ Runtime > Fail open/closed)에 따라
  정적 파일이 그대로 나갈 수 있다. 설정이 «fail open»이면 그날만 차단이 풀린다.

## 1-4. 자가 면역 점검 — 죽은 링크·마감·기준연도 (`immune_check.py`)

자료실의 외부 링크·공고 마감일·기준연도는 바깥 세상이 바뀌면 낡는다. 이를 주기적으로 찾아 **수리 큐**에 적는 점검기다.
검사표를 세 개로 나눈 이유: ① 실제 URL 생존 점검은 외부 사이트 응답에 따라 달라지므로 **CI에서 돌리지 않는다** ② CI는 판정 규칙과 저장본 정합성만 본다(네트워크 0) ③ 주 1회 워크플로가 실제 점검을 돌려 리포트를 커밋한다.

| 도는 자리 | 무엇 | 언제 |
|---|---|---|
| `.github/workflows/ci-gate.yml` → `static-checks` (`validate_repo.py --only immune`, `json`에 함께) | 판정 자기시험 + `report.json`·`queue.md`·`state.json`·`ops/TODO.md` 정합성 | PR·main push |
| `.github/workflows/immune-weekly.yml` (**아직 미등록** — `docs/immune-workflows/` 에 두었다. GitHub App 에 `workflows` 권한이 없어 푸시가 막힌다) | `immune_check.py --live --apply` — URL 438곳 생존·마감 611건·기준연도 8곳·신선도 84파일 점검 → 바뀐 결과 커밋 | 매주 월 05:40 KST · 수동 (등록 전까지 손 실행) |

- 판정·범위·허용표는 `ops/immune/config.json` 한 곳이고, 설명은 [`IMMUNE.md`](IMMUNE.md).
- **오탐 방지** — 끊김은 한 번 더, 403·429는 브라우저 UA로 다시(열리면 «봇 차단»으로 기록), 실패·시간 초과는 `--recheck`로 천천히 다시. 그래도 실패한 것만 P0·P1로 올린다.
- **원본 수집 파일은 고치지 않는다** — 「마감」은 `state.json`에만 적는다(브리핑·알리오 수집과 같은 파일을 두 곳에서 쓰지 않게).
- **큐는 «지금 고칠 것»만 센다** — 해 말 알림(올해 판이 정상인 동안)·살아 있는 자동 갱신 수집·세션 ID가 붙어 저장할 수 없는 넘김은 `config.json` 의 `queue_policy`·`moved_stay_hosts` 에 근거를 적어 `queue.md` 의 「확인함 — 조치 없음」 칸으로 내린다(큐 건수에서 빠진다, 알림은 남는다).
- 리포트가 45일을 넘기면 실패가 아니라 **참고**로 알린다 — 주 1회 워크플로가 멈춘 것을 알아채기 위해서다.

## 1-5. 개인정보 자동 마스킹 — 보내기 전에 이름표로 (`pii-mask.js` · `pii-guard.js`)

비서에게 적는 글은 자유 문장이라 내담자 이름·연락처가 섞여 들어올 수 있다. 자료실은 그런 값을 **받지 않는 것이 원칙**(헌법 제3조 3-3)이므로,
보내기 전에 종류만 남기고 값을 지운다 — 「김민수」 → 「[이름]」, 「010-1234-5678」 → 「[전화번호]」.
2026-12-01 부터는 **비서뿐 아니라 지면 46장 전부**(자유 입력칸이 있는 지면)가 같은 규칙을 쓴다.

| 단계 | 무엇 | 어디 |
|---|---|---|
| ① 화면 | 적는 동안 가려질 곳을 미리 알리고(`전화번호 1곳은 가려서 보내요`), 보내기 전에 가린다. 보낸 말풍선에 종류·수가 붙는다 | `assets/assistant.js` · `assets/pii-mask.js` |
| ② 서버 | 화면을 건너뛴 호출도 있으므로 `ask` 가 질문과 앞 질문을 한 번 더 가린 뒤 범위 판정·라우터·검색·모델로 넘긴다. 응답에는 **종류·수만** 싣는다(값은 되돌려 보내지 않는다) | `supabase/functions/assistant-proxy/index.ts` |
| ③ 지면 공용 | 46장이 `assets/marker.js` 한 줄로 `pii-mask` → `pii-guard` 를 함께 받는다. 자유 입력칸에 개인정보가 보이면 칸 아래 한 줄로 알린다 — 계정으로 올라가는 칸은 「…계정에 올릴 때 [이름]·[전화번호]로 가려서 저장해요」, 이 기기에만 남는 칸은 「…이 칸은 이 브라우저에만 남아요」. **값은 건드리지 않는다** | `assets/marker.js` · `assets/pii-guard.js` |
| ④ 나가는 사본 | 계정으로 올리는 사본만 가린다 — 포스트잇·형광펜 메모(`jc-marks:*`)와 마이덱 이름. 이 기기의 원본은 그대로 둔다(비파괴). 마이덱은 서버(`my-decks-proxy`)가 이름을 한 번 더 가린다 | `assets/sync.js` · `assets/mydeck-store.js` · `supabase/functions/my-decks-proxy/index.ts` |
| ⑤ 시험 | 시험 53문 + 지면 글 8,283문 오탐 0 + 지면 관문 11문. `pii-mask.js` 세 사본(`assets/`·`assistant-proxy/`·`my-decks-proxy/`)은 **바이트까지 같아야** 하고, 자유 입력칸이 있는 지면은 모두 공용 로더를 실어야 통과 | `validate_repo.py --only pii` · `ops/scripts/pii_runner.cjs` |
| ⑥ 실측 | 적어 보기(포스트잇 포함) + 지면 쓸기 — 390·1280에서 안내 문구·값 불변·오탐 0·콘솔 0·넘침 0·44px 미달 0 | `ops/qa/pii_guard_probe.py` |

- **가리는 일곱 가지** — 주민등록번호 · 전화번호(휴대폰·지역·+82) · 이메일 · 카드(4-4-4-4·4-6-5)·계좌(앞에 「계좌·통장·입금」이 있을 때만) · 도로명·지번·아파트 주소 · 이름 · 생년월일.
- **가리지 않는 것** — 법정 수치·금액·시급·지원금, 연도·날짜·기간(2026년 1월 1일), 4자리 이하 코드·개수·나이·비율, 사업자등록번호(3-2-5, 회사 정보). 이름·주소·생년월일은 **문맥이 분명할 때만** 가린다(이름은 성씨+이름 꼴과 앞말을 함께 보고, 「고객 동의가」·「근로자 대표」 같은 낱말은 건드리지 않는다).
- **왜 지면 글까지 재나** — 규칙이 조금만 느슨해도 「2026년 시급 10,320원이면」 같은 정상 문장이 가려진다. 8천여 문장 오탐 0을 게이트로 두어 그런 회귀를 막는다.
- **오탐이 나면** `assistant/test/pii-cases.json` 에 그 문장을 «가리면 안 되는 것»으로 넣고 규칙을 좁힌다(시험을 지우지 않는다).
- **가리는 곳과 안 가리는 곳** — 계정으로 나가는 사본(비서 질문·포스트잇 글·마이덱 이름)은 값이 사라지고, 이 기기에만 남는 칸(상담일지 메모·초기상담 메모·사례 개념화·공고문 붙여넣기·경험 칸)은 알리기만 한다(서버 전송 0 — 헌법 3-3).
- **이름의 경계** — 「이름:·성명:·이름은」 뒤, 「…님·씨」, 「…(35세)」, 「내담자 …」 뒤의 이름만 가린다. 문맥 없는 이름(「김민수 상담 덱」)은 정상 낱말을 이름으로 오인하지 않기 위해 그대로 둔다 — 그래서 포스트잇·덱 이름에서 실제로 가려지는 것은 대개 전화번호·주민번호·이메일·계좌다.

## 1-6. 섹터 연관 지도·미리 받기 — 다음에 열 자료를 먼저 (`linkload.js`)

섹터와 섹터를 오갈 때 한 박자 멈추지 않도록, **지금 보는 섹터에서 다음에 열 확률이 높은 1~3곳의 지면을 브라우저가 쉬는 시간에 미리 받아 둔다**.
화면에 보이는 것은 없다(단추·안내·색이 늘지 않는다). 사용 기록은 **이 기기 안에서만** 더하고 서버로 보내지 않는다.

| 문서 | 무엇 | 어디 |
|---|---|---|
| ① 내용 상관관계 | 섹터 장부 연결 짝(JC\_LINKS)·플로우 시너지·제도 지식 그래프·겹치는 검색어로 만든 연관도 0~1000 | `data/sector-affinity.json` ← `ops/scripts/build_sector_affinity.py` |
| ② 이 기기의 이동 기록 | 섹터 id·방문 수·마지막 시각·제목만. 반감기 14일. 「기록 관리」에서 지울 수 있다 | `assets/linkload.js`(localStorage `jc:path:v1`) · `assets/records.js` |
| ③ 미리 받기 | 0.62·0.30·0.08 비중으로 합쳐 1~2곳을 골라 지면 + 작은 JSON 하나(≤120KB)를 순차로 받는다 | `assets/linkload.js` ← `assets/core.js`(대문 아닌 지면에서 한 줄) |

- **가드레일** — Save-Data·2g·slow-2g·하향 0.4Mbps 미만·화면 가려짐·`prefers-reduced-data`면 하지 않는다. 3g는 1곳(120KB/160KB/세션 3)·4g는 2곳(320KB/480KB/세션 6). 상한을 넘는 응답은 본문을 읽지 않고 버린다.
- **첫 화면을 늦추지 않는다** — `load` + 0.6초 뒤 `requestIdleCallback`에서 시작하고, 탭을 닫으면 진행 중인 요청을 끊는다.
- **지도를 다시 굽는 때** — 섹터를 더하거나 `JC_LINKS`를 이었으면 같은 커밋에서 `python3 ops/scripts/build_sector_affinity.py`. 안 구우면 CI가 실패한다.
- **실화면** — `python3 ops/qa/linkload_probe.py`(390·1280·데이터 절약 모드·2g). CI `smoke-tests`는 콘솔 오류 0만 본다 — 「실제로 요청했는가」는 이 프로브가 본다.
- 상세 설명·실측 숫자는 [`docs/sector-preload.md`](sector-preload.md).

## 1-7. PR에 `ci-gate`가 아예 안 뜰 때 — **충돌 중인 PR은 워크플로를 만들지 않는다**

PR을 올렸는데 체크 칸에 `static-checks`·`smoke-tests`가 **하나도 없고 Actions 목록에도 run이 없는** 경우가 있다(빨간불이 아니라 «아무것도 없음»). 고장이 아니라 GitHub의 규칙이다.

> GitHub 공식 문서 「Events that trigger workflows」 `pull_request` 절: **“Workflows will not run on `pull_request` activity if the pull request has a merge conflict. The merge conflict must be resolved first.”**
> (`pull_request_target`은 충돌 중에도 돌지만 base 쪽 맥락에서 시크릿을 들고 도는 트리거라 **이 저장소에서는 쓰지 않는다** — 아래 「쓰지 않는 것」.)

즉 `opened`·`synchronize`·`reopened` 같은 사건이 와도 **그 순간 PR이 충돌 상태면 run 자체가 만들어지지 않는다.** 그래서 「열 때는 됐는데 나중에 왜 안 뜨지」가 아니라, **열린 그 순간 이미 충돌이었으면 처음부터 안 뜬다.**

### 2026-12-07 진단 — 같은 묶음 4건을 초 단위로 대조

12-06 밤 병렬 작업이 `design/HANDOFF.md`·`design/studies/2026-12-06-sector-identity-ledger.md`·`data/sector-affinity.json`을 함께 고친 PR 4건을 거의 같은 시각에 올렸다. 그중 2건만 ci-gate가 없었다.

| PR | 열린 시각(KST) | 그때 `main` 머리 | 브랜치가 갈라진 자리 | 충돌? | ci-gate run |
|---|---|---|---|---|---|
| #806 | 23:20:40 | `4365102` #800 (HANDOFF·affinity 수정) | `5c7ee64` #796 | **있음** | **0건** |
| #808 | 23:26:29 | `b4e6725` #803 (briefing만) | `4365102` #800 | 없음 | 2건(열림·동기화) |
| #811 | 23:31:29 | `2de20c1` #797 | `2de20c1` #797 (같음) | 없음 | 2건 |
| #812 | 23:35:27 | `7c5df61` #807 (HANDOFF·affinity 수정) | `2de20c1` #797 | **있음** | **0건** |

- run이 없는 두 건은 **머리 커밋 두 개 모두** `GET /repos/<owner>/<repo>/actions/runs?head_sha=<sha>` 가 빈 배열이다(사건이 왔는데 run을 만들지 않은 것).
- 최근 PR 80건을 훑으면 ci-gate가 아예 없는 PR은 **#806·#812 둘뿐**이고, 둘 다 지금도 `mergeable_state=dirty`(충돌)다. 나머지 78건은 모두 run이 있다.
- 원인 후보였던 «GitHub App/`GITHUB_TOKEN` 권한»은 이 경우가 아니다 — 이 저장소의 PR은 `gh`(사용자 토큰)로 올라가고, 같은 시각 다른 PR은 정상으로 돌았다. 다만 아래 「쓰지 않는 것」의 `GITHUB_TOKEN` 규칙은 워크플로가 PR을 만들기 시작하면 실제로 걸린다.

### 확인하는 명령

```bash
gh pr view <번호> -R ccttsi/jobcounsel --json mergeable,mergeStateStatus   # CONFLICTING / DIRTY 면 이 경우다
gh run list -R ccttsi/jobcounsel --branch <브랜치> --limit 5               # 비어 있으면 run이 안 만들어진 것
gh api "repos/ccttsi/jobcounsel/actions/runs?head_sha=<커밋>" --jq '.total_count'
```

`mergeable`은 GitHub이 비동기로 계산하므로 처음에 `UNKNOWN`이 나올 수 있다 — 몇 초 뒤 다시 부르면 `CONFLICTING`/`MERGEABLE`로 확정된다.

### 해결·복구 순서

1. **PR을 올리기 전에 최신 `main` 위로 올린다** — `git fetch origin && git rebase origin/main`(병렬 작업이 많은 날은 PR 직전에 반드시). 그러면 충돌이 생길 상태로 열리지 않는다.
2. **이미 충돌로 열렸으면 충돌을 푼다** — rebase(또는 `main` 병합)로 해소한 뒤 push. 그 push가 `synchronize`가 되어 ci-gate가 그때 만들어진다(문서의 «The merge conflict must be resolved first»).
3. **어떻게 해도 자동으로 안 뜨면 수동** — `gh workflow run ci-gate.yml --ref <브랜치>`. 워크플로에 `workflow_dispatch`가 있어 돌릴 수 있지만, PR 사건이 아니라 `github.event.pull_request`가 없다 → `static-checks`는 `--only json,license,js`로 돌고 **역할 가드레일(`role`) 검사만 빠진다** · `smoke-tests`는 그대로 전부 잰다. 수동 실행은 마지막 수단이고, 끝나면 PR 코멘트에 «수동 실행이라 역할 검사는 빠졌다»를 적는다.
4. **공용 파일이 겹치는 날은 순서를 정한다** — `design/HANDOFF.md`·`design/studies/*`·`data/sector-affinity.json`·`assets/tools.js`처럼 여러 작업이 함께 고치는 파일은 한 번에 한 PR만 머지하고, 나머지는 그 뒤 rebase한다.

### 쓰지 않는 것 — `pull_request_target`

충돌 중에도 도는 대신 **base 브랜치 맥락에서 시크릿(`GH_TOKEN`·Deploy 키)을 들고** PR의 코드를 실행할 수 있게 된다(fork PR이면 곧 원격 코드 실행). 이 저장소는 공개 저장소이고 검사가 저장소 안 스크립트를 직접 부르므로, 충돌 하나 피하려고 그 위험을 지는 대신 **rebase + 재push**로 푼다.

### 곁들여 알아 둘 것 — `GITHUB_TOKEN`이 만든 PR·push

워크플로가 `GITHUB_TOKEN`으로 PR을 만들거나 갱신하면 `opened`·`synchronize`·`reopened` run은 **승인 대기**로 서고, 그 밖의 사건(예: `push`)은 **run을 아예 만들지 않는다**(재귀 방지). 지금은 PR·머지를 `gh`(사용자 토큰)로 하므로 걸리지 않지만, 나중에 Actions가 스스로 PR을 올리게 만들면 이 규칙을 먼저 본다.

## 2. 로컬에서 먼저 돌리기

```bash
python3 ops/scripts/validate_repo.py                 # JSON·저작권·JS·CSS·공통 셸·모션·정렬 기준점·프리셋·문구·개수·시행일·(PR이면) 역할
python3 ops/scripts/validate_repo.py --only text     # 화면 문구(맞춤법·중복 어구)만
python3 ops/scripts/validate_repo.py --only count    # 자료 개수 수치만
python3 ops/scripts/validate_repo.py --only dates    # 법령 시행일만
python3 ops/scripts/smoke_test.py                    # 저장소를 로컬 서버로 띄워 잰다
python3 ops/scripts/smoke_test.py --jobs 1           # 병렬 없이 한 줄로(느림 — 원인 좁힐 때만)
python3 ops/scripts/smoke_test.py --pages "/briefing/" --no-sweep   # 한 지면만 빠르게
python3 ops/scripts/health_check.py                  # 배포본 라이브 점검
python3 ops/scripts/collect_gate.py briefing/data/briefing.json   # 수집 게이트(적재 전 관문)를 손으로
python3 ops/scripts/validate_repo.py --only preload                   # 섹터 연관 지도·미리 받기 — 원천 동기·시험 28건·배선(2초)
python3 ops/qa/linkload_probe.py                     # 미리 받기 실화면(390·1280·절약 모드·2g)
python3 ops/scripts/validate_repo.py --only gate                    # 수집 게이트 단위 검사(27건·1초)
python3 ops/scripts/validate_repo.py --only expose                   # 내부 문서 차단 규칙·공개 파일 대조(2초)
python3 ops/qa/internal_exposure_probe.py --base https://witw.pages.dev/   # 배포본에서 막혀야 할 곳 404·열려야 할 곳 200
python3 ops/scripts/validate_repo.py --only shell,motion,anchor     # 공통 셸·금지 모션·정렬 기준점(2초)
python3 ops/scripts/validate_repo.py --only answercheck             # 비서 답 검사기 — 규칙 동기·시험 문항·지면 글 오탐 0(3초)
python3 ops/scripts/validate_repo.py --only qtype                   # 비서 질문 유형 판정기 — 사본 동기·시험 42문·정답표 정확도·prompt.ts 배선(3초)
python3 ops/scripts/validate_repo.py --only router                  # 앞단 라우터·계산 툴 — 사본 동기·원천 값 대조·시험 44문·index.ts 배선(4초)
python3 ops/qa/shared_ui_probe.py                    # 공통 UI·모션 실증(방치 모션·대표 섹터·보조 액션 좌표)
python3 -m unittest ops/tests/test_ui_checks.py -v   # 위 세 검사가 «고의 위반»을 실제로 잡는지
python3 -m unittest discover -s ops/tests -p "test_*.py" -v      # 같은 검사를 unittest로 자세히
python3 ops/qa/back_close.py                         # 세부 팝업 뒤로가기 닫기(18개 섹터)
python3 ops/scripts/synonym_eval.py                  # 상담 은어·동의어 사전 채점(사연 168건, 1순위·3순위 적중률)
```

- `smoke_test.py`·`shared_ui_probe.py`·`synonym_eval.py`는 `pip install playwright && python -m playwright install chromium`이 먼저 필요하다.
- **`smoke_test.py`는 «칸»(화면 × 폭)을 나눠 동시에 잰다** — 기본은 CPU 수만큼(최대 4), `--jobs N` 또는 `JC_SMOKE_JOBS`로 바꾼다. thread마다 Playwright·브라우저를 따로 띄우고 결과는 칸 순서대로 합치므로 **재는 값·판정 기준·출력 순서는 예전과 같다**. 브라우저가 죽으면(`Target crashed`) 그 칸만 다시 띄워 한 번 더 잰다. 2026-12-03 도입 전 `smoke-tests` 9m24s·10m18s(15분 한도에서 타임아웃 흔들림) → 도입 뒤 **3m50s**(run `46939284445` · 99칸 worker 4 · 재는 시간 143.7초) · 4m37s(run `46940805213`).
- 공통 셸·금지 모션·정렬 기준점(`--only shell,motion,anchor`)은 `js` 검사에 함께 붙여 두었다 — 워크플로를 고치지 않아도 CI에서 돈다. 예외는 `ops/css-allow.tsv`에 이유와 함께 적고, **예외 한 줄은 위반 한 건만 덮는다**(같은 자리에 하나 더 생기면 실패).
- 위 세 검사의 판정 로직은 `ops/tests/test_ui_checks.py`가 **고의 위반 샘플**로 시험한다. 규칙을 고칠 때 그 시험도 함께 고친다.
- `synonym_eval.py`는 사전(`assistant/data/synonym-map.json`)이나 검색 엔진(`assistant/search.js`)을 고친 뒤
  숫자를 «보고» 판단하는 도구다. `--floor-top1 0.60 --floor-top3 0.82`처럼 하한을 주면 그 아래로 떨어질 때 실패한다.
  상시 CI에는 넣지 않았다(2분쯤 걸린다) — 손으로 돌리고 결과를 PR 본문·HANDOFF에 적는다.
- 선참조 지도(`rag-preface.json`)는 `assistant_search_test.py`가 **96KB 이하**로 잡는다(색인 1.7MB보다 먼저 받는 작은 지도).
  2순위 동의어 사전을 `dict`에 합치면서 60KB → 73KB가 되었다.
- 실패 화면을 남기려면 `--shot-dir <폴더>`.
- PR 역할 가드레일만 따로: `python3 ops/scripts/validate_repo.py --only role --pr-json pr.json`
  (`gh pr view <번호> --json title,labels,files > pr.json`).

## 3. 이 검사가 하지 않는 것

- 화면 분량(1.5/2.5화면)·글꼴·정렬 편차 같은 **미적 판정**은 여전히 `node ops/qa/audit.js`, `node ops/qa/look.js`와 사람 눈의 몫이다. CI는 「깨졌다/안 깨졌다」만 본다.
- `shared_ui_probe.py`는 **정해 둔 사례만** 잰다(장부 `shared_ui_cases.json`). 화면에 새 카드·새 보조 액션을 만들었는데 장부에 올리지 않으면 아무도 재지 않는다 — 대문 세 보기·대표 섹터 뒤에 새 공통 요소를 만들었으면 사례를 더한다.
- 좌표의 **경우 허용값은 0.5px까지**다(브라우저 소수점 반올림). 헌법의 목표값은 `0.00px`이고, PR 본문에는 잰 숫자를 그대로 적는다.
- 데이터의 **내용이 맞는지**(숫자가 사실인지)는 보지 않는다. 저작권 분류와 구조만 본다.
- 문구 검사는 **목록에 적어 둔 명백한 오류만** 본다. 「안 되다/안되다」·「-데/-대」·「던지/든지」처럼
  문맥을 읽어야 갈리는 것은 일부러 넣지 않았다(오탐이 머지를 막으면 게이트를 끄게 된다).
  새 오류를 더할 때는 `TEXT_RULES`에 이유와 함께 한 줄 넣고, 저장소 전체에서 오탐이 0인지 확인한다.
- 원문 자리(`law/` 조문, 공공데이터·기관 공개문)의 표기는 **고치지 않는 것이 원칙**이라 검사에서 빼 둔다.
- 수집 게이트는 **수집·가공 스크립트 앞단**에서 도는 관문이라, 이미 저장된 자료 전체를 CI에서 다시 훑지는 않는다.
  저장된 자료의 사후 검사는 `json`·`license`·`dates`가 맡는다. 게이트가 막은 자료는 **파일에 쓰이지 않았다**는 뜻이므로,
  커밋된 파일을 보고 「게이트를 통과했다」고 읽지 않는다(게이트 이전에 들어온 자료가 있다).
- 오류 수집(Sentry)은 운영 도메인에서만 켜진다. 로컬·검사 화면에서는 요청이 나가지 않는다.

## 4. 새 검사를 더할 때

1. 규칙은 `ops/scripts/`의 스크립트 안에 함수 하나로 넣고, 실패는 `fail("검사이름", "사람이 읽을 문장")`으로 보고한다.
   수집 단계에서 막아야 하는 규칙이면 `ops/scripts/collect_gate.py`에 넣고 `ops/tests/test_collect_gate.py`에
   **불량 샘플**을 함께 넣는다(좋은 자료만 통과시키는 시험은 게이트의 일을 확인하지 못한다).
2. 기존 데이터·지난 보관본 때문에 **거짓 실패**가 나지 않는지 먼저 확인한다. 과거 기록은 고치지 않고 참고 건수로만 센다.
3. 일부러 어긋난 사본을 만들어 그 검사가 실제로 잡는지 확인한 뒤 PR에 적는다.
   글자로 잴 수 있는 규칙은 `validate_repo.py` 안의 **순수 함수**(예: `shell_problems`·`layout_motion_problems`·`auto_anchor_problems`)로 두고 `ops/tests/`에 **고의 위반 시험**을 함께 넣는다 — 저장소 파일을 건드리지 않고 판정 로직만 시험하려는 것이다.
4. 화면에서만 잴 수 있는 규칙(좌표·애니메이션·테마 전환)은 `ops/qa/shared_ui_probe.py`에 종류를 하나 더하고, `ops/qa/shared_ui_cases.json`에 사례를 올린다. 처음에는 게이트를 세우지 않고 숫자만 보다가, 오탐 0건을 확인한 뒤 `gate`를 올린다.

## 5. 새 섹터를 더할 때 — 번호·티어 체크리스트 (2026-11-22 태화님 지시)

새 섹터는 **맨 뒤에 붙이지 않는다**. 만든 순서는 자리 순서가 아니다. 아래 두 가지를 같은 커밋에서 끝내고,
`validate_repo.py --only sectors,presets,count`로 확인한다.

1. **`assets/tools.js` — `seed`/`match` 트랙 안의 연관 섹터 바로 옆에 삽입하고 `no`·`mo`를 유기적으로 재정렬한다.**
   - 가장 큰 `no` 뒤에 덧붙이는 것은 금지. 성격이 이어지는 섹터 **바로 옆**에 넣고, `seed` 01~ · `match` 16~의
     `no`와 트랙 안 차례 `mo`를 그 자리에서 처음부터 다시 매긴다(배열 순서 = 대문 목록 순서).
   - 번호로 서로를 가리키는 주석·문서(「16번 온도계」 같은)도 같은 커밋에서 함께 고친다.
     폴더 주소·`--tc-<id>`·`JC_LINKS`는 번호와 무관하니 그대로 둔다.
2. **`mydeck/assemble.js`의 실용성 티어(`TIER1`/`TIER2`)·추천 순서(`ORDER`)·그룹(`GROUPS`)에도 함께 반영한다.**
   - 티어: 현장 직결은 `TIER1`, 학습·연구는 `STUDY`(3티어), 상황 보강은 기본 2티어(`tierOf`가 2를 돌려준다).
   - `STAGE`(추천 `ORDER`의 근거)·`GROUPS`(편집 화면 분류)에 id를 넣는다 — 빠지면 추천 맨 뒤·편집 목록에서 숨는다.
   - 질문 한 마디로 나와야 하는 자료는 `RULES`(직행 패턴)에 `dom`·`act`·`not`을 넣는다.
3. 재생성: `python3 assistant/build_index.py` · `python3 ops/scripts/build_flow_graph.py`.
