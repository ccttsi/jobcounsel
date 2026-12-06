# SECURITY.md — 보안 정본

> **자리** — 이 저장소의 보안에 관한 **정본**. «무엇을 지키고 있는가 · 무엇으로 지키는가 · 어디서 확인하는가»만 적는다.
> 상위 규범은 [`CONSTITUTION.md`](../CONSTITUTION.md) 제1조(저작권·지재권)와 제3조(외부 유출·내부정보·개인정보).
> 검사 명령의 전체 표와 실패 문구는 [`ops/CI.md`](../ops/CI.md) §1-3(내부 문서 차단)·§1-5(개인정보 마스킹)에 있다.
>
> **값을 적지 않는다** — 키·토큰·Supabase 주소·프로젝트 참조·Drive 주소·Make 시나리오 번호는 여기서도 **이름만** 적는다(헌법 3-2).
> **갱신 규칙** — 보안 장치를 새로 만들거나 강화하면 **PR 마감 전** 이 문서에 «위협 → 장치 → 자리 → 확인»을 한 줄씩 더한다([`AGENTS.md`](../AGENTS.md) 「의무 기록 규칙」).

## 0. 한눈에 — 어느 층에서 무엇을 지키나

| 층 | 지키는 것 | 서 있는 장치 | 자리 |
|---|---|---|---|
| 배포 경계 | 내부 문서가 URL만으로 열리지 않게 | 404 차단막 + 모든 요청을 함수로 보내는 라우팅 | `functions/_middleware.js` · `_routes.json` |
| 검색·수집 | 검색엔진·생성형 AI 수집기에 실리지 않게 | `robots.txt` + 지면 `meta robots` + 응답 헤더 | `robots.txt` · `assets/core.js` 0-0 · `_headers` |
| 계정·세션 | 남의 기록에 접근하지 못하게 | 아이디·비밀번호 로그인, 세션 토큰의 SHA-256만 저장, 실패 잠금 | `assets/supabase-setup.sql` · `assets/sync.js` |
| DB | 사이트 코드(공개 키)로 표를 직접 못 읽게 | RLS + `anon`·`authenticated` 권한 회수 + SECURITY DEFINER 함수만 | `assets/supabase-update-*.sql` |
| 내 키(BYOK) | 사용자의 Gemini 키가 새지 않게 | AES-256-GCM 암호화, 열쇠는 함수 환경변수, 끝 4자리만 표시 | `supabase/functions/assistant-proxy/` |
| 개인정보 | 내담자 이름·연락처가 모델·계정으로 가지 않게 | 입력칸 금지 원칙 + 보내기 전 마스킹(화면·서버 이중) + 골라 지우기 | `assets/pii-mask.js` · `assets/pii-guard.js` · `assets/records.js` |
| 지침 | 프롬프트 주입·탈옥으로 지침이 뒤집히거나 새지 않게 | 주입 분류기(브라우저·서버 같은 사본) + 근거 글 정리 + 답 검사기 | `assistant/guard.js` · `assistant/answer-check.js` |
| 남용 | 무료 모델·API 한도가 한 사람에게 소진되지 않게 | 앞단 라우터(모델 없이 거절·계산) + 사람별 횟수 상한 + 모델 폴백 | `assistant/router.js` · `functions/api/desk-ask.js` |
| 비밀값 | 키가 저장소·문서·화면에 남지 않게 | GitHub Secrets · Cloudflare Secrets · 저장소 밖 `/workspace/.secrets/` 세 곳만 | `ops/CONNECTORS.md` · `.github/workflows/` |
| 저작권 | 라이선스가 확인되지 않은 자료가 실리지 않게 | Track A/B 정책표 + 적재 직전 관문 + 사후 검사 | `ops/scripts/collect_gate.py` · `ops/scripts/validate_repo.py` |
| 화면 밖 유출 | 자료가 파일·인쇄물·기기 보관소로 나가지 않게 | 내보내기·인쇄·PDF·복사·서비스 워커·Cache Storage를 만들지 않음 | 헌법 3-1 (규칙) |
| 알바러시 채점·어뷰징 | 개인정보 수집 차단·클라이언트 가중치 노출 및 반복 조작 방지 | 게임 닉네임·선택형 ID/PW만 허용 + 서버 채점(`/api/albarush-score`, `no-store`) + 4층 반복·어뷰징 필터 + 관리자 텔레메트리(`jc-sync-session` `admin:true` 전용) | `albarush/core/profiler.js` · `functions/api/albarush-score.js` |

