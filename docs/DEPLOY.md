# DEPLOY.md — 배포 정본

> **자리** — 이 저장소가 **어디에 어떻게 배포되고**, 무엇을 건드리면 무엇이 따라 바뀌는지의 정본.
> 검사·머지 조건은 [`docs/TESTING.md`](TESTING.md), 배포 뒤 확인 명령도 그 문서 §1·§3에 있다.
> 키를 두는 자리는 [`ops/CONNECTORS.md`](../ops/CONNECTORS.md). **값은 이 문서에 적지 않는다**(이름만).
>
> **갱신 규칙** — 프로젝트·주소·분기·함수·워크플로·환경변수를 새로 만들거나 바꿨으면 **PR 마감 전** 이 문서에 기록한다([`AGENTS.md`](../AGENTS.md) 「의무 기록 규칙」).

## 1. 지형 한 장

```
GitHub  ccttsi/jobcounsel  (Public · 기본 브랜치 main)
│
├─ Cloudflare Pages ×5   같은 저장소를 «빌드 없이 그대로» 올린다(출력 폴더 /)
│    witw      → https://witw.pages.dev        위트(WITW) 자료실 — 대문·모든 섹터
│    ildari    → https://ildari.pages.dev      일다리(ILDARI) 업무 데스크
│    durumodu  → https://durumodu.pages.dev    두루모두 — 중소기업 인사·노무 사전 검수 + 인건비 원장(5탭)
│    landofy   → https://landofy.pages.dev     랜도파이 — 구직자 6트랙 합격 준비 스튜디오
│    albarush  → https://albarush.pages.dev    알바러시 — 8비트 도트 하이브리드 타이쿤 웹게임 v1
│      └ Pages Functions: functions/_middleware.js(모든 요청) + functions/api/*.js
│
├─ Supabase (Postgres + Edge Functions)
│    assistant-proxy   자료실 비서 서버(세션 확인·키 암호화·Gemini 호출·기록함)
│    my-decks-proxy    마이덱 저장
│    표·함수는 assets/supabase-*.sql 로 손으로 한 번 적용
│
└─ GitHub Actions
     ci-gate · deploy-edge · health-check · openapi-{daily,weekly,monthly}
     android-apk · aup-eval · feedback-weekly
```

- **배포는 main에 머지되면 자동**이다(Cloudflare Pages의 Git 연동). 사람이 파일을 복사해 올리는 배포는 하지 않는다.
- Pages 프로젝트 설정은 **빌드 명령 없음 · 출력 폴더 `/`** 다 — 저장소 루트가 그대로 사이트가 된다. 그래서 내부 문서 차단이 필요하다([`docs/SECURITY.md`](SECURITY.md) §1-1).
- **2026-12-05 확인**: 다섯 주소 모두 200, 첫 화면 제목은 각 사이트의 제목(`Walk into Work`·`일다리 — …`·`DURUMODU — 두루모두`·`LANDOFY — 랜도파이`·`ALBARUSH — 알바러시`).

## 2. 다섯 사이트 — 같은 저장소, 다른 첫 화면

| 프로젝트 | 주소 | `JC_SITE` | 첫 화면(`/`) | 그 밖의 경로 |
|---|---|---|---|---|
| `witw` | witw.pages.dev | (없음) | 자료실 대문 `index.html` | 모든 섹터를 그대로 |
| `ildari` | ildari.pages.dev | `desk` | `/desk/` | 섹터·데이터 주소는 witw와 같다 |
| `durumodu` | durumodu.pages.dev | `durumodu` | `/durumodu/` | 같음 |
| `landofy` | landofy.pages.dev | `landofy` | `/landofy/` | 같음 |
| `albarush` | albarush.pages.dev | `albarush` | `/albarush/` | 같음 |

- 같은 화면을 프로젝트마다 다르게 만들지 않는다. **첫 화면만** 갈리고, 섹터·데이터·함수는 하나를 함께 쓴다.
- `JC_SITE`를 넣지 않은 프로젝트가 곧 위트다 — 새 프로젝트에 변수를 빠뜨리면 대문이 그대로 보인다(그게 witw의 정상 동작이기도 하다).
- **확인** — 첫 화면 `<title>`이 그 사이트의 제목인지, `/ops/ROLES.md`가 **404**인지.

