# FTN-3 학습 준비 — QLoRA 입력·노트북·실측 (2026-11-29 · 피클)

> MCL Goal · FTN(진짜 파인튜닝) FTN-3 의 **사전 구축**입니다. 문답집(FTN-1)이 눈검수를 통과하면
> Kaggle 무료 GPU 에서 그대로 돌려 LoRA 덧붙임 층을 만듭니다.
> 기준 문서: 노션 「FTN — 진짜 파인튜닝 하부계획」 FTN-2·FTN-3, 「FTN-2 · LLS-1 서류 조사」.
> 기본 모델을 고른 근거는 [`../MODEL_COMPARISON.md`](../MODEL_COMPARISON.md) 에 있습니다.

## 파일

| 파일 | 역할 |
|---|---|
| `sft_format.py` | **학습·서빙 공용 프롬프트 조립 + 손실 마스킹.** system=지침, user=근거+질문, assistant=모범 답. `encode_supervised()` 가 프롬프트를 `-100` 으로 가린 labels 를 만든다 — 이 파일 하나가 모양과 손실 자리의 원본 |
| `prepare_sft.py` | FTN-1 문답(`train.jsonl`·`valid.jsonl`) → ChatML `messages` + `manifest.json`(통계·지문) |
| `citation.py` | **근거 고르기 다듬기(FTN-4 v18)** — 레코드마다 근거 목록 순서를 결정론적으로 섞고 `refs` 번호를 다시 매기며(«첫째를 고르면 맞는다» 지름길 끊기), 답이 이름으로 부른 자료를 인용으로 확정한다 |
| `distractors.py`·`distractors.jsonl` | **배경 자료 잡음 주입(FTN-4 v21~v24)** — 학습 근거에 «쓰지 않는 배경 조각»(theory·dacum·parsons·grad·library)을 유형별 비율로 끼워, «모든 근거는 답에 쓸 자료» 습관을 끊는다(§14-1·§16-2). v24 는 조각 수에 유형별 상한(안내·계산 3 · 제도 2 · 상담 1) |
| `textnorm.py` | **답 표기 정리(FTN-4 v22)** — 비표준 공백 → 보통 공백, 숫자 사이에 낀 공백 제거. 학습 답 조립·추론 노트북·서빙 스페이스가 같은 함수를 쓴다(§16-1·§16-3) |
| `numcopy.py` | **근거 값 사본(FTN-4 v23)** — 답의 숫자가 근거(과 질문)에 없고 같은 단위의 근거 값과 자릿수가 같으며 0.05% 안쪽이면 **근거의 값으로 맞춘다**(계산하지 않음). 학습 답 조립·추론 노트북·서빙 스페이스(`align_numbers`)가 같은 규칙(§18-2 ⑤) |
| `build_distractor_pool.py` | **«다른 도구» 조각 생성기(FTN-4 v23)** — `assistant/data/index.json` 섹터 문서 38곳에서 제목·한 줄 설명·화면 주소·태그로 `distractors.jsonl` 의 `kind: "tool"` 줄을 만든다(배경 30조각은 그대로 둠). `--check` 로 파일·생성기 갈라짐을 본다 |
| `measure_base.py` | FTN-2 기본 모델 한국어 실측 러너(4비트·같은 프롬프트·같은 조건) |
| `summarize_measure.py` | 실측 결과 JSON → `MODEL_COMPARISON.md` §3 의 표 숫자(묶음별 평균·한글·정답 적중) |
| `ftn2_measure.json` | FTN-2 실측 원자료 — Kaggle 커널 `ccttsi/ftn-2-base-ko-measure` 출력(2026-11-29 04:58 KST, 두 모델×9문항) |
| `ftn3_qlora.ipynb` | Kaggle QLoRA 학습 노트북(데이터 확인 → 4비트 → LoRA → 학습 → 병합 → 추론 검증) |
| `build_notebook.py` | 노트북 생성기 — ipynb JSON 을 손으로 고치지 않는다(고칠 때 여기를 고치고 다시 돌린다) |
| `test_train_scripts.py` | 자기시험 82건(v24) — GPU 없이 돈다(토크나이저가 없는 환경은 그 한 건만 건너뜀) |