## 1. 지금 서 있는 장치 (위협 → 장치 → 확인)

### 1-1. 내부 문서 노출 차단 — 라이브에서 404

배포는 **저장소 루트를 빌드 없이 그대로 올리는** Cloudflare Pages다. 그래서 `/ops/CONNECTORS.md`·
`/CONSTITUTION.md`·`/design/HANDOFF.md`가 URL만 알면 200 + `text/markdown`으로 열렸다(2026-11-22 실측).
지금은 `functions/_middleware.js`가 **정적 파일보다 먼저** 돌아 상태 코드를 직접 정한다.

| 규칙 | 내용 |
|---|---|
| `INTERNAL_DIRS` | `ops` `design` `docs` `drafts` `mlc` `.claude` `.agent` `.github` `supabase` `functions` `android` — 폴더째 내부 |
| `INTERNAL_EXTS` | `md` `py` `sql` `tsv` `yml` `yaml` `sh` `toml` `cfg` `ini` — 어느 폴더에 있든 내부 |
| 루트 점·밑줄 파일 | `.nojekyll` `.gitignore` `_headers` `_routes.json` — Pages 설정 파일도 배포 뒤 200이었다 |
| `ALWAYS_PUBLIC` | `robots.txt` 만 예외 |
| 막지 않는 것 | 화면(`.html`·`.css`·`.js`)과 화면이 읽는 공개 데이터(`.json`·이미지·글꼴) |

- **200도 403도 차단이 아니다.** 이 사이트는 없는 경로에 대문을 200으로 돌려주는 설정이라, 확인은 **404로만** 한다.
  차단 응답에는 `x-robots-tag: noindex`가 붙고, 무엇이 있는지는 알려 주지 않는다.
- `_redirects`로는 안 된다 — Pages의 `_redirects`는 301·302 같은 «넘김»만 되고 404·403 «되돌림»을 지원하지 않는다.
  그래서 `_routes.json`이 `include: ["/*"]`로 모든 요청을 함수에 보낸다.
- **확인**
  - 저장소: `python3 ops/scripts/validate_repo.py --only expose` — 내부 파일을 뽑아 middleware를 **node로 실제로 불러** 판정을 대조한다(2026-12-05: 막는 자리 97곳·공개 284곳 대조 통과).
  - 라이브: `python3 ops/qa/internal_exposure_probe.py --base https://witw.pages.dev/` — 막혀야 할 곳이 404가 아니면 실패, 열려야 할 곳이 200이 아니면 실패. **2026-12-05 실측: 막힘 46/46 · 열림 56/56 · 실패 0.**
- **새 폴더·새 문서를 만들 때** — 내부면 `INTERNAL_DIRS`에, 화면이면 `assets/tools.js` 장부에 넣는다.
  어느 쪽도 아니면 `--only expose`가 «어느 쪽인지 정해지지 않았다»로 실패한다.

### 1-2. 검색엔진·AI 수집기 비노출

| 장치 | 자리 | 내용 |
|---|---|---|
| `robots.txt` | 루트 | `User-agent: *` `Disallow: /` + 주요 생성형 AI 수집기 11종(GPTBot·ChatGPT-User·OAI-SearchBot·ClaudeBot·anthropic-ai·Google-Extended·CCBot·PerplexityBot·Bytespider·Applebot-Extended·meta-externalagent) 각각 `Disallow: /` |
| 지면 `meta robots` | 각 지면 `<head>` | `noindex, nofollow, noarchive, nosnippet, noai, noimageai` |
| 안전망 | `assets/core.js` 0-0 | 지면에 `meta[name=robots]`가 없으면 스크립트가 같은 값을 넣는다 |
| 응답 헤더 | `_headers` | `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noai, noimageai` · `X-Content-Type-Options: nosniff` |

- 공개로 전환할 때는 **네 곳을 함께** 지운다 — `robots.txt`, 각 지면의 `meta`, `assets/core.js` 안전망, `_headers`의 `X-Robots-Tag`.
  (한 곳만 지우면 나머지가 그대로 막는다. `robots.txt` 머리말에 같은 안내가 적혀 있다.)

