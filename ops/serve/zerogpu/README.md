# ZeroGPU 서빙 준비 (2026-11-28 · 인스팅트) → 2026-12-22 개통·실측 → LoRA v20 어댑터 연결(피클)

> MCL Goal · 서빙 확정안 1단: Hugging Face Spaces **ZeroGPU 무료 호스팅**.
> Ccttsi 계정 생성 30일 조건으로 **2026-12-22부터** 스페이스 생성이 가능하다(생성 API 402 응답으로 확인).
> **2026-12-22 10:10 KST 개통** — 스페이스 `Ccttsi/witw-qna-serve` RUNNING · 하드웨어 `zero-a10g` · 실측 완료.
> 결정 근거·비교 실측 전문: 노션 「FTN-2 · LLS-1 서류 조사」 페이지 + 「📓 MCL Goal 진행일지」 LLS-1 행.

## 배경 (확정된 것)

- 2026-11-28 태화님 「카드없이가자」 — 카드가 필요한 경로(Modal 크레딧, 오라클 즉시 개통)는 탈락·보류.
- ZeroGPU 무료 호스팅: 계정 생성 30일 경과 필요. Ccttsi 계정은 2026-11-22 00:48:09Z(09:48 KST) 생성 → **12-22 09:48 KST**부터 가능.
- 무료 쿼터: GPU 5분/일(첫 사용부터 24시간 뒤 리셋), ZeroGPU 스페이스 최대 2개.
- 공개 ZeroGPU 스페이스 「사용」은 지금도 가능(5분/일) — 실측으로 확인(27B 채팅 웜 5.6초).
- 비교군 실측(2026-11-28, Cloudflare Workers AI @cf/qwen/qwen3.8-27b): 사고 끄기 6.2초·608자 완결,
  사고 켜기 16.7~30.4초. 카드 없이 지금 쓸 수 있는 호스팅 대안.

## 파일

| 파일 | 역할 |
|---|---|
| `space/` | HF 스페이스 본문(`app.py`·`requirements.txt`·`README.md`) — 이 폴더째 업로드 |
| `deploy.py` | 스페이스 생성(`space_hardware="zero-a10g"`) + 업로드 |
| `measure.py` | 콜드스타트·웜 실측 러너 (gradio_client 2.x `Client(계정/이름, token=…)`·옛 `hf_token` 인자 둘 다) |
| `prompts/measure_prompts.json` | 실측 프롬프트 세트 (p1~p4는 Cloudflare 비교군과 같은 문장, p5~p6은 근거 포함) |

## 모델

- **Qwen/Qwen3-4B-Instruct-2507** — Apache License 2.0
  (모델 리포 LICENSE 파일: https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/blob/main/LICENSE, 2026-11-28 확인)
- bf16 약 8GB → ZeroGPU(공유 RTX Pro 6000 half · 48GB)에 충분히 들어간다.
- 사고(thinking) 없는 Instruct 계열이라 한국어 상담 문답에 바로 쓴다.
  학습(FTN) 뒤에는 `WITW_LORA_ADAPTER` 환경변수에 어댑터 리포 ID를 넣어 병합 서빙한다.
- **2026-12-22 어댑터 연결 완료 — FTN-4 v20(불합격 1항 · FTN-4 판 중 최고)** 을 HF 비공개 모델 리포
  `Ccttsi/witw-ftn4-v20-adapter` 로 올려 스페이스 변수 `WITW_LORA_ADAPTER` 에 넣었다(아래 «LoRA 어댑터 v20 연결» 절).
  base 실측(10:17 KST)은 어댑터 없이 잰 값이다.
- 2026-12-22 스페이스 빌드 환경(requirements.txt 고정값): python 3.10.13 · torch 2.13.0 · transformers 5.20.2 ·
  spaces 0.52.1 · gradio 6.34.0 · accelerate 1.15.0 · peft 0.21.3.

## 2026-12-22 실행 기록 (실제로 한 것)