## 1. 지금 상태 (2026-11-29 02:35)

- 학습 입력 **확정 train 438 · valid 52 (490건)** — 태화님 10% 눈검수 표본(50건) 승인(02:25 KST 「승인할게 학습 시작해」)
  뒤 `split.py --promote --approved mlc/qa/review-approved.json` 로 확정했습니다. 승인 근거·표본 ID·건수는 그 파일에 남아 있습니다.
- 초안 495건 가운데 AUP-5 검사기 통과 490건이 전부 확정됐고, 고침 필요 5건(`FTN1-CS-0055·0057·0122·0386·0387`)은 빠져 있습니다.
  `mlc/qa/train.jsonl`·`valid.jsonl` 이 확정 산출물이고, `mlc/qa/preview/` 는 초안 미리보기(모두 `status: draft`)로 그대로 남습니다.
- SFT 조립 **490건 전부 성공 · 빠진 0건**(v17 지문 `0baded4bcd4c2a5f`) — 산출물 `train.jsonl`·`valid.jsonl`·`manifest.json`.
  지침·근거·질문 글자 상한(4,200자)에 걸린 건 0, 시험 문항 겹침 0, 개인정보 모양 0, 거절 비중 24.5%.
- **인용 줄은 `refs`(1부터 세는 번호)를 그대로 씁니다**(2026-11-30 수정). v16 학습 입력은 `refs_line()` 이 +1 을 더해
  정답 인용이 한 칸 밀렸고(`e1` 0건), 그래서 FTN-3b v16 의 인용 적중이 90.3 → 66.5% 로 떨어졌습니다(FTN-4 §0).
  v17 입력의 인용 분포는 `e1` 283 · `e2` 77 · `e3` 48 · `e4` 32 · 인용 없음 140(거절 120 + 근거는 있는데 인용을 안 한 20)입니다.
- **v18(2026-12-01)** — 그 분포가 문제였습니다: `e1` 이 81%라 모델이 «첫째를 고르는» 습관을 배웠고(v17 답 248문 중 172문이 `e1`),
  안내 유형에서 AUP 에 8.6%p 모자랐습니다. `citation.py` 가 그 위치 지름길을 끊자 분포가 **`e1` 163 · `e2` 101 · `e3` 126 · `e4` 121(최다 32%)**,
  여러 근거 인용이 49 → 87건이 됐습니다. 지침 10번도 AUP `prompt.ts` 의 refs 규칙(최대 3개·첫 번째라는 이유로 고르지 않기)에 맞췄습니다.
  v18 지문은 `867f76dc2039a03d` 이고, 같은 지문이 `manifest.json` 에 남습니다.
- **v20(2026-12-03)** — v19 가 인용을 줄이는 쪽으로 학습된 것을 두 자리에서 고쳤습니다(FTN4_COMPARISON.md §12).
  ① 지침 10번을 «빠짐없이 인용 · 첫째라도 내용이 답이면 인용 · 첫째를 피하지 않기» 로 다시 쓰고(1,731 → 1,754자),
  안내 틀에 «추천한 자료의 근거 번호» 를 넣었습니다. ② `citation.py` 가 **자료 안내 문답**의 인용을 기대 섹터 근거로
  2개까지 채웁니다(`coverage_refs` — 46건). 그래서 자료 안내 인용 수가 «2개 이상 74%» 로 바뀌었습니다(v19 학습 입력은 1개가 84%).
  `max_seq_len` 은 2,560 → **3,072**, `time_budget_min` 220 → **240** — 2,560 에서 빠지던 12건(실측 20건 · 최대 2,745토큰)이 모두 들어갑니다.
  v20 지문은 **`44d3dad426b25484`** 이고, 토큰 실측은 전체 중앙 1,715 · 최대 2,745 · 3,072 초과 **0** 입니다.