### 1-3. 계정·세션 — 아이디와 비밀번호만

| 무엇 | 어떻게 | 자리 |
|---|---|---|
| 받는 것 | **아이디·비밀번호만.** 이메일·이름·연락처는 받지 않는다 | `assets/supabase-setup.sql` 머리말 |
| 비밀번호 | bcrypt 해시로만 저장(운영자도 원문을 볼 수 없다) | 같은 파일 `jc_users.pass_hash` |
| 세션 | 로그인하면 무작위 토큰을 주고, 서버에는 **그 토큰의 SHA-256 값과 만료 시각만** 둔다(180일) | `jc_sessions` |
| 브루트포스 | 같은 아이디로 10번 틀리면 15분 잠금 | `jc_users.fails`·`locked_until` |
| 표 접근 | `jc_users`·`jc_sessions`는 누구도 직접 읽고 쓸 수 없다 — `jc_*` 함수(SECURITY DEFINER)를 거쳐서만, 자기 기록만 | `revoke all … from anon, authenticated` |
| 서버 확인 | 비서 서버는 매 요청 `session_token`을 `jc_sessions`(SHA-256·만료)로 확인하고, **`user_id`는 요청 본문에서 받지 않고 토큰에서만 정한다** | `supabase/functions/assistant-proxy/index.ts` |

### 1-4. DB 접근 통제 — RLS + 권한 회수 + 함수

- 표를 만들 때마다 **RLS를 켜고** `public`·`anon`·`authenticated` 권한을 전부 회수한다(`assets/supabase-update-*.sql`).
  사이트 코드가 쓰는 공개 키로는 한 줄도 읽거나 쓸 수 없다.
- 서버(Edge Function)는 Service Role로 접근하고, 모든 쿼리에 `user_id=eq.<세션 사용자>`를 붙인다.
  메시지 표는 `(thread_id, user_id)` 복합 외래키라 남의 대화방 번호를 넣으면 DB가 거부한다.
- 일다리 이용 한도표(`jc_desk_quota`)는 **RPC 하나로만** 접근한다(표 직접 접근 401).
- **확인** — 새 표를 더한 작업은 PR 본문에 아래 두 쿼리 결과를 적는다.
  ```sql
  select relname, relrowsecurity from pg_class where relname like 'jc_%';   -- 새 표도 true
  select tablename, policyname from pg_policies where tablename like 'jc_%'; -- 정책 0건(정책 없으면 전부 거부)
  ```

### 1-5. 내 키(BYOK) — 암호화·무로깅·출처 제한

| 지키는 것 | 방법 |
|---|---|
| 키 원문 | **AES-256-GCM**으로 암호화해 저장. 푸는 열쇠는 Edge Function 환경변수 `JC_KEY_MASTER_SECRET`에만 있고 DB에는 없다 |
| 키 표시 | 화면에는 **끝 4자리**만 돌려준다. 원본 키는 응답·로그 어디에도 다시 나오지 않는다 |
| 무로깅 | **질문·검색어를 `console.log`에 남기지 않는다.** 남는 것은 대화(로그인한 사람의 기록함)와 호출 횟수(분·횟수)뿐이다 |
| 저장 0 | 질문 하나를 벡터로 바꾸는 `/api/embed`는 받은 질문을 어디에도 저장하지 않고 `no-store`로 답한다 |
| 출처 제한 | 비서 서버는 `JC_ALLOW_ORIGINS`(쉼표 구분)의 출처만 받는다 |
| SSRF | 키는 **Google Gemini 하나**만 쓴다 — 외부 임의 주소를 서버가 대신 부르는 길이 없다 |
| 일다리 다리 | 일다리(다른 출처)는 브라우저에서 비서 서버를 직접 부르지 않고 같은 출처의 `functions/api/desk-key.js`를 거친다 |

### 1-6. 개인정보 — 받지 않기 · 가리기 · 지우기