1. 사전 점검: 계정 `Ccttsi` 30일 경과(12-22 09:48 KST), HF 토큰 `/workspace/.secrets/hf_token`(이름 `witw-zerogpu`, WRITE, 12-09 발급)으로 `whoami-v2` 200. **토큰 값은 어디에도 쓰지 않는다(CONSTITUTION 3-2).**
2. `HF_TOKEN=... python3 ops/serve/zerogpu/deploy.py Ccttsi/witw-qna-serve` — 생성 성공(402 없음), 하드웨어 `zero-a10g`(current=requested), upload 완료. 빌드 01:10:50Z~01:11:40Z, 첫 서비스 01:12:14Z.
3. 첫 호출이 transformers 5.x에서 `AttributeError`로 실패 → 스페이스 `app.py`에서 `apply_chat_template(..., return_dict=True)`의 `input_ids`·`attention_mask`를 꺼내 쓰도록 고침. 같은 김에 ZeroGPU 권장 규칙 반영: `import spaces`를 torch보다 먼저, 모델을 모듈 범위에서 `.to("cuda")`, `duration` 120→60초(무료 쿼터 300초·요청당 상한 120초, 실측 최악 콜드 8.2초·웜 최대 16.5초).
4. `measure.py Ccttsi/witw-qna-serve --rounds 2` — 아래 실측. `--rounds 2`는 무료 쿼터 300초 안에 안전히 들어오게 고른 횟수다.
5. 기능 확인용 웜 2회(p3·p5 전문 확인) — 합계 약 24초. 이날 사용량 약 120초/300초.

### 실측값 (2026-12-22 10:17 KST · Space 재시작 직후 첫 호출=콜드 · greedy)

| 프롬프트 | 콜드 | 웜 | 글자 수 | 완결성 |
|---|---|---|---|---|
| p1-cf-1 | 8.2초 | 5.9초 | 311자 | 완결 |
| p2-cf-2 | — | 7.8초 / 7.8초 | 432자 | 완결 |
| p3-cf-3 | — | 16.2초 / 16.5초 | 867자 | 완결(결론 문장까지 — 800토큰 상한에서 잘린 것 아님) |
| p4-cf-short | — | 8.5초 / 8.4초 | 435자 | 완결 |
| p5-evidence-wage | — | 4.7초 / 4.6초 | 215자 | 완결. 첫 문장 «위반 아님» vs 끝 «위반입니다» 엇갈림(base 한계) |
| p6-evidence-ei | — | 1.1초 / 1.3초 | 33자 | 완결 |

- 같은 질문을 두 번 물으면 글자까지 같다(`do_sample=False`).
- **Cloudflare 비교** (@cf/qwen/qwen3.8-27b, 11-28): p1 16.7초(잘림) · p2 17.7초 · p3 30.4초 · p4 사고 끄기 6.2초·608자.
  ZeroGPU Qwen3-4B는 p1~p3에서 2~3배 빠르고, p4는 CF 6.2초·608자 vs ZeroGPU 8.4초·435자로 비슷하다.
- **하루 처리 건수**(무료 300초/일): 웜 평균 7.4초(p1~p6) → 300÷7.4 ≈ 40건/일(이론) · p1~p4 평균 9.6초 → 약 31건/일.
  `@spaces.GPU(duration=60)`의 사전 확인은 «남은 쿼터 < 요청 60초»에서 막히므로 실질 상한 ≈ (300−60)÷7.4 ≈ **32건/일**.
- 콜드스타트 8.2초에는 GPU worker 첫 호출의 가중치 VRAM 스트리밍+생성이 들어 있다(모델 적재·pack 약 35초는 스페이스 시작 때 별도).

## 2026-12-22 · LoRA 어댑터 v20 연결·실측 (11:01~11:03 KST)