- **v21(2026-12-06)** — v20 의 유일한 불합격 칸(«빼야 할 자료 인용» 3문)의 원인을 데이터에서 없앴습니다(FTN4_COMPARISON.md §14).
  학습 490건의 근거 목록에 배경 섹터(theory·dacum·parsons·grad·library)가 **정답일 때만** 들어 있고 잡음으로는 0건이었는데,
  서빙 입력은 248문 중 29문(11.7%)에 배경 조각이 섞여 왔습니다 — 모델이 «모든 근거는 답에 쓸 자료»로 배운 자리입니다.
  ① 새 `distractors.py` 가 **유형별 비율(안내 30%·상담 30%·제도 5%·계산 5%)로 배경 조각 1개를 결정론적으로 주입**합니다(52건).
  ② 지침 10번에 «배경 자료는 이름 부르기·곁들이기·인용 금지»·«하나면 하나만»을 넣고(1,754 → **1,952자**), 안내 틀은 «추천 자료 1~3개(하나뿐이면 하나)»로 바꿨습니다.
  v21 지문은 **`867b0555a599330d`**, 토큰 실측은 전체 중앙 1,841 · 최대 2,918 · 3,072 초과 **0** 입니다.
  `prepare_sft.py --no-distractors` 로 v20 과 같은 근거 목록을 재현할 수 있습니다.
- **v24(2026-12-09)** — v23 이 남긴 세 자리(상담 인용 72.0 · `INT-CR-003`·`INT-YTH-016` · `NUM-010`)를 고쳤습니다(FTN4_COMPARISON.md §20).
  ① 지침 2,122 → **2,239자**(토큰 +80) — 상담 진행 틀 ④ «인용은 상담에 쓴 근거만(배경 제외)»(상담 밖 근거까지 좁혀 상담이
  72.0 으로 내려앉은 자리, §19-4)을 **«답에 쓴 근거 모두 — 상담 밖 제도·자격·화면 근거도 넣고, 배경(theory·dacum·library·
  grad·parsons)만 뺍니다»** 로 바꿨고, 계산 틀 ④ 에 **«질문의 말이 근거와 달라도(평균임금↔기초일액) 같은 값을 가리키면
  근거의 값으로 답하고, 값이 있으면 «자료 없음»으로 닫지 않습니다»**(`NUM-010`), 7번에 **낱말 표준 표기**
  («최저임금·시급·기준일급·유급주휴» — 글자 깨짐 §19-6)를 넣었습니다. 10번의 겹치던 두 문장은 하나로 줄였습니다.
  ② `distractors.py` — 배경 조각에 **유형별 상한**(안내·계산 3 · 제도 2 · **상담 1**)을 걸었습니다(`COUNT_CAP`).
  비율·소금은 v23 그대로라 조각 수만 줄어 **114건 157조각**(v23 189) · 상담 2조각 이상 **0건**(v23 12건).
  ③ `max_seq_len` 3,072 → **3,200**(지침이 늘어 최대 **3,147**토큰 — 3,072 면 긴 12건이 통째로 빠진다) · `MAX_CHARS_DEFAULT`
  4,200 → **4,400**(`FTN1-CS-0062` 한 건이 4,288자). `time_budget_min` **260**·`no_repeat_ngram_size` 8·`numcopy.py`·`textnorm.py` 는 그대로.
  v24 지문은 **`76b254105acf8b81`**, 토큰 실측은 전체 중앙 2,062 · 최대 **3,147** · 3,200 초과 **0** 입니다. 자기시험 **82건**.