## 3. `JC_SITE` 분기 — 어디를 고치나

`functions/_middleware.js`의 `onRequest`가 첫 화면 요청(`/`·`/index.html`)만 골라 해당 폴더로 넘긴다.

| 함수 | 조건 | 하는 일 |
|---|---|---|
| `deskRoot(env, pathname)` | `JC_SITE=desk` | `ASSETS`로 `/desk/`를 돌려준다 |
| `landofyRoot(env, pathname)` | `JC_SITE=landofy` | `/landofy/` |
| `durumoduRoot(env, pathname)` | `JC_SITE=durumodu` | `/durumodu/` |
| `albarushRoot(env, pathname)` | `JC_SITE=albarush` | `/albarush/` |

- 네 함수는 **순수 함수**라 단위 시험으로도 쓴다. 새 사이트를 더해도 기존 분기는 그대로 두고 하나만 더한다.
- 새 «준비 중» 사이트를 더하려면 세 곳을 같은 커밋에서 맞춘다 —
  ① `functions/_middleware.js`(`<이름>Root` + `onRequest` 한 블록) ② `ops/scripts/validate_repo.py`의 `EXPOSE_PUBLIC_DIRS`·`SITE2_SHELL`·`SITE2_LABEL`
  ③ `docs/DEPLOY.md` 이 표. 빠뜨리면 `--only expose`·`js` 검사가 «어느 쪽인지 정해지지 않았다»로 실패한다.
- **Cloudflare 프로젝트를 만드는 일은 사람의 클릭 1회**다(이 저장소 밖). 그전에는 `witw.pages.dev/<폴더>/`에서 본다.
  만들 때: 이 저장소를 연결 · 빌드 명령 없음 · 출력 폴더 `/` · 환경변수 `JC_SITE=<이름>`.

## 4. Pages Functions — `functions/`

| 경로 | 무엇 | 쓰는 환경변수·바인딩 | 인증 |
|---|---|---|---|
| `functions/_middleware.js` | **모든 요청**의 앞단. 내부 문서 404 차단 + `JC_SITE` 첫 화면 분기 | `JC_SITE` | — |
| `/api/desk-ask` | 일다리 «키 없는 대화» · 위트 자료실 비서 무료 경로 (기본 Groq → Workers AI → ZeroGPU[환경변수 있을 때] → 찾은 자료 · `ZEROGPU_ORDER=first` 면 ZeroGPU 먼저) | `GROQ_API_KEY` · `AI` · `ZEROGPU_URL`(선택) · `HF_TOKEN`(선택 시크릿) | 없음(사람별 횟수 상한) |
| `/api/desk-key` | 일다리 계정 창의 «내 Gemini 키» 상태·등록·삭제 — 비서 서버로 넘기는 다리만 | — | 자료실 세션 토큰 |
| `/api/embed` | 질문 하나를 뜻 벡터(1024차원, `@cf/baai/bge-m3`)로 | `AI`(Workers AI 바인딩) | 없음(저장·기록 0) |
| `/api/layer-merge` | 경험×공고 «연결 설명» 두 문장만 | `GROQ_API_KEY` | 없음(키 없으면 화면 내장 결과) |
| `/api/landofy-parse` | 채용공고 URL·본문 분석(사설 IP·내부망 URL 차단) | `GROQ_API_KEY` | 없음 |
| `/api/landofy-coach` | 자소서 문항 가이드·예상 면접 질문 | `GROQ_API_KEY` · `AI` | 없음 |
| `/api/durumodu-sos` | 두루모두 노무 리스크 SOS | `GROQ_API_KEY` · `AI` | 없음 |
| `/api/scrap-insight` | 모아보기 AI 통합 인사이트 | `GROQ_API_KEY` · `AI` | 로그인 세션 토큰 |
| `/api/albarush-score` | 알바러시(ALBARUSH) 서버 측 RIASEC/KSA 가중 채점 및 선택적 비식별 집계(`albarush_plays`) | `SUPABASE_URL` · `SUPABASE_SERVICE_ROLE_KEY`(선택, 미설정 시 채점 JSON만 정상 반환) | 없음(`cache-control: no-store`, 개인정보 0) |