태화님 「좋을대로해줘 가장 lls 프로젝트에 맞게」 위임 → FTN-4 판 중 성적이 가장 좋은 **v20**(불합격 1항 · 84/84 스텝 완주 ·
173.1분 · 2026-12-04 `COMPLETE` · PR #753 머지 `aaf31112`)을 HF에 올려 스페이스에 병합했다.

- **HF 모델 리포**: `Ccttsi/witw-ftn4-v20-adapter` — **비공개(private)** 모델 리포. 원본은 `/workspace/ftn4-v20-out/out/adapter/`
  (Kaggle 비공개 데이터셋 `ccttsi/witw-ftn4-eval-v20` 과 같은 파일).
  - `adapter_config.json`(1,183B) · `adapter_model.safetensors`(**132,187,888 B = 126.1 MiB**, sha256 `80b68b85…62f5e7`) ·
    `tokenizer.json` · `tokenizer_config.json` · `chat_template.jinja` · 모델 카드 `README.md`(base·출처·평가 수치).
  - 리포 커밋 `3acf27b0`. LoRA r=16 · alpha=32 · 7개 모듈 · base `Qwen/Qwen3-4B-Instruct-2507`(Apache-2.0).
- **스페이스 설정**: 변수 `WITW_LORA_ADAPTER=Ccttsi/witw-ftn4-v20-adapter` · 시크릿 `HF_TOKEN`(값 없음 — `witw-zerogpu` 토큰.
  비공개 리포를 읽는 데만 쓰고 huggingface_hub 이 환경변수에서 읽는다).
- **첫 재기동은 실패(RUNTIME_ERROR)** — `peft` 의 `infer_device()` 가 ZeroGPU 에뮬레이션의 `torch.cuda.is_available() == True` 를
  보고 `"cuda"` 를 골라, `@spaces.GPU` 밖(모듈 적재 시점)의 `safe_load_file` 이 `RuntimeError: No CUDA GPUs are available` 로 죽었다.
  → `space/app.py`: `PeftModel.from_pretrained(model, ADAPTER_ID, torch_device="cpu")` 로 CPU 에서 읽어 병합한 뒤 바로 아래
  `.to("cuda")` 로 넘긴다. 스페이스 커밋 `dad35a04`.
- **재기동 성공** — `stage=RUNNING` · `hardware=zero-a10g`. 실행 로그:
  `[witw] LoRA 어댑터 병합: Ccttsi/witw-ftn4-v20-adapter` → `adapter_config.json`·`adapter_model.safetensors`(132MB) 내려받기 →
  `[witw] 모델 적재 완료(cuda)` → `ZeroGPU tensors packing: 8.04G`(4.09GB/s).

### 어댑터(v20) 실측 — 2026-12-22 11:01~11:03 KST · `rounds=1` · greedy · 기본 지침(1문장)

| 프롬프트 | base 콜드 | base 웜 | **v20 콜드** | **v20 웜** | base 글자 | **v20 글자** |
|---|---|---|---|---|---|---|
| p1-cf-1 | 8.2초 | 5.9초 | **12.4초** | 10.7초 | 311 | **519** |
| p2-cf-2 | — | 7.8초 | — | **7.6초** | 432 | **405** |
| p3-cf-3 | — | 16.2초 | — | **5.3초** | 867 | **235** |
| p4-cf-short | — | 8.4초 | — | **7.1초** | 435 | **349** |
| p5-evidence-wage | — | 4.6초 | — | **6.6초** | 215 | **317** |
| p6-evidence-ei | — | 1.3초 | — | **4.3초** | 33 | **159** |

- 「v20 콜드」는 스페이스 재기동 뒤 첫 호출(p1-cf-1 12.4초) 하나뿐이고 나머지는 모두 웜이다. `measure.py --rounds 1 --ids …`
  (이번에 `--ids`·`--full` 옵션을 더했다 — 하루 300초 쿼터 안에서 골라 잴 때).
- 같은 질문 재호출(p1·p5)은 글자까지 같다(greedy) — p1 웜 10.7초 · p5 웜 7.1초.
- 길이·시간: p1·p5·p6 은 답이 길어져 웜이 4~7초 늘었고, p3 은 867 → 235자로 짧아져 16.2 → 5.3초.
- **p5 자기모순**: base 는 첫 문장 «위반 아님» · 끝 «위반입니다» 로 엇갈렸는데, v20 은 처음·끝 모두 «위반 아님» 으로 일관됐다.
  다만 **결론 자체는 여전히 틀렸다** — 시급 9,000원 < 감액 최저임금 9,288원이므로 «위반» 이 맞다. 게다가 «10,320원을 초과하지
  않으므로» 같은 틀린 이유를 댄다. 이 측정은 기본 지침(DEFAULT_INSTRUCTION 1문장)으로 물은 것이라 FTN-4 평가의 1,754자 지침과
  다르다 — 지침·근거 조립이 제대로 된 desk-ask 경로에서의 재확인은 다음 과제.
- v20 답 끝에는 학습 표기 `[[REFS:]]` 가 붙는다(base 는 없음). `/api/desk-ask` 의 `splitRefs()` 가 떼어 내므로 화면에는 나가지 않는다.
- 쿼터: 이날 사용 ≈ 181.3초 / 300초(base 실측·확인 ≈ 123초 + v20 실측 8응답 ≈ 58.3초) → 남은 118.7초 · 리셋 2026-12-23 10:13 KST.
- 실측 원자료: `/workspace/zerogpu-run/results_v20_core.json` · `results_v20_rest.json` · `results_v20_warm.json`

## 연동 — `/api/desk-ask` 의 ZeroGPU 갈래 (위트 자료실 비서 무료 경로·일다리 공용)

- `functions/api/desk-ask.js` 에 `callZeroGPU(env, chat)` 를 추가했다. Space 의 Gradio API
  (`POST {ZEROGPU_URL}/gradio_api/call/v2/generate` → `GET {ZEROGPU_URL}/gradio_api/call/generate/{event_id}`) 를 부른다.
- **켜는 조건: Cloudflare Pages 환경변수 `ZEROGPU_URL`** (예: `https://ccttsi-witw-qna-serve.hf.space`). 없으면 이 갈래는
  아예 건너뛰고 배포 전과 동작이 같다. `HF_TOKEN`(시크릿)이 있으면 Authorization 으로 실어 Ccttsi 계정의 하루 쿼터로 세고,
  없으면 비로그인 쿼터로 센다.
- 순서: `ZEROGPU_ORDER` 가 `first` 면 Groq 보다 먼저, 그 밖(기본)이면 Groq → Workers AI 가 모두 막혔을 때만. 어느 경우든
  실패·쿼터 초과·30초 시간 초과는 조용히 다음 갈래로 내려간다(기존 `{ ok:false, fallback:true }` 폴백 그대로).
- 스페이스 `app.py` 의 `build_messages` 는 `question` 이 비면 `evidence` 글을 user 메시지로 그대로 쓴다 —
  desk-ask 가 자기 `chat.system`·`chat.user` 를 그대로 넘기는 길이다(실측 프롬프트는 question 이 늘 있어 기존 조립 그대로).
- **태화님 몫**: ① Cloudflare Pages(위트·일다리 프로젝트)에 `ZEROGPU_URL`(필요하면 `HF_TOKEN` 시크릿) 등록 —
  `/workspace/.secrets/` 에 Cloudflare API 토큰이 없어 자동 등록은 하지 않았다(대시보드에 붙여넣을 값은 보고 참고)
  ② `ZEROGPU_ORDER` 결정(하루 ~32~40답뿐이라 기본 `last` 는 기존 체인이 막혔을 때만 쓴다)
  ③ ~~어댑터 선택·HF 업로드~~ → 2026-12-22 v20 연결 완료(위 «LoRA 어댑터 v20 연결» 절)
  ④ 옛 11-28 동일 이름 HF 토큰(`instinct-spaces`) 폐기 여부.

## 12-22 당일 절차 (참고 — 이미 실행됨)

1. 사전 점검: 계정 30일 경과 확인, HF write 토큰 `/workspace/.secrets/hf_token` → `export HF_TOKEN=$(cat /workspace/.secrets/hf_token)`.
2. `HF_TOKEN=... python3 ops/serve/zerogpu/deploy.py Ccttsi/witw-qna-serve`
3. 스페이스 RUNNING 확인 → `HF_TOKEN=... python3 ops/serve/zerogpu/measure.py Ccttsi/witw-qna-serve --rounds 2 --out results.json`
4. 결과는 노션 조사 페이지 + MCL Goal 진행일지(LLS-1)에 기록.

## 실측 정의

- **콜드스타트**: 스페이스 재시작 직후 첫 호출(GPU worker 첫 기동 + 가중치 VRAM 스트리밍 + 생성). 4B bf16 8.04GB.
- **웜**: 이어서 호출, 프롬프트당 반복.
- **완결성**: 답이 중간에 잘리지 않고 끝나는지, 글자 수. p3는 800토큰 상한에서 끝났지만 결론 문장까지 완성된 답이었다.
- **하루 운용 추정**: 실측 웜 평균 7.4초 → 이론 40건/일, 실질 상한 약 32건/일(위 계산).

## 지키는 선

- 비밀값·내부 ID 커밋 금지(CONSTITUTION 3-2) — 토큰은 `/workspace/.secrets/hf_token` 파일과 `HF_TOKEN` 환경변수로만 쓰고, 다른 곳에 사본을 만들지 않는다. 문서·PR·노션에는 이름만 적는다.
- 내담자 개인정보 입력칸을 만들지 않는다(CONSTITUTION 3-3) — 스페이스 안내 문구에도 명시.
- 이 폴더 밖의 파일은 건드리지 않는다(병렬 작업 규칙 — validate_repo.py는 #567·AUP-8 CP6 영역) — 단, 12-22 연동에서 `functions/api/desk-ask.js`·`desk/app.js`·`docs/DEPLOY.md`만 추가로 손댔다.