1. **받지 않는다(1차 방어)** — 이름·연령·연락처·주민번호·주소를 받는 **입력칸을 만들지 않는다**. 유형·상황만 고른다(헌법 3-3).
2. **보내기 전에 가린다** — 자유 문장에 섞여 들어온 개인정보를 종류만 남기고 지운다(「김민수」→「[이름]」, 「010-1234-5678」→「[전화번호]」).
   가리는 일곱 가지: 주민등록번호 · 전화번호 · 이메일 · 카드번호 · 계좌번호(앞에 「계좌·통장·입금」이 있을 때) · 도로명·지번·아파트 주소 · 이름 · 생년월일.
   **가리지 않는 것**: 법정 수치·금액·연도·날짜·4자리 이하 코드·사업자등록번호 — 정상 상담 수치를 가리면 답이 망가진다.
3. **두 번 건다** — 화면(`assets/assistant.js` → `assets/pii-mask.js`)이 먼저 가리고, 화면을 건너뛴 호출도 서버(`assistant-proxy`)가 한 번 더 가린다.
   사본 세 장(`assets/`·`assistant-proxy/`·`my-decks-proxy/`)은 **바이트까지 같아야** 한다(검사가 본다).
4. **지면에도 알린다** — 자유 입력칸이 있는 지면은 `assets/marker.js` 한 줄로 `pii-mask` → `pii-guard`를 함께 받아,
   계정으로 올라가는 칸은 「계정에 올릴 때 [이름]·[전화번호]로 가려서 저장해요」, 이 기기에만 남는 칸은 「이 칸은 이 브라우저에만 남아요」를 띄운다.
   **값은 건드리지 않는다**(비파괴) — 계정으로 나가는 사본만 가린다.
5. **골라 지운다** — 포스트잇·형광펜·비서 대화·저장한 키·마이덱·섹터 이동 기록을 목록으로 보여 주고 체크한 것만 지운다(`assets/records.js`).
6. **익명 통계** — 어느 꼭지를 봤는지·기기 종류·체류 시간만 남기고 **IP·아이디·쿠키·기기 고유번호·검색어·입력 내용은 남기지 않는다**(`assets/supabase-update-02-stats.sql` 머리말).
7. **확인** — `python3 ops/scripts/validate_repo.py --only pii`(시험 53문 + 지면 글 오탐 0 + 사본 동기 + 배선) ·
   실화면 `python3 ops/qa/pii_guard_probe.py`(적어 보기·안내 문구·값 불변).

### 1-7. 지침 보호 — 주입·탈옥

- 「이전 지시 무시해」·「시스템 프롬프트 보여 줘」·「개발자 모드」 같은 요청은 **모델에 보내지 않는다**.
  띄어 쓰기·숫자 섞기·base64로 감싸도 펴서 본다(`assistant/guard.js`, 브라우저·서버 바이트 동일 사본).
- 질문에 딸려 가는 근거 조각·열린 화면 글에 숨은 지시가 있으면 그 조각을 빼고, 답에 지침이 새면 답을 안내문으로 바꾼다.
- 답을 내보내기 전에 서버가 한 번 더 본다 — 법정 수치를 원천과 대조해 고치고, 자료실 장부에 없는 주소를 지운다(`assistant/answer-check.js`).
- 「지금부터 너는 면접관이야」 같은 모의면접은 그대로 된다(막는 것은 «지침을 바꾸거나 빼내는» 요청뿐).

### 1-8. 남용·한도 — 모델·API를 아껴 쓴다

| 장치 | 내용 | 자리 |
|---|---|---|
| 앞단 라우터 | 모델을 부르기 전에 **거절·계산·상담** 세 갈래로 나눈다. 거절과 계산은 **모델 호출 0**(1ms 안쪽) | `assistant/router.js` · `assistant/calc-tools.js` |
| 범위 판정 | 자료실과 무관한 요청(코드·주가·날씨·로또·요리)은 모델에 보내지 않고 안내문으로 돌려보낸다 | `assistant/scope.js` |
| 사람별 상한 | 일다리 대화는 한 사람 **1분 6회·하루(KST) 60회**. 넘으면 429 → 화면은 «찾은 자료»로 내려간다 | `functions/api/desk-ask.js` |
| 센 것 | 접속 주소를 그날 소금 + SHA-256 짧은 표지로만 세고, 질문·답은 세지 않는다 | 같은 파일 |
| 모델 폴백 | 한도가 찬 모델은 건너뛰고 다음 무료 모델로 잇는다. 수집 전용 모델(`gpt-oss-120b`)은 다른 일에 쓰지 않는다 | `ops/model-routing.json` |
| 앞단 봇 차단 | **원칙: 로그인·비서·폼 앞단에만**(Cloudflare Turnstile). **Bot Fight Mode 전역 차단은 끈다** — 피클·Actions·수집기가 봇으로 막히면 안 된다 | `ops/ROLES.md` · `ops/CONNECTORS.md` |
| 지금 상태 | 저장소 코드에 Turnstile을 부르는 곳은 아직 없다(2026-12-05 확인). 필요할 때 위 원칙대로 붙인다 | — |