- 모델을 부르는 함수는 **키가 없거나 실패하면 `{ ok:false, fallback:true }`** 로 조용히 내려가고 화면은 «찾은 자료»를 보여 준다. 그래서 키 누락은 «오류»가 아니라 «기능 저하»로 나타난다 — 배포 뒤 기능이 안 되면 **환경변수부터** 본다.
- `AI`는 Workers AI **바인딩 이름**이다(대시보드 → 프로젝트 → Settings → Bindings). 2026-12-05 현재 witw는 `AI`가 있고, **일다리는 아직 바인딩 전**이라 그 갈래는 «찾은 자료»로 내려간다.
- **ZeroGPU 서빙(LLS-1 · 2026-12-22 개통)** — HF Space `Ccttsi/witw-qna-serve`(Qwen3-4B-Instruct-2507 · `zero-a10g`)를 `/api/desk-ask` 의 추가 갈래로 넣었다(위트 자료실 비서 무료 경로·일다리 공용). **환경변수 `ZEROGPU_URL`(예: `https://ccttsi-witw-qna-serve.hf.space`)을 넣은 프로젝트에서만 켜지고, 없으면 종전과 동작이 같다.** `HF_TOKEN`(시크릿)을 넣으면 Ccttsi 계정의 하루 GPU 쿼터(무료 5분/일 → 약 32~40답)로 세고, 없으면 비로그인 쿼터로 센다. 기본 순서는 맨 뒤(기존 체인이 모두 막혔을 때만), `ZEROGPU_ORDER=first` 면 Groq 보다 먼저다. 실패·쿼터 초과·30초 시간 초과는 조용히 다음 갈래로 내려간다. 스페이스에는 변수 `WITW_LORA_ADAPTER`(비공개 모델 리포 `Ccttsi/witw-ftn4-v20-adapter` — FTN-4 v20 LoRA)와 시크릿 `HF_TOKEN`(그 비공개 어댑터를 읽는 `witw-zerogpu` 토큰)을 넣어 두었다 — 값은 HF 스페이스 설정에만. 켜는 일(환경변수 등록)과 순서 정하기는 태화님 몫 — 상세는 `ops/serve/zerogpu/README.md`.
- 키는 프로젝트의 환경변수에만 둔다. `witw`는 `.env` 사본을 저장소에 두지 않는다.

## 5. Supabase Edge Functions — `supabase/functions/`

| 함수 | 무엇 | 필요한 비밀값(이름만) |
|---|---|---|
| `assistant-proxy` | 자료실 비서의 서버 — 세션 확인, Gemini 키 AES-256-GCM 보관, Gemini 호출, 내 대화 기록함, 답 검사기·라우터·지침 | `JC_KEY_MASTER_SECRET`(필수) · `JC_ALLOW_ORIGINS`(선택, 쉼표 구분) · `JC_GEMINI_MODEL`(선택) · `SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY`(Supabase가 자동 주입) |
| `my-decks-proxy` | 마이덱 저장(이름은 서버가 한 번 더 가린다) | 위와 같은 Supabase 자동 주입 |

- **배포는 자동** — `.github/workflows/deploy-edge.yml`이 `supabase/functions/**`가 바뀐 `main` push에서 바뀐 함수 폴더만 올린다.
  비밀값 `SUPABASE_ACCESS_TOKEN`이 없으면 **배포를 건너뛰고 요약에 알린다**(실패로 만들지 않는다).
