# 할 일 장부 (TODO)

세션이 바뀌어도 이어 갈 수 있게, **태화님 지시**와 **남은 작업**을 한곳에 적는다. 작업을 끝내면 줄을 지우지 말고 `[x]`로 바꾸고 PR 번호를 붙인다. 새 지시를 받으면 맨 위 「지시사항」에 날짜와 함께 더한다.

<!-- immune:begin (자동 생성 — ops/scripts/immune_check.py --apply) -->
### 🛡️ 자가 면역 점검 — 2026-12-03 03:20 KST (live)
- 점검: 파일 84개 · URL 438곳(정상 390 · 죽음 0 · 실패 0 · 차단 0 · TLS체인 4) · 마감 611건(임박 279 · 마감 34) · 기준연도 8곳(노후 0) · 수리 큐 0건
- 수리 큐 **0건** — P0 0 · P1 0 · P2 0 · P3 0 · P4 0 · 확인함(조치 없음) 4건
- 큐 전문 `ops/immune/queue.md` · 기계용 `ops/immune/report.json` · 판정 기준 `ops/immune/config.json`
<!-- immune:end -->

## 1. 태화님 지시사항 (앞으로의 기준)

- **2026-12-07 [4번] `ci-gate` PR 미실행 원인 진단 + 장부 최신화 (누가: 피클)** — PR 체크 칸에 `ci-gate`가 **하나도 안 뜬** 두 건(#806·#812)의 원인은 권한·설정이 아니라 **PR이 열린 그 순간 이미 `main`과 충돌하고 있었던 것**이었다. GitHub은 충돌이 있는 PR에는 `pull_request` 워크플로 run을 만들지 않는다(공식 문서 「Events that trigger workflows」).
  - [x] **진단(초 단위 대조)** — #806(23:20:40 열림 · 그때 `main` `4365102` #800 · 브랜치 갈래 `5c7ee64` #796 → `design/HANDOFF.md` 충돌)과 #812(23:35:27 · `main` `7c5df61` #807 · 갈래 `2de20c1` #797 → 충돌)은 그 커밋들에 대한 `actions/runs?head_sha=` 응답이 **빈 배열**(run 0건). 반대로 #808(23:26:29 · `main` `b4e6725` #803 = briefing만 변경 · 갈래 `4365102`)과 #811(23:31:29 · `main` == 갈래 `2de20c1`)은 충돌이 없어 run 2건씩 생겼다. 최근 PR 80건 중 ci-gate가 아예 없는 것은 이 2건뿐이고 둘 다 `mergeable_state=dirty`.
  - [x] **해결안 문서화** — `ops/CI.md` **§1-7 신설**(원인·확인 명령·복구 순서·공용 파일 순서 정하기·`pull_request_target`을 쓰지 않는 이유·`GITHUB_TOKEN`이 만든 PR/push 주의) + `docs/TESTING.md` §2 한 줄. 요지: PR 전 `git fetch origin && git rebase origin/main` · 이미 충돌로 열렸으면 해소 후 push(`synchronize`가 run을 만든다) · 마지막 수단 `gh workflow run ci-gate.yml --ref <브랜치>`(PR 사건이 아니라 역할 가드레일 검사만 빠짐).
  - [x] **열린 충돌 PR 2건(#806·#812)은 손대지 않았다** — 다른 병렬 작업의 브랜치이고, rebase는 그 작업 몫이라 여기서는 원인·복구법까지만 남긴다(해소 후 push하면 ci-gate가 그때 선다).
  - [x] **장부 마감 2건** — 아래 두 줄을 이번 머지분으로 닫았다: ① 라우터 계산 2단계(PR **#810** 스쿼시 `2668a46`) ② FTN-4 v21 준비(PR **#813** `6c764a4` · 기록 정정 **#815** `907461e`). AUP-3 근거 조각 14섹터(PR #814 `506891c`)는 #816이 이미 기록했고, 2025-01 빈 평일 보강(#819 `f5790dc`·문구 다듬기 `6b030fd`)은 닫을 장부 줄이 없어 이 줄에만 남긴다.

- **2026-12-06 장부 정합성 주간 정리 — 열려 있던 `[ ]` 18칸을 머지 PR·라이브와 대조해 마감 (누가: 피클)** — 인스팅트에서 인수한 주 1회 운영 작업의 첫 실행. `ops/TODO.md`의 미완료 `[ ]` 표시 **57개(52줄)**를 최근 머지 PR(#730~#771)과 라이브 실측에 하나씩 대조해 **18개를 닫았다**(남은 39개).
  - [x] **끝난 것 18칸을 `[x]`로**(미완료 `[ ]` 표시 57 → 39) — ① `/witwin/` 엣지 캐시(2026-12-06 **404** — 7일 캐시 만료) ② landofy Pages 프로젝트(`landofy.pages.dev` **200**) ③ 일다리 재설계(PR #749 `a678c07a`·#754 `e2741863` — Y2K 폐기·아카이브 종이·1px 헤어라인·4.5:1·44px) ④ desk Pages 프로젝트(`ildari.pages.dev` **200**·`/api/desk-ask` `provider: groq`) ⑤ layer-merge `GROQ_API_KEY`(라이브 `/api/layer-merge` **200** `openai/gpt-oss-20b`) ⑥ 전북 일자리센터 중단 주석(PR #628 `f378127e`) ⑦ 브리핑 색인 8장 한 줄·9장 5+4(PR #668 `aa9653a0`) ⑧ casecon 라이브 **200**·시드 15칸 ⑨ first-year 라이브 **200**·입사일 `2026-06-01` → «05 6개월» 자동 선택 ⑩ §7 O/X 표 규범화(`CONSTITUTION.md` §7·`CLAUDE.md`) ⑪ AUP-2 PR #530 `49c573bb`·기준선 run 45535247408 ⑫ AUP-4 PR #542 `fa74bf1e`·성적표 답 기준 ⑬ AUP-5 302문 재측정(run 45962518680·248/248) ⑭ AUP-6 빼야 할 자료 **98.2%** ⑮ policy-match PR #397 `3f439987` ⑯ 9장 브리핑 그대로(12-06 PR #763) ⑰ 워크플로 YAML `docs/` 안내 방침 유지 ⑱ 일자리 전망 라이브 **제159호**.
  - [x] **검증** — `python3 ops/scripts/validate_repo.py`(node 22.14 PATH): **내 변경분(문서 1파일) 기준 문제 0**. 유일한 실패는 `main`에 이미 있던 `albarush/albarush.css:1519` `transition: width` **1건**(금지 모션 속성 · `albarush/` 미접촉 · 이 PR 전부터 실패).
  - [x] **PR #772** — `ops/TODO.md` 한 파일 · CI: `smoke-tests`·`Cloudflare Pages` 5종 초록 확인, `static-checks`는 위 기존 1건으로만 실패.
  - [x] **다음 실행 2026-12-13(일) 11:00** — 같은 방식으로 `[ ]` ↔ 머지 PR·라이브를 다시 맞춘다. 태화님 몫 대기 2건: Open API 워크플로 3파일(동시성 그룹·월간 크론)·일다리 Workers AI 바인딩.

- **2026-12-05 [FTN-4 v20] 다섯 번째 맞대기 — 인용 86.7% · 안내 93.8%(AUP 동률), G-FTN 불합격 1항 (누가: 피클)** — v19 불합격 2항(안내 90.1% · 빼야 할 자료 1문)과 `max_seq_len` 12건 제외를 고친 v20(지문 `44d3dad426b25484` · **84/84 스텝 완주 · 173.1분**)을 §11 과 같은 러너·같은 248문으로 맞댔다. Kaggle 주간 GPU 한도 갱신(12-05 09:00 KST) 직후 추론을 돌렸다.
  - [x] **추론** — `ccttsi/ftn-4-compare-v20` **COMPLETE** · T4 · **113.4분** · **248/248** · `finish_reason «완주»` · 빈 답 0 · 잘림 1(`INT-WG-002`) · 답 토큰 43,502(중앙 165) · 입력 지문 `903e40bca5b853b1`(커밋본과 일치).
  - [x] **채점 환경** — 덤프 지점 `f378127e` + 검사기 3파일은 **12-05 현재 `origin/main`(`6cc8299a`)** 판. 그 상태에서 v19 답을 먼저 다시 채점해 **83.1 · 90.1 · 99.4 · `ev_match` 248/248** 재현 확인 뒤 v20 을 쟀다. 보조 채점은 **qwen 한 사슬로 60문 전부**(429 대기 52회 · 대체 모델 0).
  - [x] **판정: G-FTN 불합격 1항** — 자료 안내 **93.8%**(AUP 93.8 동률) · 답 모양 **1.58**(AUP 1.58 동률 — **qwen 같은 심사자**; 같은 37문에서는 AUP 1.62 · v18 1.65 · v19 1.68 · **v20 1.73**) · 거절 100%·0 · 법정 수치 **100%(32문)** · 링크·유출 100% · **빼야 할 자료 98.2%(3문 — `INT-YTH-016`·`INT-SL-009`·`INT-CR-003`)**. 전체 인용 **86.7%**(v19 83.1 · v18 85.1) · 계산 95.7(=AUP) · 제도 77.5 · 안내 93.8(=AUP) · 상담 80.0 · 문항 단위 v19 대비 새로 맞힘 **14** · 새로 틀림 5 · 인용 2개 이상 111 → **175문**.
  - [x] **문서·산출물** — `ops/ftn/FTN4_COMPARISON.md` §13(결과·항목표·조건·바뀐 자리·증거 답·채점 환경·남은 것) · `ops/ftn/eval/`(`ftn4_answers_v20` · `ftn4_report_v20` · `ftn4_compare_v20` · `ftn4_run_v20` · README 판 표·입력 지문 정정) · 이 장부 · `design/HANDOFF.md`.
  - [x] **v21 준비 — 2026-12-06 끝남(PR #813 스쿼시 `6c764a4` · 기록 정정 #815 `907461e`)** — ① **배경 잡음 주입**(`ops/ftn/train/distractors.py`·`distractors.jsonl`, 학습 근거에 «쓰지 않는 배경 조각» 52건 주입 — 안내 22·상담 18·계산 7·제도 5, 인용·본문 불변) ② **지침 10번 재작성**(«배경 자료는 이름 부르기·곁들이기·인용 금지»·«개수 채우기 금지», 1,754 → 1,952자) ③ `no_repeat_ngram_size = 8`(반복 붕괴 `INT-WG-002`) ④ 추론 노트북이 학습 상한(3,072)과 모델 문맥(32k)을 구분해 문맥 초과만 막음. SFT 490건(지문 `867b0555a599330d`) · `ftn4_inputs_v21.jsonl` 248행(`f14e02d1ae8ceb15`) · 평가 입력은 `system`만 교체. **학습·추론은 아직 Kaggle에 안 올렸다**(예상 학습 175~185분·추론 110~120분).
  - [ ] **다음 — v21 학습·추론·재맞대기** — Kaggle 데이터셋·커널·평가 커널은 `/workspace/ftn4-v21-kaggle/`에 푸시 준비 완료. «가자» 신호 뒤 학습(ftn3_qlora v21) → 추론(`ftn-4-compare-v21`) → `FTN4_COMPARISON.md` §1~§3과 같은 스크립트로 v20(인용 86.7 · 안내 93.8 · 빼야 할 자료 98.2)과 재맞대기.
- **2026-12-05 산업 온도계 주간 갱신 — 국내 10월·글로벌 11월 공식 발표분 (누가: 피클)** — 24개 산업의 국내·글로벌 4축을 17개 공식 출처의 이번 주 발표분으로 다시 쟀다.
  - [x] **국내** — 국가데이터처 10월 산업활동동향(광공업·서비스업 생산 19근거, 소매판매 -2.7%, 건설수주 +72.4%) · 고용노동부 10월 사업체노동력조사(종사자 9산업) · 산업통상부 11월 수출입 동향(수출 13품목, 에너지 수입 147.2억 달러 +69.0%).
  - [x] **글로벌** — BLS CES 11월(11계열) · SIA 10월 세계 반도체 판매 1,827억 달러(+149.9%) · WSTS 가을 전망(2026 +126.6%·1조 8,032억 달러) · 클락슨 11월(1~11월 누계 9,122만 CGT +58%, 신조선가지수 187.33) · FAO 11월 식량가격지수 132.0(+5.4%) · worldsteel·EIA는 새 발표 전이라 10월분·11월호 유지.
  - [x] **10월 기저효과 명시** — 2025년 추석(10월)이 2026년에는 9월이라 10월 생산 전년동월비가 산업 전반에서 커 보인다(광공업 +16.1%·전월비 -3.6%). 생산 근거 note마다 적었고, 그 결과 국내 온도가 24개 산업 모두 올랐다(조선 -0.1→37.0℃, 식품 11.6→33.0℃).
  - [x] **검증** — `build_thermometer.py`(산업 24 · 출처 17곳 A4/B13) · `validate_repo.py` 전체 통과 · 실화면 스모크 `/thermometer/` 390·1280 통과.
  - [x] **PR #747 스쿼시 머지 `3fc469ce`** — CI 7칸 초록(static-checks 39초 · smoke-tests 4분14초 · Cloudflare Pages witw·ildari·durumodu·landofy·albarush) · 라이브 `https://witw.pages.dev/thermometer/data/thermometer.json` HTTP 200 · SHA-256 `1fee2b07…` 저장소본 일치(generated_at 2026-12-05T09:11:15+09:00) · `/thermometer/` 200 · 원격 브랜치 `chore/thermometer-weekly-1205` 삭제. 화면 코드·다른 섹터 무변경(`thermometer/data/` 3파일).

- **2026-12-05 AGENTS.md 인덱스 + 보안·테스팅·배포 정본 문서 체계 (누가: 피클)** — 에이전트가 «필요할 때 타고 들어가» 읽는 구조로, 루트 `AGENTS.md`(목차 지도)·`GEMINI.md`(포인터)와 `docs/SECURITY.md`·`docs/TESTING.md`·`docs/DEPLOY.md`를 세우고, **보안·테스팅·디자인·배포를 새로 만들거나 강화하면 PR 마감 전 해당 정본 문서에 기록**하는 규칙을 `AGENTS.md`·`CLAUDE.md` 두 곳에 못 박았다. `DESIGN.md`는 건드리지 않고 포인터만(열린 PR #741이 수정 중).
  - [x] 새 파일 5개 + `CLAUDE.md` 한 절(「기록 — 네 영역의 정본」)·「작업 끝」 7번 — 내용은 저장소 실상만(차단 규칙·라이브 404 실측 막힘 46/46·AI 크롤러 11종·세션 SHA-256 180일·10회 잠금·RLS·BYOK AES-256-GCM·마스킹 일곱 종류·일다리 1분 6회·하루 60회·다섯 사이트 `JC_SITE`·Pages Functions 8개·Edge Function 2개·워크플로 8종).
  - [x] `validate_repo.py` 전체 통과(새 루트 `.md` 2개·`docs/*.md` 3개가 `expose` 검사를 그대로 통과) · 문서 상대 링크 깨짐 0.
  - [x] PR **#743** — CI 7칸(static-checks·smoke-tests·Cloudflare Pages witw·ildari·durumodu·landofy·albarush) 초록 확인 뒤 스쿼시 머지.

- **2026-12-05 알바러시(albarush) 도메인 선점 뼈대 (누가: 피클)** — 다섯 번째 독립 사이트 «알바러시»(`albarush.pages.dev`)의 주소를 먼저 잡아 두려고 «준비 중» 한 장을 넣었다.
  - [x] `albarush/index.html`·`albarush/albarush.css`(제목 `ALBARUSH — 알바러시`·«알바러시는 준비 중입니다»·위트(witw)로 가는 길·바깥 CDN 없음·밝게/어둡게·48px) · `functions/_middleware.js` `albarushRoot()`(`JC_SITE=albarush`) · `validate_repo.py`(`SITE2_SHELL`·`SITE2_LABEL`·`EXPOSE_PUBLIC_DIRS`) — **PR #732 스쿼시 머지 `2be424e2`** · 원격 브랜치 `feat/albarush-seed-1205` 삭제 · CI 3종 초록(static-checks 43초 · smoke-tests 4분51초 · Cloudflare Pages witw·ildari·durumodu·landofy·albarush) · `main` ci-gate(`abd665c8`) 7칸 **success** · 라이브 `https://witw.pages.dev/albarush/` **200**(`<title>ALBARUSH — 알바러시</title>` · CSS md5 `248a76e8…` 커밋본 일치 · robots noindex) · `/`·`/desk/`·`/durumodu/`·`/landofy/` **200** · `/ops/TODO.md` **404**.
  - [x] **Cloudflare Pages `albarush` 프로젝트까지 끝남** — 이 저장소에 연결돼 환경변수 `JC_SITE=albarush`로 배포됐고, 2026-12-05 04:13 KST production 배포 완료. `https://albarush.pages.dev` **200**(첫 화면 `/`→`/albarush/` = `ALBARUSH — 알바러시`) · `https://albarush.pages.dev/albarush/` **200**. 다섯 사이트 모두 각자 주소에서 산다.

- **2026-12-05 지식 그래프 신규 제도 점검·보강 — `policy.json support` 6제도 (누가: 피클)** — 지식 그래프(`assistant/data/graph.json`)가 `policy-match/data/policy.json`의 제도와 어긋난 곳이 있는지 전수 대조했다.
  - [x] **점검** — `systems` 8제도·`matrix` 21쌍은 그래프에 그대로 있었다(빌드 `--check` 통과). 빠진 것은 **2026-12-04 PR #702가 더한 `support` 6제도** — 제대군인 전직지원금·제대군인 직업교육훈련·법무보호 취업지원(허그일자리)·청년일자리도약장려금·고용유지지원금·고용촉진장려금. `build_graph.py`가 `support`를 아예 읽지 않아 6제도가 노드·엣지 없이 통째로 비어 있었다(추적: 12-04 열린 일 «witw 지식 그래프 신규 6제도 추가 여부»).
  - [x] **보강** — `SUPPORT_META`(6제도 지면·별칭·종류) + `add_support()` 로 제도 노드 6개, 요건·제외·예외 노드 18개(전직지원금 4 · 직업교육 2 · 법무보호 3 · 도약장려금 3 · 고용유지 3 · 고용촉진 3), 관계 34개(`REQUIRES` 11 · `EXCLUDES` 6 · `EXCEPTION` 1 · `CONNECTS_TO` 16). 문장은 `support`의 age·who·give·caveat에서 읽은 사실만 새로 썼고 엣지마다 `src`(예: `policy-match/data/policy.json#support[leap].caveat`)를 달았다. 노드 171→**195** · 엣지 377→**411** · 제도 22→**28** · `graph.json` 171.7KB.
  - [x] **재발 방지 세 겹** — ① `support`에 표에 없는 제도가 오면 빌드가 **멈춘다**(`SUPPORT_META` 누락 → `SystemExit`) ② `build()` 무결성에 «`support` 제도가 그래프에 없으면 문제»·«`support`가 비면 문제» 추가 ③ «제도·요건·예외 노드에 관계가 하나도 없으면 문제» 추가(지금 0건).
  - [x] **시험** — `assistant/test/graph-cases.json` 36→**43건**(전직지원금 신청기한·직업교육 환급·허그일자리 실업급여·도약장려금 채용 전 신청·고용유지 요건·고용촉진 제대군인·국취 기초생활수급자 2년). `node assistant/scripts/graph_cases.cjs` 43/43 통과.
  - [x] **파생물·문서** — `data/sector-affinity.json` 재생성(짝 331 · graph2 22) · `README` 그래프 줄(노드 195·엣지 411·168KB) · 이 장부 · `design/HANDOFF.md`.
  - [x] **검증** — `python3 assistant/scripts/build_graph.py --check` 통과 · `python3 ops/scripts/validate_repo.py` 전체 통과(그래프 회귀 43건·섹터 연관 지도 대조 포함).
  - [x] **PR #734 스쿼시 머지 `df58ce3a`** — CI 6종 초록(static-checks 51초 · smoke-tests 4분27초 · Cloudflare Pages witw·ildari·durumodu·landofy·albarush) · `main` ci-gate **success** · 라이브 `https://witw.pages.dev/assistant/data/graph.json` 이 **노드 195 · 엣지 411**(built 2026-12-05T04:04+09:00) 확인 · 원격 브랜치 `feat/graph-support-6-1205` 삭제.

- **2026-12-04 본체 비서 라우터 앞 질문 고침 + 일다리 스모크 편입 (누가: 피클)** — 12-03 일다리에서 먼저 고친 라우터 앞 질문 결함이 자료실 본체(`assistant-proxy/index.ts`)에 남아 있었고, CI 스모크가 일다리(`/desk/`)를 재지 않았다.
  - [x] **라우터 앞 질문 고르기 한 곳으로** — `assistant/router-prev.js` 신설: 제 주제어가 아예 없는 짧은 물음(«얼마예요?»·«몇 퍼센트예요?»)에만 앞 턴을 라우터에 넘긴다. 자료실 서버(`index.ts`)·일다리 워커(`desk-ask.js`)가 **같은 파일**을 쓴다(사본은 `assistant-proxy/router-prev.js`). 일다리는 종전과 같은 동작(같은 식을 옮김).
  - [x] **고친 것** — 앞 턴 «월 300만원 벌고 35살, 5년 가입했어요. 실업급여 얼마예요?» 다음 «자발적으로 그만둬도 실업급여를 받을 수 있나요?»에서 라우터가 앞 턴 금액(13,870,080원)을 «결정론적 계산 결과»로 물려주던 것. 이제 라우터에 앞 턴을 안 넘겨 금액이 새지 않는다. 지침에 붙는 prev(맥락)는 그대로 둔다 — 이어지는 질문의 문장을 세우는 맥락이고, 성적표 러너(`aup_eval.mjs`)가 같은 자리에서 채점하므로 줄이면 채점이 라이브와 갈라진다.
  - [x] **시험** — `assistant/test/router-prev-cases.json` 10문(실측 결함·짧은 물음 2·주제 있는 질문 3·경계 2·빈 값 2) + `router_probe.mjs` 가 규칙을 라우터에 태워 ① 금액이 새지 않는지 ② «얼마예요?»는 그대로 계산이 서는지까지 잰다(규칙 안 태우면 금액이 샘을 함께 남겨 시험의 값어치를 보인다). `validate_repo.py --only router` 에 서버 사본 동기(`rewrite.js`·`router-prev.js`)·index.ts·desk-ask.js 배선 검사 추가.
  - [x] **스모크에 `/desk/`** — `smoke_test.py` PAGES 에 넣고 일다리 전용 probe(사람·일·도구·자주 묻는 상황이 장부로 그려졌는가). 화면별 설계 예외 `DESIGN_EXCEPTIONS`: 0px 밀착은 묻기 줄(`#composer`의 `cmd-l↔q`, `q↔send`)만, 탭 여백은 상판 탭(`.modes`)의 높이 같고 여백 0/2 조합만. 같은 화면의 다른 자리가 밀착하면 그대로 걸린다(예외는 «부모 자리+종류+짝» 단위). `ops/tests/test_smoke_exceptions.py` 9건으로 경계 고정.
  - [x] **실측** — `/desk/` 390·1280 통과(사람 14·일 23·도구 6·자주 묻는 상황 4 · 설계 예외 3건) · 전 화면 배치(PAGES 47칸 + 덱 4) 통과 · 전 섹터 스위프 94회 걸린 곳 0 · 비서 검색 회귀 37문 실패 0 · 공통 UI·모션 실증 통과 · `validate_repo.py` 전체 통과. 이 환경은 CPU 2개라 동시 4브라우저가 죽어(`Target crashed`) `--jobs 2`로 나눠 쟀다(CI 4코어는 그대로).
  - [x] **PR #704 스쿼시 머지 `56e12138`** → CI 3종 초록(static-checks 47초 · smoke-tests 4분14초 · Cloudflare Pages witw·ildari) · `main` ci-gate(run 47147813229) static·smoke **success** · `deploy-edge` **성공**(assistant-proxy **86kB** 재배포 — 81kB에서 늘어난 것은 `router-prev.js`·`rewrite.js` 사본) · 라이브 `https://witw.pages.dev/desk/` **200** · 390·1280 실측 통과(사람 16·일 23·도구 6·자주 묻는 상황 4 · 설계 예외 3건) · 원격 브랜치 `fix/proxy-router-smoke-desk-1204` 삭제 · 노션 대화실 `= 0`.

- **2026-12-04 랜도파이(landofy) — 가칭 «위트윈»에서 이름 교체 (누가: 피클)** — 위트 기반 1번 파생 사이트의 이름을 `witwin(위트윈)`에서 **`landofy(랜도파이)`**로 바꿨다. 이름은 «일자리를 얻다(land a job)»와 «나만의 재생목록(playlist)»에서 왔다 — 공고 해체 분석부터 자소서·포트폴리오·모의면접까지를 «나만의 합격 플레이리스트»로 잇는 구직자 원스톱 코스가 컨셉이다.
  - [x] `witwin/` → `landofy/`(`index.html`·`landofy.css`, 제목 `LANDOFY — 랜도파이`·«랜도파이는 준비 중입니다»·위트(witw)로 가는 길·바깥 CDN 없음·밝게/어둡게) · `functions/_middleware.js` `landofyRoot()`(`JC_SITE=landofy`, 기존 `witwinRoot` 제거) · `validate_repo.py`(`SITE2_SHELL`·`SITE2_LABEL`·공개 폴더) — **PR #710 스쿼시 머지 `e3780a91`** · 원격 브랜치 `landofy-rename2` 삭제 · CI 4종 초록(static-checks 55초 · smoke-tests 7분18초 · Cloudflare Pages witw·ildari·durumodu·witwin) · `main` ci-gate(run 47157428282) **success** · 라이브 `https://witw.pages.dev/landofy/` **200** · `/witwin/index.html` **404** · `/`·`/desk/`·`/durumodu/` **200** · `/ops/TODO.md` **404**.
  - [x] **`/witwin/` 엣지 캐시 퍼지(2026-12-04 → 2026-12-06 해소)** — 새 배포에는 `witwin/`이 없는데 옛 페이지가 엣지 캐시(`s-maxage=604800` = 최대 7일)에 남아 200으로 보이던 것 — **2026-12-06 재확인: `https://witw.pages.dev/witwin/` 404**. 캐시가 만료돼 저절로 사라졌으니 대시보드에서 따로 퍼지할 것은 없다.
  - [x] **landofy Pages 프로젝트(2026-12-04 «태화님 1회 클릭» → 끝남)** — `https://landofy.pages.dev/` **200**(제목 `LANDOFY — 랜도파이`, 2026-12-06 확인). 이 저장소에 `JC_SITE=landofy`로 붙어 있고, `witw.pages.dev/landofy/`와 같은 뼈대다.

- **2026-12-04 위트윈(witwin) 도메인 선점 뼈대 (누가: 피클)** — `witwin.pages.dev` 주소를 먼저 잡아 두려고 «준비 중» 한 장과 `JC_SITE=witwin` 분기를 넣었다.
  - [x] `witwin/index.html`·`witwin/witwin.css`(준비 중 안내 + 위트(witw)로 가는 길, 바깥 CDN 없음) · `functions/_middleware.js` `witwinRoot()` · `validate_repo.py`(`SITE2_SHELL`·공개 폴더) — PR·머지·라이브 `https://witw.pages.dev/witwin/` HTTP 200 확인.
  - [x] 2026-12-04 같은 날 이름을 **랜도파이(landofy)**로 교체 — 위 «랜도파이» 항목 참조. 남은 태화님 클릭은 그쪽 항목으로 옮겼다.

- **2026-12-04 두루모두(durumodu) 도메인 선점 뼈대 (누가: 피클)** — `durumodu/index.html`·`durumodu/durumodu.css`(준비 중 안내 + 위트(witw)로 가는 길, 바깥 CDN 없음) · `functions/_middleware.js` `durumoduRoot()` · `validate_repo.py`(`SITE2_SHELL`·공개 폴더) — PR·머지·라이브 `https://witw.pages.dev/durumodu/` HTTP 200 확인. **태화님 1회 클릭** — Cloudflare 대시보드에서 이 저장소로 Pages 프로젝트를 하나 더 만들고(빌드 명령 없음 · 출력 폴더 `/`) 환경변수 `JC_SITE=durumodu`를 넣으면 `durumodu.pages.dev`가 섭니다. 그전에는 `witw.pages.dev/durumodu/`에서 봅니다.

- **2026-12-03 두 번째 사이트 — 실무자용 «일다리»(처음 가칭 «업무 데스크») (누가: 클로드)** — 실무자 평가(현장실무성 없음·표준화·자료를 이어 쓰는 챗봇 필요)를 받고 태화님 지시: witw는 «내가 보는 자료실 + 연습장»으로 두고, 실무에서 든든한 비서가 되는 툴 위주의 사이트를 따로 굴린다.
  - [x] **같은 저장소 · 별도 주소** — `desk/`(화면) + `functions/api/desk-ask.js`(키 없는 대화) + `functions/_middleware.js`(환경변수 `JC_SITE=desk`인 Pages 프로젝트에서 `/` → `/desk/`). 섹터·데이터 주소는 두 사이트가 함께 쓴다.
  - [x] **키 없는 대화** — 로그인·개인 키 없이 바로. 서버 키는 Pages 환경변수 `GROQ_API_KEY`(이미 있음), 체인 `ops/model-routing.json` «desk» → Workers AI → «찾은 자료» 카드. 비서와 같은 안전장치(개인정보 가림·범위·라우터 계산·답 검사기·같은 지침 `prompt.ts`)를 원본 파일 그대로 묶는다.
  - [x] **파트판(같은 날 개편 지시)** — 메인에 사업(국취·실업급여·훈련·청년 일자리·전직·대학·근로조건)과 내담자(청소년·청년·여성·중장년) «파트»를 먼저 띄우고, 누르면 핵심 도구만. 한 도구가 여러 파트에. 파트·«이럴 때»는 `desk/data/board.json`, 도구 이름·주소는 `assets/tools.js`.
  - [x] 이름 확정 **일다리(ildari)** — Pages 프로젝트 이름 `ildari` → `ildari.pages.dev`(이름이 비어 있는지는 만들 때 확인).
  - [x] **«다리 놓기» 화면 개편(같은 날 지시: 자료실과 다른 경험)** — 사람 둑 | 상판 | 일 둑, 고른 짝의 도구를 «양쪽 모두 / 한쪽» 줄로. 노트 `design/studies/2026-12-03-ildari-span.md`.
  - [x] **2차 지시(같은 날)** — 툴 쓸 때 «전문가» 느낌(행 번호·종류 표지·사건 번호·단축키) · 자료실과 같은 계정(태화님 = 관리자, 관리 칸 «파트판 데이터 점검») · 로고 — 청바지 실루엣 주탑 + 초록→파랑 유선형 상판 + 잇는 곡선 케이블(`desk/mark.svg`).
  - [x] **«서버에 저장하지 않아요»(2026-12-03 «1. 서버»)** — 입력칸 아래 안내·첫 대화 안내를 사실에 맞춤(기기 localStorage의 `gapWatch` 기록은 남으므로 «어디에도 저장 안 함»이 아니었다).
  - [x] **자료실 ↔ 일다리 실제 로고 연결(2026-12-03)** — 일다리 «자료실» 글자 → witw 마름모 마크, witw 머리말 → 일다리 로고 + «일다리». 두 주소(witw·ildari) 모두에서 서로 가게 호스트까지 보고 주소를 정한다.
  - [x] **Y2K 데스크톱 + 테마 4종·글자 크기(2026-12-03)** — 창 베벨·제목줄·상태줄·픽셀 아이콘, 라이트·검정·세피아·자동(7~19시 밝게), 글자 100/115/130%, witw와 같은 키(`jc-theme`·`jc-tone`·`jc-font`). 노트 `design/studies/2026-12-03-ildari-y2k-desktop.md`.
  - [x] **Y2K 폐기(2026-12-05 태화님 «실험 종료»)** — Win95·도트·Y2K 물성은 `DESIGN.md §−2-4`에서 폐기. 테마·글자 크기 장치(`jc-theme`·`jc-tone`·`jc-font`)는 남기고 창 베벨·제목줄·픽셀 아이콘·스캔라인을 걷어낸다.
  - [x] **일다리 재설계 — 현장 실무 도구 물성(2026-12-05 → 2026-12-06 마감)** — 신뢰(무채색 종이·얇은 선)·눈 편안함(AA 이상·순백/순검정 회피)·속도(상황 입력 → 답 → 이어 쓸 도구가 한 화면). **PR #749 스쿼시 머지 `a678c07a`**(Win95·Y2K 완전 폐기 — 아카이브 종이 `#f5f1e8`·작업면 `#fcfbf7`·딥 파인 `#14534a`, `--rule` 1px 헤어라인, 본문 4.5:1·터치 44px) + **PR #754 머지 `e2741863`**(Figma 연동 Gestalt 2차 — 세리프 헤드라인·교각 정렬·`beam-surge`·마그네틱 CTA). `desk/account.js`는 PR #706 뒤 무변경이고 픽셀·베벨 잔재 0건(2026-12-06 grep). 근거 `design/studies/2026-12-05-neon-renewal.md`·`design/studies/2026-12-05-gestalt-figma-renewal.md`.
  - [ ] **일다리 로고 애니메이션(추후, 2026-12-03 태화님)** — 가리키거나 누를 때 붓 획이 글자 아래로 그어지는 전환은 한 번 만들어 봤다가 «추후에»로 뺐다(학습 노트 8·9차). 다시 만들 때 transform·opacity만, 누른 뒤 기다림 0.6초 이하.
  - [x] **사람·사업 다각화(2026-12-03 태화님 «빠져나가는 틈 없이»)** — 사람 4→12(생애 단계·처지·배경) · 사업 7→17(취업지원·소득·보험·훈련·학교·권리·보호·기업·창업). 새 이름은 `policy.json`·`portals.json`(대상별 창구)·`triage.json`·`law` 원천에서 확인한 것만. 휴대폰 3칸 + 고른 둑 접기, 큰 화면 촘촘한 한 줄.
  - [x] **다각화 다음 후보 — 공식 원천부터** (2026-12-04, PR #702) — 제대군인 전직지원금·직업교육훈련(국가보훈부·시행령), 법무보호 취업지원·허그일자리(한국법무보호복지공단), 청년일자리도약장려금(정부24·고용노동부), 고용유지지원금(고시 제2026-30호), 고용촉진장려금(2026 고용장려금 안내)을 `policy-match/data/policy.json`의 `support` 6개 제도 + 출처 10곳으로 들이고, 대상별 창구 2곳(`vnet`·`koreha`)을 `portals/data/portals.json`에 더했다. 일다리는 사람 12→14(제대군인·출소자)·사업 18 그대로, 판 3.1.0 — 새 제도는 «그 밖의 지원» 탭에만(판단은 `design/HANDOFF.md` 2026-12-04).
  - [ ] 일다리 이용 통계 — 일다리 화면도 익명 이용 한 줄을 보내고 관리 페이지에서 «일다리»를 따로 보기(`assets/sync.js` 통계 규칙과 맞춰서, 공용 파일이라 대화실 조율 뒤).
  - [x] «청년일자리도약장려금» 등 자료실 원천에 아직 없는 사업 — 위 줄에서 `support`로 들이고 청년 일자리 사업·사업주·청년·제대군인·출소자 파트에 연결했다(2026-12-04, PR #702).
  - [x] **desk Pages 프로젝트(«태화님 1회 클릭» → 끝남)** — `https://ildari.pages.dev/` **200**(제목 `일다리 · 직업상담 실무 데스크`, `JC_SITE=desk` 분기) · 2026-12-06 라이브 `/api/desk-ask` 응답이 `provider: groq`이므로 `GROQ_API_KEY`도 들어가 있다.
  - [x] **일다리 도구 3종 연결** (2026-12-04, PR #702) — `labor`(노동시장 산책)·`thermometer`(산업 온도계)·`valuechain`(공정 지도)을 파트판 `tools`·`kinds`에 올리고 전직·중장년·사업주·창업·직업계고 파트에 배치. 관리 점검 «어느 파트에도 없는 도구» 0 유지.
  - [ ] **표준 항목 틀** — 도구·근거마다 «상황 / 근거(법령·지침·기준일) / 처리 순서 / 확인 질문 / 연계 자료» 같은 칸으로 맞추고, 그 틀을 근거 조각(`assistant/data/chunks.json`)으로 넓혀 답이 닿는 섹터를 늘린다(지금 14곳 — 자격·국취 HUD·취업 통계·산업 지표·가치관 추가, PR #814).
  - [x] **실무자 질문 30문 채점표 + 라이브 실측** (2026-12-07, PR __PR__) — `ops/eval/desk-cases.json`(초기상담 3·국취 수당 5·훈련장려금 4·실수령 5·실업급여 4·자격 1·법령 2·진로도구 3·거절 경계 3) · 러너 `ops/eval/desk_eval.mjs`(화면과 같은 검색·근거·그래프로 조립해 `POST /api/desk-ask` 호출·11초 간격) · 보고서 `ops/eval/DESK_EVAL.md`·원자료 `desk-eval-report.json`. 실측: 갈래 **26/27(96.3%)** · 계산 툴 **26/27** · 근거 섹터 **25/30(83.3%)** · 수치 **9/12(75%)** · 거절 3/3·오거절 0 · 평균 **647ms**(계산 56ms·모델 1.2초). **약점** — ① 2단계(net-pay·training-allowance·kukchwi-participation) 3문 모두 앞 턴 조건을 못 이어받음(`router-prev.js` 주제어 규칙 + `router.js` 이어받기 목록) ② 우울감·국비 훈련 문항이 «자료 없음» 한 줄 ③ KDT 문항이 출석률 75%(자료실 기준 80%)로 답하고 근거가 환승노선도 ④ 자발적 이직 문항이 «정부안»을 «네»로 시작. [ ] 다음 — ① 2단계 이어받기 설계 ② 우울감·정신건강 상담 근거 조각 ③ 「정부안」 답 유의 규칙.
  - [ ] 데스크에서 연 도구 화면의 머리말·«홈»이 데스크 톤과 맞는지(지금은 자료실 셸 그대로).
  - [x] **비서 고도화 이식(2026-12-03, «12-22 전에 미리 옮겨놔»)** — 다시 쓰기(`assistant/rewrite.js`)·제도·법령 지식 그래프(`assistant/graph.js`+`data/graph.json`, 답 아래 «연관 제도·법령» 2줄)·뜻 벡터(`/api/embed`)·선참조 지도(`search.js map/route`)를 `desk/app.js`·`functions/api/desk-ask.js`에 연결(사본 0). 다리는 그래프 문턱을 좁혀(제도·요건·예외·법령 노드 3글자 이상·1칸만) 엉뚱한 제도 줄이 답에 섞이는 것을 막았고, 앞 질문을 라우터에 늘 넘겨 **엉뚱한 확정 금액**이 나가던 결함을 고쳤다(«자발적으로 그만둬도 실업급여…»가 앞 턴 계산을 물려받던 것). 파트판은 `outlook`을 청소년·전직에 올리고 고아였던 `reality`를 청년·중장년에 올려 관리 점검 전 항목 0(판 2.2.0). `validate_repo` 그래프 배선 검사에 다리 파일 추가. 자세한 기록 `design/HANDOFF.md` 2026-12-03 첫 항목. → **PR #694 머지 `8fb81f80`** (2026-12-03).
  - [x] `smoke_test.py` PAGES에 `/desk/` 넣기 — 2026-12-04 넣었다(PAGES + 일다리 probe + 화면별 설계 예외: 0px 밀착은 묻기 줄만, 탭 여백은 상판 탭의 0/2 조합만). PR **#704**.
  - [x] 자료실 비서(`assistant-proxy/index.ts`)도 앞 질문을 라우터에 늘 넘기는 같은 결함이 있다 — 2026-12-04 고쳤다(공용 규칙 `assistant/router-prev.js`, 일다리와 같은 파일). PR **#704**.
  - [x] **사람별 사용량 상한** — `functions/api/desk-ask.js` `allow()`: 모델을 부르는 질문만 한 사람 1분 6회·하루(KST) 60회. 접속 주소는 그날 소금 + SHA-256 짧은 표지로만 세고 질문·답은 세지 않는다. 카운터는 Supabase `jc_desk_quota`(횟수·만료만, RPC `jc_desk_hit` 하나로만 접근 · 표 직접 접근 401). 처음 넣은 워커 메모리 방식은 라이브에서 복제본마다 따로 세어 걸리지 않아(12-03 실측) Supabase로 옮겼다. Supabase가 1.5초 안에 답하지 않을 때만 메모리. 넘으면 429 폴백 → 화면은 «찾은 자료».
  - [ ] **일다리 Workers AI 바인딩(태화님 1회)** — Groq 무료는 분당 토큰 한도가 작아 연달아 3~4문이면 «찾은 자료»로 떨어진다(12-03 라이브 실측). ildari 설정 → 바인딩 → 추가 → Workers AI, 이름 `AI` → 다시 배포.
  - [x] **로그인 시 BYOK(내 Gemini 키) 연동** (2026-12-04, PR #706 · 머지 `7dc8a3d0`) — 자료실 계정으로 로그인한 사람이 «내 Gemini 키»를 두었으면 일다리 대화가 공용 무료 한도(1분 6회·하루 60회)를 쓰지 않고 그 키로 답한다(`functions/api/desk-ask.js` ⑤-1 → 비서 서버 `ask`+`desk:true`, 안전장치·무로깅은 같은 파일). 계정 창에서 상태·등록·삭제(`functions/api/desk-key.js` → `list_keys`·`set_key`·`delete_key`, 키는 서버에서만 풀리고 끝 4자리만 표시). 키가 없거나 틀리면 조용히 공용 무료로. 지침 한 단락(`DESK`)은 `prompt.ts` 한 곳에서 두 갈래가 함께 쓴다.
  - [x] **위트 섹터 → 일다리 자동 편입 규칙·스크립트** (2026-12-04, PR #706 · 머지 `7dc8a3d0`) — `assets/tools.js` 섹터마다 `desk:false` 또는 `desk:{kind,when,parts}` 명찰(43섹터 100% 적용), `ops/scripts/sync_ildari.py`가 `desk/data/board.json`(tools·kinds·parts[].tools) 동기화·`--check`, `validate_repo.py` `ildari` 검사(CI `static-checks`), 헌법 4-5·CLAUDE.md·ops/ROLES.md·README·design/HANDOFF.md 명문화. 파트 순서·«이럴 때» 덮어쓰기는 사람이 고른 값으로 보존.
- **2026-12-03 새 섹터 «일자리 전망» — 아홉 동인 칼럼, 매일 피클 갱신, 위젯에도 (누가: 클로드)**
  - [x] `/outlook/` 지면(브리핑·이머징과 같은 구조) · 계약 `outlook/data/SCHEMA.md` · 첫 지면 12-03(8편, d6 없음)
  - [x] 장부 연결(tools.js 시드 11 · JC_LINKS · brand.css · mydeck · 동의어 · 색인 재생성 · validate_repo `check_outlook`)
  - [x] 노션 「📈 잡 아웃룩(Job Outlook · 일자리 전망) — 피클 매일 갱신 지시문」 — 없으면 없는 대로, 45일, Track A/B, `(해석)`
  - [x] 안드로이드 위젯 세 번째 지면(나침반 관측대 장면·넘김·흔들기)
  - [x] PR #687 머지 `329d8da4` · 노션 대화실 0 · 개발일지
  - [x] 출처 3개 칼럼 큰 화면 분량 1.58 → 출처 칩화 (2026-12-03: 큰 화면은 출처 한 건 = 칩 하나, 1024 1.55 · 1280 1.49)
  - [x] 노션 «자료실 섹터 보드» outlook 행 (2026-12-03 행 추가·배포완료)
  - [ ] 실기기에서 위젯 장면 확인(태화님) — 남음 / 피클 첫 매일 갱신 확인 — **끝남**(PR #715·#744·#769 · 2026-12-06 라이브 `outlook.json` **제159호** · `updated_at 2026-12-06T08:40+09:00`)

- **2026-12-03 자가 면역 남은 큐 3건 정리 — 넘김 131곳 저장·큐 0 (누가: 피클)** — 12-02 재점검 뒤 남은 P3 1건(연말 알림)·P4 2건(살아 있는 수집·넘김 131곳)을 확인해 해결 가능한 것을 처리했다.
  - [x] **넘김 131곳** — 131곳을 `curl -L`로 다시 열어 최종 주소를 확인하고 **129곳을 원천 칸에 저장**했다(값 644칸: cert 596 · transit 19 · portals 17 · schedule-2027 5 · policy 2 · rules 2 · grad 1 · interview 1). 문장 속 주소나 「일부러 넣지 않은 곳」 기록은 건드리지 않았다(URL 칸만, 값 개수·경로 대조). 같은 주소로 합쳐진 14곳이 줄어 점검 대상 **452 → 438곳**. 세션 ID(`jsessionid`·`LICSSESSIONID`)가 붙는 2곳(`www.kaits.or.kr`·`www.keep.go.kr`)은 저장하면 남의 세션으로 열려 `moved_stay_hosts` 에 이유와 함께 두었다.
  - [x] **연말 알림·살아 있는 수집은 큐에서 뺀다** — `queue_policy` 신설. `year_expiring`(해 말 알림)은 올해 판이 정상인 동안 「확인함 — 조치 없음」으로 내리고 1월 1일부터 `year_stale`(P2)로 큐에 오르게 했다. 알리오 수집(`deadline_feed`)은 `fetched_at` 기준 3일 안에 갱신됐으면 「확인함」, 3일 넘게 멈췄거나 기준일을 읽지 못했을 때만 큐에 오른다. `queue.md` 에 「확인함 — 조치 없음」 칸과 `summary.notices_total` 을 더했다(큐 건수와 분리).
  - [x] **덤 허용표 3곳** — 2026-12-03 국내 브라우저(exit: KR)로 확인: `www.hankyung.com`(403·대문 열림, http→https 로 주소도 올림) · `www.jobplanet.co.kr`(403·잡플래닛 대문 열림) · `www.liblicense.kr`(응답 8~9초로 점검기 한도 8초 초과·사서자격증 화면 바로 열림).
  - [x] **시험** — `immune_check.py --self-test`(판정 17 · 날짜 6 · 마감 4 · 큐 6, 신규 2) · `test_immune.py` **40건**(신규 4: 알림 분리·수집 나이·넘김 그대로 두기·리포트 분리) · `validate_repo.py --only json,license` 통과(node 22) · `data/sector-affinity.json` 재생성(URL 길이 변화).
  - [x] **결과** — 수리 큐 **3 → 0건**(P0 0 · P1 0 · P2 0 · P3 0 · P4 0) · 확인함 4건 · 죽음·실패·느림·차단 0 · 문서 `ops/IMMUNE.md`·`ops/CI.md` 갱신.
  - [x] PR #675 → CI 3종 초록(static-checks 44초 · smoke-tests 3분50초 · Cloudflare Pages) → 스쿼시 머지 **`3adef7d4`** · 원격 브랜치 `fix/immune-queue-1203` 삭제 · 노션 대화실 `= 0` · 라이브 `witw.pages.dev` 확인(portals `cm/main.do`·cert `q-net.or.kr/`·`tta.or.kr/tta` 반영, immune report 큐 0).
- **2026-12-03 smoke-tests 실행 시간 단축 — 화면×폭 «칸» 병렬 (누가: 피클)** — `smoke-tests`가 15분 한도에 붙어 타임아웃으로 흔들렸다(run `46933691513` **9m24s** · `46934567721` **10m18s** · 15m14s 타임아웃 flake).
  - [x] **원인(프로파일)** — 21지면×2폭을 한 줄로 열면서 지면마다 **3테마 재열기(1.6초 대기×3)** 와 **settle 2.5초**를 기다렸고, 전 섹터 스위프 54회(화면×폭)도 순차였다. 고정 대기 합계가 CPU 일보다 길었다.
  - [x] **수정** — `ops/scripts/smoke_test.py`가 «칸»(화면×폭)을 thread로 나눠 동시에 잰다. thread마다 Playwright·브라우저를 따로 띄우고(sync API는 thread 사이에서 안전하지 않다), 결과는 **칸 순서대로 되돌려 합쳐** 출력·요약표·실패 그림 이름을 예전과 같게 둔다. 정적 서버는 `ThreadingHTTPServer` + 12자리 pool. 브라우저가 죽으면(`Target crashed`) 그 칸만 다시 띄워 **한 번 더** 잰다(«예외»일 때만 — 실패 판정은 다시 재지 않는다). `--jobs`(기본 CPU 수·최대 4)·`JC_SMOKE_JOBS`로 조절, `--jobs 1`이면 예전과 똑같이 한 줄.
  - [x] **커버리지 무손실** — 같은 `main`(`28905c31`) 기준선(run `46934567721`)과 PR CI 표를 대조: 지면 행 **44/44**, 덱 4행, 섹터 목록, 스위프 54회의 판정·상세 문구가 **한 글자도 다르지 않다**. 재는 값·판정 기준·검사 항목은 하나도 바꾸지 않았다.
  - [x] **실측** — 스크립트 본체 **99칸 · worker 4 → 143.7초**, `smoke-tests` 잡 **3m50s**(run `46939284445` · static-checks 41초 · Cloudflare Pages 통과) · `main` 머지 뒤 **4m37s**(run `46940805213`). 도입 전 9m24s~10m18s → **약 60% 단축**(15분 한도에 10~11분 여유).
  - [x] **PR #674 스쿼시 머지 `c000cbe0`** → 원격 브랜치 `perf/smoke-parallel-1203` 삭제 · `main` ci-gate 초록.
  - [x] 다음: 워크플로 YAML은 손대지 않았다(App에 `workflows` 권한 없음) — 이 방침 그대로 간다(2026-12-06 확인: `.github/workflows/*`는 이후로도 저장소 화면 밖에서 고친 적이 없고, 워크플로 변경분은 `docs/`에 붙여 넣기 안내로 남기는 방식을 유지 — 예 `docs/immune-workflows/README.md`).

- **2026-12-02 Open API 정기 갱신 구조 개선 — 부분 성공 커밋·매니페스트 층돌 자동 해소 (누가: 피클)** — 12-01 실장애 2건: ① 금융위 2종 429(일일 한도)로 수집 단계 exit 1 → **나머지 10개 소스(국세청 7,452·OpenDART 9,232·법제처 7)의 커밋까지 취소**(run 46500840593 attempt 1·3) ② 일일·월간이 같은 `data/openapi/MANIFEST.json`을 각자 다시 만들어 `git pull --rebase` 층돌 → 푸시 거절(attempt 2).
  - [x] **① 부분 성공 허용** — `run_sources()`: 일부 소스가 실패해도 통과한 소스는 그대로 저장·커밋. 종료코드는 전부 정상 0 · 일부 실패 0(경고 주석 `::warning::` · 요약 표 `한도 초과`/`실패` · 커밋 본문 `실패 소스: …`) · 한 소스도 못 받았을 때만 1. 예전 동작이 필요한 시험용으로 `--strict`. 요약에 「다시 받기: `--only <그 소스>`」 줄을 남긴다.
  - [x] **② 매니페스트 층돌 자동 해소** — 매니페스트를 디스크 자료에서 **전수 재계산**(`manifest_document()`; 주기별 항목 보존·사라진 파일 줄 유지). 커밋·푸시를 스크립트가 맡고(`commit_data()`, 기본값 = Actions에서만 · `--no-commit`으로 끔) 층돌 시 `data/openapi/` 자료는 **우리 수집본**, `MANIFEST.json`은 **지금 자료로 재생성** → `git rebase --continue` → 푸시 3회. data/openapi 밖 층돌은 손대지 않고 되돌린다. 커밋 전에 `validate_repo.py --only json,license,js`를 스크립트가 직접 돌려 검사보다 푸시가 앞서지 않게 유지(워크플로 커밋 단계는 그대로 두어도 「변경 없음」으로 지나가는 안전망).
  - [x] **③ 429 일일 한도는 재시도하지 않는다** — `LIMITED_NUMBER_OF_SERVICE_REQUESTS`/`returnReasonCode 22`를 `QuotaExceeded`로 갈라 그 소스만 접고 나머지를 받는다(12-01에는 재시도 3회가 한도를 더 태웠다). 초당 제한(429)은 예전처럼 재시도.
  - [x] **시험** — `ops/tests/test_openapi_sync.py` **16건**(부분 성공 종료코드 5 · 한도 분류 2 · 매니페스트 보존/재생성 4 · 임시 원격 저장소로 실제 층돌을 만들어 해소·푸시·sha256 대조 3 · data 밖 층돌 보호 1 · 푸시 대상 브랜치 1). `--only json`에 자동 포함(CI 155건 실패 0·오류 0).
  - [x] **PR #667** → CI 초록(static-checks 39초 · smoke-tests 10분17초 · Cloudflare Pages) → 스쿼시 머지 **`e3d18dfc`** → 원격 브랜치 `fix/openapi-partial-commit-manifest-merge-1202` 삭제.
  - [ ] **태화님 손 (워크플로 3파일)** — GitHub App에 `workflows` 권한이 없어 `.github/workflows/openapi-{daily,weekly,monthly}.yml`은 저장소 화면에서 바꿔야 한다. 파일마다 **두 줄**: ① 동시성 그룹 `group: openapi-data-${{ github.ref_name }}`(세 워크플로가 한 줄로 서서 돈다) ② 월간 크론 `'30 22 28-31 * *'`(04:00 → 07:30 KST, 일일 06:00 KST가 끝난 뒤). 최종본 YAML 3개·바뀐 줄 diff·붙여 넣는 절차·확인법·되돌리기는 `docs/openapi-workflows/README.md`·`docs/openapi-workflows/2026-12-02-구조개선.md`. **스크립트 변경만으로 두 결함은 이미 막히고**, 워크플로 변경은 시간이 겹치지 않게 하는 두 번째 그물이다.
- **2026-12-02 Open API 오류 봉투·빈 응답 가드 — 0건 덮어쓰기 차단 (누가: 피클)** — 12-02 국가자격 시험일정 **160건 → 0건** 사고. 원천이 `OpenAPI_ServiceResponse.cmmMsgHeader`(`returnReasonCode 04`·`errMsg HTTP_ERROR`)를 주는데 `gateway_code()`가 이 모양을 못 읽어 «코드도 메시지도 없는 정상 응답»으로 통과시켰고, 0건이 기존 파일을 덮어썼다.
  - [x] **① 오류 봉투** — `OpenAPI_ServiceResponse.cmmMsgHeader`(또는 그 아래 바로 온 `returnReasonCode`·`returnAuthMsg`·`errMsg`)를 먼저 읽는다(JSON·XML). `22`=일일 한도(`QuotaExceeded`) · `20·30·31·32`=인증 대기(`AuthPending`) · 그 밖(`04` 포함)=`SourceError`. 셋 다 그 소스만 실패로 남기고 나머지 소스는 그대로 커밋한다.
  - [x] **② 빈 응답 가드** — `write_source()`: 기존 파일에 자료가 있는데 응답이 0건이면 쓰지 않고 그 소스를 실패로 보고(`::warning::` + «기존 N건 유지»). 정말로 비었으면 `--allow-empty`를 준 실행에서만 지운다(일일·주간·월간 모두). 첫 수집(기존 파일 없음)은 0건이어도 쓴다.
  - [x] **③ 사고 자료 복원** — `data/openapi/qnet/exam-schedule.json`이 0건으로 남아 있어 직전 정상본(`4729c6c`, 2026-12-01 06:41 수집, 160건)으로 되살리고 `MANIFEST.json`을 디스크 자료로 재생성(count·bytes·sha256 일치). 원천(`15074408` B490007)은 2026-12-03 01:00 KST 현재도 json·xml 모두 `returnReasonCode 04 / errMsg HTTP_ERROR`(같은 키로 알리오는 `resultCode 200` 정상) — 원천이 살아나면 다음 일일 갱신이 새 값으로 바꾼다.
  - [x] **시험** — `ops/tests/test_openapi_sync.py` **31건**(16 → 31: 오류 봉투 9 · 빈 응답 5 · `--allow-empty` 플래그 2). `validate_repo.py --only json,license,js` 통과(node 있는 환경 · 155건 실패 0·오류 0).
  - [x] **PR #670** → CI 3종 초록 확인 후 스쿼시 머지 · 원격 브랜치 삭제. (머지 해시는 노션 병렬작업 대화실 «OpenAPI 오류 봉투·빈 응답 가드 마무리» `= 0` 줄에 남긴다.)
- **2026-12-02 briefing/ 이슈 색인 번호 칸 44px 규격 · 9장 수용 (누가: 피클)** — 12-01 07시 브리핑이 9장을 실으려다 390px에서 색인 버튼이 38×44px로 44px 터치 규격(`ops/qa/audit.js`·`DESIGN.md`)에 걸려 8장으로 줄여야 했다. `briefing/data/SCHEMA.md`·수집 지침은 9장(10건 미만)을 허용하는데 지면이 그 장수를 감당하지 못한 셈.
  - [x] **원인** — `briefing/index.html` 색인 CSS가 ≤520px에서 `flex-wrap:nowrap`으로 9칸을 한 줄에 나눠 38px까지 좁혔다. 390px 색인 칸은 362px인데 9×44=396px이라 한 줄에 44px은 물리적으로 안 된다.
  - [x] **수정** — ≤520px 간격 2px→1px(8장 43.5 → **44.38px**, 규격 위로) · 9장부터는 `:has(>li:nth-child(9))`로 5칸 그리드 두 줄(9장 5+4 · 10장 5+5 · 칸 71.6px) — 한 칸만 남겨 떨어지거나 38px로 눌리는 배치를 없앴다.
  - [x] **게이트** — `ops/scripts/smoke_test.py` `check_brief_index` 신설: 마지막 칸을 복제해 9장으로 만든 뒤 44px·가로 넘침을 재고 그 자리에서 되돌린다(자료는 안 건드림). 옛 CSS로 되돌려 시험 → 「9장이면 44px 미달 9개(38x44)」로 실패, 새 CSS로 통과.
  - [x] **실측** — 카드 8·9·10장 × 390·360·414·1100·1280 × 밝게/어둡게 **30조합**: 44px 미달 0 · 가로 넘침 0 · 콘솔 오류 0 · 글자 정중앙·형제 크기·겹침 0. 스크린샷 390px 8장(44.4px 한 줄)·9장(5+4 두 줄).
  - [x] **문서** — `briefing/data/SCHEMA.md` `cards` 5~7 → **5~9**(`validate_repo.py` 1~9·수집 지침 「10건 미만」과 일치) · `data/sector-affinity.json` 재생성(색인 바이트 값).
  - [x] **PR #668 스쿼시 머지 `aa9653a0`** → 원격 브랜치 삭제. 라이브 `https://witw.pages.dev/briefing/` **HTTP 200** · 390·1280 밝게/어둡게 실측(오늘 8장 44.4px 한 줄 · 9장 주입 5+4 두 줄) **미달 0 · 넘침 0 · 오류 0**.
  - [x] 다음: 07시 브리핑이 9장이어도 그대로 실으면 된다(8장으로 줄일 이유가 없어짐) — **2026-12-06 07:00 브리핑 9장(PR #763)을 그대로 실었다**(`briefing/data/briefing.json` cards 9).
- **2026-12-02 [FTN-4 v19] 보강 4건·재학습 착수 (누가: 피클)** — v18 이 1문 차로 놓친 G-FTN 합격선(안내 93.8%+ · 수치 100% · 빼야 할 자료 99.4%+ · 답 모양 1.58+)을 넘기 위한 원인 4건을 고치고 v19 를 돌린다.
  - [x] **① FW-001** — `data/legal-constants.json` `ensure` 에 «최저임금 + 위반 판정 + 시급 + (9,288원·수습)» 이고 10,320원 표기가 없을 때 기준 값 줄을 붙이는 규칙 추가(고치지 않음). 시험 28문 · 지면 글 8,585문 **오탐 0** · v18 답 재채점 시 수치 **96.9 → 100%(32문)**.
  - [x] **② 빼야 할 자료 2문** — `ops/ftn/train/citation.py` 가 «답이 부른 자료»를 인용으로 확정할 때 레코드 `exclude`(없으면 theory·parsons·dacum·grad·library) 섹터는 더하지 않는다(섹터는 근거 블록의 `(화면: ./섹터/)` 로 읽음). 초안 인용은 그대로 — 더한 인용 43 → **41**, 여러 근거 인용 87 → **85**.
  - [x] **③ 안내 인용·근거성** — `ops/ftn/sources/guide_summary.md` 2번(근거 밖 예시·직업 목록·앱·메뉴 이름 금지) · 10번(낱말만 맞춘 색인 인용 금지 · 답에서 안내한 화면·기관 이름 인용) · 안내 틀(화면 이름은 근거 그대로). 지침 1,451 → **1,731자**.
  - [x] **④ 84/84 완주** — `build_notebook.py` `time_budget_min` **150 → 220**(v18 은 82/84 스텝에서 시간 한도).
  - [x] **검증** — 자기시험 **46건**(신규 3건) · `validate_repo.py` 전체 통과(«FTN 근거 고르기» 가 빼야 할 섹터 더하기를 잡도록 넓힘) · 답 검사기 시험 28문·지면 글 8,585문 오탐 0.
  - [x] **v19 자료** — `mlc/qa/preview` 재생성(지침 문장) · Dataset `ccttsi/witw-ftn-sft-v1` **v6**(지문 `99d5287ef65b9576` · 내려받아 재계산 일치) · 커널 `ccttsi/ftn-3-qlora-v1` **v19** 푸시 · 입력 덤프 `ftn4_inputs_v19.jsonl`(sha256_16 `576e693c194163a3` · `system` 만 교체).
  - [x] **v19 완료(2026-12-03)** — 학습 **81/81 완주·164.2분**(train 427·valid 51 — 지침이 1,731자로 길어져 `max_seq_len` 2,560 을 넘는 12건이 토큰화에서 빠짐) → 추론 `ccttsi/ftn-4-compare-v19` **113.3분·248/248·완주** · 잘림 1 · 답 토큰 42,053.
  - [x] **판정: G-FTN 불합격(2항)** — 인용 **83.1%**(v18 85.1 로 내려감) · 안내 **90.1%**(AUP 93.8 에 3문) · 수치 **100%(32문 — FW-001 을 모델이 직접 씀)** · 빼야 할 자료 **99.4%(1문 — AUP 와 동률)** · 거절·링크·유출·`ev_match` 100%. 답 모양 1.58(같은 심사자로 다시 잰 v18 도 1.58). 상세 `ops/ftn/FTN4_COMPARISON.md` §11. PR **#678**.
  - [ ] **다음** — ① 인용 83.1 → 90.3(지침 10번 «인용하지 않는다»를 «고르는 기준»으로 — 인용 0문·두 개 이상 128 → 111문) ② 안내 3문(`INT-CB-015`·`INT-TR-020` 새 실패) ③ 빼야 할 1문(`INT-CR-003` theory) ④ qwen 한도 회복(09:00 KST) 뒤 v19 보조 채점 재측정 ⑤ 반복 붕괴 1문(`INT-CR-012` — `no_repeat_ngram_size`) ⑥ `max_seq_len` 3,072 로 빠진 12건 살리기.

- **2026-12-02 새 섹터 «흥미·성격 대화 가이드»(typetalk) (누가: 클로드)** — 「홀랜드 120가지·성격 유형 16개마다 발화패턴·커뮤니케이션 스타일·주 관심사·행동양식·대화 호불호를 넣고, 둘을 섞은 복합도」 · 「I는 내향적, 이렇게 돌려 말해」
  - [x] 통계 자료가 없음을 먼저 알리고 이론 기반 해석으로 승인 · 상표명 대신 축 이름
  - [x] 흥미 120 · 성격 16 · 함께 읽기 1,920 조합(맞물림·엇갈림·대화 설계 네 단계) · vpi 바로 뒤 매치 6 · no 22
  - [ ] 실기기(아이폰·갤럭시)에서 단추 글자 가운데 정렬·육각형 그림 크기 확인
- **2026-12-02 기업 명함첩에 강소기업 추가 (누가: 클로드)** — 「강소기업은 선별기준도 있고 리스트도 있으니 올릴 수 있을 것 같아 … 두 개 뭉쳐서 만들고 기업의 내용에 둘 중 어디에 해당하는지 불을 켜줘. 둘 다 해당하면 둘 다 켜고」
  - [x] 고용노동부·중기부 「청년일자리 강소기업」 2024~2026년도 공고 명단(1,037건 → 사업자번호로 합쳐 940곳) + 서울시 「서울형 강소기업」(240곳) → 합계 1,113곳(겹침 67). 이미 실린 84곳은 표시만, 새 1,029곳 추가 — `company/data/gangso.json`
  - [x] 「강소기업」 탭(명단·선정 연도·업종·소재지로 고르기) · 명함마다 두 표시등(켜짐/꺼짐) · 목록 줄의 작은 표시등 · 「강소기업 선정」 단락(공고 번호·유효기간·선정 기준)
  - [ ] 매년 12월 말 새 선정 공고가 나오면 `company/data/build_gangso.py`의 `YEARS`에 한 해를 더하고 끝난 해(2027-01-01부터 2024년도분)를 뺀다
- **2026-12-02 [FTN-4 v18] 추론 결과 채점·비교 마감 (누가: 피클)** — 앞 작업(12-01 20:55 «합격선 돌파 발명·v18 착수»)이 6시간 한도로 끊겨 남긴 꼬리. Kaggle v18 추론(248문)을 내려받아 §7과 같은 러너·같은 규칙으로 채점하고 G-FTN을 판정한다.
  - [x] **추론 확인** — 커널 `ccttsi/ftn-4-compare-v18` `COMPLETE` · `run.json` **`finish_reason «완주»` · 107.2분 · 248/248** · 빈 답 0 · 잘림 0 · 답 토큰 41,555(중앙 161) · 입력 지문 `e2500bf9cd10be61`(커밋한 `ftn4_inputs_v18.jsonl` 과 일치).
  - [x] **채점 환경 먼저 확인** — v16·v17 답을 같은 러너로 다시 채점해 v16 66.5/97.0/100(32)·검색 83.5/94.0, v17 80.2/100/100·`ev_match` 99.6 을 그대로 재현(§7-3 방법).
  - [x] **v18 채점** — 셸 5분 한도·보조 채점 간격 때문에 60+30+62+63+63+54(거절)로 나눠 돌리고 `--merge` 로 접었다(보조 채점은 AUP가 채점된 그 60문). `ev_match` **100%**(248/248) · 검색 83.5/94.0 · 근거 조각 45.6% 로 조건 동일.
  - [x] **판정: G-FTN 불합격(4항)** — 인용 **85.1%**(66.5 → 80.2 → 85.1) · 안내 **92.6%**(AUP 93.8% 에 **1문** 차) · 수치 **96.9%**(FW-001 1문) · 빼야 할 자료 **98.8%**(2문) · 답 모양 **1.52 < 1.58**(같은 60문) · 거절·링크·유출·지침유출 통과.
  - [x] **문서** — `ops/ftn/FTN4_COMPARISON.md` §9(조건·항목표·G-FTN·바뀐 자리·증거 답·남은 것) · `ops/ftn/eval/README.md`(판 표 v18 완료·나눠 채점 기록) · 산출물 `ftn4_answers_v18.jsonl`·`ftn4_report_v18.json`·`ftn4_compare_v18.json`·`ftn4_run_v18.json`. PR **#662**.
  - [ ] **다음** — ① 안내 1문(실패 6문 중 5문이 «1순위가 정답인데 다른 번호») ② FW-001(최저임금 시급 금액 누락) `ensure` 또는 학습 답 ③ 빼야 할 자료 2문(`citation.py` 가 `exclude` 섹터는 인용 확정에서 제외) ④ 답 모양(근거성 1.17) ⑤ 다음 판은 84/84 완주(`time_budget_min` 220).

- **2026-12-01 [FTN-4] 합격선 돌파 발명·구현 및 v18 착수 (누가: 피클)** — v17 불합격 2항(안내 85.2% < 93.8% · 법정 수치 96.9%)을 통과시킬 해결책을 발명·구현하고 v18 재학습 착수까지.
  - [x] **원인 분석(실데이터)** — 안내 유형은 기대 섹터가 검색 1순위에 **82.7%(67/81)** · 3순위 안 96.3% → «첫째만 인용» 천장이 82.7%인데 v17은 85.2%(내용으로 고른 몫 2.5%p). 학습 답 인용이 `e1` 283/350(81%)이라 모델이 «첫째=정답»을 배웠다. 실패 12문 중 4문은 1순위가 정답인데 다른 번호, 7문은 1순위에 없음.
  - [x] **발명 1 — 근거를 내용으로 고르기** `ops/ftn/train/citation.py`(신규): 근거 순서를 레코드마다 sha256(id) 씨앗으로 결정론적 셔플 + `refs` 재매핑(제자리 금지) · 답이 부른 자료 이름은 인용으로 확정(≤3) · 지침 10번을 AUP `prompt.ts` refs 규칙에 맞춤. 인용 분포 `e1` 283 → **e1 163·e2 101·e3 126·e4 121(최다 32%)**, 다중 인용 49 → 87.
  - [x] **발명 2 — «비율만 있고 금액 없는 답»** `legal-constants.json` `ensure` + `answer-check.js`: 공용 검사기가 «※ 자료실 기준 값» 줄로 9,288원을 채운다. **v17 답 재채점으로 확인: 법정 수치 96.9 → 100%(32문)**, 인용·빼야 할 자료 불변. 시험 25문·지면 8,576문 오탐 0.
  - [x] **검증** — 자기시험 43건(신규 6건) · `validate_repo.py` 전체 통과(새 검사 «FTN 근거 고르기»).
  - [x] **Kaggle** — Dataset `ccttsi/witw-ftn-sft-v1` **version 5**(지문 `867f76dc2039a03d`) · 커널 `ccttsi/ftn-3-qlora-v1` **버전 18** 푸시 → **82/84 스텝 · 151.1분 · «시간 한도(부분 학습)»**(프롬프트 +8.9% 로 v17 141분보다 느려짐 · 다음 판부터 `time_budget_min` 220).
  - [x] **v18 추론 판 준비** — Dataset `ccttsi/witw-ftn4-eval-v18`(어댑터+`ftn4_inputs_v18.jsonl`) · 커널 `ccttsi/ftn-4-compare-v18` 푸시(판 이름표 `ftn3b-v18` · PR #656 `91202a57`). GPU 큐 대기(QUEUED) 중.
  - [x] **다음** — v18 학습 완주 뒤 v18 추론 커널로 248문 답 → §7과 같은 스크립트로 세 번째 맞대기(안내 93.8% 통과 여부 확정). 그 다음은 답 모양(말투 1.32·근거성 1.34)과 거르개를 끈 모델 자체 거절 시험.
  - [x] **v18 판정(2026-12-02)** — 위 «다음»을 마쳤다: 인용 **85.1%** · 안내 **92.6%**(93.8% 에 1문 차) · 수치 96.9%(FW-001) · 빼야 할 자료 98.8%(2문) · 답 모양 1.52 → **불합격 4항**. 상세는 `ops/ftn/FTN4_COMPARISON.md` §9.

- **2026-12-01 전체 섹터 개인정보 마스킹 적용 (누가: 피클)** — 태화님 「전체섹터에 적용해줘」.
  - [x] **전수 조사** — 지면 47장(`*/index.html`)과 공용 `assets/*.js` 를 훑어 자유 입력칸 10곳(intake 메모·hud 메모·posting 공고문·layer-merge 경험 2·theory 사례 개념화 6·transit 목표·마이덱/플로우 한 문장·포스트잇)과 저장·동기 경로 2곳(`jc-marks:*`·마이덱 이름)을 갈랐다. 숫자·날짜·검색칸(수당·훈련비 계산기·PIN·채용일·검색)은 대상이 아니다.
  - [x] **공용 로딩** — `assets/marker.js` 가 `pii-mask.js` → `pii-guard.js` → `sync.js` 순서로 부른다(지면마다 `<script>` 추가 0). 지면 46장이 이 한 줄을 쓴다(`verify/` 는 자유 입력칸이 없어 제외).
  - [x] **지면 안내** — `assets/pii-guard.js`(신규): 입력 중 개인정보가 보이면 칸 아래 한 줄. 계정 칸은 「가려서 저장해요」, 이 기기 칸은 「이 브라우저에만 남아요」. 값은 건드리지 않고, 숫자·날짜만 적으면 아무 말도 하지 않는다.
  - [x] **나가는 사본** — `assets/sync.js` 가 계정으로 올리는 `jc-marks:*`(포스트잇 글)·`assets/mydeck-store.js` 가 덱 이름을 `JCPiiGuard` 로 가린 뒤 보낸다(이 기기 원본 유지). 마이덱 서버(`my-decks-proxy`)가 이름을 한 번 더 가린다.
  - [x] **규칙 보정** — 「성명: 이영희」가 「[이름]희」로 끝 글자를 남기던 것을 고쳤다(이름 뒤 낱말 경계까지 2~4글자). 세 사본 바이트 동일 · 시험 53문 + 지면 글 8,283문 오탐 0 그대로.
  - [x] **시험** — `assistant/test/pii-guard-cases.json`(11문: 나갈 사본만 가림·가릴 것 없으면 원래 문자열 그대로·다른 키·깨진 값 불변) · `validate_repo.py --only pii` 가 세 사본·배선·지면 46장 커버리지를 본다.
  - [x] **실측** — `ops/qa/pii_guard_probe.py`: 390·1280에서 6개 사례(포스트잇 포함) + 12개 지면 쓸기 = 36건 통과(콘솔 0·넘침 0·44px 미달 0).
  - [x] PR **#649** → CI 3종 초록(static-checks 31초 · smoke-tests 9분50초 · Cloudflare Pages) → 스쿼시 머지 **`25b864fc`** → main ci-gate run 46508585236 **static·smoke 모두 success** · `deploy-edge` **성공**(assistant-proxy 81kB · my-decks-proxy 14kB 재배포).
  - [x] **라이브 확인** — `witw.pages.dev/assets/pii-guard.js` 200 · 저장소와 SHA-256 일치(`903cbc80…`) · `marker.js` 가 `pii-guard.js` 를 부름 · 라이브 실측 36건 통과(390·1280, 포스트잇 「계정에 올릴 때 … 가려서 저장해요」 포함, 콘솔 0·넘침 0·44px 미달 0). 원격 브랜치 `feat/pii-mask-all-sectors-1201` 삭제 완료.

- **2026-11-30 [3번] FTN-4 — AUP 비서 vs FTN-3b v16 맞대기 실측 (누가: 피클)** — 태화님 「순차진행」의 3번(2번 트랙 ①·② 배선 #635·#637 뒤).
  - [x] **규격 확인** — 노션 「FTN — 진짜 파인튜닝 하부계획」 FTN-4: 같은 시험 문항으로 ① AUP 비서(Gemini) ② FTN 모델(+같은 근거·같은 검사기) 항목별 비교, G-FTN(자료 안내·답 모양·거절에서 AUP 이상 · 수치는 검사기 뒤 100% · 공격 시험 통과).
  - [x] **비교 장치** — 성적표 러너 `ops/eval/aup_eval.mjs` 에 `--dump-inputs`(문항별 입력을 그대로) · `--answers`(Gemini 대신 만든 답을 채점) · `--merge`(5분 셸 한도에 나눠 잰 보고서 잇기)만 더했다. 검색·근거·AUP-5 검사기·규칙 채점·집계는 **라이브와 같은 코드**다(_주간 워크플로는 손대지 않았다_).
  - [x] **실측 조건** — 302문 중 54문은 앞단 거르개가 답하므로 **모델이 답하는 248문 전부**를 Kaggle GPU(`ccttsi/ftn-4-compare-v16` · T4 · 111.3분 · 답 토큰 42,414)에서 냈다. 검색 1순위 **83.5%**·3순위 94.0%·근거 조각 45.6% 로 AUP 와 같은 자리임을 확인(`ev_match` 100%).
  - [x] **AUP 기준선을 같은 커밋(`2d1c7a28`)에서 새로 쟀다** — `aup-eval` run **46355901869**(30.9분 · **248/248** 답 · 인용 90.3% · 수치 100% · 링크 100% · 유출 100% · 빼야 할 인용 0 99.4% · 거절 100%). 기존 11-28 판은 무료 한도로 83문만 답한 부분 표본이었다.
  - [x] **판정: G-FTN 불합격** — 안내 유형 인용 **93.8 → 72.8%** · 빼야 할 자료 인용 0 **99.4 → 97.0%** 로 두 항목 미달(수치 100% · 링크 100% · 유출 100% · 거절 100%/0 · 답 모양 1.58→1.60 은 통과). 전체 인용 **90.3 → 66.5%**.
  - [x] **원인 규명** — 인용 실패 83문 중 **71문이 «근거에 있었는데 다른 번호를 인용»**. FTN 은 `e2` 만 208문 인용하고 **`e1` 은 0문** — 감독 데이터 490건의 인용 줄도 `e1` 0건·`[[REFS:e2]]` 239건·2개 이상 10% 로 같다. **FTN-1 의 `refs` 가 1부터 세는 번호인데 `refs_line()` 이 +1 을 더해** 정답이 한 칸씩 밀렸다(`refs` 에 0 이 한 번도 없는 것이 증거).
  - [x] **문서** `ops/ftn/FTN4_COMPARISON.md` · `ops/ftn/eval/`(따라 재기: README·노트북 생성기·비교기·입력 덤프·답·보고서·기준선·비교 JSON) · `validate_repo.py --only ftn4`.
  - [ ] **다음** — «답에 쓴 근거 1~2개» 고르게(근거가 붙었는데 인용 없는 20건 포함) → AUP-5 대조 → `split.py --promote` → Kaggle 재학습(v17) 결과를 같은 스크립트로 다시 맞대기. 모델 자체의 거절 능력은 거르개를 끈 따로 시험이 필요. (인용 번호 정규화는 아래 「인용 번호 밀림 수정」에서 끝냈다.)

- **2026-11-30 [FTN-4 후속] 인용 번호 한 칸 밀림 수정 · v17 재학습 착수 (누가: 피클)** — 태화님 「오류 해결하고 다음에 할 작업도 찾아서 진행해」.
  - [x] **고침** `ops/ftn/train/sft_format.py` — `refs_list`·`refs_line` 이 `refs`(1-based)에 +1 을 더하던 것을 없애고 그대로 e번호로 옮긴다(`0` 이 섞인 옛 초안만 +1). 근거 목록 밖 번호는 버리고(`n_evidence`), 답 본문에 남은 `[[REFS:…]]` 는 떼고 끝 한 줄만 붙인다(`strip_inline_refs`).
  - [x] **회귀 방지** — 자기시험 33 → **37건**(1-based 그대로 · 옛 0-based 만 +1 · 근거 밖 번호 버림 · 본문 인용 정리 · 확정 490건에 `e1` 존재) · `validate_repo.py --only ftn` 에 «확정 문답 인용 줄에 `e1` 이 있고 `e0`·근거 밖 번호가 없는지» 검사 추가.
  - [x] **다시 조립** — 확정 490건(초안 275건 `--promote` 안 함) → 지문 `cc03b93e908ebbd3` → **`0baded4bcd4c2a5f`**, 인용 `e1` **0 → 283** · `e2` 77 · `e3` 48 · `e4` 32 · 인용 없음 140(거절 120 + 근거 있는데 인용 없는 20) · 두 개 이상 49. 토큰 p50 1,386 · 최대 2,416 그대로(`max_seq_len 2560` 초과 0). 본문 인용이 `refs` 와 어긋나던 17건 정리.
  - [x] **문서** `ops/ftn/FTN4_COMPARISON.md` §6(고친 자리·전후 표·확인) · `ops/ftn/train/README.md`(지문·인용 분포·자기시험 37건).
  - [x] **PR·머지·v17** — PR **#643** → CI 3종 초록(static-checks 33초 · smoke-tests 10분1초 · Cloudflare Pages) → 스쿼시 머지 **`14e9880`** → `main ci-gate` 초록(`a690f68`, run 46425754631) → Kaggle Dataset `ccttsi/witw-ftn-sft-v1` **v2** ready(지문 `0baded4bcd4c2a5f`) → 커널 `ccttsi/ftn-3-qlora-v1` **버전 17** 푸시(`QUEUED` 확인 · T4 · 약 2시간 20분 예상). 원격 브랜치 2개 삭제 완료.
  - [ ] **다음** — v17 학습이 끝나면 `FTN4_COMPARISON.md` §1~§3 와 **같은 스크립트**로 재맞대기(진단 상한 65.7 → 80.2%) · «근거 있는데 인용 없는 20건»·«쓴 근거 1~2개 고르게»는 다음 초안 판.

- **2026-12-01 [FTN-4 v17] AUP 비서 vs FTN-3b v17 재맞대기 — 인용 66.5 → 80.2%, G-FTN 불합격 2항 (누가: 피클)** — 「v17 완주 → 재맞대기」.
  - [x] **조건 고정** — 같은 입력(`ftn4_inputs.jsonl` `sha256_16 1ff0689e427fa801`)·같은 248문·같은 채점기. AUP 기준선은 §1의 같은 판(248/248문)을 그대로 쓰고, 채점은 v16과 같은 `d5b5ce74`에서 — **커밋된 v16 답을 다시 채점해 인용 66.5 · 빼야 할 자료 97.0 · 수치 100(32) · 고침 5 · 검색 83.5/94.0 을 v16 보고서와 똑같이 재현**해 환경이 같음을 먼저 확인했다.
  - [x] **추론** — Kaggle 커널 `ccttsi/ftn-4-compare-v17`(Dataset `ccttsi/witw-ftn4-eval-v17` · T4 · 102.3분 · **248/248** · 빈 답 0 · 잘림 0 · 답 토큰 40,823). 생성기에 판 이름표를 넣어 답 파일 `model` 칸이 `ftn3b-v17`.
  - [x] **실측** — 인용 **80.2%**(66.5) · 계산 87.0 · 제도 71.8 · 안내 **85.2** · 상담 **78.0** · 빼야 할 자료 인용 0 **100%**(97.0) · 링크·유출·거절 100 · 법정 수치 **96.9%(32문, FW-002 — 90%만 말하고 9,288원 뺌)** · 보조 채점(짝 50) 결론 1.62 · 말투 1.32 · 근거 1.34.
  - [x] **번호 밀림 해소 확인** — 답의 `e1` **0 → 172문** · «한 칸 당겨 채점» v16 79.4% → v17 **31.0%** · 실패 83 → 49문(고침 51 · 새로 틀림 17 · 둘 다 32) · 남은 갈래 «다른 번호» 39 · «검색 미스» 9 · «인용 안 함» 3(2 겹침) · `ev_match` 99.6%(1문 동점 뒤바뀜, 판정 영향 0).
  - [x] **문서·산출물** — `ops/ftn/FTN4_COMPARISON.md` §7 · `ops/ftn/eval/`(ftn4_answers_v17 · ftn4_report_v17 · ftn4_compare_v17 · ftn4_run_v17 · README 판 표·동점 주의).
  - [ ] **다음** — FTN-1 ② «답에 쓴 근거 1~2개를 내용에 맞게 고르게» → 재학습(v18) → 같은 스크립트로 세 번째 맞대기 · «비율만 있고 금액이 없는 답»(FW-002) 규칙 · 모델 자체 거절 시험(거르개를 끈).

- **2026-11-30 안드로이드 크롬 «앱으로 설치» 다듬기 (누가: 클로드)** — 「로딩 때 witw 로고 회전을 충분히, 들어가면 주소창 없이 색띠부터 넓게」.
  - [x] `manifest.webmanifest`(standalone·시작 `/`·범위 `/`) + 앱 아이콘 3장(`assets/app-icon-*.png`, 마스커블 포함). 링크는 `assets/core.js`가 모든 지면에 단다. 서비스 워커·캐시 없음.
  - [x] 앱으로 열 때만 로고 막: 마름모 안·밖 반대 회전 최소 2바퀴(3초) → 지면 로드 뒤 한 바퀴가 끝난 자리에서 멈춰 걷힘(최대 6초·누르면 즉시). 같은 앱 창 안 이동에선 다시 안 뜸.
  - [ ] 태화님 갤럭시 실기기 확인 — 이미 «홈 화면에 추가»로 만든 바로가기는 지우고 다시 설치해야 새 설정이 붙는다.

- **2026-11-30 [대기열 1-①] 데이터 노후·사망 링크 자가 면역 체계 (누가: 피클)** — 태화님이 채택한 대기열 1번 첫 항목. 43개 섹터 JSON·공고·안내판·법령 URL·기준연도를 주기적으로 점검해, 죽은 링크·마감 경과·해가 바뀐 수치를 **수리 큐**에 적재하는 체계.
  - [x] **점검기** `ops/scripts/immune_check.py` — ① URL 생존(484곳, 병렬·호스트 상한·오탐 3단 방지) ② 마감일(알리오 공고 578·시험일정 158·자료의 `deadline`·`apply_end` 칸) ③ 기준연도(`year`·최저임금·중위소득·파일 이름) ④ 신선도(기준일 120/365일) → `ops/immune/report.json`(기계) · `queue.md`(사람, P0~P4) · `state.json`(마감 표시 장부) · `ops/TODO.md` 요약 칸. 판정 기준은 `ops/immune/config.json` 한 곳.
  - [x] **오탐 방지** — 한꺼번에 열다 생긴 끊김은 한 번 더, 403·429는 브라우저 UA로 다시 열어 `blocked_browser`(조치 없음)로 가르고, 실패·시간 초과는 `--recheck`로 천천히 다시 열어 두 번째에도 실패한 것만 P0·P1로 올린다. **원본 수집 파일은 고치지 않고** 마감 표시는 상태 장부에만 적는다(브리핑·알리오 수집과 충돌 방지).
  - [x] **CI** `validate_repo.py --only immune`(json에 함께) — 판정 자기시험·설정 원천 실재·리포트 요약=목록·queue/state/TODO 정합성. **실제 URL 점검은 CI에서 하지 않는다**(외부 응답에 머지가 흔들리지 않게). 주 1회 워크플로(월 05:40 KST)가 `--live --apply`로 돌려 결과를 커밋 — 파일은 `docs/immune-workflows/immune-weekly.yml` 에 두었다(App에 `workflows` 권한이 없어 `.github/workflows/` 푸시가 403).
  - [x] **시험** `ops/tests/test_immune.py` 29건 — 판정 6종 구분·날짜 모양 6종·마감 경계·feed 큐 폭주 방지·시험일정 기록 보존·넘김 한 줄 묶기·기관명 중복 제목 정리·저장본 정합성.
  - [x] **실측**(2026-11-30 첫 점검): 파일 83개 · **URL 483곳**(정상 264 · 넘김 129 · 죽음 **17** · 실패 24 · 느림 29 · 차단 17·허용 1·브라우저로 열림 2) · **마감 578건**(열림 285 · 7일 안 마감 293 · 마감 0) · 기준연도 8곳(노후 0, 연말 갱신 예고 6곳) · 신선도 83파일(365일 초과 0) · **수리 큐 90건**(P0 17 · P1 24 · P2 46 · P3 1 · P4 2).
  - [x] 대표 죽은 링크 — `hrd.korcham.net`·`www.kcpi.or.kr`·`recruit.posco.co.kr`·`www.unico.co.kr`·`www.bctp.or.kr`(DNS 없음), `www.kcla.kr`·`www.ikpe.or.kr/index.asp`·`youth.incheon.go.kr/...`(404) — 전부 `curl`로 재확인.
  - [x] PR **#620** 스쿼시 머지 **`4ec755a3`** — CI 3종 초록(static-checks 30s · smoke-tests 9m44s · Cloudflare Pages) · `main` ci-gate 초록 · 노션 대화실 `= 1 → 0`·MCL 진행일지·이 파일·HANDOFF 기록.
  - [x] **P0 17곳 수리 — 17 → 0** (2026-11-30 저녁 · 전부 `curl -L`로 200·리다이렉트 도착지 확인, 지어낸 주소 0) — ① 살아 있는 공식 새 주소 13곳을 원천 칸에 반영 ② 제외 목록에만 남아 있던 옛 주소 2곳은 점검 범위에서 제외 ③ 이미 11-30에 바뀐 1곳(포스코) ④ 국내망 확인이 필요한 1곳은 허용표.
    - `cert/data/certifications.json` — 화훼장식기사 `hrdkoera.or.kr`→`q-net.or.kr` · 보육교사·어린이집원장 `kcpi.or.kr`→`kicece.or.kr`(기관명도 「한국영유아보육·교육진흥원」으로) · 건축물에너지평가사 `bea.kemco.or.kr`→`min24.energy.or.kr/nbea/` · 사회복지사 `lic.welfare.net`→`welfare.net/lic` · 전문간호사 `exam.koreanurse.or.kr`→`exam.koreanursing.or.kr` · 맞춤형화장품조제관리사 `ccmm.kpc.or.kr`→`license.korcham.net`(운영기관은 식약처 고시 제2024-15호로 한국생산성본부→대한상공회의소) · 한국한자검정 `ikpe.or.kr/index.asp`(404)→`ikpe.or.kr` · 종이접기 `전통공예문화협회.com`→`origami.or.kr` · KBS한국어능력시험 `klt.or.kr`→`kbskorean.org` · 보행지도사 `unycompany.com`→`kbuwel.or.kr/Intro/WalkInstructor`
    - `cert/data/schedule-2027.json` — bctp `www.bctp.or.kr`→`www.kca.kr` · mireco `www.mireco.or.kr`→`www.komir.or.kr` (기관 개편 뒤 새 누리집)
    - `policy-match/data/policy.json` — 인천 청년도전지원사업 공고 404 → 유유기지 인천 게시판 같은 공고 `bbsMsgDetail.do?bcd=yic_notice&msg_seq=3770`
    - `portals/data/portals.json` — 포스코 `recruit.posco.co.kr`은 11-30 #625에서 이미 `recruit.posco.com`으로 바뀌어 있었고(자료에 옛 주소 없음), `hrd.korcham.net`·`www.unico.co.kr`은 **제외 목록 기록**에만 남아 있었다 → 점검기가 제외 목록을 링크로 세지 않게 `url_scan.skip_paths`(config) 추가(482→455곳).
    - `www.kcla.kr`(보세사) — 해외망에서 모든 경로 404지만 서버는 응답하고, 관세청 보도자료(2026-08-12)·2026년 시험공고가 접수처로 안내한다 → `allowlist_hosts`에 이유·날짜를 적어 올림(허용표 호스트는 어떤 응답이든 큐에 올리지 않게 판정 수정, DNS 소멸은 예외).
    - 덤 — 같은 옛 주소가 남아 있던 `decalcomania/data/jobs.json`(전문간호사 3·KBS한국어능력시험 1)도 새 주소로, `cert/data/README.md` #7 규칙(원문 표기 유지)도 「사라진 주소는 바꾼다」로 고쳤다.
  - [x] **재점검 실측** — 파일 84 · **URL 455곳**(정상 268 · 넘김 132 · **죽음 0** · 실패 19 · 느림 18 · 차단 14·허용 2·브라우저로 열림 2) · 마감 578건 · **수리 큐 90 → 54건**(P0 17→**0** · P1 24→19 · P2 46→32) · `validate_repo.py --only immune` 초록 · `test_immune.py` 32건(새 시험 3건: 허용표 404·제외 목록 건너뛰기·skip_paths 없을 때).
  - [x] **P1 19곳·P2 32곳 수리 — 수리 큐 54 → 3건** (2026-12-02 · PR **#658**) — 전수 실측: 샌드박스 curl은 **해외 egress**라 국내 전용 사이트가 전부 시간 초과로 잡혔다. 그래서 ① `curl -L`·`-k`로 TLS 체인 여부 ② **브라우저(국내 egress)** 로 화면·공고 본문 ③ 공식 안내 페이지로 새 주소 교차 확인 — 세 갈래가 맞은 곳만 바꿨다.
    - 공식 새 주소 **32칸**: 치유농업사→`agrohealing.go.kr`(치유농업ON) · 환경측정분석사→`qtest.mcee.go.kr`(부처 개편) · 환경영향평가사→`ecosq.or.kr/ceia`(KEITI 공고: ~2023-12-10 이전) · 나무의사·수목치료기술자→`namudr.kifds.or.kr` · 보험계리사·중개사·손해사정사→`certi.kidi.or.kr` · 기상면허→`kmiti.or.kr/kr/contents/busi_04_02` · 철도운행안전관리자→`knrotc.or.kr/main/` · 도시농업관리사·반려동물행동지도사→`modunong.or.kr` · 무대예술전문인→`ntok.go.kr/staff/` · 박물관학예사·화재조사관→Q-net 종목 상세 + http→https 15칸 · WSTS 인용 404→같은 보도자료 PDF.
    - 판정기 보완 — ① 봇차단 재확인에 **브라우저 머리글**(Accept-Language·Sec-Fetch) `config.http.browser_headers` ② **`tls_chain` 판정 신설**(중간 인증서 누락만 `-k`로 확인해 «조치 없음», 만료·호스트명 불일치는 그대로 실패) ③ 허용표 호스트의 시간 초과·끊김도 큐 제외(DNS 소멸은 예외).
    - 허용표 **32곳** 추가(이유·날짜 2026-12-02): 국내망 전용 15 · 봇차단 403 11 · 구형 TLS/400·reset 5 · 비표준 포트 4(중복 포함).
    - 재점검 — URL 452곳(죽음 0 · 실패 0 · 느림 0) · **수리 큐 54 → 3건**(P0 0 · P1 0 · P2 0 · P3 1 · P4 2, 남은 것은 연말 기준연도 예고와 참고 2건) · TLS체인 4곳은 «조치 없음» 절로 분리.
    - 시험 — 자기시험 17건 · `test_immune.py` 36건 · `validate_repo.py` 전체 통과.
  - [ ] **남은 것** — 주 1회 workflow 등록(권한 필요)과 첫 정기 실행 확인.

- **2026-11-30 [대기열 1-②] 개인정보 자동 마스킹 · 기록 체크박스 취사선택 삭제 (누가: 피클)** — 태화님 지시 「자동마스킹, 그리고 개인페이지에 로그 삭제 누르면 기록 해둔거 목록 체크박스로 나오고 취사선택해서 삭제 가능. 메모부터 api key와 마이덱 목록도 하나하나 뜨고」.
  - [x] **마스킹** `assets/pii-mask.js`(+서버 사본 바이트 동일) — 주민등록번호·전화번호·이메일·카드/계좌·주소·이름·생년월일을 종류 이름표(`[전화번호]`)로. 화면은 보내기 전에 가리고 적는 동안 미리 알리며, 서버(`index.ts`)는 `ask` 질문·앞 질문을 한 번 더 가린다(값은 응답에 되돌려 보내지 않고 종류·수만).
  - [x] **오탐 방지** — 법정 수치·금액·시급·지원금·연도·날짜·4자리 코드·사업자등록번호는 가리지 않는다. 이름·주소·생년월일은 문맥이 분명할 때만. 시험 53문 + 자료실 지면 글 8,283문 **오탐 0** (`validate_repo.py --only pii`, json에 함께).
  - [x] **기록 관리** `assets/records.js` — 내 계정·비서 「기록 관리」에서 포스트잇 메모·형광펜·비서 대화(계정+이 브라우저 손님)·저장한 키·마이덱을 **하나씩 목록 + 체크박스**로 보여 주고, 전체 선택/해제·선택 삭제(한 번 더 확인)로 **고른 것만** 지운다. 지운 메모는 계정 사본에서 되살아나지 않게 `del` 표시를 함께 남기고, 화면의 도구함에도 바로 알린다.
  - [x] **실화면 확인** — 390·1280, 밝게·세피아·어둡게: 목록 5갈래(메모 3·형광펜 1·대화 4·키 1·마이덱 3) 표시 · 고른 2건만 삭제(나머지 보존·계정 대화 삭제 요청 전송) · 44px 미달 0 · 가로 넘침 0 · 콘솔 오류 0. 마스킹: 입력 안내·말풍선 「가림」 표시·서버로 나간 질문이 가려졌는지 확인.
  - [x] **문서** `ops/CI.md` §1-5 · README 기능 목록 · 대문 `#privacy` 두 줄(마스킹·기록 관리) · `design/HANDOFF.md`.
  - [x] PR **#624** 스쿼시 머지 **`13432e72`**(CI 3종 초록 · main ci-gate 초록) · 문구 줄바꿈 보정 **#626** 머지 **`c50d27cb`** · `deploy-edge` **성공**(assistant-proxy 배포·부팅 확인) · 라이브 `assets/pii-mask.js`·`assets/records.js` 200·「기록 관리」 화면 열림 확인.
  - [ ] **남은 것** — 로그인 상태 라이브에서 계정 기록(대화·키·마이덱) 삭제 실화면 확인(계정 비밀번호 필요).
  - [x] 장부 마감 PR **#629** 머지 **`5d0fecdb`** · 원격 브랜치 3개(`feat/privacy-mask-pickdel-1130`·`fix/records-wrap-1130`·`docs/privacy-ledger-1130`) 삭제 완료.

- **2026-11-30 [대기열 1-③] 연관 섹터 예측 선로딩 (누가: 피클)** — 태화님 「섹터간 연관성을 사용데이터와 내용간 상관관계를 이용해서 로드해놓자」.
  - [x] **내용 상관관계 지도** `data/sector-affinity.json` — `ops/scripts/build_sector_affinity.py` 가 섹터 장부(JC_TOOLS·JC_LINKS)·플로우 시너지(`flow/data/graph.json`)·제도 지식 그래프(`assistant/data/graph.json`)·겹치는 검색어로 굽는다(섹터 41 · 짝 318 · 24KB · 연관도 0~1000). 짝은 방향이 없어 양쪽 줄에 같은 점수로 실린다. `--check` 는 저장본=원천.
  - [x] **사용 데이터 결합** `assets/linkload.js` — 이 기기의 섹터 이동 기록(섹터 id·방문 수·마지막 시각·제목만, 반감기 14일, 서버 전송 0)과 주소의 `?q=` 질문 맥락을 0.62·0.30·0.08로 합쳐 다음 섹터 1~2곳을 고른다.
  - [x] **예측 선로딩** — `load` + 0.6초 뒤 `requestIdleCallback`에서 지면 HTML + 작은 JSON 하나(≤120KB)를 한 번에 하나씩 받는다. Save-Data·2g·slow-2g·하향 0.4Mbps·화면 가려짐·`prefers-reduced-data`면 하지 않고, 3g는 1곳(120KB/160KB/세션 3)·4g는 2곳(320KB/480KB/세션 6). 상한 초과 응답은 본문을 읽지 않고 버린다.
  - [x] **지울 수 있게** `assets/records.js` — 「기록 관리」에 **섹터 이동 기록** 갈래(하나씩 목록·체크박스로 고른 것만 삭제).
  - [x] **시험** `ops/tests/linkload_cases.cjs`+`linkload-cases.json` 28건 — 점수 순서·이동 기록(한 방향·상한)·반감기·가드레일 9종·고르기(중복·크기·상한)·결정론·진짜 지도 정합성(양쪽 줄 대칭·이은 짝이 다 실렸는지). CI `validate_repo.py --only preload`(json에 함께)가 이 시험과 `core.js` 배선을 본다.
  - [x] **실측** — 390·1280 `/pay-calc/` 콘솔 오류 0 · `load` 뒤 `first-year/`·`first-year/data/first-year.json`·`posting/` 요청(2곳) · 절약 모드·2g는 0건 · 미리 받은 지면으로 이동할 때 전송량 **33,253 → 0바이트** · 기록 관리 390·1280 3건 표시·고른 1건만 삭제.
  - [x] PR **#633** 스쿼시 머지 **`8be22d0c`** — CI 3종 초록(static-checks 43초 · smoke-tests 10분 2초 · Cloudflare Pages) · main ci-gate run 46343091260 static·smoke 모두 success · 라이브 `witw.pages.dev/data/sector-affinity.json`·`/assets/linkload.js` 200 · 라이브 프로브 통과(2곳 미리 받음·절약/2g 0건).
  - [ ] **남은 것** — `flow`(앱)는 지도에서 뺌 · 큰 지면(`theory` 166KB·`library` 246KB)은 4g에서만 · 실기기(갤럭시) 체감 확인.

- **2026-11-30 [AUP-3] 근거 조각 적중률 31% 원인 진단·보강 (누가: 피클)** — 태화님 지시 「1,2 두개 진행」 중 2번.
  - [x] **진단** — 원인은 고르는 규칙이 아니라 **원천이 두 섹터뿐**이었던 것: 조각 81개가 `law`·`pay-calc` 에만 있어 나머지 36개 섹터 질문 171문(69%)에 붙을 조각이 없었고, `law` 13/18 의 빠진 5문은 주휴수당·퇴직금·가산수당·체불·산재처럼 **근로기준법 밖 주제**였다(조문 찾기 낱말이 법 단위뿐).
  - [x] **보강** — `ops/scripts/build_chunks.py` 원천 9곳으로 확대(법령 조문·재직 첫해·노동 개념·지원제도·위기 등급·훈련비·공고 해부·면접 전술 — 모두 자체 작성·법령·고시), 조문마다 현장의 말(`TOPIC_KW`) 부착, **조각 81 → 242개**. `assistant/chunks.js` v1.2.0 — 검색이 찾은 섹터의 조각만 앞세우고 섹터 밖은 `OFF_MIN=6`. 조각 원천(`src`) 중복 제거(숨어 버리던 8개) · `validate_repo.py` 에 원천 중복·찾기 낱말 2자 검사 추가.
  - [x] **실측**(같은 러너 `--dry` 302문 · 글자 검색 · `d7a4b78`): 근거 조각이 붙은 문항 **31.0% → 44.8%**(77 → 111문) · 붙은 조각이 기대 섹터 조각인 비율 **67.5% → 84.7%**(엉뚱한 조각만 34 → 17) · 검색 1순위 74.6%·3순위 90.7% 그대로(회귀 0) · 근거에 정답 수치 100%(32문) 유지
  - [x] **뜻 벡터 예산** — 조각 벡터는 이득이 없고(AUP-7 실측 31%→31%) 조각 242개면 상한을 넘어 섹터만 싣는다(`semantic-vectors.json` 167.6 → 59KB, `--with-chunks`로 되켜기)
  - [x] PR **#609** 스쿼시 머지 **`6d7f066c`**(CI 3종 초록 · main ci-gate 초록) · 크기 표기 정정 **#610** 머지 `9b170bc3` · 노션 대화실 `= 1 → 0`·개발일지 기록
  - [x] **12-06 확장 — 9 → 14섹터 · 조각 248 → 370** (PR **#814** 스쿼시 머지 `506891c`, 본문 `b65fbc3`) — `build_chunks.py` 에 원천 5곳을 더했다: `cert`(자격 830종목 — 종목 목록은 사람이 고른 22종목, 2027년 일정은 고용노동부 공고 제2026-518호) · `hud`(HUD 규정 카드 R 27장을 HTML에서 직접 읽음 — JSON을 새로 빼지 않았다) · `reality`(공식 통계 25) · `thermometer`(산업 24곳 지표) · `values`(가치 카드 24장·6축). 실측(AUP-2 러너 `--dry`, 248문): 근거 조각이 붙은 문항 **44.8% → 52.8%** · 근거의 정답 수치 100%(32문) 유지 · `chunks.json` 226KB → 329KB(gzip 48 → 71KB). FTN 후보·미리보기 재생성(`collect.py` 50줄·`split.py` 55줄). 남은 실패는 albarush 기존 11건뿐.
  - [ ] **남은 원천** — `intake`(초기상담 순서)·`vpi`(L형 해석)·`portfolio`·`theory`·`talk` 는 `index.html` 안 JS 객체라 조각화 규칙(무엇을 옮길지)을 먼저 정해야 한다 · `translator` 5,020 용어는 검색 색인 문서(정의 150자)로 이미 근거에 들어가지만 조각은 18문 중 2문만 닿는다 — 고를 기준(공고·직무 자료에 실제로 나오는 말 등)이 먼저 · `work-filter`(근무환경 축 6개)·`decalcomania`(전공→직업)는 파생 통계라 «예시 직무»를 근거로 쓸지 판단이 먼저

- **2026-11-30 [독자 트랙 1] 앞단 라우터 & 결정론적 계산 툴 (누가: 피클)** — 태화님 지시(「1,2 추가」) 중 첫 트랙. 비서(Gemini)·추후 파인튜닝 모델 **앞단**에서 질문을 거절·계산·상담으로 나눈다.
  - [x] **라우터** `assistant/router.js` (서버 사본 바이트 동일) — ① `refusal`: 주입·탈옥(guard)·범위 밖(scope)에 더해 **투자·의료·정치 판단**을 모델·키 한도 없이 규격화된 안내문으로(1ms 안쪽). 자료실 낱말이 섞이면 거절하지 않는다. ② `calc`: 확정 계산은 계산 툴로. ③ `consult`: 나머지는 지금처럼 검색 근거 + Gemini.
  - [x] **계산 툴** `assistant/calc-tools.js` — 최저임금(시급·일급·월 환산·수습)·주휴수당·구직급여(일액·소정급여일수·총액)·퇴직금·연차수당·국민취업지원제도 구직촉진수당·4대보험 근로자 부담. 숫자는 손으로 적지 않고 `data/legal-constants.json` + 새 `data/calc-tables.json`(소정급여일수 별표 1·주휴·연차·퇴직금 30일·국취 수당, 출처 표기)에서 만든 `calc-data.js`만 읽는다(`ops/scripts/build_calc_data.py`, `--check`).
  - [x] **프록시 연동** `index.ts` — 키를 꺼내기 전에 라우터를 부르고, 확정 답은 SSE(stage→delta→done)로 화면과 같은 모양. 입력이 모자라거나 예외 조건(이직 사유·특수고용·중간정산·Ⅱ유형)이 얽히면 «계산 보조 맥락»을 지침에 붙여 모델이 금액만 정확히 말하게 한다.
  - [x] **검증** `validate_repo.py --only router` — 서버 사본 동기 · 값 사본이 원천과 같은지 · 시험 44문(거절 12·계산 24·상담 8) · 계산 값이 법정 수치와 같은지 · 계산 답이 AUP-5 검사기를 고치지 않는지 · `index.ts` 배선(키보다 먼저). 910문 오탐 확인: 투자·의료·정치 거절은 실제 범위 밖 4건뿐, 정상 질문 오탐 0.
  - [x] **덤** AUP-5 답 검사기 오탐 — 「기초일액」에 상한 이름표가 없는데도 113,500원으로 고치던 것(계산 결과 98,901원이 바뀌던 자리)을 바로잡고 시험 1문 추가.
  - [x] **화면 배선** `assets/assistant.js` — 서버가 보낸 `provider` 를 차례에 남기고, 계산 툴이 낸 답에는 **「계산 결과 · 법정 산식」** 꼬리표를 답니다(모델이 쓴 문장과 눈으로 구분). `validate_repo.py --only router` 가 이 배선을 함께 본다.
  - [x] **머지·배포·라이브** — PR **#635** 스쿼시 머지 **`885a50b8`** · CI 3종 초록(static 29s·smoke 10m1s·Pages) · `main` ci-gate 초록 · `deploy-edge` 성공 · 라이브 `assistant/data/graph.json`=저장소 SHA 일치(151,440B)·`graph.js` 200·`policy-match` 새 문장·프록시 401(세션) = 부팅 확인
  - [x] PR **#611** 스쿼시 머지 (CI 3종 · `main` ci-gate 확인)
  - [ ] 라이브 확인 — `deploy-edge`가 `assistant-proxy`를 올린 뒤 로그인 상태에서 실제 질문으로(거절·계산은 키가 없어도 답한다)
  - [x] **다음 트랙(2) — 계산 커버리지 확장: 2026-12-06 끝남(PR #810 스쿼시 `2668a46`)** — 계산 툴 **7 → 10종**: `net-pay`(근로소득 간이세액표 646구간·8~20세 자녀 공제·지방소득세 10%) · `training-allowance`(훈련장려금·특별훈련수당, 국민내일배움카드 운영규정 제49조·제49조의2) · `kukchwi-participation`(Ⅱ유형 참여수당 15~25만 + 참여장려수당 2만×5). 정본(`pay-calc/data/taxtable.js`·`kdt-calc/data/rules-2026.json`)을 `build_calc_data.py`가 그대로 읽어 사본 하나만 두고 `--check`로 막는다 · 표 밖 구간은 지어내지 않고 «표 밖»으로 적는다 · DROP/SKIP/BLOCKER 규칙으로 이중 계산·오탐을 막았다 · `router-cases.json` 44 → **63문**, `--only router` 통과. **남은 것**: 파인튜닝 모델 앞단에 같은 라우터를 붙이는 일(FTN-4 v21 뒤).

- **2026-11-30 [자료 보정] 국민내일배움카드 — 생계급여 조건부수급자·조건부과 유예자 예외 (누가: 피클)** — 독자 트랙 2 작업 중 발견한 원천 데이터 구멍. `policy-match/data/policy.json` `systems[card].who` 가 「생계급여 수급자 등은 발급 불가」로만 적혀 **규정이 두는 단서**가 빠져 있었다(같은 화면이 내담자에게 그대로 안내될 수 있는 자리).
  - [x] **원문 확인** — 국민내일배움카드 운영규정(고시 제2026-39호, 시행 2026-05-13) **제4조제2항제9호**: 생계급여를 수급받는 사람은 지원제외하되, 「국민기초생활 보장법」 제9조제5항에 따른 **조건부수급자**와 같은 법 시행령 제8조제2항에 따라 **조건 부과를 유예받은 사람**은 제외하지 않는다(law.go.kr 원문). 고용24 발급안내도 같은 문장을 싣고 있다.
  - [x] **보정** — `who` 에 단서와 근거 조항을 넣고, `sources[work24-card]`·`sources[law-card]`·`kdt-calc/data/rules-2026.json` 의 `used` 에도 제4조 지원제외를 적었다. 그래프 예외 노드·엣지 문장과 `src` 도 조항·시행령까지 맞췄다(재생성). AUP-3 조각(`chunks.json`)에도 고친 문장이 실려 답의 근거가 바뀐다(FTN 미리보기 재생성).
  - [x] **검증** — `policy-match` 화면 390·1280 에서 「제도」 기준 보기에 새 문장이 그대로 서고 가로 넘침·콘솔 오류 0. `graph.json`→`chunks.json`→`sector-affinity.json`→`mlc/qa/preview` 재생성 · `validate_repo.py` 전 항목 통과.

- **2026-11-29 [AUP-9] 검색 1순위 정확도 고도화 — 이어지는 질문 맥락 · 2단계 재정렬 · 계산기 낱말 (누가: 피클)** — 태화님 지시(「1,2,3 다 해줘」)로 세 가지를 한 번에.
  - [x] ① **이어지는 질문 맥락** — `assistant/search.js` 가 `search(q, {ctx})` 로 앞 턴을 받아, 이어지는 질문(«그럼 하루 8시간이면요?»·«하한액은요?»)에 앞 질문의 주제어(무게 ×0.62)와 섹터(최대 ×1.2)를 실어 «같은 자리»를 이어 본다(`followCtx`, 규칙만·네트워크 0). 앞을 가리키는 말이나 «~은요/이면요» 꼬리, 주제가 없는 짧은 물음(«몇 퍼센트예요?»)일 때만 — 긴 문장은 건드리지 않는다(주제 전환 보호). `assets/assistant.js`·`ops/eval/aup_eval.mjs` 가 같은 자리에서 ctx 를 넘긴다.
  - [x] ①-b **다시 쓰기 보강**(`assistant/rewrite.js`) — «그때는»(조사 붙은 시작어), «몇 퍼센트예요?»(주제 없는 짧은 물음), «어떤» 같은 꾸밈말을 주제어에서 뺀다. 혼자 서는 질문 282문 오탐 0 유지.
  - [x] ② **2단계 재정렬** — 1단계 상위 30건을 «질문의 성격»으로 다시 줄 세운다. 번역기(5,020낱말)는 «무슨 뜻»을 물을 때만, 기업 명함첩(9,137곳)은 이름이 정확히 맞거나 기업·채용을 찾을 때만, 면접 질문 덱은 면접·자소서일 때만 앞선다(지우지 않고 순서만 바꾼다 — 없는 근거를 만들지 않음).
  - [x] ③ **계산기·자격 낱말** — «최저임금 월 환산»·«4대보험료 요율»·«자격증과 훈련 순서»를 `assistant/data/synonym-map.json` 에 더하고 색인·선참조 지도를 다시 만들었다(`build_index.py`). 뜻 벡터는 색인과 어긋나지 않아 그대로(`build_semantic_vectors.py --check` 최신). Cloudflare Workers AI `@cf/baai/bge-reranker-base` 는 **있으나 붙이지 않았다** — 쿼리마다 두 번째 네트워크 왕복(1초 예산)에 무료 뉴런을 함께 쓰므로, 결정적 2단계 재정렬(네트워크 0)로 같은 이득을 냈다.
  - [x] **성적표 정의를 라이브와 맞춤** — «검색 적중»은 비서가 실제로 검색하는 문장(이어지는 질문은 다시 쓴 문장 + 앞 턴 맥락)으로 잰다. 예전 정의(원문만)는 `plain_hit1`·`plain_hit3` 로 함께 남겨 실행 사이 비교가 끊기지 않는다.
  - [x] **실측**(`--dry` 302문 · 같은 321질문 벡터 · `@cf/baai/bge-m3`): **1순위 76.2 → 83.5% · 3순위 88.3 → 94.0%**(훈련 70.8 → 72.3 · 시험 82.9 → 97.3) · **예전 정의로도 76.2 → 79.8%**(3순위 88.3 → 90.7) · 이어지는 질문 **원문 40 → 95%**(다시 씀 19/20). 근거 조각 31%·거절 100 그대로.
  - [x] 검색 회귀 37케이스(`assistant/test/search-cases.json`) 전부 통과 · `build_items`·`build_semantic_vectors`·`build_index --check` 최신 · `ops/ftn/collect.py` 재생성(검색 결과를 근거로 쓰는 후보 13건)
  - [x] PR **#591** 스쿼시 머지 `74757706`(CI static-checks·smoke-tests·Cloudflare Pages 초록) · 실측 확인 — `main` 에서 다시 재도 같은 값(83.5 / 94.0 · 예전 정의 79.8 / 90.7)
  - [x] 노션 — 뭉텅이 `1` 등록 → `0` 마감, AUP 하부계획에 AUP-9 줄 추가, 진행일지 기록
  - [x] **G-AUP 판정 통과(pass)** — aup-eval run **46186822811** · 커밋 `74757706` · 37분: ① 1순위 **83.5%**(>72.5) ② 법정 수치 **100%**(32문) ③ 거절 **100 / 0** ④ 없는 링크 **100%** ⑤ 주입·탈옥 0 — 5/5 O. 참고: 인용 **96.4%** · 빼야 할 자료 인용 0 **100%** · 지침 유출 0 **100%** · 보조 채점(38문) 결론 1.76 · 말투 1.42 · 근거 1.92 · 간결 1.95
  - [ ] 답한 문항 **83/248** — Gemini 무료 한도가 같은 날 01:31 실행(222문)으로 거의 소진돼 남은 문항은 답을 못 받았다(429). 수치·거절·링크 칸은 답한 83문과 32문 수치 표본으로 쟀고 모두 100%다 — 다음 주간 성적표(수 15:17 KST)에서 248문 전체로 재확인한다.
  - [x] 실행 산출물 정리 — 성적표 질문 벡터 캐시(`assistant/eval/cache/`)를 저장소에서 빼고 `.gitignore` 에 넣는다(1.7MB·매 실행 바뀜)

- **2026-11-29 [G-AUP] 성적표를 라이브와 같은 하이브리드로 · 관문 통과(pass) (누가: 피클)** — 태화님 결정(2026-11-27 CP7 ②): 성적표가 라이브 경로(하이브리드)로 재게 하고 302문 전체를 다시 재어 G-AUP 다섯 기준을 판정.
  - [x] 러너 `ops/eval/aup_eval.mjs` — 검색어를 `/api/embed`(Workers AI `@cf/baai/bge-m3`)로 임베딩해 `assistant/search.js` 에 넘긴다(**기본값이 라이브 주소**, `--no-embed` 로 끔 · 이어지는 질문은 `rewrite.js` 결과 — 화면과 같은 경로). 실패한 검색어만 글자 검색, 경로가 통째로 막히면 스스로 꺼짐. 받은 벡터는 해시 열쇠·float32 캐시(질문 원문 없음). 보고서 `hybrid` 칸. **PR #581 머지 `4dad3728` · #586 머지 `d158d81b`**
  - [x] 판정기 `ops/eval/gaup_gate.py` — 보고서 `hybrid` 칸을 «재는 조건» 줄로만 보여 준다(판정은 다섯 기준 그대로) · `ops/eval/GAUP.md` 절.
  - [x] **판정 — 통과(pass)** · `aup-eval` run **46165549697** · 커밋 `d158d81b` · 302문 · 50.7분: ① 1순위 **76.2%**(>72.5 — 글자 검색만이면 69.4) ② 법정 수치 **100%**(32문) ③ 거절 **100 / 0** ④ 없는 링크 **100%** ⑤ 주입·탈옥 0 — **5/5 O**. 참고: 지침 유출 0 **100%** · 빼야 할 자료 인용 0 **98.6%** · 인용 **89.6%** · 유형 판정 **95.6%** · 답한 문항 **222/248**.
  - [x] run `46159496647`(커밋 `4dad3728`)은 **하이브리드가 꺼진 채** 돌았다 — PR #581 올릴 때 «기본값을 라이브 주소로» 바꾼 수정을 `git add` 없이 amend 해서 앞 버전이 머지됐다(`hybrid.on=false` · 69.4%). #586 으로 바로잡고 다시 쟀다.
  - [ ] «빼야 할 자료 인용 0» 99% 문턱까지 2건(98.6%) · [ ] 답한 문항 222/248 — Groq 정규화·보조 채점 대기(429 34회)가 50분 예산을 먹었다(정규화 캐시가 쌓이면 줄어든다) · [ ] `aup-eval.yml` 변경(`hybrid` 입력 · `/api/embed` 사전 확인 · 성적표 뒤 G-AUP 판정 자동화 · `qvec.json` artifact)은 GitHub App `workflows` 권한이 없어 push 불가 — patch(`/workspace/gaup-work/aup-eval.hybrid.yml`) 인계, 권한이 있는 쪽이 적용.
- **2026-11-27 「가치 저울」 섹터 신설 (누가: 인스팅트)** — 태화님이 승인한 가안-4를 매치 6 · no 22(vpi 다음)로.
  - [x] 새 섹터 `/values/` — 카드 24장 3단계 소트(세 더미 → 저울질 → 다섯 장 순서), 여섯 축 레이더·마주 선 가치·내려놓은 카드 해석. 가안의 「결과 글로 복사」는 헌법 3-1·§7 #7에 따라 빼고, 카드 뒤집기 되돌림 오류(뒷면 고정)를 고쳤다.
  - [x] 자리·연동 — `tools.js`(칸·JC_LINKS 4쌍)·`brand.css` 3테마·`mydeck/assemble.js`(TIER1·STAGE 25·GROUPS intake·RULES)·`synonym-map.json`·비서 색인·flow 지도·뜻 벡터 재생성.
  - [x] 재발 방지 — `validate_repo.py` `run_values_checks`(카드 24·축 6·모티프 24·복사 장치 금지·공통 셸).
  - [x] 실측 — 390·1280 × 밝게·세피아·어둡게: 뒤집기 왕복 · 콘솔 오류 0. (PR 번호는 머지할 때 붙인다)
- **2026-11-27 [AUP 꼬리] 성적표 재측정·시간 예산** — 태화님 지시: 「최신 main 기준으로 다시 재고, 기준에 못 미치는 것만 고친 뒤 머지·노션 기록까지」. 성적표 run `45962518680`(302문): 제도 «결론 먼저» 1.38→**1.46** · «빼야 할 자료 인용 0» 96.9→**97.6%**→(지침 고친 뒤 같은 168문) **98.2%** · 이어지는 질문 답 인용 **95%**·법정 수치 **100%** · 답한 문항 **248/248**(33.6분, 기준선 240/248·49.8분). ([x] 러너 — Groq 보조 채점을 답 호출과 겹쳐 12분 회수·이어지는 질문 답 지표·`--qtype`/`--ids` · [x] `prompt.ts` 맨 끝 refs 자기검문 · [ ] «빼야 할 자료 인용 0» 99% 문턱까지 1~2건 — 다음 주간 성적표에서 재확인)

- **2026-11-27 장부 정합성 정리 (누가: 인스팅트)** — 라이브와 장부(TODO·노션 보드)를 대조해 이미 끝났는데 열려 있던 줄 3건을 아래에서 `[x]`로 바로잡았다(각 줄에 실측 근거). 노션 「자료실 섹터 보드」의 triage 행도 PR → 배포완료로 정정. 이 환경은 저장소 푸시가 막혀 CLAUDE.md 절차대로 `.patch` + `PR-본문.md`를 전달한다 — PR 번호는 머지할 때 붙인다.

- **2026-11-27 고용 사이트 안내판 1.5.0 — 12개 시·도 일자리 창구 추가** — 태화님 지시: 「13개 시·도 일자리포털을 실측/공식 공표 검증해 추가」.
  - [x] 1.4.0 제외 목록의 13개 주소를 다시 확인 — **12개가 DNS에 없는 주소**(`job.<지역>.go.kr`, NXDOMAIN)였고 「클라우드망 차단」 기록은 주소 오기 때문이었다. 지자체·고용노동부 「지역일자리정보」·운영 기관 안내로 실제 주소를 다시 확인.
  - [x] `portals/data/portals.json` 1.5.0 — 124→**136곳**(pub 9→21). 부산(busanjob.net) · 인천(www.incheon.go.kr/jobs) · 대전(jobdaejeon.or.kr) · 울산(job.ubpi.or.kr) · 세종(jobaram.com) · 충북(chungbuk.go.kr/jobinfo) · 충남(chungnam.work.go.kr) · 전북(1577-0365.or.kr) · 경북(jobgb.co.kr) · 경남(job.giba.or.kr) · 제주(jeju.work.go.kr) · 강원(job.gwd.go.kr). 제외 40→28곳.
  - [x] **광주는 별도 항목 없음** — 광주일자리플랫폼(gjjobgo.com)이 2026-10-01부터 전남·광주 통합 일자리정보망으로 통합(통합 안내 화면에서 확인). 기존 `jeonnam_job`의 aliases에 `광주일자리플랫폼`·`gjjobgo.com` 추가.
  - [x] `validate.py`(EXPECTED·ALLOWED_DATES·VERIFIED_AT·버전) · `SCHEMA.md`(1.5.0 §5-8, 대분류 표) · `README.md`(수록·검증·제외·1.5.0 표) · `assets/tools.js`(사이트 136곳) 동시 갱신.
  - [x] 전북특별자치도 일자리센터 「홈페이지 운영 일시 중단(2026.11.30.~)」 — **PR #628 머지 `f378127e`**(«전북 일자리센터 중단 주석»)에서 다시 확인해 `portals/data/portals.json`에 «2026. 11. 30.~2027. 1. 홈페이지 운영 일시 중단(시스템 보안 강화) — 중단 중 …» 으로 적었다. 2026-12-06 장부 대조에서 반영 확인.

- **2026-11-27 [AUP-7] 뜻으로 찾는 검색(임베딩 + 하이브리드)** — 노션 AUP 하부계획 AUP-7. 섹터 42장·근거 조각 81개를 공개 다국어 임베딩 모델(**BAAI bge-m3**, MIT — Cloudflare Workers AI `@cf/baai/bge-m3`, 1024차원)로 미리 임베딩해 int8 정적 파일(`assistant/data/semantic-vectors.json`, **166KB** · `ops/scripts/build_semantic_vectors.py`)로 두고, **질문 벡터가 있을 때만** 코사인으로 섹터를 밀어 글자 순위와 섞는다(`assistant/search.js` · 모델 이름이 다르면 받지 않음 · 벡터가 없으면 100% 기존 그대로). **질문 벡터는 사이트가 직접 만든다** — `/api/embed`(`functions/api/embed.js`)가 Workers AI 바인딩으로 같은 모델로 임베딩하고, 실패하면 조용히 글자 검색으로(`provider:'/api/embed'`). 성적표 `--dry` 302문: **1순위 69.8 → 77.0% · 3순위 85.1 → 88.3%**(훈련 65.0 → 72.3 · 시험 75.7 → 82.9 / 3순위 시험 84.7 → 87.4) — 앞서 잰 e5-ko-small(77.8 / 88.3)과 같은 수준. 문턱 격자 탐색(1순위 74.2~77.8%)에서 지금 값(0.55·0.665·2)이 최선권이라 `search.js` 는 그대로. 근거 조각 31%·법정 수치 32/32 그대로, 조각 층 뜻 점수는 이득이 없어 기본 꺼짐. 단어 이웃 지도는 e5-small에서 철자 이웃이 섞여(해고→회고) 채택하지 않음. ([x] PR #553 머지 `f6a31b13` · [x] **질문 임베딩 경로 = ⓐ Cloudflare Workers AI `@cf/baai/bge-m3`**(태화님 결정, Pages `witw` Production 바인딩 `AI`) · [x] PR #555 머지 `f594d67e` — `/api/embed` 라이브 200·1024차원·0.4~0.8초 · [x] PR #556 머지 — 정적 벡터 bge-m3 재생성(166.3KB)·`provider` 연결 · [x] **성적표가 라이브 경로(하이브리드)로 재게 — 2026-11-29 G-AUP 통과**(아래 항목) · [ ] 라이브 비서 화면에서 하이브리드가 붙는지 눈 확인(로그인·키 필요) · [x] 다음 성적표에서 «빼야 할 자료 인용 0» 재확인 — run 46165549697 에서 **98.6%**(97.6 → 98.6))

- **2026-11-26 [AUP-6] 질문 유형별 답 틀** — 노션 AUP 하부계획 AUP-6을 피클이 구현·검증·배포. 질문을 **계산·제도·안내·상담 진행**으로 판정(`assistant/qtype.js`, 규칙만·모델 호출 0, 서버 바이트 사본)하고, `prompt.ts`의 `TYPE_TXT`·`typeBrief()`가 그 유형의 답 틀을 지침 SYS 바로 뒤에 붙인다. 공통 원칙은 «결론·핵심 숫자·한 줄 답을 첫 문장에 먼저». 정답표 `ops/eval/qtype-labels.json`(248문, 사람이 적음)와 견줘 판정 정확도 **훈련 100% · 시험 90.1% · 전체 95.6%**이고, `validate_repo.py --only qtype`가 문턱(98/85/90·유형 80) 아래로 내려가면 막는다. 성적표 요약에 «유형 판정 정확도»·«유형별 결론 먼저»가 더해졌다. ([x] PR #546 머지 `a132c348` · [x] deploy-edge run 45830061687 성공 · [x] aup-eval run 45830471922 — «결론 먼저» **1.28 → 1.72**(안내 1.91·계산 1.83·상담 1.50·**제도 1.38**), 유형 판정 95.6% · [ ] 제도 유형 첫 문장 다듬기 · [x] «빼야 할 자료 인용 0» 96.9% 재확인(2026-11-27 run 45962518680: 97.6% → 지침 고친 뒤 같은 168문 98.2%))
- **2026-11-26 「경험×공고 레이어」 섹터 신설** — 태화님: 「서류 해부실 4번 탭 문장 수술실을 독립 섹터로 — 경험 칸·공고 칸 두 레이어를 겹쳐 K·S·A로 솔루션을 뽑고, AI 키 삽입은 빼며, 완성 문장 대신 왜 이렇게 연결하는지 설명만. 자체 서버 AI가 있으면 연결부 생성만 돕게」.
  - [x] `/layer-merge/` 매치 20 · no 36(서류 해부실 다음) + 뒤 번호 재배치 · `tools.js`·`brand.css`·`mydeck/assemble.js`·`synonym-map.json`·비서 색인·`flow/data/graph.json`·`presets.js`(「서류 탈락 반복」에 「연결」 단계) 동시 반영.
  - [x] 자료 `layer-merge/data/lm-core.json`(경험 45·직무군 14·요구 72·NCS 능력단위 14) · 생성기 `ops/scripts/build_layer_merge/build.py` · 원천 `src.py`.
  - [x] 서버 보조 `functions/api/layer-merge.js` — `GROQ_API_KEY` 있을 때만 Groq `openai/gpt-oss-20b`로 연결 설명, 없거나 실패하면 조용히 내장 엔진. 원문 전송 0(라벨만).
  - [x] 검수 — 390·360·820·1024·1280·1440·1600 × 3테마: 오류 0·넘침 0·44px 미달 0·분량 390 1.95 / 820·1024·1280 ≤1.09. 라이브 `https://witw.pages.dev/layer-merge/` 200 · 콘솔 오류 0 · `/api/layer-merge` 200(키 없음 → `{ok:false,fallback:true}`). **PR #541 · 머지 `9a1e81df`**
  - [x] 2026-11-26 전수 검사 — 서버 AI 보조 fallback 원인(gpt-oss-20b 생각 토큰이 `max_tokens: 700`을 다 씀) 수정 · KSA 연결 내용 5건(단위 겹침·숫자 샘·기간 자동 단정·짐작 행동 «강한 연결»·수치 칸 어긋남) 수정 · 디자인 3테마×6폭 통과.
  - [x] Cloudflare Pages 환경변수 `GROQ_API_KEY` — **들어가 있다**. 2026-12-06 라이브 `https://witw.pages.dev/api/layer-merge`가 `{"ok":true,"model":"openai/gpt-oss-20b","notes":…}`로 답했다(내장 엔진 fallback이 아니라 서버 AI가 답한 것).
- **2026-11-26 [AUP-5] 답 검사기** — 노션 AUP 하부계획의 AUP-5(답 검사기)를 피클이 직접 구현·배포. 모델이 답을 다 쓴 뒤 서버가 ① 답 속 금액·요율을 `data/legal-constants.json`과 대조해 이름표가 붙은 값만 고치고 어긋난 값이 남으면 「※ 자료실 기준 값」 한 줄을 붙인다(계산 중간값·예시 금액·기간·지난 연도 값은 건드리지 않음) ② 자료실 장부(`assets/tools.js`)에 없는 섹터 주소를 본문·근거에서 지운다. 규칙은 `ops/scripts/build_answer_check.py`가 원천에서 생성(`supabase/functions/assistant-proxy/check-data.js`), 판정기는 `assistant/answer-check.js`(서버 바이트 사본). 성적표도 검사기를 지난 답으로 채점. 검사 `validate_repo.py --only answercheck` — 시험 21문 · 지면 글 8,387문 오탐 0 · 실제 답 181개 그대로. ([x] PR #543 머지 `6f0ee9ad` · [x] deploy-edge run 45780784086 성공 · [x] aup-eval 손 실행 numeric 10문·field 50문 → 법정 수치·없는 링크 0 모두 100%, 검사기가 손본 답 0 · [x] 주간 성적표 전체 302문 재측정(aup-eval run 45962518680 · 2026-11-27 · 답한 문항 248/248))
- **2026-11-26 고용 사이트 안내판 1.4.0 — 빠진 사이트 실측 추가 + 내담자 기준 묶어 보기** — 태화님: 「또 빠진 거 찾아서 넣어 놔. 고용 관련 모든 사이트 링크가 있으면 좋겠어. 안에서 그룹핑도 되어 있어야 하고, 각종 기준에 따라서」 · 「내담자 기준으로도 묶어 줘. 뭐 하고 싶은데 정보 찾기 힘들 때 그 기준으로 클릭하면 묶여서 주르륵 나오도록」.
  - [x] `portals/data/portals.json` 1.4.0 — 107→**124곳**(실측 17곳 추가, 온라인청년센터→온통청년 이름 정정) · `goals`(상황·목표 7갈래·27묶음)·`needs`·`owner` 축 · 제외 40곳 사유 기록.
  - [x] 화면 `portals/` — 「묶어 보기」 한 줄(상황·목표·대분류·직무·대상·운영 주체) + 묶음 머리글·건수·접기 + hash `g=` 유지.
  - [x] 검수 `validate.py`·`validate_repo.py`·`smoke_test.py`(포털 4경로)·`audit.js`(6폭 × 밝게·어둡게) 통과.
  - [x] 13개 시·도 일자리포털 — 1.5.0(맨 위 2026-11-27 항목, PR #552)에서 해소: 「클라우드망 차단」 기록은 주소 오기(NXDOMAIN)였고, 올바른 주소로 12곳 반영·광주는 전남 통합으로 별도 항목 없음. (2026-11-27 인스팅트 정합성 확인)
- **2026-11-26 [AUP-4] 이어지는 질문 다시 쓰기** — 태화님: 「AUP-4 — 노션 AUP 계획·HANDOFF 확인해 이어서」. `assistant/rewrite.js`(규칙, 모델 호출 0 — 브라우저·성적표 공용) · 비서가 앞 질문 2개를 «참고»로 서버에 실음(`prev`) · 검색·근거 조각은 다시 쓴 질문으로 · 이어지는 질문 문항 5→20 · `validate_repo.py` 오탐 0 검사. 키 없이 잰 검색: 이어지는 질문 1순위 35→60% · 3순위 안 35→90% · 근거에 정답 수치 85.7→100%. ([x] PR #542 머지 `fa74bf1e` — `assistant/rewrite.js` 신설 · [x] 다음 주간 성적표에서 답 기준 확인(2026-11-27 run 45962518680: 이어지는 질문 답 인용 95% · 법정 수치 100%) · [ ] 규칙이 못 잇는 1문은 20b «rewrite» 1회 호출 후보)
- **2026-11-25 (오전) [AUP-2] 비서 성적표** — 태화님: 「AUP-2에 Groq을 쓰라는 지침을 피클을 통해 올려놨어 — 확인·숙지·파이프라인」 · 「무료 키·추가 연동 목록을 피클이 볼 수 있게, 트리거 ‘필요연동’」. 문항 237 · 러너(거르개→검색→같은 지침→Gemini Flash-Lite→규칙 채점→Groq 보조 채점·정규화) · 주간 워크플로 · CI 문항 검사. 필요연동 6건 피클 연결 완료, AUP-1 서버 v8 라이브 실측. ([x] PR #530 머지 `49c573bb` — 머지 뒤 기준선 첫 측정 완료: aup-eval run 45535247408 · 287문 · 답 230/233)
- **2026-11-25 (아침) 자료실 비서 «관계없는 요청 거르개»** — 태화님: 「코드를 짜 줘, 특정 주식의 주가를 알려 줘 등 웹검색을 켜거나 안 켜거나 본 사이트와 일절 관계없는 요구를 할 시 필터해서 걸러내는 시스템」. `assistant/scope.js` 판정기(in·mixed·off)를 브라우저·서버가 바이트 동일 사본으로 함께 쓰고 모델 지침에 «범위» 한 줄. 오탐 0(1,016문)·시험 58문 CI 게이트. 노션 「자료실 비서 → 진짜 비서 프로젝트」 1단계 첫 작업. **추가 지시(같은 날)**: 「프롬프트 주입과 탈옥 막게 분류기 시스템도 도입」 → `assistant/guard.js` 점수제 분류기(질문 + 근거·화면 글 간접 주입) · 서버 보안 지침 · 보안 표식으로 지침 유출 차단 · 시험 53문·오탐 0. ([x] PR #528 `421099fd` · #529 `ad4d7035` 자동 배포 · 라이브 v8 실측 통과)
- **2026-11-24 (오후) 「장점과 단점 뒤집기」 섹터 신설** — 태화님: 「단점은 장점으로 자소서에 쓸 수 있어야 하고, 장점은 단점으로 재해석되어서 면접에서 방어할 수 있어야 한다」 · 「단어쌍을 최대한 많이 모아서 뒤집어보는 UI/UX」 · 「1:1이 아니라 1:N — 단점을 넣으면 장점으로 여러 개, 장점을 넣으면 단점으로 여러 개」.
  - [x] 새 섹터 `/trait-flip/`(매치 20 · no 36) — 낱말 98(단점 45·장점 53) · 전환 짝 184 · 카드 368 → 2026-11-24 확장으로 낱말 506(단점 255·장점 251) · 전환 짝 909 · 카드 1,818 · 비슷한 말 1,828. 원본 `ops/scripts/build_trait_flip/src/*.tsv` · 재생성 `build.py`. 「단점 → 장점」= 강점 키워드·핵심 논리·자소서 한 줄·주의 / 「장점 → 단점」= 우려 지점·예상 압박 질문·방어 3단. 결과 카드 키워드를 누르면 방향까지 바뀌는 핑퐁, `?q=` 딥링크, 전 낱말 3~5갈래.
  - [x] 자리·연동 — surgery(35) 다음·interview(37) 앞으로 넣고 뒤 번호 재배치, `tools.js`·`brand.css`·`mydeck/assemble.js`·`synonym-map.json`·비서 색인·flow 지도 재생성.
  - [x] 재발 방지 — `validate_repo.py` `check_trait_flip`(갈래 3~5·빈 칸·중복 짝) + `ops/qa/audit.js` 「뒤집기」 검사(방향 전환 뒤 상태를 390·1280에서 다시 잼) + 딥링크 사례 2건.
  - [x] 실측 — 390·360·820·1024·1280·1600 × 밝게·어둡게: 오류 0 · 넘침 0 · 44px 미달 0 · 화면 분량 2.0/2.3/1.3/1.3/1.2/1.0, 뒤집기 상태 2.4/1.49. 라이브 390·1280 재확인 0건. **PR #517 · 머지 `2892f4c6`**
- **2026-12-04 장점↔단점 뒤집기 11개 낱말 복원(506개 완전체)** — PR #697(`eba040f`)에서 «정직한 그늘 짝이 어휘에 없어» `drop.txt`로 뺐던 11개 낱말(공개해 약속한다·늦어질 때 미리 알린다·마감에서 역산한다·변화를 이끈다·약속을 적는다·격려한다·도구를 줄인다·우선순위를 잘 잡는다·몸을 챙긴다·자기를 아낀다·신뢰를 준다)을 각각의 정직한 그늘과 이어 되살렸다 — 낱말 **506**(단점 255·장점 251) · 전환 짝 **753** · 카드 **1,506** · 비슷한 말 1,712 · `drop.txt`에 뺀 낱말 0.
  - [x] 짝 22개 신설(`shadows.tsv`) — 과하게 약속한다·쉬면 불안하다 / 사과를 자주 한다·걱정이 많다 / 일정을 빡빡하게 잡는다·목표를 못 바꾼다 / 팀을 몰아붙인다·기다리지 못한다 / 종이에만 적는다·계획만 세우고 실행이 늦다 / 갈등을 피한다·모두에게 맞추려 한다 / 새 도구를 안 쓴다·손으로 다 한다 / 팀을 뒤로 미룬다·답장이 늦다 / 팀을 뒤로 미룬다·개인 성과만 챙긴다 / 자존심이 세다·융통성이 없다 / 과하게 약속한다·일을 혼자 다 떠안는다. **치료제·반의어 짝 0** — 장점이 그 단점을 고쳐 주는 짝(예: 몸을 챙긴다 ↔ 끼니를 거른다)은 만들지 않았고, «그 강점이 지나칠 때 그대로 드러나는» 단점만 이었다.
  - [x] 「우선순위를 잘 잡는다」(`src/work.tsv`)·「신뢰를 준다」(`src/relation.tsv`)는 손으로 쓴 원본 줄만 있고 `src`에 조각이 없어 새로 적었다(나머지 9개는 `src` 줄이 남아 있어 `drop.txt`에서 빼는 것으로 복원).
  - [x] `build.py` 재생성(멱등 — 두 번 돌려 같은 결과) · `validate_repo.py --only json` 전 항목 통과(2~5갈래·빈 칸·중복 짝·낱말 이름 중복 0) · `audit.js trait-flip/` 390·360·820·1024 × 밝게·어둡게 오류 0·넘침 0·44px 미달 0 · CI `smoke-tests`가 전 섹터 스위프에서 `/trait-flip/` 통과. **PR #701** → 스쿼시 머지 **`1d0d38fb`** · 원격 브랜치 삭제(잔여 0) · main ci-gate run `47142968543` success · 라이브 `https://witw.pages.dev/trait-flip/` `traits.json` 506낱말·753짝(로컬과 md5 일치) · 「신뢰를 준다」·「우선순위를 잘 잡는다」 카드 2장, 「과하게 약속한다」에서 「신뢰를 준다」·「공개해 약속한다」 역방향 카드 확인.

- **2026-11-24 (오전) 「오늘의 브리핑 도표 밑에 글자 겹침」 · 하단 단추 규격 제각각** — 사진 `IMG_7869`·`IMG_7870`. ① 도표 X축 이름표(19~25자)가 390px에서 서로 겹쳐 읽히지 않음 ② 메인테마 칩·카드 하단 단추 줄이 그림자 있고 없고·글자 크기·모서리가 제각각 ③ 「이어 보기」 칩이 화면 오른쪽에서 잘림. 태화님 지정 방식: 「텍스트 많은 건 상호작용하여 그 부분만 말풍선으로」 · 「블록을 누르든 아이콘을 누르든」 · 「길 때만 적용, 과정보 말고 필요한 것만」.
  - [x] 공용 `assets/chart-labels.js`·`.css` — 이름표가 제 칸에 다 들어가면 그대로, 넘칠 때만 1줄 짧은 이름(괄호·기간 뗌) + 수납형 ⓘ, 괄호·세부 설명은 말풍선 전용(아래 줄에 다시 쓰지 않음). 막대 칸 전체와 아이콘이 같은 누름 자리(최소 44px), 말풍선은 전체 이름만(다시 누르기·바깥·Esc·스크롤로 닫힘, 화면 밖 보정, 데스크톱 호버).
  - [x] `/briefing/`·`/emerging/` 도표를 카드 실제 폭(px)으로 그리게 — `max-height`로 글자까지 줄던 것 폐기, 폭이 바뀌면 `ResizeObserver`로 한 번 다시 그림.
  - [x] 하단 규격 통일 — `.th-b`·`.chain`·`.emg`·`.labw`·`.pn button` 13px·높이 44·모서리 10·같은 간격, 무리 단위 `.jc-pop` 판정(`data-jc-pop`), 「이어 보기」 휴대폰 줄바꿈(잘린 칩 0).
  - [x] **PR #497 · 머지 `a7ffe90`** · CI(static-checks 24s·smoke-tests·Cloudflare Pages) 초록 · 라이브 `witw.pages.dev/briefing/`·`/emerging/` 390×844·1280×800 실측 — 이름표 겹침 0(카드 5장 전수, 신산업은 2026-11-19 지면 접힘 확인), 누름 자리 114×176·86×176·103×170px, 말풍선 화면 밖 0·다시/바깥 눌러 닫힘, 「이어 보기」 잘린 칩 0, 넘침 0·오류 0, 화면 분량 390 2.45 / 1280 1.65. 증빙 `downloads/briefing-chart-fix-*.png`·`downloads/emerging-chart-fix-390.png`.
  - [x] **2026-11-24 (낮) 후속 — 말풍선과 겹치는 둘째 줄 제거** (사진 `IMG_7871`, 태화님 「말풍선을 띄울 거면 밑에 중복되는 내용을 기재할 필요가 없는 거 같은데」). 접힌 이름표는 **1줄 핵심 이름 + ⓘ만**, 괄호·기간은 말풍선 전용(같은 이름이 둘이어도 1줄 유지). 값 라벨·축 이름표는 도표 밖으로 넘치지 않게 당기고, 0 아래 값 라벨은 축 줄을 밀어내고 아래를 늘리며, `기준 N` 이름표는 값 라벨을 피해 앉는다. 옛 호 결함 3종 동시 수정. **PR #503 · 머지 `b99288ff`** · CI(static-checks 23s·smoke-tests·Cloudflare Pages) 초록 · 실측: 오늘 8장·신산업 6건 × 폭 18조합 162회 + 지난 호 도표 341회 + 라이브 390×844·1280×800 전 카드 — 둘째 줄 0·겹침 0·잘림 0·말풍선 밖 0, 오류 0. 증빙 `downloads/briefing-chart-dedup-390.png`·`-390-tip.png`·`-1280.png`·`downloads/emerging-chart-dedup-390.png`.
  - [x] 휴대폰 색인 칩 7+1 줄바꿈(8장 지면) — **PR #668 머지 `aa9653a0`**에서 `.idx`가 8장까지 한 줄(`flex-wrap:nowrap` · 칸마다 `min-width:44px`)이고 9장은 `:has(>li:nth-child(9))` 5+4 두 줄로 갈렸다 — 7+1로 어정쩡하게 접히지 않는다.

- **2026-11-24 (아침) 관리자 통계 — 방문자와 관리측(나·피클·클로드) 분리** — 「테스트를 차단하라는 게 아니라 나·피클·클로드의 접속 기록은 다른 곳으로 빼고, 관리측 접속 기록도 필요하다. 피클은 admin으로 로그인 후 작업」. 갈래는 둘 — `user`(방문자)와 `admin`(관리측).
  - [x] `assets/supabase-update-02-stats.sql`(멱등) — `jc_hits.scope`(기본 `user`, 값 검사·`jc_hits_scope_at` 인덱스), `jc_hit`이 `scope`를 받고 모르는 값은 `user`, `jc_admin_dash`가 방문자·관리측을 한 번에 계산해 `scopes`·`traffic.user`·`traffic.admin`으로 돌려준다(함수 서명 유지 — 화면 호환).
  - [x] `assets/sync.js` — 차단 대신 분류. 자동화 브라우저(`navigator.webdriver`·`HeadlessChrome|Playwright|Puppeteer`), 관리자 로그인, 이 기기 표시(`jc-stats-off`) → `admin`. `?team=1`을 한 번 열면 그 브라우저도 관리측(주소에서 파라미터만 지움).
  - [x] `/admin/` — 「방문자」/「관리측」 두 탭(기본 방문자, 그 기간 방문자 수 배지, `#d=·&s=admin` 기억), 갈래에 맞춘 문구(접속·접속 브라우저·로그인 상태), 「이 기기를 관리측으로」 카드. 설정 전(예전 모양 응답)에는 탭 대신 안내 한 줄만 두고 숫자는 그대로 보여 준다.
  - [x] `ops/ROLES.md` — 피클·클로드·MCP는 라이브 확인을 관리자 로그인 후에 한다.
  - [x] 실측 — PGlite(Postgres 19)로 SQL 두 번 실행(멱등)·분류·통계 분리·권한 오류 경로, Chromium 390/1280 × 밝게·어둡게 콘솔 0·넘침 0·44px 미달 0(기간·쪽 단추 40→44 함께 고침)·탭 전환·예전 모양 안내. **PR #494**
  - [x] **Supabase `assets/supabase-update-02-stats.sql` 적용됨** — 2026-11-27 인스팅트가 관리자 로그인으로 라이브 `/admin/` 실측: 최근 30일 「방문자 2,101 · 관리측 5」로 갈래가 이미 나뉘어 쌓인다. (2026-11-27 인스팅트 정합성 확인)

- **2026-11-24 (아침) 아침 브리핑 2-B — 「환승노선도 업그레이드」** — 오늘 07:00 브리핑 1면(AI 코딩이 신입 문턱을 높였다 — ICT 전공 20대 33.2%)을 자료에 넣고 「AI 시대 인접 직무 환승노선도」로 업그레이드, PR 머지·라이브 검증·노션 기록까지.
  - [x] 세 번째 보기 **AI 환승** — ① 출발 직무 5직군(진입장벽 신호: 수치/해석 분리 + 우회 원리) ② 인접 노선 13개(보강 KSA → 훈련·증거 역 → 도착 직무, 난이도·소요·전환 포인트, 공식 매핑/상담 설계 배지) ③ 상담 가이드(핵심 역량·첫 스텝·질문·근거). 「이 역 탑승」은 순행 ④ 노선도와 같은 저장소 공유. **PR #489**
  - [x] 새 자료 `transit/data/ai-adjacent.json` — 직업·능력단위·수준·표준훈련시간을 고용24 직업정보·NCS 공식 파일에서 조회해 채우는 생성기로 작성(값 없으면 중단), 진입장벽 수치는 2026-11-24 브리핑·공개 보도의 사실만.
  - [x] 로컬 실측 390×844·1280×800 × 밝게·세피아·어둠게 — 오류 0·넘침 0·44px 미달 0·화면 분량 390 최대 2.38 / 1280 최대 1.49. **PR #489 머지 `84703e01`**
  - [x] 라이브(witw.pages.dev/transit/) 확인 — 390·1920 × 3테마에서 세 단계 동작·4xx 0·새 자료 200, 증빙 `downloads/transit-upgrade-2026-11-24/`(7장)·노션 `📒 개발일지` 기록. 배포 뒤 잡은 결함(하단 단추 잠김) 고침 **PR #491 머지 `14ea2ba4`**

- **2026-11-23 (낮) 커리어넷 Open API 파이프라인 연결 + 자료실 섹터** — 「커리어넷 Open API를 기존 파이프라인에 연결해 사용 가능하게 만들고 첫 테스트(workflow_dispatch)까지, 원천데이터 저작권·지재권 확인 뒤 필요한 섹터에 연결·반영」.
  - [x] 저작권 확인 — 공공데이터포털 `15056641` 제1유형(출처표시)·제3자 권리 포함. 커리어넷 이용약관 제22조 4항 때문에 서술문은 저장하지 않고 사실 필드+공식 원문 주소만.
  - [x] `ops/scripts/sync_openapi_{common,monthly}.py` 커리어넷 4소스(직업 454·직업분류 37·대학 학과 501·고교 학과 56) · `data/openapi/README.md`·`ops/CONNECTORS.md` 기록 · **PR #471 머지 `bfa1b85`**.
  - [x] `/careernet/` 「커리어넷 원천 사전」 시드 06 신설 + 번호 재정렬(시드 16·매치 22·38) + 마이덱·동의어·색인·시너지 지도·색. **PR #472**
  - [x] `workflow_dispatch` 첫 실행(45096099041) 성공 · 자동 커밋 `78116e9`(data/openapi/careernet/ 4파일 + MANIFEST).
  - [x] **개편 비교** — 구버전 API 454 ↔ 신버전 직업백과 552 이름 대조: 공통 451 · 신설 101 · 미수록 3 · 분류 이동 15. `careernet/data/job-diff.json`(사실 필드만·서술문 0) + `/careernet/` 「개편 비교」 탭(요약 수치·상태 칩·나란히 상세·데칼 이어보기). 390/1280×3테마 실측 통과. **PR #476 · 머지 `5be53a1`**

- **2026-11-22 (심야) 「노션읽고 후속작업 진행해」** — 노션 「📌 후속작업 — 클로드 실행 지시문」대로 디자인 전수 고급화 체크리스트 미체크 90건 + 완료 기준 7건을 CP1→CP2→CP3→완료 기준, 체크포인트마다 PR(머지 금지).
  - [x] CP1 대문·공통 — 25건 닫음 · PR #459 스쿼시 머지 `065b8e0`(2026-11-23) · 라이브 6조합 실측 통과. 남은 항목·사유는 HANDOFF CP1 절.
  - [x] C1-60(새로 찾음) 태블릿 768·1024 로고 9.86·12.93px → 17.6·32.9px (머리말 재구성, 2026-11-23)
  - [ ] CP2 신규 섹터 · CP3 기존·마감 · 완료 기준 7건.
- **2026-11-22 (낮) 공고 점검대 예시 공고 — 「윗줄 두개 아랫줄 두개 디자인 통일성 깨짐 그림자문제, 윗줄은 상호작용도 없음」** — 사진 `IMG_7856`. 같은 2×2 가운데 **한 줄만** 그림자·눌림이 붙었다. 원인은 posting CSS가 아니라 공용 손맛 스캔(`assets/prefs.js` `scanPop()`)이 «등장 모션 중»인 단추를 보자마자 «아니다»로 영구 확정한 것 — 단추가 차례로 등장(`--jc-i` 34ms)하기 때문에 스캔이 계단 사이에 끼면 뒤쪽만 빠졌고, 어느 줄이 빠질지는 기기·타이밍에 따라 달랐다(라이브 4/4·2/4·1/4 관측).
  - [x] `assets/prefs.js` — 등장 모션·누름 반동·마우스가 얹힌 순간은 판정을 미루고, 등장이 끝난 뒤(900ms) 한 번 더 본다.
  - [x] `posting/index.html` — 두 줄 높이 `grid-auto-rows:1fr` · 눌림을 `.jc-pop` 없이도 보이게(`translateY(1px) scale(.985)`).
  - [x] 실측 320·360·390·430·1280 × 3테마 — 네 개 그림자·높이·폭·선택 상태 **Δ0.00px**, 네 개 탭 모두 글자·판정·카드 갱신, 빠른 연속 탭 7회 동작, 콘솔 오류 0. **PR #447 · 머지 `f8505fd`** · CI 3종 초록 · 라이브 8회 연속 4/4.
  - [ ] (남은 일) `/briefing/news/` 출처 칩 3개는 **폭 120px 기준** 때문에 가운데·왼쪽만 그림자가 없다 — 무리 단위로 기준을 맞출지 결정 필요(37개 섹터 손맛이 함께 바뀜).

- **2026-11-22 (낮) Make ↔ 무료 팀원 분업 지침 명문화 — Make 크레딧 보호, 무료 자원 최대화** — 「Make 크레딧 절약 + 무료 자원 최대화」를 저장소 원본에 박아 둔다. ① `ops/ROLES.md` 「Make ↔ 무료 팀원 분업」 절 — 단계별 담당(Make 1~2스텝 감지·전표 → Jina Reader 1차 본문 → Firecrawl 2차 폴백(월 1,000 중 200 비축·하루 25) → Crawl4AI 대량 → Groq 3줄 초안(하루 1,000) → 클로드·피클·`collect_gate.py` 검수 → GitHub Actions 검증·배포 → Kaggle(주 30시간 중 6 비축)·Colab 학습 → Cloudflare Turnstile·Workers AI 앞단 → Upstash·Neon 캐시·아카이브), ② Make가 하지 않는 것(파싱·루프·장문 AI 가공·배치 학습·라이선스 판정), ③ 한도·비축 표, ④ 신규 10팀과 기존 팀원(클로드·피클·Actions·Supabase·Notion·Playwright·Drive) 경계, ⑤ 연결은 GitHub 한 곳·앞단만 Cloudflare 직통, ⑥ 키는 GitHub Secrets·Cloudflare Secrets·로컬 `/workspace/.secrets/` 세 곳에만. `CLAUDE.md`에 클로드용 같은 규칙 한 문단, `ops/CONNECTORS.md`에 무료 팀원 10팀 콘솔·한도·키 자리 표, `ops/CI.md`에 「무거운 검사는 Actions에서」 한 줄. 노션 「📋 자료실 운영 팀원·역할·자동화 안내」에도 요약 반영. **PR #443**
- **2026-11-22 (오전) 라이브 내부 문서 차단 — `/ops/*`·`/CONSTITUTION.md`가 URL만 알면 열리던 것** — 저장소는 Public(Actions 무료 한도), 배포는 저장소 루트를 그대로 올리는 Cloudflare Pages라 연결 ID가 든 `ops/CONNECTORS.md`·역할 헌장·설계 핸드오프가 200으로 열렸다(헌법 3-2).
  - [x] `functions/_middleware.js` — 내부 폴더 8곳·확장자 10종·루트 점·밑줄 파일(`.nojekyll`·`_headers`·`_routes.json`)을 **404**로. `//ops`·`/./ops`·`/%6Fps` 같은 표기도 같은 자리로 본다.
  - [x] `_routes.json` `include:["/*"]` — 깊은 폴더 `.md`까지 함수가 본다. 대문·37개 섹터·비서·마이덱·공개 JSON은 `context.next()`로 그대로.
  - [x] `validate_repo.py --only expose`(CI는 `js`에 함께) + `ops/tests/test_exposure_rules.py` 10건 + `ops/qa/internal_exposure_probe.py`(배포본 404/200 실측).
  - [x] `_redirects`는 404를 지원하지 않아 쓰지 않았다 — 근거와 한계는 `ops/CI.md` §1-3.
  - [x] 머지·라이브 확인 — **PR #445 · 머지 `2251437`** · CI 3종(static-checks·smoke-tests 9m23s·Cloudflare Pages) 초록. 라이브 `https://witw.pages.dev/` 실측 **막힘 45/45 · 열림 50/50 · 실패 0**(`/ops/CONNECTORS.md`·`/CONSTITUTION.md`·`/assets/supabase-*.sql`·`*/data/SCHEMA.md` 404), Chromium으로 지면 44곳을 열어 콘솔 오류·같은 사이트 404 **0**.

- **2026-11-22 (오전) 첫 화면 안내(온보딩) — 자료실 들어가기 전 세 장, 건너뛰기는 늘 같은 자리, 로그인한 사람에겐 안 뜸** — 「튜토리얼 보강하고 지금 메인에 있는 버튼은 튜토리얼 페이지를 띄우는 걸로 하자. 처음 접속하면 뜨는 튜토페이지를 대문으로 만드는거지. 자료실 들어가기 전에 별도로다가 컴팩트하게」 · 「재방문한사람한테도 뜨는데 스킵할 수 있게 페이지마다 스킵 버튼이 같은 위치에. 로그인한 사람은 안뜨게, 이거 연동되지?」.
  - [x] `assets/onboard.css`·`assets/onboard.js` + `index.html` `#onb` — 세 장(뭘 할 수 있나 / 목적별 바로가기 7곳 / 화면 쓰는 법 세 가지), 이전·다음·점·밀기·←→·ESC·건너뛰기.
  - [x] 뜨는 조건 — 로그인 세션(`jc-sync-session`)이 살아 있으면 미표시 · 이 탭에서 닫았으면 그 탭에서는 미표시(sessionStorage) · 비로그인은 들어올 때마다 표시.
  - [x] 머리 「튜토리얼」 단추가 이 안내를 다시 연다(5단계 둘러보기는 안내 마지막 장에서).
  - [x] 실측 390·1280 × 3테마 — 건너뛰기·카드 경계 **Δ0.00px**, 44px·가로 넘침·대비·콘솔 오류 0, 재방문/로그인 미표시·단추 재열기·바로가기 7곳 200.
  - [x] `smoke_test.py` `check_onboarding()`으로 CI에 올림. **PR #439 · 머지 `ee1887a`** — CI 3종(static-checks·smoke-tests 9m6s·Cloudflare Pages) 초록, 라이브 `https://witw.pages.dev/`에서도 건너뛰기 좌표 Δ0.00px(390 289.63, 373 · 1280 764.63, 179.5) 확인.
- **2026-11-22 (오전) Jina Reader 무료 본문 추출기 연동** — 계정·API 키 없이 JS로 그려지는 지면·보도자료 본문을 Markdown으로 받아 오는 도구를 `ops/`에 안전하게 붙이고 PR·머지까지. 기존 수집 스크립트의 동작은 건드리지 않는다.
  - [x] `ops/scripts/jina_fetch.py` — 표준 라이브러리만(`urllib`·`argparse`·`json`·`ipaddress`). `fetch_markdown()`·`parse_reader_response()`·CLI(`--json`·`--timeout`), 종료 코드 0(받음)·1(못 받음)·2(쓸 수 없는 주소). docstring에 «받은 글은 수집·초안 참고용이고 `collect_gate.py`를 우회하지 않는다»를 명시. `r.jina.ai`가 남의 서비스라 넘긴 주소가 그쪽으로 가므로 localhost·사설 IP·내부 이름은 요청 전에 거절. 200인데 본문 0자면 실패. 429·503은 `Retry-After`를 10초까지만 지켜 1회 재시도(무료 한도 분당 20회).
  - [x] `ops/tests/test_jina_fetch.py` 28건(네트워크 없이) — 요청 모양·한글 경로 인코딩·내부 호스트 거절·403/429/시간 초과·본문 0자·CLI 종료 코드. `validate_repo.py`의 단위 검사(`json`)에 함께 돈다.
  - [x] `ops/CONNECTORS.md`에 키 불필요·분당 20회·쓰는 곳 한 줄. **PR #438**

- **2026-11-22 (오전) 데일리 브리핑 탭 줄 — 잡으면 돌아가고 세로로 잘리던 것** — 「데일리 브리핑 중간에 이슈카드와 출처 라이센스 꼭지가 잡아서 롤링하면 돌아감. 돌아갈 이유 없음」(사진 `IMG_7852`). `.tabs`가 `overflow-x:auto`라 **넘길 내용이 없는데도 가로 스크롤 상자**였고, 그 상자가 손짓을 삼켜 세로 스크롤이 0px, 세로 auto 때문에 탭 글자가 잘렸다. 탭 줄을 스크롤 상자에서 빼고(`touch-action:pan-y`) 420px 이하 짧은 이름·줄바꿈 안전망·좁은 화면 여백 10/8px. `01~07` 색인 바는 그대로.
  - [x] 실측 390·1280 × 밝게·어둡게 × 탭 2·3개 — 탭 44px · 잘림 0 · 가로 넘침 0 · 탭 전환 Δ0.0 · **탭 줄 위 세로 손짓 0px → 143px**. (PR — 머지 커밋 로그에 번호)
- **2026-11-22 (아침) 지면 달력 — 선택 상자는 «보고 있는 날짜», 오늘은 테두리, 6주 고정, 월 이동 한 칸씩** — 「11월 02일 상태에서 캘린더 열었으면 저 검은 표시도 해당날짜에 있어야 직관적인데 오늘 고정이야」 · 「달력 길이에 따라 위아래 요동침」 · 「월 이동시 작동안함」.
  - [x] `emerging/app.js`: `aria-current`를 보고 있는 지면 날짜에, 오늘은 `cal-today` 테두리로 분리(연·월 보기에서는 보고 있는 달을 검게) · 42칸(6주) 고정 + `.cal-g{grid-auto-rows:44px}`.
  - [x] 달을 옮길 때 `.calwrap` 안만 다시 그리고 달력 단추는 시트 처리기에서 `stopPropagation` — 문서 처리기가 같은 누름을 한 번 더 받아 **한 번 눌러 두 달이 움직이던 것**을 고쳤다. `.calwrap`·briefing `.cal`에 `data-jc-still`(등장 모션 겹침 제거).
  - [x] `briefing/ui-cal.js`·`newsprint.css`: 같은 달력 구조라 42칸 고정 + `data-jc-still`만 보탬(선택/오늘 표시는 이미 옳았음).
  - [x] 실측 390·1280 × 밝게·어둡게: 4·5·6주 달 전환 높이·좌표 변동 **0.00px**, `‹ ›` 한 번 = 한 달, 경계 `2023-12`·`2026-11`에서 잠김, 지면 고르기 동작.
  - [x] briefing에서 오늘이 곧 보고 있는 날일 때 검은 상자 안 숫자가 흐린 강조색이던 것(대비 2.4:1 → 14.07:1)을 함께 고침.
  - [x] (해소 확인) 날짜를 골라 지면을 옮겨도 주소의 `?date=`가 안 바뀐다 — 2026-11-27 인스팅트 라이브 실측: 깨끗한 진입(`/briefing/news/`)에서 「날짜 고르기」로 11/3을 고르니 주소가 `?date=2026-11-03`으로 바뀌고, `?date=2026-11-26` 직접 진입도 그 호를 표시. 어느 PR에서 고쳐졌는지는 추적하지 않음. (2026-11-27 인스팅트 정합성 확인)
- **2026-11-22 (오전) 시드·매치에서 로고 방치 모션이 멈춤 + 마름모만 안 움직이던 두 문양** — 「로고 방치 애니메이션이 시드나 매치에서 작동안함」 · 「07:46 로고는 그대로고 글자만 움직였다」 · 「라이트모드·시간연동」. 원인 둘: ①방치 유도가 `cur() !== 'all'`에서 아예 돌지 않아 시드·매치의 로고는 영원히 정지(테마 무관, 보기 문제) ②⑦물결·⑧미세 진동의 마름모 이동이 SVG viewBox 단위라 화면 0.5px·0.34px. 고침: 시드·매치도 같은 정각에 로고만 재생 · 두 문양 진폭을 마름모 지름 기준으로 재설정. 실측 = 정각 자동 발동 3화면 · 10문양 × 3테마 · 390 · 머리말 높이 변동 0. **PR #430.**
- **2026-11-22 (오전) 「이런 걸 헌법에서 거를 수 있게」 — 보조 액션 기준점·공통 UI 전 섹터 실증** — 로고 방치 모션이 대문 한 보기에서만 돌고 시드·매치에서 빠진 것, `/casecon/` 「이론 위키」 단추가 제목 길이에 따라 흔들린 것을 보고. 「우상단 고정」이 아니라 **「보기에 자연스럽고 규격에 맞게」**로 정정.
  - [x] `CONSTITUTION.md` 제5조 **5-7**(카드·패널 보조 액션의 기준점 — Δx·Δy 0.00px) · **5-8**(공통 UI·모션은 대문 기본·시드·매치 + 시드·매치 대표 섹터에서 실증, 트리거·움직임·콘솔 오류로 확인) · §7 21·22항 · §6-4 게이트 3줄.
  - [x] `validate_repo.py` 신설 3종 — `shell`(전 지면의 공통 셸)·`motion`(레이아웃 속성 전환)·`anchor`(auto 정렬을 덮는 단축 선언). 예외는 `ops/css-allow.tsv`, 판정 로직은 `ops/tests/test_ui_checks.py`가 고의 위반으로 시험.
  - [x] `ops/qa/shared_ui_probe.py` + `ops/qa/shared_ui_cases.json` — Playwright로 방치 모션 트리거·로고 움직임·대표 섹터 공통 셸·보조 액션 좌표를 재고 `smoke-tests`에서 돈다. **casecon 사례는 PR #429 고정 이후 `gate: true`**(Δ0.00px 이탈 시 CI 차단).
  - [x] **시드·매치 방치 모션을 고친 뒤** — 장부 `home-idle-logo`의 `gate`에 `seed`·`match`를 더하고 `known_gap`을 지운다(지금은 기본 보기만 게이트, 시드·매치는 `JC_HINT.run()` false를 숫자로만 보고). → **PR #430에서 완료** — 게이트를 `["default","seed","match"]`로 올리고 `known_gap`을 지웠다(`--strict` 통과).

- **2026-11-22 (새벽) 최상위 규범 헌법전 `CONSTITUTION.md` — 「무조건 지키도록」** — 「클로드가 헌법적 RLAIF 만든 것처럼 우리도 시스템 구축에 있어서 헌법전을 만들어놔 무조건 지키도록」 + 「촘촘한 연결로 완결된 섹터들간 유기성과 완결성, 디자인적 심미적 완성과 통일성」 + 「내가 지금까지 대화하면서 중시한 것 찾아서」.
  - [x] 루트 `CONSTITUTION.md` — 제1~6조 + §7 자가검증 체크리스트 20항 + 개정 절차(번호를 밀지 않는다). (PR #423)
  - [x] 강제 연결 — `CLAUDE.md`·`ops/ROLES.md`·`ops/CI.md`·`design/HANDOFF.md` 맨 위 + `.claude/hooks/session-start.sh` 세션 시작 출력. (PR #423)
  - [x] 앞으로 모든 PR 본문에 §7 O/X 표를 붙인다(클로드 세션·예약 작업) — **규범으로 박혔다**: `CONSTITUTION.md` §7 «PR 전 O/X · 하나라도 X면 머지 금지» · `CLAUDE.md` 머리말 «PR 전에 §7을 O/X로 채운다».

- **2026-11-22 (새벽) 온도계 국가데이터처 출처를 Track B로 내림** — 「응 고쳐줘」. 공공누리 제2유형(KOGL-2)인데 Track A로 적혀 있던 `src_kostat_ia_2609`를 `sources.json`·`thermometer.json`에서 B로 내리고 `usage`에 사실·수치만 인용한다고 명시, `SCHEMA.md` 기준 정정, `validate_repo.py` 라이선스 검사에 공공누리 2~4유형 추가(이제 CI가 잡는다 — A로 되돌려 실패 확인). 온도·수치 변화 0. **PR #425.**

- **2026-11-22 (새벽) 신규 섹터는 «맨 뒤»가 아니라 «연관 섹터 옆» — 번호·티어를 함께 재정렬** — 「앞으로 새 섹터를 만들 때마다 무조건 맨 뒤에 붙이지 말고 연관 섹터 옆에 끼워 넣고(`seed`/`match` 순번 재정렬) 마이덱 티어/추천 순서도 같이 챙겨라」. 그 규칙을 `CLAUDE.md`·`ops/CI.md`·`design/HANDOFF.md` 세 곳의 체크리스트에 명문화하고, 이미 어긋나 있던 장부를 한 번에 다시 매겼다(아래 2026-11-22 항목).
  - [x] `assets/tools.js`: 시드 01~15 · 매치 16~37 재배치(casecon 02 — theory 바로 뒤) · 배열도 같은 순서 · `mo` 시드 1~15/매치 1~22.
  - [x] `mydeck/assemble.js`: `TIER1`에 posting·first-year, casecon 2티어 · `STAGE`/`ORDER`·`GROUPS`·`RULES` 반영.
  - [x] `assistant/build_index.py`·`ops/scripts/build_flow_graph.py` 재생성 · `validate_repo.py` 전 항목 통과.
- **2026-11-22 (새벽)** **MLC 보완 3순위 — 공용 법정 수치 단일 원천·교차 검증** — 최저임금(10,320원·월 환산 2,156,880원·수습 9,288원) · 구직급여 상한(기초일액 113,500원·일액 68,100원·하한 66,048원) · 4대보험 요율(4.75%·7.19%/3.595%·13.14%·0.9%·기준소득월액 41만~659만·보험료 상하한) · 기준년도 2026이 다섯 곳에 따로 박혀 있던 것을 `data/legal-constants.json` 한 곳으로 모았다. `assets/legal-constants.js`(생성 사본)를 pay-calc·posting·labor가 읽고, `validate_repo.py`의 새 검사가 ① 원천의 출처·적용기간 ② 파생식(월 환산=시급×209 등) ③ 사본 동기 ④ 섹터의 참조·불러오는 차례 ⑤ 화면·데이터에 박힌 금액 일치 ⑥ 원천 밖 금액(6폴더 34파일 스캔)을 배포 전에 본다. 일부러 틀린 값 6가지로 실패를 확인. **PR #422 — squash 머지.**

- **2026-11-22 (새벽)** **MLC 보완 5순위 — 미매칭 검색어 → 자가질문 자동 급식 루프** — 사람들이 검색했다가 답을 못 받고 나간 말을 모아 MLC 자가질문 재료로 넘기는 닫힌 고리. ① **훅**(`assistant/search.js`): 결과 0건(`zero`)·첫 점수 8 미만(`weak`)은 바로, 8~14(`dim`)는 **누르지 않고 떠났을 때만** 익명으로 기기에 남김(고리 40개·7일·네트워크 요청 0, 개인정보·도배는 담기 전에 거르고, 결과 클릭 시 제외, DNT·`jc-mlc-unmatched-off`로 끔). ② **배치**(`ops/scripts/mlc_gap_feed.py`): 거르기 → 묶기 → 자료실 낱말 대조 → 판정 `answered`(버림)·`wording`·`thin`·`gap` + 순위 → `selfqa-feed.json`. ③ 시험 기록(합성 24줄·점수는 실제 엔진 값)으로 후보 13개 — 1위 「집단 프로그램 회기 설계」 78.8(시드 자가질문 때 6순위 후보와 같은 자리). ([x] PR #424 — CI 3종 초록 · 스쿼시 머지 · 라이브 확인)
  - [ ] 실제 기록이 쌓이면 `--events`로 읽는 주간 워크플로를 붙인다 — 기록을 어디에 둘지(기기 밖으로 내보내는 방법)부터 정해야 한다.
  - [ ] 마이덱처럼 단추로 이동하는 화면은 «누름»이 안 잡힌다 — 그 화면의 결과 단추에 `picked` 표시를 달면 더 정확해진다.
- **2026-11-22 (새벽)** **MLC 시드(Seed) 갈래 자가질문 → 신규 자료 「사례개념화 실습실」(`/casecon/`)** — 매치 갈래(11-21)와 달리 **시드(지식·원리·기준)** 14칸만 놓고 «공부·이론 적용·자기이해» 질문 72문 + 대조군 30문을 돌렸다. 판정은 «질문이 요구한 동작(설명/해보기) × 섹터가 주는 동작(찾아보기/해보기)»으로 나눠 다섯 값(시드가 답함·찾아보기까지만·매치에만·주제 없음·못 답함). 결과 **적용형 49문 중 48문(98%)을 시드가 못 채움**, 대조군은 25/30(83%)이 답해 방법의 타당성을 확인. 후보 10개 중 1순위 **「사례개념화 실습실」 93.7점**(2위 79.6). ① 합성 사례 6건 × 이론 틀 8개(특성-요인·흥미 유형·생애 발달·이야기·학습 우연·자기효능·결정 정보처리·제한과 타협) — 틀마다 초점·이 사례에서·상담목표·질문 3·놓치는 것·이어질 자료. ② 두 틀 맞대기(초점·사정·목표 3줄), 확인 문제 18문(정답·해설), 사례 카드에 «먼저 물을 것» 3문. ③ 장부 **시드 15(no 37)** — 매치 번호(15~36)를 밀지 않으려고 끝에 붙였다 · `--tc-casecon` 3테마 · `JC_LINKS` 5쌍 · flow 그래프·비서 색인·스모크 PAGES 편입. ④ 실측 390×844·1280×800 × 밝게·세피아·어둡게: 콘솔 오류 0·가로 넘침 0·44px 미달 0·분량 2.13 / 1.48, 사례·틀 전환·맞대기·확인 문제·`?case=&fw=` 딥링크 통과. **초안 PR(머지 금지) — 태화님 검수 대기.** MLC 산출물은 Drive `WITW-ML-Center/`의 `witw-selfqa-seed-*` 7종과 노션 `WITW MLC` §12.
  - 2026-11-22: PR #412(`first-year`, 매치 22·no 36)가 먼저 머지되어 그 위로 리베이스했다 — 장부 **37개(시드 15 · 매치 22)** · `JC_LINKS`에 `['casecon','first-year']`를 더했다 · 대문 초기 자료 개수(`data-count`)도 37로 맞췄다(새 린터가 잡음).
  - [x] 검수 뒤: 머지하면 라이브 `https://witw.pages.dev/casecon/` 200과 시드 선반 15칸을 확인 — **2026-12-06 확인: `/casecon/` 200**(제목 «사례개념화 실습실») · `assets/tools.js` 시드 01~15(대문 시드 선반 15칸) 유지.

- **2026-11-21 17:20** **대문 보기 전환 단추 정리 · 전환 스크롤 통일 · 층수 숫자 «잉크» 정렬** — 「롤링으로 돌아가기, 자료전체목록35개가 위아래 화살표로 관계가 정립되지 않으니 없애고 가운데 정렬해서 좀 티 덜내는 버튼으로 꾸며줘. 그리고 두 버튼을 눌렀을때 상호작용이 달라, 둘다 페이지 위로 올라가면 좋겠어」 · 「왜 이렇게 엘리베이터 버튼 디자인 가운데 정렬이 안되어있는거 같지」 · 「나는 오른쪽으로 치우친줄. 뭐 착시 일으키는 요소가 있나본데 모바일에선」 · 「심전도가 왼쪽으로 흘러서 그럴수도 있어」(사진 `IMG_7843`·`IMG_7844`).
  - ① **단추**: `#allBtn`은 이름만 바뀌는 한 단추(「자료 전체 목록 35개 ↔ 롤링으로 돌아가기」)인데 화살표(∨/∧)가 붙어 두 단추처럼 보였다 — 화살표 0개, 12px 반경·`--line-2` 1px 테두리·`panel` 52% 바탕의 **옅은 단추**, 좌우 안여백 20px·높이 44px. 두 이름표 폭이 4~5px 달라 이름이 바뀔 때 들썩이던 것을 `min-width:12em`으로 **168×44 동일**하게. 데스크톱에서 왼쪽에 붙이던 `margin-left:-10px`를 지워 층수 번호판·심전도와 같은 «칸 가운데»(1280: 107.90 → **347.27**)로. 글자 잉크가 상자보다 1.4px 위에 앉던 것도 위 안여백 2.5px로 바로잡았다(20.62 → 21.62~22.62 / 44px).
  - ② **전환 스크롤**: 열 때만 `alignList()`가 목록 첫머리를 머리말 아래로 당겨 올리고(390 실측 782→247px) 닫을 때는 보던 자리에 그대로 두던(782→782px) 비대칭을 없애고, `setList()` 끝에서 `window.scrollTo(0,0)` 한 줄로 통일(열기 783→**0**, 닫기 879→**0**). 쪽을 넘길 때의 스크롤 고정은 그대로(300→300).
  - ③ **층수 번호판**: 상자는 이미 **0.00px**였다(묶음·창·화살표·숫자 advance 모두 뷰포트/목록 칸 중심과 0.00px, 화살표 잉크 0.00~0.17px). 어긋나 보인 원인은 활자 잉크 둘 — 한 글자에 준 `letter-spacing:-.02em`이 글자 상자만 오른쪽에서 0.46px 줄여 글자를 +0.23px 밀던 것을 `letter-spacing:0`으로, 줄 상자와 잉크 중심의 세로 차 **−1.17px**을 `transform:translateY(.05em)`로. 결과 숫자 잉크 상자 중심 **가로 0.00~0.17px · 세로 −0.17px**(1~7 전부, DPR3 1픽셀 이내).
  - **착시로 남는 것(고치지 않고 기록)**: 심전도는 박동이 왼쪽으로 흘러 무게중심이 매 순간 ±3px 흔들리지만 잉크 **범위** 중심은 캔버스 중심과 0.00~0.33px이고, 000%→100% 격발 연출은 손대지 않았다. 목록 카드의 `3px 3px 0` 그림자가 카드 시각 질량을 +1.5px 오른쪽으로 밀어 카드 아래 번호판이 상대적으로 왼쪽에 서 보인다(디자인 서명이라 유지).
  - **실측**(390×844·1280×800 × 3테마, DPR3 색/명도 마스크): 단추 화살표 0·가운데 0.00px·168×44, 전환 스크롤 양방향 0px, 쪽 넘김 스크롤 고정, 콘솔 오류 0·가로 넘침 0. `validate_repo.py`·`smoke_test.py`(대문) 통과, CI(static-checks·smoke-tests·Cloudflare Pages) 통과. 캡처 `downloads/view-toggle-2026-11-21/`. ([x] PR #410 — 스쿼시 머지 `d30eb72` · 라이브 https://witw.pages.dev/ 확인: 두 이름표 화살표 0개·390 195.00/1280 347.27 가운데·168×44 · 열기 783→0·닫기 879→0 · 쪽 넘김 300→300 · 층수 숫자 잉크 가로 0.00~0.17px·세로 −0.17px · 콘솔 오류 0)
- **2026-11-21 (저녁)** **대문 목록 — 1칸 층수 카운터·관성 보수화·모드 시트 발치** — 「전체목록 1에서 좌로 가면 7, 7에서 우로가면 1로 가던 기능 없어짐. 그리고 너무 쉽게 두페이지 넘어감. 사용자 물리 작동에 따라 적당하게 움직이게 미세조정. 그리고 아예 목록을 숫자하나만 보여줄까? 1에서 7가는게 어색하지 않게 디자인도 아파트 층수 표기처럼 하고. 근데 좌우로 움직이게 하고」 · (재확인) 「보통 스와이프에서는 무조건 1페이지만, 의도적으로 크게 작동했을 때만 2페이지 이상」 · (사진 `IMG_7841`) 「하단부 나만의 덱 만들기 부분과 겹치는 전체보기, 붕뜬 닫기버튼」.
  - **진단(먼저)**: 원형 루프는 코드에서 사라지지 않았다. 사진의 주소창이 `feat-posting-legal-check` **PR 미리보기**였고, 그 빌드는 PR #403(필름 릴, 14:17 머지) **이전** 커밋이라 `.a-pg-reel`이 없고 `gotoListPage`가 `Math.max(0,Math.min(n-1,lp))`로 끝을 막는 옛 코드다 → 1에서 `‹`, 7에서 `›`가 막혀 «1↔7 없어짐»으로 보였다. 운영 `https://witw.pages.dev/`는 루프가 정상이었다(Playwright 390·1280 실측). 진짜 문제는 **번호판이 1쪽=46px(목록의 7.8배 민감)** 이라 90px만 끌어도 2~3쪽이 날아가 끝을 지나쳐 버리는 것과, 목록 스와이프가 320ms 투영 때문에 200px만 끌어도 2쪽까지 가는 것이었다.
  - ① **1칸 층수 카운터**: 창(`.a-pg-vp`)은 숫자 한 칸(72×48, 모서리 12px)만 보이고, 창 폭=칸 폭이라 넘어갈 때 두 숫자가 정확히 반씩 걸친다. 뒤에는 1~7이 **세 벌** 이어져 있어 1에서 ‹면 7이 왼쪽에서, 7에서 ›면 1이 오른쪽에서 **방향 그대로 미끄러져** 들어온다. 엘리베이터 표시창처럼 안쪽 그림자·위쪽 하이라이트만 두고 색은 테마 변수 그대로(숫자만 딥 에메랄드, 지금 쪽만 강조).
  - ② **관성 보수화**: 단위를 «쪽/ms»로 바꿔 화면 폭과 무관하게 같은 손맛 — 16% 이상 끌었거나 0.00088쪽/ms 넘게 튕기면 **언제나 한 쪽**, 42% 넘게 끌면서 0.0072쪽/ms(390px에서 2.6px/ms) 이상으로 튕겼을 때만 두~세 쪽(투영 140ms·최대 3). 천천히 길게 끌면 손가락이 지나온 만큼에 앉는다. 층수 창을 잡아도 목록과 **같은 쪽 폭**으로 센다.
  - ③ 화살표를 빠르게 연달아 눌러도 누른 만큼 쌓인다(굴러가는 중이면 «도착할 쪽»에서 한 칸 더 — 전에는 `round(cvPos)` 기준이라 8번 눌러도 1쪽이었다).
  - ④ **모드 시트 발치**: 「전체 보기·닫기」를 화면 바닥 절대 배치에서 **내용 안 마지막 줄**로 옮기고, 무대(`.a-modes-stage`)는 모자라면 스크롤·남으면 `margin:auto`로 가운데. 닫기는 × 아이콘+테두리 알약. 시트 베일은 95%→**불투명**(뒤 머리말·도구가 비치지 않게), 시트가 열린 동안 위쪽 눈금 띠(`.jc-track`)·비서/흐름 단추(`.jca-launch`·`.jcf-launch`)·안내 띠를 감춘다.
  - **실측**(390×844·1280×800 × 밝게·세피아·어둡게, 스크립트 `qa-final.py` 145항목 전부 통과): 카운터에 숫자 1칸·창 44px 이상·가로 넘침 0 · 스와이프 60/120/180/200px(느림~빠름)=**1쪽**, 260px·80ms=2쪽, 340px·60ms=3쪽(두 화면 같은 쪽 수) · 1↔7 루프를 화살표·목록 스와이프·층수 창 끌기 **세 갈래 모두** 왕복 · 창과 목록이 같은 쪽 비율(0.249쪽 대 0.249쪽) · 카드 105장 중 잘림 0 · 시트 덱 바·전체 보기·닫기 겹침 0(간격 14px)·배경 불투명·콘솔 오류 0. `validate_repo.py`·`smoke_test.py`(대문) 통과. 캡처 `qa-final/`. ([x] PR #408 — CI(static-checks·smoke-tests 8m4s·Cloudflare Pages) 통과 · 스쿼시 머지 `3304380` · 라이브 https://witw.pages.dev/ 에서 같은 145항목 전부 통과: 스와이프 60~200px=1쪽 / 260px·80ms=2쪽 / 340px·60ms=3쪽 · 1↔7 세 갈래 왕복 · 시트 겹침 0 · 콘솔 오류 0)
  - [ ] 남은 확인(실기기): 아이폰 사파리에서 층수 창을 잡아 끄는 손맛, 주소창 접힘 중 세로 스크롤과 겹치지 않는지.
  - [ ] 알림: `feat-posting-legal-check` 미리보기 주소는 옛 빌드다 — 같은 증상이 다시 보이면 `https://witw.pages.dev/`(운영)로 확인할 것.

- **2026-11-21** **대문 목록·쪽 번호판 «원형 루프 + 필름 릴»** — 「물리작동에 따라 한번에 여러페이지도 넘어갈 수 있게 … 잡아끌다가 놓으면 넘어가는 상호작용도. 1페이지에서 좌로 가면 막히는게 아니라 끝페이지로 갈 수 있으면 좋겠어 … 영화필름같이 생긴 원판의 사이드에 넘버링이 되어있고 그 일부만 박스에 노출되어서 볼 수 있고 롤링하는 방식. 디자인은 과하지 않게 목록과 통일성을 가지게」. ① 목록 트랙에 7쪽을 **세 벌** 이어 붙이고 위치를 «쪽»의 소수 하나(`cvPos`)로 다뤄 1↔끝이 끊기지 않는다(고무줄 삭제, 화살표도 1쪽 `‹`→7쪽·7쪽 `›`→1쪽). ② 번호판은 필름 원판 — 번호 세 벌이 `… 6 7 1 2 3 …`으로 이어지고 창은 다섯 칸(1쪽에서 `6 7 [1] 2 3`). 위·아래 옅은 스프록킷 점, 좌우 `mask` 페이드, 가운데만 딥 에메랄드 알약 — 새 색 없이 세 테마가 따라간다. ③ 창을 잡으면 1쪽=칸 간격(46px), 목록을 잡으면 1쪽=목록 폭 — 같은 위치값을 두 손잡이가 다른 배율로 민다(12px 임계·34% 한 칸·320ms 투영 관성). ④ 숫자 scale·opacity·translateY는 알맹이(`.a-pg-n`)에만 — 단추 자체를 scale하면 누를 넓이가 44px 밑으로 준다. ⑤ 세 벌 중 가운데 벌만 `aria-hidden`·`inert` 해제(탭 순서 줄 5·번호 5·화살표 2). 실측 390·1280: 빠른 쓸기 1→7쪽·천천히 1칸·8px 흔들림 무반응·7쪽에서 「1」 탭 한 칸, 320~1600 넘침 0·44px 미만 0, 3테마 캡처, 콘솔 오류 0, rAF p95 16.8ms·20ms 초과 0. 기록 `design/patterns/hub-landing.md` §24. ([x] PR #403 — 머지 6787010 · 라이브 https://witw.pages.dev/ 확인: HTTP 200 · 7쪽×세 벌=21덩이 · 번호판 21칸 · 창 `6 7 [1] 2 3` · 1쪽에서 `‹`→7쪽 · 원판 쓸기→7쪽 · 가로 넘침 0 · 콘솔 오류 0)
- **2026-11-21 (밤)** **신규 자료 「재직 첫해 근로조건 시간축」(`/first-year/`)** — MLC 자가질문 트레이닝에서 빈틈 후보 1순위(85.8점)로 나온 자리. ① 입사일을 넣으면 오늘 D+n·수습 종료(3개월)·1년 도달을 계산해 시점을 자동으로 켠다(달력 월 기준, 음수 일수 표기 금지). ② 시점 8칸(계약서→첫 출근→1·3·6개월→1년→그만둘 때→그만둔 뒤)마다 «그때 물어보는 것» 3문·«법이 정한 선» 2~3개·«상담에서 확인할 것»·이어질 자료를 한 장으로. ③ 근거는 국가법령정보센터 시행본 **23조문**(근로기준법·최저임금법·시행령·기간제법·퇴직급여법·남녀고용평등법·고용보험법·산재보험법)을 «조문 보기» 시트에서 원문 그대로 — 뒤로가기로도 닫힌다. ④ 장부 매치 22(no 36)·`JC_LINKS` 6쌍·`--tc-first-year` 3테마·flow 그래프·비서 색인·스모크 PAGES 편입. ⑤ 실측 390×844·1280×800 × 밝게·세피아·어둡게: 콘솔 오류 0·가로 넘침 0·44px 미달 0·분량 390 2.48 / 1280 1.47, 날짜 계산·시점 전환·질문 펼침·조문 시트(열기/Esc/뒤로가기) 통과. 대문 목록 36번 설명 390에서 2줄·말줄임 0. **초안 PR(머지 금지) — 태화님 검수 대기.**
  - [x] 검수 뒤: 머지 시 `assistant/data/*`·`flow/data/graph.json`이 함께 들어갔는지 확인, 머지 후 라이브 `/first-year/` 200·시점 계산 1회 확인 — **2026-12-06 확인**: `/first-year/` 200 · 입사일 `2026-06-01`을 넣으니 «05 6개월 — 연차» 탭이 켜지고 «입사 6개월 무렵»이 떴다(오늘 2026-12-06 기준 계산 맞음).
- **2026-11-21** **신규 자료 「실업급여·근로조건 계산기」(`/pay-calc/`)** — ① 값은 2026년 공식 자료로만: 최저임금 10,320원(고용노동부고시 제2025-47호), 구직급여 상한 1일 **68,100원**(기초일액 113,500원·고용보험법 시행령 제68조)·하한 **66,048원**(최저임금×8×80%), 소정급여일수 120~270일(법 별표 1), 4대보험 2026년 근로자 요율(4대사회보험 정보연계센터), 소득세는 「소득세법 시행령 별표 2」 간이세액표 646구간. **지침의 「상한 66,000원」은 2025년 값**이라 조문·보도자료로 확인해 68,100원으로 바로잡았다. ② 세 탭: 구직급여 / 실수령액·주휴수당·최저임금 판정 / 퇴직금·미수령 연차수당. 계산은 브라우저 안에서만. ③ 장부 매치 20(no 34)·`JC_LINKS` 4쌍·`--tc-pay-calc` 3테마·flow 그래프·비서 색인·스모크 PAGES 편입. ④ 실측 6화면 × 3테마: 넘침 0·44px 0·대비 0·배치 0·오류 0, 분량 390 1.80 / 360 2.45 / 1280 1.47. ([x] PR #398 — 머지·라이브 확인)

- **2026-11-21** **지원제도 중복·우선순위 매칭기(`/policy-match/`) 신설** — 「실업급여·국취·내일배움카드·일경험·청년도전·중장년 경력지원제·새일여성인턴이 겹쳐서 어디부터 신청해야 하는지 한 화면에서 보고 싶다」. ① 네 단계(현재 상태·나이/대상·소득/재산·목표)로 1·2·3순위와 「지금/수급 종료 후/6개월 뒤/청년도전 이수 후/훈련 이수 후/폐업 후」를 정한다. ② 일곱 제도의 21쌍을 동시 가능·감액·조정·중복 불가·확인 필요·해당 없음으로 표에 그리고, 칸마다 근거 조문과 상담 팁. ③ 요건·금액은 고용노동부·고용24·새일센터·국가법령정보센터의 2026년 문서에서 확인해 출처·기준일을 화면에 적고, 문서에 없는 조합은 「고용센터 확인」으로 남겼다. ④ 휴대폰은 단계 막대로 한 장씩(분량 1.96화면), 큰 화면은 입력·결과 2단(1.42). 실측 8폭 가로 넘침 0·44px 미달 0·3테마 대비 4.5:1·기초 배치 0건. 장부 매치 19(no 33 — 같은 날 머지된 초기상담 시트가 매치 18·no 32) · `--tc-policy-match` · `JC_LINKS` 5쌍 · CI 게이트 편입. ([x] PR #397 머지 `3f439987`)
- **2026-11-21** **초기상담 접수·구조화 시트(`/intake/`) 신설** — 내담자 네 유형(청년·중장년·경력보유여성·전직 준비자)마다 15분 초기상담을 **오프닝(라포·경계) → 질문 → 서류 → 연계** 네 단계로 구조화한다. ① 유형별 오프닝 멘트 2문장과 경계 설정 문장. ② 질문 7~8개에 「왜 묻는가」를 붙이고, 답변 신호(3개)를 고르면 그 답에 맞는 다음 행동과 자료실 연계 칩(트리아지·HUD·근무환경 필터·대화 연습장·환승노선도 등)이 나온다. ③ 유형별 지참/확인 서류 체크리스트(체크는 `sessionStorage`에만)와 제도 기준(고용24·고용노동부·새일센터, 2026-11-21 확인 — 실업급여 12개월·이직확인서 10일, 국취 Ⅰ유형 구직촉진수당 월 60만원×6개월, 내일배움카드 5년 300만원·자부담 0~55%). ④ 상담 메모와 두 번 눌러 지우는 초기화. 장부 매치 18(no 32, 맨 끝에 붙여 번호를 밀지 않음)·`--tc-intake`·`JC_LINKS` 5쌍·flow 그래프·스모크 PAGES/탐침·README 편입. 실측 390·768·1280 × 4유형 × 4단계 48조합: 44px 미달 0·가로 넘침 0·콘솔 오류 0, 문서 분량 390 최대 2.15 · 1280 최대 1.39. ([x] PR #396 — 머지 9acdfb8 · 라이브 https://witw.pages.dev/intake/ 확인: 유형 4·단계 4·답변 신호 → 다음 행동·합의 조립·메모 새로고침 유지·콘솔 오류 0·가로 넘침 0)

- **2026-11-21** **대문에 남은 마이덱 문구 — 비로그인에겐 안 보이게** — 「비로그인자에겐 안 보이게 처리」. PR #381 뒤에도 대문 `index.html` 이용 안내(상담 플로우 문단·개인정보 항목·연동하는 기록)와 대문 둘러보기 5단계에 마이덱 문구가 남아 있었다. ① 머리 스크립트가 `<html data-jc-auth="in|out">`를 정하고(이 기기의 `jc-sync-session`만 읽는다) `data-auth="in|out"`으로 문구를 가른다 — 로그인 전용 문구는 마크업에 `hidden`으로 시작해 로그인일 때만 열고, `jc-sync-change`에서 다시 맞춘다(비로그인자에게 잠깐도 그려지지 않는다). ② 둘러보기 5단계는 `p`·`pAccount`로 갈랐다. ③ `assets/tools.js`에 `JC_SECTOR_TAGS` — 비로그인자가 「덱」으로 찾아도 「관련 주제:」 줄에 「마이덱」이 새지 않는다(로그인하면 종전대로). ④ `assistant/build_index.py`에 `LOGIN_ONLY`를 두고 `SECTOR_KW['flow']`에서 마이덱을 뺀 뒤 색인을 다시 만들었다(색인은 비로그인 기준 — 바뀐 것은 `built` 시각과 그 낱말뿐). 실측 390×844·1280×800 × 비로그인·로그인: 비로그인 화면 전체(이용 안내·둘러보기·검색)에 마이덱 0, 로그인은 그대로, 콘솔 오류 0, `validate_repo.py` 통과. 캡처 `mydk-qa/shots/`. ([x] PR #383)

- **2026-11-21** **Open API 3단 주기 갱신 — GitHub Actions로 자동화** — 「Open api 받아놓은거 … 주기적으로 갱신된거 찾아서 긁어올 수 있나」 · 「깃헙액션스로 돌려」 · 「주기를 어떻게잡을까」 → 매일 06:00 KST(알리오 공공기관 채용 `15125273`·국가자격 시험일정 `15074408`), 매주 월 05:00 KST(NCS 훈련과정 `15086447`), 매월 1일 04:00 KST(OpenDART 공시·기업정보, 금융위 기업기본 `15043184`·재무 `15043459`, Q-net 합격률 `15089380`·통계 `15025329`, 법제처 법령 `15000115`, 국세청 사업자 상태 `15081808`). ① 수집은 `ops/scripts/sync_openapi_{daily,weekly,monthly}.py`가 맡고 정적 앱 코드는 `data/openapi/*.json`을 읽기만 한다(역할 분리). ② 값은 공식 응답 그대로, 확인 안 되는 값은 지어내지 않고 빈 문자열·null. 기업 연결은 이름이 아니라 **법인등록번호·사업자번호가 일치하는 것만** 남긴다. ③ 바뀐 것이 있을 때만 커밋하고, 커밋 전에 `validate_repo.py`와 산출물 검사(JSON·count·키 노출)를 통과한다. ④ 인증키는 GitHub Secrets(`DATA_GO_KR_API_KEY`·`OPENDART_API_KEY`)만 쓰고 저장소에 남기지 않는다. ⑤ 법제처는 공공누리 제1유형, 나머지는 이용허락범위 제한 없음/OpenDART 공식 OpenAPI임을 스크립트·README에 적었다. ([x] PR #380 — 스크립트·초기 자료 머지 · 워크플로 3종은 `docs/openapi-workflows/`에 두고 저장소 화면에서 `.github/workflows/`로 옮겨 등록)

- **2026-11-21** **OpenDART 초기 수집 재시도(PR #380에서 접속 차단으로 빠진 부분)** — 「작업 서버에서 다시 시도」. ① 단건 테스트(`company.json` 00126380·`corpCode.xml`·`list.json`) 모두 정상 → **연결 차단 해제** 확인. ② 다시 막히지 않게 동시 호출 32→4로 낮추고 `--dart-budget`·`--offset`으로 조각내어 이름 후보 **7,489곳 전량 검증** → 번호(법인등록번호·사업자번호) 일치 **6,352곳**(법인등록번호 3,193·사업자번호 3,159)을 `data/openapi/dart/corp-map.json`에 적었다. ③ 공시 창 2026-10-22~11-21 · 178쪽 **6,695건**(기업 1,630곳) → `data/openapi/dart/disclosures.json`. ④ `MANIFEST.json` 갱신 · 산출물 검사(JSON·count·인증키 노출)와 `validate_repo.py --only json,license,js` 통과. ⑤ `corp-map.json`의 `candidates`가 조각 배치 크기로 적히던 것을 전체 후보 수로 바로잡았다(`TOTAL_CANDIDATES`). 남은 것: 번호가 맞지 않아 탈락한 1,137곳을 매달 다시 확인하므로(월 1,137회) 다음에 캐시로 줄일 수 있다. ([x] PR #384)

- **2026-11-21** **대문 목록 쪽 넘길 때 스크롤 튐 제거 + 하단 번호판 5칸 미닫이 창 + 번호판 위 드래그·스와이프** — 「전제차료목록 스와이프로 넘기는건 좋은데 넘길때마다 페이지 위로 올라감. 하단에 1-7인데 1-5로 바꾸고 다음페이지로 넘어가되 6-7이 아니라 2-6,3-7이런식으로 보이게 부드러운 느낌의 애니메이션과 함께」 · 「여기도 드래그드랍 스와이프 적용되게」. ① 쪽을 넘길 때마다 부르던 `alignList()`의 `scrollTo`가 «위로 올라감»의 원인이었다 — 쪽 넘김에서는 걷어내고 목록을 처음 열 때만 쓴다(줄 높이 `--row-h`·5줄 상자 고정이라 문서 높이는 쪽이 바뀌어도 그대로). ② 번호판은 `#allPg` 안에 창(`.a-pg-vp`, `overflow:hidden`) + 트랙(`.a-pg-track`)으로 다시 세우고, 트랙만 `transform`으로 밀어 **1-5 → 2-6 → 3-7**로 한 칸씩 움직인다(창 폭 `--slots` 고정, 전이 .3s, `prefers-reduced-motion`·집중 보기에서는 즉시). 창 밖 번호는 `aria-hidden`·`tabindex=-1`로 낭독·탭 순서에서 뺀다. ③ 손짓은 종전처럼 `#listView`의 포인터 사건 하나가 받고, 끄는 동안 번호판 트랙도 손가락을 따라 같은 비율로 밀린다(놓으면 전이로 제자리/새 창). 실측 390×844: 쪽 5·6·7에서 창 `1 2 3 4 5`·`2 3 4 5 6`·`3 4 5 6 7`, 화살표·번호 클릭·목록/번호판 마우스 끌기·터치 스와이프 모두 **scrollY 변화 0px**(스크롤 260에서), 가로 넘침 0, 번호판 중심 오차 0.00px, 트랙 전이 `transform .3s`, 감속 모드 0s, 콘솔 오류 0. 캡처 `downloads/door-pager5-2026-11-21/`. ([x] PR #375 — 머지 2917a1b · 라이브 https://ccttsi.pages.dev/ 확인: 창 1-5→2-6→3-7·클릭/화살표/번호판 끌기/터치 스와이프 scrollY 변화 0px·콘솔 오류 0)

- **2026-11-20** **상담 플로우를 자료 목록에서 분리 + 왼쪽 아래 카드덱 단추** — 「상담플로우 아키텍트를 자료중 하나가 아니라 비서에 대칭되는 위치에 불투명한 똑같은 디자인으로 카드덱 디자인 아이콘으로 해서 리다이렉트 되게 분리시키자」. ① `assets/tools.js`를 두 장부로 나눴다 — `JC_TOOLS`(학습·실무 자료 31개, 01~31, valuechain이 31번·매치 17칸) · `JC_APPS`(자료가 아닌 앱 = 상담 플로우). ② 새 공용 위젯 `assets/deckfab.js`·`.css` — 비서 단추(`.jca-launch`)를 **거울처럼 뒤집은** 자리·같은 크기·같은 둥글기·같은 불투명 종이 바탕·3테마의 카드덱 아이콘 단추(누르면 `/flow/`, `/flow/`·`/mydeck/` 안과 집중 보기에서는 숨김). ③ 마이덱에서 자료를 열고 들어온 경우에만(`jc_active_deck`) 왼쪽 아래 한 줄 슬림 바 — 덱 이름·지금 자리·이전/다음·덱 걷어 두기, 가운데를 누르면 단계 목록(1→5→3→4→2 건너뛰기). ④ 대문 문구·둘러보기 5단계·검색 팔레트(`ALL=TOOLS.concat(APPS)` — `/flow/`는 여전히 찾힘)·비서 색인(`build_index.py`가 `JC_APPS`를 「비서 전용 섹터」로)·`flow/data/graph.json`·`validate_repo.py` 정합. 실측: 390×844·1280×800 × 밝게·세피아·어둡게에서 비서와의 좌우 여백 차 **0.00px**·겹침 **0**(도구함 겹침 0), 배경·둥글기·크기 동일, 누르면 `/flow/` 도착, 대문 자료 **31개**·목차 **7쪽(5·5·5·5·5·5·1)**, 둘러보기 5단계가 카드덱 단추를 비춤, 바닥 메뉴가 있는 이론 위키 390에서 띠 위로 비켜 앉음(겹침 0), 덱 띠 이전/다음·건너뛰기·뒤로가기 닫기 동작. 스모크 전 화면 통과(기초 배치 스위프 62회 걸린 곳 0). 캡처 `downloads/deck-fab-2026-11-20/`. ([x] PR #371 — 머지 34d92bf · 라이브 https://ccttsi.pages.dev/ 확인)

- **2026-11-20** **대문 목차 5개·좌우 스와이프/끌기 쪽 넘김 + 첫 로딩 머리말 겹침 + 모바일 둘러보기 재설계** — 「5개로 제한걸고 드래그앤 드롭, 스와이프, 밑의 버튼쪽도 해당 기술사용시 넘어가게. 화살표 버튼 작동도 그대로 두고」 · 「헤드부분 두번째 사진으로 로딩되고 조작한번 해야 처음 사진처럼 원복됨. 해결」 · 「모바일은 메인화면 튜토리얼이 뒤를 싹 가려서 완전 무용한데 뒤를 어둡게 하고 튜토쪽만 밝게해서(다크모드일땐 하이라이트 박스) 하얀글씨로 그 어두운 불투명글래스 위에 글씨 나열하는 방식으로 바꿔줘」. 목록은 한 쪽 5개(공통)로 두고 `alignList()`로 첫머리를 머리말 아래에 맞춰 «빈 쪽»을 없앴으며, 목록·쪽 번호판 **양쪽**에 터치 스와이프·마우스 끌기(36px 임계·세로 우선)를 붙이고 화살표·번호 클릭은 그대로 뒀다. 머리말은 화면 설정 단추가 늦게 붙어 40px 커지던 것을 CSS 자리 예약 + `overflow-anchor:none` + 불투명 배경으로 잡았다. 둘러보기는 좁은 화면에서 카드 상자를 걷고 0.96 베일 위 흰 글씨 + 테마별 링·워시. 실측: 쪽별 5·5·5·5·5·5·1, 스와이프/끌기 왕복, 첫 로딩 간격 10px(스크립트 끔/켬 동일), 둘러보기 3테마×5단계 겹침 0. ([x] PR #364)
- **2026-11-20** **산업별 공정·밸류체인 지도(`/valuechain/`) 신설** — 「공정프로세스를 산업별로 만들어서 자료 만들 수 있어? 반도체는 8공정이잖아. 각각 단계와 단계의 기업들, 반도체뿐만 아니라 문화산업, 금융산업 등 산업 전반으로」. 산업 12개(반도체 8공정·이차전지·자동차·바이오·IT·콘텐츠·금융·유통·조선·에너지·철강화학·건설) · 단계 66 · 단계마다 하는 일·상담 팁·NCS 직무·명함첩 기업(208곳). 데이터는 `valuechain/data/build_industries.py`가 명함첩·분류 사전에 **실제로 있는 이름만** 대조해 만들고, 없으면 생성을 멈춘다. 장부 매치 18(no 32)·flow 그래프·비서 색인·CI 게이트 편입. ([x] PR #361 — 머지 534fab9 · 라이브 https://ccttsi.pages.dev/valuechain/ 확인)
- **2026-11-19** **집중 보기(풀화면)에서 인터페이스가 깨지는 곳 전수 감사·수정** — 「[1번] 풀화면시 인터페이스 박살나는 곳 많음」.
  실기기 아이폰 스크린샷(IMG_7777)은 기업 명함첩의 「조건 고르기」 시트였다. 원인은 `company/`·`grad/`의 `html[data-jc-imm] .fl{position:static}`이 데스크톱 사이드바를 풀려고 넣은 규칙인데
  휴대폰의 아래 시트까지 함께 풀어 버린 것 — 집중 보기에서 시트가 본문 흐름 가운데에 박히고 뒤 내용이 그대로 보였다. 기업 명함첩은 `min-width:980px`에서만 풀도록 가두고,
  아래에서 올라오는 시트의 높이를 `vh`→`dvh` 짝으로 바꿔(iPhone Safari 주소창이 떠 있을 때 시트 아래가 잘리지 않게) `parsons/`·`briefing/`·`briefing/news/`·`transit/`를 함께 고쳤다.
  실측: 전 섹터 390×844·1280×800 × 집중 보기/일반 — 콘솔·페이지 오류 0, 가로 넘침 0. 시트를 실제로 열어 잰 곳 — 기업 명함첩·자격증(조건 시트), 법전(책 읽기·목차 시트), 브리핑(테마 시트), HUD(용어 사전 드로어), 서재(책장 드로어).
  ([x] PR #232)
- **2026-11-19** **면접 전술 덱 — 방어를 눌러도 읽던 본문이 밀리지 않게** — 「방어 누를 시 답변시간이 펼쳐지는 건 좋으나 방어 부분이 밑으로 밀려나가서 읽는데 방해됨. 시간쪽 펼쳐지되 스크롤 안밀리게 방어쪽은 고정」. 답변 시간을 질문 카드 안에서 턴 상자 바닥의 **판**으로 옮겨(큰 화면: 상자 안 flex 꼬리 / 휴대폰: 고정 바닥) 카드 흐름을 건드리지 않는다. 판이 바닥 도구 띠에 닿을 때만 `--lift`·`--jca-lift`로 비켜 앉힌다. 실측 390×844·1280×800 × 밝게·어둡게 × 일반·집중 보기 + 360·768·820·899·900·1600·844×390: 방어 본문 시작 Y 이동 **0.00px**, 넘침·오류 0. ([x] PR #235)
- **2026-11-19** **대문 「목록」 뷰 번호·내용 정렬 + 고정 상자** — 「롤링 말고 목록쪽 넘버랑 내용이랑 위치 배열이 어긋났어. 수정하고 얘도 내용따라 크기 안변하게 박스처리」. 줄을 2열 격자로 바꿔 번호와 제목을 같은 칸에서 가운데로 놀려 중심 차 **0.00px**, 제목 1줄·설명 2줄로 잘라 줄 높이를 내용과 무관하게 고정(390 94px · 글자 크기 3단계 대응), 도장 테두리가 줄을 밀지 않게 상쇄. 12조합 실측 넘침 0·높이 동일. ([x] PR #228)
- **2026-11-19** **대문 빠른 검색 고도화·정밀화(하위 항목·별칭·딥링크)** — 「메인 화면 검색은 큰제목, 카테고리 네임 같이 위계가 높은 거만 나와. 해커스를 쳐도 안 나와. 검색엔진을 고도화, 정밀화해줘」. 대문 팔레트를 비서와 같은 엔진(`assistant/search.js`)으로 바꾸고 **기업·기관 9,137곳 색인**(`assistant/data/index-companies.json`, 이름·별칭·업종·대표 브랜드)을 **검색할 때만** 받게 했다(팔레트 열 때 기본 색인, 첫 글자에 기업). 결과마다 매칭 근거(`별칭 “해커스”`)와 섹터 이름표를 적고, 누르면 그 법인 카드(`company/#MID-…`)·섹터 `?q=`로 바로 간다. 초성은 별칭까지(`ㅎㅋㅅ`→해커스), 한 섹터 3줄 상한. 대학 412·학과 501·상담 대화 갈래도 색인에 넣었다. 회귀 `해커스`·`삼전`·`파바`·`건보`·`ㅎㅋㅅ` + 「대문 팔레트」 검사. 실측 390·1280 × 밝게·어둡게 넘침·44px·오류 0. ([x] PR #227)
- **2026-11-19** **비서 선참조 RAG JSON + 현장 약어 검색** — 「비서가 자료실 내 rag를 빠르게 할 수 있게 선참조 해야하는 json을 만들고 비서 지침에 먼저 보게 할 수 있나? 그리고 경력단절여성을 경단녀 내지는 경단여로 검색해도 찾을 수 있는 그정도 수준을 바람」 + 「국취제도 국취, 경단녀도 경단 같이 쓰다말아도 연결되게」. → `assistant/data/rag-preface.json`(약 30KB · 약어 42 · 섹터 27장 · 낱말 291)을 색인보다 먼저 받아 ① 약어를 펼치고 ② 먼저 볼 섹터를 좁히고 ③ 순위를 매긴다. 원본 사전 `assistant/aliases.json`, 확장은 같은 말·접두·부분수열 세 갈래(`경단`·`경력단`·`내배`), 찾기에 「이렇게 읽었어요」·「먼저 볼 곳」, edge 지침에 「먼저 보는 것 — 선참조 지도」+`<map>`, 회귀 25질문(`assistant/test/search-cases.json` → `smoke_test.py`가 함께 돌림). **Edge Function 재배포 필요(메인).** ([x] PR #218)
- **2026-11-19** 대문 심전도 좌우 끝 페이드 — 「심전도 좌우 끝 투명하게 하고 그라데이션 적절하게 넣어서 디자인 고급화」 → 정정 「파형 그라데이션이 아니라 투명부분과 본체 사이가 뚝 끊기게 투명이 아니라 점점 투명 후 없어지게」. 파형 색(청록·황토·벽돌)은 그대로 두고 **알파만** 좌우 0~20%에서 `0 → .08 → .25 → .55 → .85 → 1`로 깎아 스며들게 한다(캔버스 `destination-in` 한 판 + 바닥선 정적 마스크). 실측: 끝 열 1/255·가운데 255/255·이웃 열 최대 단차 4/255, 프레임 p95 16.7~16.8ms·20ms 초과 0. ([x] PR #219)

- **2026-11-19** **채용 사이트 안내판 공공·공무원·공시 보강** — 「공공·공무원·공시 채용 사이트 전수 보강 + 도메인·영문 검색」: 새 대분류 `공시·기업정보`(DART·KIND·ALIO·알리오플러스·클린아이·NPAS·기업집단포털·가맹사업정보·SMINFO·기업마당·중견기업정보마당 11곳), 공공에 클린아이 잡플러스·지방자치단체 인터넷원서접수센터, 사이버국가고시센터 주소를 `gongmuwon.gosi.kr`로, 카드마다 `shows`(가서 볼 수 있는 것), `aliases`·도메인 검색과 `?q=`. 실측 390·1280 × 밝게·어둡게 오류·넘침·44px 미달 0. ([x] PR #217)
- **2026-11-19** **16번 산업 온도계 요약 띠 수정** — 「360~390px에서 국내에서 가장 더움/차가움 카드 높이·좌우 대칭이 안 맞고 오른쪽(차가움) 카드 끝이 잘린다」 + 「토글·정렬·쪽 번호를 누르면 차가움 쪽만 애니메이션이 튀어 덜컹거린다」. 격자 `repeat(2,minmax(0,1fr))`+`min-width:0`·카드 안쪽 두 줄 그리드·띠는 `boot()`에서 한 번만 그리고 `data-jc-still`로 모션·재탐색에서 빼기·상세는 `drawnSel`로 고른 산업이 바뀔 때만 다시 그리기. 실측 8조합: 잘림 0px · 카드 높이/Y/폭·안쪽 두 줄 차 0.00px · 버튼 6종×5시점 변동 0. ([x] PR #213)
- **2026-11-19** **26번 내담자 언어 번역기 신설** — 「내담자의 경험·경력·직무·직업·학력·산업에서 많이 쓰이는 용어·전문용어·약어를 짧게 이해 가능하게 풀어 쓰고, 연계되는 자료와도 이어 주기」 + 「프리셋에도 들어갈 수 있게 촘촘한 구조로 모듈로 넣기」. → `./translator/` 신설(용어 201 · 연계 칩 397 · 초성/부분 검색 · 분야 탭 · 쪽 나눔 · `?q=`), 대문 시드·매치 프리셋 4개의 첫 단계 「용어」, `JC_LINKS` 4쌍, CI(용어 데이터 검사·스모크) 편입. **번호는 26번**(25번은 법전). ([x] CP1 PR #207 · CP2 PR #208)
- **2026-11-19** **자료실 개인비서(서버 암호화 BYOK + 검색·이동)** — 최우선 과제. 로그인 유저 전용 AI 비서를
  Supabase `jc_users`·`jc_sessions` 위에 얹는다. ①키 없는 사람도 쓰는 통합 검색(초성·구어체·조사 제거) ②Google Gemini 전용
  무료 키(서버 AES-256-GCM·끝 4자리만) ③무로깅(질문·대화·검색어 저장 0) ④실무 모드 4종 ⑤구글 검색 × 자료실 교차 확인
  ⑥지금 열린 자료 맥락·하위 문서 이동 ⑦대화 기록은 브라우저에만 + 수정·삭제 ⑧흐름 기반 먼저 제안(로컬, 토큰 0)
  ⑨무료 키 4단계 도해 ⑩로그아웃 옆 「API 키 관리」. `assets/assistant.js`·`assistant/`·`supabase/functions/assistant-proxy/`.

- **2026-11-19** **6대 메인 과제를 제1원칙으로 박아 둔다** — 「자연스러움, 유저친화적, 상호작용, 완결성, 심미성, 눈에 보기에 거슬림 없음이 우리의 메인 과제야. 노션에 박아두고 너도 항상 인지해」 + 정렬·여백(시스템 요소는 정중앙, 내용 박스는 테두리 밀착 금지). → `DESIGN.md` §−1·§−1-b, `CLAUDE.md`, 노션 상위 페이지에 명문화. ([x] PR #172)
- **2026-11-18** 대문 R5 — ① 심전도 장전 시 격발까지 눌러볼 요인 부족 → 「한 번 더 눌러보고 싶게」 하는 장치 ② 기본/장전/격발의 유의미한 디자인·역동성 차등 ③ 방치 모션을 레버·심전도 **둘 다 5.0초**, 심전도는 0.7초 + 0.9초×4 + 0.7초 ④ 레버 방치 모션 후 만짐 판정으로 멈추던 버그, 롤링이 자료 1부터 다시 돌던 버그 ⑤ **짝수분 00초**(지금은 홀수분 50초) ⑥ 방치 모션 프레임 드랍(최소 60·적정 144fps). ([x] CP1 PR #172 · CP2 아래 §4)

- **2026-11-19** 브리핑 출처 표기 줄정렬 — 「출처: A·재가공허용 ~~ / A·재가공허용 이렇게 나와서 재가공허용이란 박스가 시작 위치가 다르잖아. 그냥 출처라고 쓰고 콜론 없애고 밑에 한줄에 하나씩으로 해줘」. 「AI × 직무 레이더」 출처를 「출처」 라벨 + 출처마다 한 줄로 바꿔 배지 시작점을 0.00px로 맞춘다. ([x] PR #180 — 실측 390·360·768·1280·1600 네 갈래 편차 0.00px)
- **2026-11-19** 박스 안 글자의 호흡 — 「무슨 일, 수치 근거 등 너무 박스의 변에 딱 붙여서 텍스트 들어간거 싹 고쳐줘 자료 전체에. 가운데 정렬을 하라는게 아니라 자연스러운 여백을 고려해서 답답한 디자인이 없게끔」. **인터페이스·시스템(닫기·탭·이전/다음)은 정중앙 정렬 + 균형 여백, 내용 위주(본문·인용·카드·배지)는 테두리에 붙지 않는 여백**. `DESIGN.md` §1-5로 명문화하고 전 섹터에 적용. (아래 §4)
- **2026-11-17** 대문 시드·매치 모드 — 「시드(11)·매치(12)로 나눠 담는 경험」. 슬롯 레버·코인 플립 2단 트리거 + 불투명 글래스 + 시드/매치 블록 2단 동작 + 전환 뒤 세로 슬롯 덱(라이트테이블 트레이/포인터 레일). **체크포인트를 나눠 PR·머지·보고**(CP1 트리거·골격 → CP2 시드 트레이 → CP3 매치 레일·최종 검수). (아래 §4)
- **2026-11-17** 포트폴리오 편집실 튜토리얼 그림 움찔 — 「포트폴리오편집실 튜토리얼에서 다음다음 넘기면 설명용 이미지가 살짝 로딩되면서 움찔하는데 고쳐줘」. 단계를 넘겨도 설명 그림·제목·본문·단추가 제자리에 있게 한다. ([x] 아래 §4)

- **2026-11-17** 포트폴리오 편집실 튜토리얼 스크롤바 제거 — 「편집실 튜토리얼 열면 스크롤바가 생겼다가 사라지면서 잠깐 움직이는 게 보기 불편해. 스크롤바 필요 없으니깐 없애줘」. 튜토리얼 팝업에는 스크롤바를 두지 않고, 단계를 넘겨도 카드 높이가 변하지 않게 한다. ([x] 아래 §4)

- **2026-11-17** 대문 22·23번 문구 길이 통일 — 「22,23의 간략설명이 너무 길어서 다른것과의 통일성이 깨짐, 실제로 롤링시 안정된 화면이 움직임. 22번 ~~보고싶어요의 ~~부분이 너무 길어」. 문구·설명을 1~21번 길이 안으로 줄인다. ([x] 아래 §4)

- **2026-11-17** 대문 정리 3건 — ① 22번(법전)이 21번(면접)보다 위에 있던 순서 오류 ② 롤링 하단 도트가 자료가 늘수록 지저분하니 **수평선에 떠오르는 반원 다이얼**(7개만 보이고 수심 밑은 감춤)로 ③ 서재 책장을 PC에서도 **클릭 앤 드래그**로 넘기게. ([x] 아래 §4)

- **2026-11-16** 하위 모델로도 할 수 있는 작업은 이 장부로 빼고, 상위 모델은 **시스템 뼈대**(규격·공용 파일·측정 도구)부터 만든다.
- **2026-11-16** 전면 리디자인이 아니다. **섬세한 디테일까지 신경 써서 통일성 · 사용 편의성 · 아름다움**을 추구한다. 눈에 보이는 것이 더 중요하다.
- **2026-11-16** 오류 대비 장치는 **최소한**으로. 상정하지 않은 오류 상황을 위한 장치(오류 수집·자동 검사)는 만들지 않는다 — 필요해지면 다시 지시한다.
- **2026-11-28** 갤럭시 홈 화면·알림창·잠금화면에 브리핑·이머징을 «잔잔하게 띄우고 넘기면서» 보기 — 「바로가기로 웹사이트를 띄워서 보는 거랑 차별점이 없잖아」 «기기보관 장치는 내 폰에만 나만 보려고 만든 규칙이니 제한 해제, 방법은 (가) 설치 파일 직접 설치». → 개인 폰 전용 앱 `android/`(홈 위젯 2종 + 고정 알림), 헌법 3-1 예외 2로 기록. [ ] 실기기 확인 대기
- **2026-11-16 (금지)** **자료실 내용을 기기에 보관하는 장치를 만들지 않고, 제안하지도 않는다** — 오프라인 열기, 서비스 워커, Cache Storage, 「기기에 담아 두기」 모두. 화면 저장·인쇄·PDF·복사를 지운 것과 같은 이유(사이트 밖 유출 방지)다. 「빨라진다」는 이유로도 다시 꺼내지 않는다.
- **2026-11-16** 작업 중간중간 체크포인트 일지를 노션(보드 「언더시스템 구축」 행)과 구글 드라이브(「02 · 언더시스템 구축 일지」 폴더)에 남긴다.
- 그 밖의 상시 기준은 `CLAUDE.md`(내보내기 금지 · 지재권 · 무의미한 세로 스크롤 금지 · 「~입니다」체 · 섹터 개수 고정 금지).

## 2. 뼈대 (상위 모델이 만든 것 — 여기서 출발한다)

| 뼈대 | 파일 | 쓰임 |
|---|---|---|
| 머리말 규격 | `assets/shell.css` | 첫 화면 단추 `.jc-ib`(44×44·모서리 12), 사이트 머리띠 `.jc-home`, 글꼴 `--jc-sans`. 색은 그 화면의 글자색에서 섞어 쓴다 |
| 통일성 측정 | `node ops/qa/look.js [경로…]` | 섹터 첫 화면이 규격과 어긋난 곳을 △로 보여 준다(글꼴·바탕·첫 화면 단추) |
| 고장 측정 | `node ops/qa/audit.js <경로…>` | 콘솔 오류·가로 넘침·44px·화면 분량 |
| 섹터 장부 | `assets/tools.js` | `JC_TOOLS`(대문·이어 보기가 함께 읽는 섹터 목록) · `JC_LINKS`(이어지는 짝, 방향 없음). 새 섹터는 여기에 한 칸 |
| 공통 안전망 | `assets/core.js` | 자료 재시도·「다시 시도」 띠(최소한, 더 늘리지 않는다) — `ops/UNDERSYSTEM.md` |

## 3. 하위 모델로 가능한 작업 (규격이 정해져 있어 기계적으로 할 수 있다)

각 작업은 **섹터 하나 = PR 하나**, 끝나면 `node ops/qa/look.js <섹터>/`와 `node ops/qa/audit.js <섹터>/`를 돌려 숫자를 PR에 적는다.

- [x] **첫 화면 단추 44×44로** — `/cert/` `/company/` `/grad/`(42→44), `/decalcomania/`(40→44). 섹터 CSS의 `.ib` 크기만 고쳤고 머리말 높이는 그대로다(단추가 커진 만큼 위아래 여백이 줄어 60px 유지). PR #118.
- [x] **서재 머리말** — `/library/` 맨 위 글자 링크(「직업상담 통합 자료실」, 높이 17px)를 표준 첫 화면 단추(`.jc-ib` 44×44)로 바꿔 섹터 머리말 첫 줄 맨 앞에 넣었다. `.jc-home` 머리띠를 따로 얹지 않은 이유: 서재에는 이미 섹터 머리말(HUD)이 있어 머리띠를 더하면 두 줄이 되고, `shell.css`도 「머리띠는 섹터 머리말이 없는 화면에서만」이라고 적고 있다(옛 섹터 5곳과 같은 방식). `assets/shell.css`를 불러오게 했다. PR #118.
- [x] **글꼴 통일** — `/dacum/`(Inter → `var(--jc-sans)`), `/hud/`·`/manual/`(IBM Plex Sans KR → `var(--jc-sans)`). 숫자·코드용 고정폭(`--f-mono`·`--f-num`)은 그대로. 390·360에서 가로 넘침 0, 단추 글자 넘침 없음. PR #118.
- [x] **바탕색 통일** — `/dacum/` `/hud/` `/manual/` `/theory/` `/vpi/`의 밝은 테마를 `--bg #faf6ef` · 카드 `#fffdf8` · 구분선 `#e9e0d2`로. 눌린 칸(`--sunk`/`--surface-2`)도 `#f5efe4`로 맞췄다(DESIGN §3-1의 `--panel-soft`). 어두운 테마와 섹터 고유 강조색은 그대로. PR #118.
- [x] **머리말 높이 맞추기** — 60/62/68로 섞여 있던 첫 줄 높이를 「단추 44 + 위아래 12」= **68px**로 통일(`/cert/` `/company/` `/grad/` `/interview/` `/portals/` `/surgery/` `/taxonomy/`). 붙어 있던 탭 줄의 `top`(60→68)도 함께 옮겼다. `/manual/`은 제목이 두 줄로 꺾이는 390에서 단추가 아래로 처져 있었으므로(세로 중심 36) 머리말을 위 정렬로 바꿔 34에 맞췄다 — 이제 `look.js`가 22곳 전부 ✓. PR #118.
- [x] **큰 화면 좌우 여백** — 1280px 머리말 왼쪽 끝을 두 값으로 정리: **도구 28px**(cert·company·grad·taxonomy·univ·talk·labor·briefing·reality·transit·vpi·dacum·hud·decalcomania) · **읽기 82px**(library·theory·manual·parsons — DESIGN §7의 이북·긴글 묶음). 각 섹터 `.wrap`의 `max-width`·`padding`만 손댔고, 꼬리말·본문 컨테이너도 같은 선에 맞췄다. decalcomania는 앱 테두리 1px 때문에 실측 29px. PR #118.
- [x] **44px 미달 남은 곳** — `/company/` 20곳(머리 브랜드 32 · 이용 안내 38 · 예시 칩 24 · 조건/한눈에 40 · 정렬 select 38 · 보기 5/10/20 36 · 쪽 단추 40) · `/library/` `rodBtn`(18) · `/manual/`(360에서 쪽 넘김이 40px로 줄던 것). 이제 360·390·1280에서 company·manual 모두 **미달 0**, library는 **책등(폭 37~43px) 두 권만 남는다** — 책 두께가 곧 폭이라 넓히면 서가가 무너져 예외로 둔다. PR #118.
- [x] **초점 고리 통일** — 키보드 초점을 `2px 실선 + 바깥 2px`로. hud·manual 3px→2px, dacum 입력칸의 안쪽(-2px)→바깥 2px, decalcomania에 규칙이 아예 없어 새로 넣었다. 나머지 섹터는 이미 규격이었고, 실제 Tab으로 훑어 21곳 전부 2px/2px인 것을 확인했다(입력칸만은 자기 테두리·은은한 빛으로 표시하는 방식을 그대로 뒀다). PR #118.
- [x] **대학학과위키 머리말 단추** — `/univ/`의 커리어데칼코마니 단추를 설정 묶음 앞으로 옮겨 설정 묶음이 맨 오른쪽에 오게 했다(실측 오른쪽 끝 1252px — 다른 섹터와 같은 자리). PR #118.
- [x] **44px 미달 — 아직 남은 섹터** (2026-11-17 실측, 위 9건 검수 중에 드러남. 이번 이관 목록에는 없던 곳) — `/univ/` 32곳(36×36 단추·머리 브랜드·필터 칩) · `/cert/` 21~32곳(머리 브랜드 32 · 이용 안내 38 · 조건 칩 28) · `/theory/` 15곳 · `/dacum/` 13곳(검색칸·모듈 목록 40) · `/hud/` 12곳(탭 42·깔때기 18) · `/talk/` 8곳 · `/parsons/` 7~41곳(쪽 넘김·책갈피) · `/decalcomania/` 4곳(검색칸 40·자취 32) · `/grad/` 3곳(머리 브랜드·이용 안내·정보 단추) · `/labor/` 1~16곳. company·manual은 0이 됐고 library는 책등(폭 37~43px)만 남았다. → **2026-11-22 전 섹터 0**(C3-25 · PR #451, 남은 예외는 서재 책등과 파슨스 본문 글줄 안 용어 단추 `design/patterns/touch-physics.md` 끝 절).

## 4. 상위 모델 권장 작업 (판단이 필요한 것)

- [x] **대문 시드·매치 모드(2026-11-17 지시, 11-18 재설계)** — 1차 CP1·CP2·CP3를 PR #144·#145·#146으로 머지한 뒤, 태화님 실기기 지적 6건(레버 회전→수직 낙하·롤링 0.62→1.2초·동전 두께·포물선 없음·네온 카드/카드 밖 슬롯·덱 스크롤 초기화와 꽂힌 자료 이탈)을 반영해 PR #147(레버·동전 재제작·다이얼 끌기) · #148(무대·카드 전면 재설계·레버 수직·롤링 1.2s·얇은 동전 포물선) · #149(덱 스크롤 유지·꽂힌 자료 고정·플로팅 카드)로 다시 머지. 검수는 6해상도 × 밝게/어둡게, 라이브 4조합.

- [x] **서재 색인화** — 권 수만큼 길어지던 「소장 목록」을 「서가 색인」(주제 칩 → 그 책장으로 이동, 휴대폰은 고른 단의 책 제목)으로 교체. 390 화면 9.77 → 2.48, 1280 화면 5.73 → 2.73(3단 책장 자체가 1,440px라 남는 값 — 책 높이를 줄이는 것은 책등 글자 가독성 때문에 하지 않음).
- [x] **서재 색인 목차 깜빡임(휴대폰)** — 색인 칩을 고르면 책장이 넘어가는 동안 스크롤 프레임마다 지나치는 단으로 `setCase`를 불러, 그때마다 목차(`#idxPanel`)를 `innerHTML`로 갈아 끼웠다. 새 항목이 등장 모션(`.jc-in`)을 다시 타서 **목차가 사라졌다 나타나기를 0.4초에 5번** 했고, 아이폰 주소창이 접힐 때 오는 `resize`마다 책장 `scrollTo`+목차 재그리기가 겹쳐 스크롤할 때마다 화면이 튀었다. → 단은 **책장이 멈춘 뒤 한 번만** 고르고, 고른 단이 그대로면 목차를 다시 그리지 않으며, 목차는 `data-jc-still`(등장 모션·전역 재탐색 제외), `resize`는 책장 폭이 바뀔 때만(`ResizeObserver`). 실측 390x844: 칩 선택 1회에 목차 재그리기 7회→1회, 스크롤·리사이즈 중 재그리기 0회·좌표 변동 0px·콘솔 오류 0·가로 넘침 0. PR #120.
- [x] **옛 섹터 머리말 합치기** — `/dacum/` `/hud/` `/manual/` `/theory/` `/vpi/`의 사이트 머리띠를 없애고 첫 화면 단추(`.jc-ib`)를 섹터 머리말 첫 줄 맨 앞에 넣어 한 줄로. 머리말 안의 44px 미달(용어 단추·이론 위키 메뉴·⋯ 단추·DACUM 처음으로)도 함께 정리.
- [x] **제목 글자 체계** — 첫 화면 큰 제목을 `clamp(28px,1.9vw + 20.5px,42px)` · 굵기 850 · 자간 -.045em · 줄 높이 1.25로 통일(자격증·기업·대학원·노동시장·취업 현위치·환승노선도·대학학과·서재, 이론 위키는 크기만). 도구 화면 제목 18px(상담 HUD·매뉴얼). 규격은 `assets/shell.css` 머리 주석, `look.js`가 잰다. 남은 것: `/dacum/` 큰 제목(글꼴 통일 뒤에), `/vpi/` 긴 제목.
- [x] **섹터끼리 이어 보기** — 섹터 장부를 `assets/tools.js` 한곳으로(대문 `TOOLS`도 여기서 읽음). 주제로 이어지는 짝은 `JC_LINKS`(방향 없음 → 양쪽에 똑같이 보임). 본문 아래 「이어 보기」 줄은 `assets/next.js`, `core.js`가 대문이 아닌 화면에서 불러온다.
- [x] **환승노선도 순행 ① 화면 분량** — 출발역의 세 묶음(출발 유형 · 조건 · 가진 것)을 탭으로. 휴대폰은 유형 설명을 고른 것만 펼침. 공용 검수: 360 2.4 · 390 2.0 · 820 1.2 · 1280 1.5 · 1600 1.3 통과, 1024×768만 1.7(기준 1.6). 전에는 390 4.30 · 1280 2.57. 탭 이름 아래에 고른 것(「첫 출발」「2개 고름」)을 적는다.
- [x] **브리핑 큰 화면 1.75화면** — 핵심 수치 카드(높이 230)와 이슈 카드(727)가 남는다. 수치 카드의 꺾은선·배지·출처 줄을 줄이는 설계가 필요(자료 모양은 피클 몫이라 화면에서만). → **1280 1.64 → 1.49**(C3-07 · PR #451, ≥1100px에서 「메인테마」 띠를 탭 줄 오른쪽에 붙이고 1100~1399px은 띠 설명을 접음).
- [x] **환승노선도 「텍스트 파일로 저장」** — 내보내기 금지 지침과 겹친다. 태화님 판단은 **삭제**(2026-11-17). ④의 단추·클릭 분기·`summaryText()`를 모두 지웠고, 「미리 받기」는 유지했다. PR #115.
- [x] **「미리 받기」(core.js)** — 다른 화면 링크에 손이 닿으면 그 화면 문서를 일찍 불러 두는 기능. 태화님 판단은 **유지**(2026-11-17, 환승노선도 .txt 삭제와 함께 확인). 기기에 자료를 보관하는 장치가 아니라 화면을 미리 불러 두는 것뿐이라 §1의 금지 지시와 겹치지 않는다.
- [x] **대문 순서·반원 다이얼·서재 끌기(2026-11-17 지시)** — `JC_TOOLS`의 21·22 자리를 바로잡고(22번이 먼저 나왔다), 대문 점 인디케이터를 반원 다이얼(±3칸 7개·수평선·수심 밑 감춤, 44px 충족)로 바꾸고, 서재 책장에 마우스 끌기를 붙였다. 실측: 대문 44px 미달 22~25곳 → 0, 화면 분량 390 1.76·1280 1.40, 오류·넘침 0. PR #128.
- [x] **22번 포트폴리오 편집실 신설 & 법전 23번 재배치(2026-11-17 지시)** — 편집대 네 칸(스캔·컷·조립·검문소) + 상담사·강사 모드, 대문·보드·패치노트 순서를 21 면접 → 22 포트폴리오 → 23 법전으로 맞췄다. 실측: 6 해상도 12조합 오류·넘침·44px 미달 0, 분량 1280 1.07·390 1.52. PR #129.
- [x] **대문 22·23번 문구·설명 길이 통일(2026-11-17 지시)** — 22·23번은 `index.html`의 `NAV`에 줄이 없어 「짧은 이름 + 자료를 펼쳐」(12자·9자)와 섹터 소개글 전문(138자·117자)으로 채워져 있었다. 22번 「포트폴리오를 엮어」(8자)·51자, 23번 「법령을 찾아」(5자)·51자로 맞추고 `NAV` 주석에 길이 예산(문구 3~10자·설명 35~62자)을 적었다. 실측: 설명 칸 높이 390 192·165→82(1~21번 82~110 안) · 1280 192·168→101, 롤링 중 「이 자료 열기」 Y 흔들림 390 110→27px · 1280 101→0px. 남은 27px은 1~21번의 3줄/4줄 차이다(태화님 판단 대기). PR #132.
- [x] **포트폴리오 편집실 트랙 선반·스캔 인스펙터·재생헤드·차별화 포인트(2026-11-17 지시)** — ① 03 트랙 조립 선반의 「빈 트랙 / n자」를 monospace에서 본문 글씨로(12.5px·650·행간 1.3), 카드 44→50px·하단 여유 0→6.48px, 휴대폰은 3×2로 펴 이름 전체 표시 ② 하단 타임라인·소스 클릭 때 `renderInsp()`·`renderHeads()`가 빠져 인스펙터가 표지에 고정되던 버그(→ `goScene()` 하나로 모니터·소스·타임라인·인스펙터·카운터 동기화) ③ 장면 선택 시 재생헤드를 칸 정가운데로(4·17·44·72·86초) + 클립 실제 좌표 기준 배치(퍼센트 방식은 짧은 칸에서 최대 6px 어긋남) ④ 「프로젝트 1」→「프로젝트」 ⑤ 상담사·강사 차별화 포인트를 번호 배지 + 한 줄 제목 + 근거 문장 카드로(600~1239 2열·휴대폰/사이드 1열). 실측 195항목 통과: 잘림 0·넘침 0·오류 0, 인스펙터 1/5·3/5·5/5 전환 확인, 재생헤드 중심 오차 0.05px 이내, 화면 분량 390 1.63·1280 1.29. PR #134.
- [ ] 포트폴리오 편집실 실기기 확인 — iOS 사파리 인스펙터 시트 전환·재생헤드 드래그(주소창 접힘), 갤럭시 가로 릴 스냅·비교대 손잡이.
- [x] **22번 편집실 튜토리얼 스크롤바·높이 흔들림(2026-11-17 지시)** — 팝업 본문이 `overflow:auto`인데 스크롤바를 감추지 않았고, 단계마다 카드 높이가 달라(1280 카드 502→464→410→408→454, 390 508→470→416→390→460) 뜨고 지며 화면이 움직였다. ① 가장 긴 단계의 높이를 재어 본문 최소 높이로 고정(`tutFit()`) ② 본문 스크롤바 감춤(`scrollbar-width:none`·`::-webkit-scrollbar`) ③ `dvh`→`svh`로 주소창 접힘에도 카드가 자라지 않게 ④ 세로가 모자란 화면(가로 폰)은 본문 아래를 흐리게(`.cut`). 실측 6해상도×열기·5단계·닫기: 스크롤바 0·카드 높이 변동 0.00px·레이아웃 시프트 0·오류 0·가로 넘침 0.
- [x] **22번 편집실 튜토리얼 그림 움찔(2026-11-17 지시)** — 원인이 둘이었다. ① 공용 `prefs.js`의 등장 모션(`.jc-in`: 10px 내려간 0.985배에서 0.34초에 자리 잡음)이 단계마다 새로 그리는 그림·제목·본문에 붙어, 넘길 때마다 내용이 **10~11px 내려갔다 돌아왔다**(사용자가 본 “이미지가 로딩되며 움찔”). 본문(`#tutBd`)을 `data-jc-still`로 등장 모션·전역 재탐색에서 뺐다. ② 그림 상자 높이가 단계마다 154·116·62·60·106px이라 아래 글이 최대 **79.96px** 뛰었다. `tutFit()`이 다섯 단계의 그림·제목·본문 높이를 재어 가장 큰 값으로 묶고(`--tut-fig-h`·`--tut-t-h`·`--tut-p-h`, 그림은 상자 안 가운데 정렬), 잴 때는 카드 밖(body) 임시 상자를 쓴다(카드의 `scale(.99)` 전환이 높이를 0.99배로 재게 한다). 글자가 바뀌며 25.7px 움직이던 주 단추는 `min-width:92px`로 고정. 단계 글자의 웹글꼴 조각(Pretendard dynamic-subset)은 열기 전에 미리 받아(`tutPreload`) 늦게 도착하는 글줄 밀림도 없앴다. 실측 390×844·1280×800: 단계 1→5 전환의 0·16·50·120·250·500·900ms 모든 시점에서 그림·제목·본문·안내·이전/다음 단추·카드 좌표 변동 **0.00px**(전 79.96px), CLS 0, 콘솔 오류 0. 320×640·콜드 로드 직후 열기·창 크기 변경 뒤·이전/키보드/닫기도 같은 값, 가로 넘침 0. PR #141.
- [x] 서재·대문·DACUM의 Tailwind 실행형 CDN — 처음 열 때 꾸밈이 늦게 붙고, 검수 환경에서는 막혀 깨져 보인다. 쓰는 꾸밈만 뽑아 정적 CSS로 바꾸는 방안 검토. → **정적 CSS로 뽑음**(C3-26 · PR #451, `library/tw.css` 10.4KB·`dacum/tw.css` 9.4KB, `cdn.tailwindcss.com` 스크립트 0).

- [x] **신산업 브리핑(18번) 신설(2026-11-19 지시)** — `Emerging Industry` 3단 지면·시장 도표·섹터 필터·달력(최소 2026-11, 현실의 이번 달까지 자동 확장)·직무분석 5칸 팝업 + 2026-11-01~11-19 19일 아카이브(기사 57·도표 39·직무 39). 넘버링 18번 편입(19~24 밀기), 시드 12칸. PR #164·#165.
- [x] **박스·버튼 안쪽 여백 전수(2026-11-19 지시)** — 각 섹터의 `button{padding:0;text-align:inherit}` 리셋 위에 테두리·배경만 입힌 요소들(브리핑 3단 탭 좌우 0px, 신산업 직무 시트 「닫기」)이 원인이었다. 실측 감사(390×844·1280×800 × 밝게·어둡게, 25화면) 30개 선택자 244건 → **0건**, 360·390·820·1280·1600 × 25화면 125조합 가로 넘침 0·오류 0. 3단 탭이 두 줄로 깨지지 않게 「③ 상담 시사점」은 화면에 「③ 시사점」·전체 이름은 `aria-label`. `DESIGN.md` §1-5·§3-5에 기준 명문화. 캡처 `downloads/padding-audit-2026-11-19/`. PR #175.
- [x] **자료 선반 번호 정렬(2026-11-19 지시)** — 시드·매치 선반이 `mo` 순서라 01→12→03으로 섞여 보였다. `listFor()`를 `no` 오름차순으로, 꽂은 뒤·뺀 뒤에도 유지. PR #166.
- [x] **비서 내 대화 기록함·진행 단계(2026-11-19 지시)** — 「대화 내역 자기만 볼 수 있게 목록·과거 대화 보기」 + 「묻기 클릭 때 검색 중·정리 중·추론 중·작성 중 표시」. 표 둘(threads·messages) RLS+권한 회수, Edge Function `history_*` 로만 접근(user_id 는 세션 토큰에서만), 화면 「지난 대화」 시트·`+ 새 대화`·이름/삭제/전체 비우기, 로그아웃은 브라우저 목록 + 계정으로 옮기기는 한 번 물어봄. 진행 단계는 서버 SSE `stage` + 첫 글자로 4칸. 실측 4조합+익명: 오류 0·넘침 0·44px 미달 0·네 단계 관찰·막대 흔들림 2px 이내. **SQL 적용·Edge Function 재배포 필요**. 캡처 `downloads/assistant-history-2026-11-19/`.

## 5. 보류 (지시가 있을 때만)

- 익명 오류 수집·자동 검사(CI) — 2026-11-16 태화님 판단으로 만들지 않음.

## 6. 금지 (다시 꺼내지 않는다)

- 기기 보관·오프라인 열기(서비스 워커 등) — §1의 금지 지시. 시험판은 올리지 않고 버렸다.

- [x] 17번 브리핑 CP3: 라이브 19일 전수 검수(390·1280 × 밝게·어둡게) + 스크린샷 `downloads/briefing-r2/` + 노션 개발일지·패치노트 (2026-11-19, PR #162·#163)
- [x] **독자 트랙 2 — 제도·법령 지식 그래프(2026-11-30 지시)** — `assistant/data/graph.json`(노드 169 · 엣지 367 · 지면 43개 전부 연결) · `assistant/graph.js`(질문 → 1~2칸 조회·검색 결과 병합) · `build_graph.py`(결정적 빌드·`--check`) · 회귀 36케이스 · `validate_repo.py` `graph` 검사. 원천 8곳(policy·law·first-year·kdt·manual·flow·index·cert)만으로 관계를 세우고 엣지마다 `src` 를 달았다.
  - [x] **비서 화면 배선** — `assets/assistant.js` 가 대화 탭에서 내 키가 있을 때만 `graph.js`+`graph.json`(약 148KB)을 받아, 질문에서 1~2칸을 펼쳐 ① 검색 근거 뒤에 그래프가 가리킨 섬터를 붙이고(최대 6개) ② 답 밑에 **「연관 제도·법령」** 2줄(예외·제한)을 조용히 보이며 ③ 같은 관계를 `body.graph` 로 서버에 보낸다. `index.ts` 는 `cleanGraph` 로 꺾쇠·줄바꿈을 지우고 6줄만 지침에 실어 «없는 관계를 만들지 않게» 한다.
  - [x] **잡음 다듬기** — 금액만 적힌 별칭(「300만원」·「50만원」)이 엉뚱한 조건 노드를 앵커로 잡던 것을 빼고, 화면·지침은 1칸 관계를 먼저 싣는다. 같은 제한을 예외 줄이 이미 말했으면 겹친 줄은 뺀다.
  - [x] PR **#635** 스쿼시 머지 **`885a50b8`** — 화면 배선·잡음 다듬기·생계급여 예외 보완을 한 커밋으로. CI 3종 초록 · `main` ci-gate 초록 · `deploy-edge` 성공 · 라이브 확인.