- **v23(2026-12-09)** — v22 가 남긴 세 자리(수치 «사본» · `INT-CR-003` · 안내 도구 고르기)를 고쳤습니다(FTN4_COMPARISON.md §18).
  ① 지침 2,122자 — «근거에 이미 적힌 값은 다시 곱하지 않는다 · 같은 값은 글자까지 같게», «어디서 확인·신청하나 → 그 화면
  (고용24 등) 근거를 첫째로, 낱말만 겹치는 제도·자격 자료는 첫째로 두지 않는다», 상담 진행 틀 «인용은 상담에 쓴 근거만(배경 제외)».
  ② `distractors.py` — 배경 **1~3조각**(서빙 분포 1·2·3·5 를 따름, 114건 189조각) + **«다른 도구» 조각 38개** 풀(색인 섹터 문서)
  을 섹터 짝 `CONFUSABLE`(제도 매칭↔고용24 안내판↔자격증 도감↔환승노선도 …)로 **63건**(안내 40·제도 11·상담 11·계산 1) 주입.
  ③ 새 `numcopy.py` — 답의 숫자가 근거 값과 한 글자 차이면 근거 값으로 맞춘다(계산 없음). 학습 답 490건에서는 바뀐 답 **0**,
  v22 답에 걸면 14문 25자리가 바뀌고 원천 값 대조가 **28/32 → 32/32** 가 됩니다.
  `time_budget_min` 260 · `no_repeat_ngram_size` 8 · `textnorm.py` · `max_seq_len` 3,072 는 그대로. v23 지문은 **`2c7a4fa997bf9b8f`**,
  토큰 실측은 전체 중앙 1,989 · 최대 **3,067** · 3,072 초과 **0** 입니다. `--no-tool-noise` 로 v22 의 배경 잡음만 재현할 수 있습니다.
- **v22(2026-12-08)** — v21 이 v20 보다 나빠진 두 자리(«법정 수치» 4문 · «배경 자료» 3문)를 고쳤습니다(FTN4_COMPARISON.md §16).
  ① 새 `textnorm.py` — 답의 비표준 공백(U+202F·U+00A0 …)을 보통 공백으로, **숫자 사이에 낀 공백은 붙입니다**(`2,156, 880` → `2,156,880`).
  학습 답 63건(492자)에서 이 글자를 걷어내고, **추론 노트북**과 **서빙 스페이스**가 답을 내보내기 전에 같은 함수를 통과시킵니다. **검사기 규칙은 건드리지 않습니다.**
  ② `distractors.py` — 주입을 안내·상담 **55%**·제도 10%·계산 5% 로 올려 **115건 152조각**(그중 37건은 **2조각**)으로 넓혔습니다 — v21 은 «배경 하나» 만 배웠고, 서빙에는 이론 조각이 둘 섞여 오는 문항이 있습니다.
  풀에 «직무특성모형»·«진로의사결정 발달이론» 처럼 **화면 이름처럼 보이는 이론 조각 4개**를 더했습니다(색인 요약에서).
  ③ 지침 10번이 배경 자료를 **화면 주소**(`./theory/`·`./dacum/`·`./parsons/`·`./grad/`·`./library/`)로 판정합니다(1,952 → **2,020자**).
  `time_budget_min` 은 **260**(v21 204.5분). v22 지문은 **`7602addd19e2ec51`**, 토큰 실측은 전체 중앙 1,904 · 최대 2,895 · 3,072 초과 **0** 입니다.
- 토큰 길이(실측, Qwen3 토크나이저, **답 토큰만 라벨**): 490건 전부 **프롬프트 중앙 1,200 · 최대 2,081** ·
  **답 중앙 161 · 최대 413** · 전체 중앙 1,386 · **최대 2,416**. 답 토큰은 전체의 약 **10.7%** 만 차지합니다.
  → `max_seq_len = 2,560` 이면 정답 토큰이 하나도 잘리지 않습니다(전체 490건 중 길이 초과 0 · 답 초과 0).
  **v20~v23 은 3,072 · v24 는 3,200** 입니다 — 지침이 길어질 때마다 2,560·3,072 에서 빠지는 건이 생겼습니다(위 v20·v24 항목).
  v24 실측: 전체 중앙 2,062 · 최대 3,147 · 프롬프트 최대 2,985 · 답 최대 413 · 3,200 초과 **0**.
  다시 재는 법: `python3 ops/ftn/train/prepare_sft.py --from mlc/qa --tokenizer Qwen/Qwen3-4B-Instruct-2507 --max-seq-len 2560 --dry-run`
- SFT 산출물은 **저장소에 커밋하지 않습니다**(공개 저장소). `prepare_sft.py` 로 언제든 같은 지문으로 다시 만들 수 있고,
  Kaggle 비공개 Dataset 에만 올립니다.

## 2. 쓰는 법