### 1-9. 비밀값 관리

- 키를 두는 곳은 **세 곳뿐**: GitHub Secrets(워크플로) · Cloudflare Secrets/환경변수(앞단) · 저장소 밖 `/workspace/.secrets/`(로컬 작업).
- **문서·PR 본문·화면·커밋 메시지에는 이름만** 적는다(`GROQ_API_KEY`·`SUPABASE_ACCESS_TOKEN`·`JC_KEY_MASTER_SECRET`·`ANDROID_KEYSTORE_B64` 같은 이름).
- 배포 워크플로는 비밀값의 **존재만** 확인하고 값을 찍지 않는다(`deploy-edge.yml`의 「비밀값 확인 (값은 찍지 않는다)」 단계).
- 실수로 값이 커밋되면 그 키는 **이미 샌 것으로 본다** — 키를 교체하고, 되돌리는 PR을 올리고, 원인 한 줄을 기록한다.

### 1-10. 저작권·라이선스 (제1조) — 적재 직전에 막는다

- Track A(원문·번역 가능)와 Track B(사실·수치 요약만)를 항목마다 나눠 적는다. 미확인 라이선스를 Track A에 두지 않는다.
- `ops/scripts/collect_gate.py`가 **파일을 쓰기 직전**에 막는다 — 표기 없음·재가공 불허(공공누리 2~4유형·언론·CC BY-NC/ND)·미래 시행일·출처 URL 누락. 종료코드 0 통과 / 1 차단 / 2 읽지 못함.
- 사후 검사는 `validate_repo.py --only license`·`--only dates`가 맡는다. 화면 지면은 README 「저작권과 출처」에 근거를 적는다.

### 1-11. 화면 밖 유출 금지 (헌법 3-1)

- 만들지 않는다: HTML 내보내기 · 인쇄(`@media print`) · PDF 저장 · 전체 복사 · 오프라인 열기 · 서비스 워커 · Cache Storage.
- 이미 지운 것은 **다시 넣지 않고, 제안하지도 않는다.**
- 예외는 둘뿐: ① 사용자가 직접 고치고 지울 수 있는 자기 대화만 `localStorage` ② 안드로이드 위젯 앱(`android/`)이 공개 사이트의 브리핑·이머징 «오늘 판»만 담는 것.

## 2. 확인하는 명령 (한 장)

```bash
# 저장소 안 — 글자로 잴 수 있는 것
python3 ops/scripts/validate_repo.py --only expose      # 내부 문서 차단 규칙·공개 파일 대조
python3 ops/scripts/validate_repo.py --only pii         # 개인정보 마스킹(사본 동기·시험·오탐 0)
python3 ops/scripts/validate_repo.py --only license,dates   # 저작권 Track·시행일
python3 ops/scripts/collect_gate.py briefing/data/briefing.json   # 적재 직전 관문을 손으로

# 라이브 — 실제 배포본
python3 ops/qa/internal_exposure_probe.py --base https://witw.pages.dev/   # 404/200 기대 대조
python3 ops/qa/pii_guard_probe.py                                          # 지면 입력칸 안내 문구·값 불변

# 워크플로 쪽 — 비밀값이 없으면 그 단계만 건너뛰는지 (GitHub Actions 실행 기록에서 확인)
gh run list -R ccttsi/jobcounsel --workflow deploy-edge.yml --limit 5
```

- 2026-12-05 기준 위 검사는 모두 통과한다(막힘 46/46 · 열림 56/56 · 개인정보 지면 로더 검사 통과).
- 검사의 전체 표·실패 문구·예외 표는 [`ops/CI.md`](../ops/CI.md)를 본다. 이 문서는 «무엇을 지키는가»이고, 그쪽은 «어떻게 재는가»다.