- 타입 검사(`deno check`)는 **참고**다 — 실패해도 배포를 막지 않고 요약에 경고로 남긴다.
- 배포 뒤 함수가 부팅했는지 «잘못된 요청에 5xx가 아닌지»로 확인한다(`{"action":"ping"}` POST).
- JWT 검사는 끈다(`--no-verify-jwt`) — **세션 확인은 함수가 직접** 한다. 이 설정을 켜면 사이트(anon 키)가 함수를 못 부른다.
- **표·함수(SQL)는 자동 배포 대상이 아니다** — `assets/supabase-*.sql`을 대시보드 SQL Editor에서 한 번 실행한다(여러 번 실행해도 안전).
  순서: `supabase-setup.sql` → `-01-admin` → `-02-stats` → `-03-assistant` → `-04-assistant-history` → `-05-my-decks` → `-06-limits` → `-07-feedback`.
- 적용 확인 쿼리와 보안 규칙(RLS·권한 회수)은 [`docs/SECURITY.md`](SECURITY.md) §1-4에 있다.
- 함수별 상세 절차는 `supabase/functions/assistant-proxy/README.md`·`my-decks-proxy/README.md`가 원본이다(이 문서는 지형만).

## 6. GitHub Actions — 워크플로

| 워크플로 | 트리거 | 한 줄 |
|---|---|---|
| `ci-gate` | PR·`main` push·수동 | `static-checks` + `smoke-tests` (머지 게이트) |
| `deploy-edge` | `supabase/functions/**` 바뀐 `main` push·수동(함수 이름 지정) | Edge Function 배포 |
| `health-check` | 매일 06:30 KST·수동 | 라이브 200·오늘 자료 |
| `openapi-daily` / `-weekly` / `-monthly` | 매일 06:00 KST / 매주 월요일 05:00 KST(일 20:00 UTC) / 매달 28~31일 19:00 UTC(다음 날 04:00 KST) | 공공 Open API 수집·커밋 |
| `android-apk` | `android/**` PR·`main` push | 위젯 앱 APK |
| `aup-eval` | 매주 수 15:17 KST·수동 | 비서 성적표 |
| `feedback-weekly` | 매주 월 08:41 KST·수동 | 답 평가 집계 |
| `immune-weekly` | **미등록** · 최종본 `docs/immune-workflows/` | 죽은 링크·마감 주간 점검 |

- **에이전트는 워크플로 YAML을 푸시할 수 없다**(GitHub App에 `workflows` 권한 없음). 바꿀 파일은 `docs/`에 최종본·절차로 남기고 태화님의 클릭 1회로 반영한다([`docs/TESTING.md`](TESTING.md) §7).
- 워크플로에 필요한 비밀값은 **이름만** 여기 적는다 — `SUPABASE_ACCESS_TOKEN` · `GEMINI_EVAL_API_KEY` · `GROQ_API_KEY` · `NOTION_TOKEN_MCL` · `ANDROID_KEYSTORE_B64` · `ANDROID_KEYSTORE_PASS` · `SUPABASE_DB_READ_TOKEN`.

## 7. 배포 흐름 (한 번의 머지가 지나는 길)

1. 브랜치에서 작업 → 로컬 `validate_repo.py` 전체 통과.
2. PR을 올린다 → **CI 7칸**(`static-checks`·`smoke-tests`·Cloudflare Pages 5개)이 돈다. 다섯 Pages 체크는 **PR 미리보기**다.
3. 초록이면 **스쿼시 머지** → `main`.
4. 머지 직후 자동으로 —
   - Cloudflare Pages 5개 프로젝트가 `main`을 다시 올린다(보통 몇 분).
   - `supabase/functions/**`가 바뀌었으면 `deploy-edge`가 그 함수만 올린다.
   - `android/**`가 바뀌었으면 `android-apk`가 릴리스를 교체한다.
5. **라이브 확인**(§8) → 원격 브랜치 삭제 → 노션 대화실 상태 `0` + 머지 해시(추측하지 말고 `gh api …/pulls/<n>`의 `merge_commit_sha`) 기록.

## 8. 배포 뒤 확인

```bash
python3 ops/scripts/health_check.py                                   # 대문 + 장부 지면 전부 200, 오늘 자료
python3 ops/qa/internal_exposure_probe.py --base https://witw.pages.dev/   # 내부 문서 404 유지
curl -s -o /dev/null -w '%{http_code}\n' https://witw.pages.dev/      # 대표 지면 200
```