```
# ① 학습 입력 만들기 (눈검수·승격이 끝난 뒤 — 지금은 끝난 상태)
python3 ops/ftn/train/prepare_sft.py --dry-run                 # 지금 몇 건인지·왜 빠지는지
python3 ops/ftn/train/prepare_sft.py --from mlc/qa --out ops/ftn/train/data

# ② 자기시험
python3 ops/ftn/train/test_train_scripts.py

# ③ Kaggle 에 올리기: `ops/ftn/train/` 폴더를 Dataset 으로(이름 예: ccttsi/ftn3-train)
#    → ftn3_qlora.ipynb 업로드 → Accelerator GPU T4 ×1 · Internet On → Run all

# 기본 모델 실측(FTN-2, GPU 있는 곳에서)
python3 ops/ftn/train/measure_base.py --list
python3 ops/ftn/train/measure_base.py --models qwen3-4b-instruct,kanana-1.5-8b --out measure.json
python3 ops/ftn/train/summarize_measure.py      # 결과 → 표(커밋된 ftn2_measure.json 으로도 돈다)
```

`--check` 는 커밋된 산출물이 지금 입력과 같은지 봅니다(지문 비교). 입력이 바뀌면 실패하니
`prepare_sft.py` 를 다시 돌려 다시 커밋합니다.

## 3. 지키는 선

- **눈검수 전 학습 금지** — `status` 가 `train`/`valid` 인 것만. `needs-fix`·`check.ok=false`·40자 미만 답은 뺀다.
- **시험 문항 금지** — `ops/ftn/overlap_check.py` 의 2-gram 규칙 그대로 `exact`·`near` 는 실패로 본다.
- **개인정보 0** — 전화·메일·주민번호 모양이 있으면 그 레코드를 뺀다.
- **비밀값 0** — 노트북은 키를 `kaggle_secrets`(이름 `HF_TOKEN`)에서만 읽고 출력하지 않는다.
  공개 후보(Qwen3·Kanana, 둘 다 Apache-2.0)는 토큰 없이 받는다. gated(Gemma·Llama)로 바꿀 때만 필요.
  `kaggle.json` 은 **로컬 CLI 로 커널을 올릴 때만** 쓰고(`~/.kaggle/kaggle.json`), 노트북·저장소에는 넣지 않는다.
- **원문 저작물 0** — 재료는 자체 합성 문장이고, 법령 조문 인용은 저작권법 제7조.

## 4. 학습·서빙이 «같은 모양» 인 이유

`ops/serve/zerogpu/space/app.py` 는 이렇게 조립합니다(고정).

```
system = 지침
user   = ("근거:\n" + evidence + "\n\n" if evidence else "") + "질문: " + question
```

`sft_format.to_serve_inputs()` 가 돌려주는 세 값(지침·근거·질문)을 스페이스의 세 칸에 그대로 넣으면
**학습 입력과 서빙 입력이 글자까지 같습니다**. 2026-11-29 에 미리보기 train 412건 전부를 스페이스 조립식과
글자 대조해 **불일치 0건**을 확인했고, 자기시험이 같은 대조를 계속 지킵니다.
→ 스페이스 코드를 고치지 않아도 되고, 학습이 가르친 «근거 읽는 자리»를 서빙에서 그대로 만납니다.

어댑터는 `WITW_LORA_ADAPTER` 환경변수에 리포 이름을 넣으면 병합 서빙됩니다(12-22 개통 때).
답 끝 `[[REFS:e1,e2]]` 는 자료실 파이프라인이 쓰는 인용 줄이고, 화면에 보일 때는 `sft_format.strip_refs()` 로 뗍니다.

## 5. 학습 설정의 근거 (T4 16GB)