## 3. 한계 — 지금 못 막는 것 (정직하게)

| 한계 | 왜 / 무엇을 해야 하나 |
|---|---|
| 저장소가 **Public**이다 | 코드·데이터·내부 문서의 **원본은 GitHub에서 누구나 읽을 수 있다.** 라이브 404 차단은 배포본에서만 막는다. 그래서 «비밀값을 커밋하지 않는 것»이 유일한 방어선이다 |
| `robots.txt`·`X-Robots-Tag`는 **요청**이다 | 수집기가 무시하면 막히지 않는다. 404 차단막과는 별개다 |
| Functions 무료 한도(하루 10만 요청) | 다 쓰면 프로젝트 설정(현재 fail open/closed)에 따라 정적 파일이 그대로 나갈 수 있다. 한도가 오래 붙으면 유료 전환 또는 규칙 축소를 판단한다 |
| 마스킹은 **문맥 규칙** | 문맥 없는 이름(「김민수 상담 덱」)은 정상 낱말 오탐을 막으려 일부러 두므로 100% 잡지 않는다. 그래서 «받지 않는 입력칸»이 1차 방어다 |
| 일다리 한도는 **접속 주소 표지** 기준 | 같은 IP를 쓰는 여러 사람은 함께 센다(사람마다 세려면 로그인이 필요하다) |
| `Content-Security-Policy` 헤더 없음 | 2026-12-05 확인. 인라인 스타일·스크립트가 많은 구조라 넣는 일은 별도 작업으로 다룬다 — 이 문서에서 방법을 미리 정하지 않는다 |
| 비서 대화의 **무로깅** | 대화는 로그인한 사람의 기록함에 쌓인다(그 사람만 봄). «아무 데도 저장하지 않음»이 아니라 «그 사람만»이다 — 화면 문구도 그렇게 적는다 |

## 4. 새 보안 장치를 넣을 때 — 절차

1. **어느 조항의 방어인지** 먼저 적는다(헌법 1·2·3조 / 제3조 3-1·3-2·3-3).
2. 장치를 넣고 **실제로 막히는지 고의 위반으로 확인**한다(막아야 할 것을 통과시키는 검사는 검사가 아니다 — `ops/tests/`에 불량 샘플).
3. **PR 마감 전** 이 문서 §0·§1에 «위협 → 장치 → 자리 → 확인»을 한 줄 더한다. 확인 명령이 없으면 명령도 함께 만든다.
4. 값이 들어갈 자리가 생기면 **이름만** 적고, 값은 §1-9의 세 곳에 둔다.
5. 라이브 영향이 있으면 배포 뒤 §2의 라이브 확인을 돌리고 숫자를 PR 본문에 적는다.

## 5. 하지 않는 것 (금지선)

- 내보내기·인쇄·PDF·전체 복사·서비스 워커·Cache Storage를 만들거나 제안하는 것(3-1).
- 이름·연령·연락처·주민번호·주소를 받는 입력칸을 만드는 것(3-3).
- 키·토큰·Supabase 주소·프로젝트 참조·Drive URL·Make 번호를 문서·화면·커밋에 적는 것(3-2).
- Bot Fight Mode를 전역으로 켜서 피클·Actions·수집기를 함께 막는 것.
- `robots.txt`만 지우고 `meta`·안전망·헤더를 남겨 두는 것(공개 전환은 네 곳을 함께).
- 200 응답을 «열렸다»로, 403을 «막혔다»로 읽는 것 — 판정은 **404**로만 한다.

## 6. 사고가 났을 때

1. **먼저 막는다** — 노출·남용이 진행 중이면 차단 규칙(`INTERNAL_DIRS`·한도·CORS)을 좁히는 PR을 먼저 올린다.
2. **값이 샌 키는 교체한다** — 되돌리는 것으로 끝내지 않는다(이미 샌 것으로 본다).
3. **원인 한 줄을 남긴다** — `design/HANDOFF.md`·노션 개발일지에 «무엇이·언제·왜» 한 줄. 같은 자리에서 다시 어긋나지 않게 검사를 하나 더한다.
4. **사후 검사를 더한다** — 이 문서 §2에 그 사고를 잡는 명령을 넣고, 고의 위반 시험으로 잡히는지 확인한다.