- 무엇을 확인했는지(주소·상태 코드·제목·바뀐 값)를 **PR 본문이나 보고에 숫자로** 적는다.
- Edge Function을 올렸으면 `gh run list -R ccttsi/jobcounsel --workflow deploy-edge.yml --limit 3`으로 실행 결과와 함수 크기·응답 코드를 본다.
- 새 판이 아직 안 보이면 **빌드 적체**를 먼저 의심한다(§10).

## 9. 새 기능을 배포에 붙일 때 — 체크리스트

- [ ] 새 폴더가 **화면**이면 `assets/tools.js` 장부에, **내부**면 `_middleware.js`의 `INTERNAL_DIRS`에 — 어느 쪽도 아니면 `--only expose`가 실패한다.
- [ ] 새 함수가 키를 쓰면 **이름만** 문서에 적고 값은 Cloudflare/Supabase 환경변수에 둔다. 키가 없을 때의 폴백을 함께 만든다.
- [ ] 새 사이트·새 주소면 §2·§3 표 + `validate_repo.py`의 `EXPOSE_PUBLIC_DIRS`·`SITE2_*` + `docs/DEPLOY.md`를 같은 커밋에서.
- [ ] 라이브 확인 명령(§8)을 PR 본문에 적고 머지 뒤 실제로 돌린다.
- [ ] 이 문서 §1·§2·§4·§5·§6 중 바뀐 표를 고쳤는지 확인한다.

## 10. 알려진 함정

| 함정 | 무슨 일이 나나 | 어떻게 하나 |
|---|---|---|
| **SPA 폴백** | 없는 경로에 대문을 **200**으로 돌려준다. «200이 왔다»를 «있다»로 읽으면 안 된다 | 존재 확인은 **404**로만 한다(차단 확인도 404) |
| **빌드 적체** | 머지했는데 라이브가 옛 판 — 같은 계정의 다른 프로젝트 빌드가 줄을 서면 수십 분 밀린다(2026-12-04 실측) | Cloudflare 대시보드의 빌드 상태를 보고 기다린다. 급하면 «캐시 우회»로 확인 |
| **엣지 캐시 7일** | 지운 폴더의 «끝 슬래시» 주소가 옛 페이지로 남는다(`cf-cache-status: HIT`, `s-maxage=604800`) | 대시보드에서 그 경로의 캐시를 퍼지한다(`/<폴더>/*`) |
| **Functions 무료 한도** | 하루 10만 요청을 다 쓰면 설정(현재 fail open/closed)에 따라 정적 파일이 그대로 나갈 수 있음 | 한도가 오래 붙으면 축소·유료 전환을 판단한다(`docs/SECURITY.md` §3) |
| **`_routes.json` = `/*`** | 모든 요청이 함수를 지난다 — 함수 오류 하나가 사이트 전체를 멈춘다 | `_middleware.js`는 예외를 던지지 않게 유지한다(`context.next()`로 통과) |
| **워크플로 푸시 차단** | 에이전트가 `.github/workflows/**`를 푸시하면 거절된다 | `docs/`에 최종본·절차를 남기고 태화님 클릭 1회 |
| **`--no-verify-jwt`** | 이 설정을 켜면 사이트(anon 키)가 Edge Function을 못 부른다 | 세션 확인은 함수가 직접 한다는 전제를 유지한다 |

## 11. 기록 의무

- 위 표(§2·§3·§4·§5·§6)가 바뀌면 **같은 커밋**에서 이 문서를 고친다.
- 배포 결과(머지 해시·CI 초록·라이브 응답·바뀐 값)는 PR 본문과 `design/HANDOFF.md`·노션 개발일지 중 그 작업의 관례에 맞는 곳에 남긴다.
- 새 프로젝트를 만들었으면 **태화님이 한 클릭으로 만든 사실**과 그때 넣은 환경변수 이름을 §2에 적는다(다음에 같은 일을 할 때 같은 곳에서 막히지 않게).