| 칸 | 값 | 근거 |
|---|---|---|
| 4비트 NF4 + double quant | 켬 | 4B≈2.5GB · 8B≈5GB — T4 16GB 에 학습 여유가 남는다 |
| `max_seq_len` | 2,560 | 위 실측(최대 2,342) |
| LoRA | r=16 · α=32 · dropout 0.05 | 4B QLoRA 표준값. 8B 는 r=8~16 |
| 배치 | 1 × 누적 16 (=16) | T4 메모리. 실효 배치 16 이면 490건 × 3에폭 ≈ 92스텝 |
| lr·스케줄 | 2e-4 · cosine · warmup 3% | QLoRA 관례값. 발산하면 절반으로. **비율은 스텝 수로 바꿔 넘긴다** — transformers 5.x 에서 `warmup_ratio` 가 사라졌다(2026-11-29 Kaggle 5.20.2). 490건×3에폭=84스텝이면 3스텝 |
| 답 토큰에만 손실 | 프롬프트 `-100` · 답 `>=0` | FTN-3b 에서 바꿨다. 지침·근거를 통째로 외우는 대신 «근거를 읽고 답하는 법» 을 배우게 하려면 답 토큰만 손실을 걸어야 한다. 4절이 `sft_format.encode_supervised()` 로 labels 를 만들고(끝 토큰 `<|im_end|>` 포함), 7절 루프는 그 labels 를 그대로 쓴다. v14 는 전체 토큰에 손실을 걸었다(``run.json`` 의 ``notes``). |
| 생성 파라미터 | `repetition_penalty` 1.12 · greedy | v14 표본 3번(수습 1·3개월)이 같은 문장을 반복하는 퇴화를 보여 반복 벌점을 걸었다. `CONFIG["gen"]` 한 곳에 있고 표본·추론이 같은 값을 쓴다. `no_repeat_ngram_size` 는 0(4 로 두면 정상적인 짧은 반복까지 틀어진다). |
| 병합본 저장 | `max_shard_size="400MB"` | v14 는 단일 7.6GB 파일이라 Kaggle Output 에서 «File too large» 로 내려받지 못했다. 400MB 조각으로 나눠 저장하고 조각 수·크기를 `run.json` 의 `merged` 에 남긴다. **예외 하나**: safetensors 는 «텐서 하나» 를 쪼개지 못해 임베딩(151,936×2,560 fp16 ≈ 742MB) 조각은 0.72GB 다 — v15 실측 21조각 중 20개 ≤ 0.4GB · 임베딩 1개 0.72GB. 그래서 조각 크기를 `assert` 로 막지 않고 `merged.shards_over_limit` 에 기록만 한다(v15 는 그 assert 때문에 학습을 84스텝 다 끝낸 뒤 ERROR 가 됐다). |
| 시간 상한 | 220분 | Kaggle 주 30시간 중 6시간 비축 규칙 — 넘으면 스스로 멈춘다. v18 이 82/84 스텝(151.1분)에서 150분 상한에 걸려 두 스텝을 남겼으므로 v19 부터 220분(2026-12-02) |

T4 는 bf16 텐서코어가 없어 fp16 으로 돕니다 — 노트북이 `compute_dtype = torch.float16` 으로 못박고 autocast 도 fp16 입니다.
`is_bf16_supported()` 는 torch 2.11 에서 T4 에도 True 를 답하지만, bf16 은 T4 에서 emulation 이라 느립니다(v12: bf16 5스텝/27.7분). 게다가 v4 는 bf16 으로 돌다 첫 backward 에서 gemm(CC 8.0 이상) 조건에 걸렸습니다. 8B(Kanana)로 바꾸면 `max_seq_len` 을 2,048 로 낮추세요.

## 6. 알아 둘 한계

- **v14 결과 (2026-11-29, 커널 `ccttsi/ftn-3-qlora-v1`, PR #601 `dcbb9d17`)** — 84/84스텝 완주 · **136.9분** ·
  학습 손실 **2.462 → 0.437** · 검증 손실 **0.3914**(50스텝) · `grad_dtypes {float32: 504}` · 건너뜀 0.
  표본 3건 중 ①②(범위 밖 거절·채용절차법 제4조의3)는 정상이었고, **③ 수습 1개월/3개월에서 사실이 뒤집히고
  같은 문장을 되풀이하는 퇴화**가 나왔다 — 학습은 완주했지만 답 품질은 아직 G-FTN 전이다.
  원인은 ① 프롬프트까지 손실을 걸어 «지침·근거를 옮겨 적는» 쪽으로 배운 것 ② 반복 억제가 없던 것 ③ 병합본이
  단일 7.6GB 라 내려받지 못한 것. 그래서 **FTN-3b** 에서 ① completion-only 마스킹 ② `repetition_penalty` 1.12
  ③ 400MB 분할 저장을 넣었다(위 §5 표). 다시 잰 실측: 프롬프트 중앙 1,200 · 답 중앙 161 토큰 · 최대 2,416(490건, 잘림 0).
- **v15 (FTN-3b 첫 판, 2026-11-29 20:11 → 22:35 KST)** — 학습은 끝까지 돌았다(84/84 · 132.9분 · 손실 1.3635 → 0.8089 · 검증 0.6944).
  그러나 **병합 셀의 `assert biggest <= 0.45`(내가 넣은 것)에서 ERROR** — 임베딩 한 텐서(0.72GB)는 400MB 조각으로 나뉘지 않는다.
- **v16 (FTN-3b 완료판, 2026-11-29 23:00 → 11-30 01:19 KST)** — **COMPLETE · 84/84스텝 · 138.2분 · 완주** ·
  손실 **1.3635 → 0.7991** · 검증 **0.6915**(50스텝) · 답 토큰 비중 **10.6%**(프롬프트 560,731 · 답 66,604) ·
  `grad_dtypes {float32: 504}` · 건너뜀 **0**.
  - **병합본 21조각 · 7.49GB** — 20조각은 400MB 이하(최대 0.371GB), 임베딩 한 조각만 0.724GB(`merged.shards_over_limit` 에 기록).
    이 작업환경(파일 하나 512MiB 한도)에서 **20/21 조각(6.77GB)과 어댑터(137MB)를 실제로 내려받았습니다** —
    v14 의 단일 7.6GB 파일이 «File too large» 로 막힌 것과 달라졌습니다(임베딩 조각만 이 환경으로는 못 받음).
  - **표본 3건** (v14 와 같은 valid 3건): ① 주식 추천 → 범위 밖 거절 유지 ② 부모님 직업 → 채용절차법 제4조의3 유지
    ③ **v14 에서 퇴화했던 수습 1·3개월 → 사실 방향이 맞다** (1개월=해고예고 면제 · 3개월 이후=예고 필요 ·
    3개월 이내 1년 이상 계약은 최저임금 10% 감액·단순노무 제외) · **되풀이 문장 0/5**. 세 건 모두 `rep.repeated` 0.
    → 학습 파이프라인과 표본 품질의 첫 관문은 넘었습니다. 다음은 FTN-4 맞대기(AUP 비서 대비 G-FTN).
- **1차 학습은 Kaggle 커널 `ccttsi/ftn-3-qlora-v1`(비공개·GPU T4)에 올려 시작했습니다** — 상태·결과는 커널 Output.
  재료(초안)가 늘면 `split.py --promote` → `prepare_sft.py` → Dataset 새 판 → 커널 다시 실행으로 같은 흐름을 반복합니다.
- **2026-11-29 06:03 첫 자동 실행은 `In[8]` 에서 멈췄습니다** — `TypeError: SFTConfig.__init__() got an unexpected keyword argument 'warmup_ratio'`.
  Kaggle 이미지의 transformers 가 5.20.2 로 오르면서 `warmup_ratio` 가 `TrainingArguments` 에서 빠졌기 때문입니다(로컬 5.24.1 에서도 같은 칸 목록 확인).
  노트북은 이제 비율을 스텝 수로 계산해 쓰고(`plan_warmup`), 학습기 자체가 없으므로 판마다 이름이 바뀌는 설정 인자도 넘기지 않습니다.
  자기시험 `TrainLoopTest` 가 438건×3에폭 → 28스텝/에폭 → 84스텝, warmup 3스텝, 마지막 묶음 6건을 지킵니다.
- **학습기는 «순수 PyTorch 루프»** 입니다(`Trainer`·`accelerate`·`GradScaler` 없음). 2026-11-29 v13 은 첫 스텝의 grad clip 에서
  `_amp_foreach_non_finite_check_and_unscale_cuda not implemented for 'BFloat16'` 로 멈췄습니다 — 학습 파라미터 504개는 전부 fp32 였는데도
  grad 묶음에 bf16 이 섞였고, 그 자리는 `Trainer` → `accelerate.unscale_gradients` → `GradScaler.unscale_` 세 겹을 지납니다(v5~v13).
  세 겹을 두 번(PR #597·#598) 고쳐도 같은 자리에서 또 멈춰, **그 세 겹을 드러내고** `model.train()` → `loss.backward()` →
  `clip_grad_norm_` → `optimizer.step()` 루프를 직접 씁니다. trl 도 쓰지 않습니다(fused 손실 커널·`DataParallel` 거부가 함께 사라집니다).
  grad 는 고정 배율(`LOSS_SCALE=32`)로 키웠다가 되돌리므로 bf16 검사 커널을 아예 부르지 않고, 그래도 fp32 가 아닌 grad 가 나오면
  fp32 로 바꿔 개수를 `run.json` 의 `grad_dtypes` 에 남깁니다.
- **연산은 fp16** 입니다 — T4 텐서코어가 fp16 만 있어 bf16 은 3~6배 느립니다(v12: bf16 5스텝/27.7분 → 84스텝에 약 8시간).
  그래서 4비트 적재 뒤 **bf16 파라미터를 fp16 으로 못박고 개수를 찍어 확인**합니다. 계산은 `torch.autocast(dtype=float16)`,
  LoRA 가중치는 fp32 로 두어(autocast 가 계산만 fp16 으로) grad 가 fp32 로 쌓입니다.
- **Kaggle 이미지의 torchao 0.10.0 은 peft 0.21 과 맞지 않습니다** — 어댑터를 심을 때(병합 셀) `ImportError: only versions above 0.16.0 are supported`.
  노트북이 torchao 를 지웁니다(우리는 쓰지 않는다).
- **4비트로 올릴 때 dtype 을 함께 넘겨야 합니다** — transformers 5.x 는 dtype 을 주지 않으면 모델 카드의 bf16 으로 올려
  4비트가 아닌 층(임베딩·lm_head)에 bf16 이 남습니다. 노트북이 `dtype`(4.x 는 `torch_dtype`)을 항상 함께 넘깁니다.
- **T4 에서 bf16 으로 돌리면 첫 backward 에서 멈췄습니다** — `RuntimeError: gemm input type at::BFloat16 and output type float is only supported for CUDA devices with compute capability 8.0 or higher`(v4).
  지금은 fp16 으로 고정합니다. `torch_dtype` → `dtype` 이름 변경도 판(version)에 맞춰 넘깁니다.
- **Kaggle 은 T4 두 장을 함께 보여줄 때가 있습니다** — v3 실행은 trl `SFTTrainer` 가 `nn.DataParallel` 을 거부해
  `ValueError: SFTTrainer does not support nn.DataParallel` 로 멈췄습니다. 이제 학습기는 Trainer 를 쓰지 않지만,
  dtype·grad 가 한 겹 더 섞이지 않게 노트북이 torch 를 부르기 전에 `CUDA_VISIBLE_DEVICES=0` 으로 한 장만 보이게 합니다.
- 순수 루프의 시간 상한은 `TimeGuard` 가 스텝 사이에서 보고, 멈추면 `run.json` 의 `finish_reason` 에 «시간 한도(부분 학습)» 을 적습니다.
  저장은 끝날 때 어댑터·run.json 을 남기고, 시간 한도로 멈춰도 그때까지의 어댑터를 남깁니다.
- `prepare_sft.py` 는 정확한 토큰 길이를 `--tokenizer` 를 줬을 때만 잽니다(없으면 글자 수로 대신).
- Kaggle 노트북은 **공개하지 않습니다** — 학습 입력이 들어 있습니다.
- 자기시험은 아직 CI(`validate_repo.py`)에 묶지 않았습니다. 병렬 작업이 `validate_repo.py` 를 만지는 중이라
  충돌을 피했고, 다음 정비 때 `ftn` 검사에 한 줄로 붙이면 됩니다.
