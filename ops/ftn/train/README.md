# FTN-3 학습 준비 — QLoRA 입력·노트북·실측 (2026-11-29 · 피클)

> MCL Goal · FTN(진짜 파인튜닝) FTN-3 의 **사전 구축**입니다. 문답집(FTN-1)이 눈검수를 통과하면
> Kaggle 무료 GPU 에서 그대로 돌려 LoRA 덧붙임 층을 만듭니다.
> 기준 문서: 노션 「FTN — 진짜 파인튜닝 하부계획」 FTN-2·FTN-3, 「FTN-2 · LLS-1 서류 조사」.
> 기본 모델을 고른 근거는 [`../MODEL_COMPARISON.md`](../MODEL_COMPARISON.md) 에 있습니다.

## 파일

| 파일 | 역할 |
|---|---|
| `sft_format.py` | **학습·서빙 공용 프롬프트 조립.** system=지침, user=근거+질문, assistant=모범 답. 이 파일 하나가 모양의 원본 |
| `prepare_sft.py` | FTN-1 문답(`train.jsonl`·`valid.jsonl`) → ChatML `messages` + `manifest.json`(통계·지문) |
| `measure_base.py` | FTN-2 기본 모델 한국어 실측 러너(4비트·같은 프롬프트·같은 조건) |
| `summarize_measure.py` | 실측 결과 JSON → `MODEL_COMPARISON.md` §3 의 표 숫자(묶음별 평균·한글·정답 적중) |
| `ftn2_measure.json` | FTN-2 실측 원자료 — Kaggle 커널 `ccttsi/ftn-2-base-ko-measure` 출력(2026-11-29 04:58 KST, 두 모델×9문항) |
| `ftn3_qlora.ipynb` | Kaggle QLoRA 학습 노트북(데이터 확인 → 4비트 → LoRA → 학습 → 병합 → 추론 검증) |
| `build_notebook.py` | 노트북 생성기 — ipynb JSON 을 손으로 고치지 않는다(고칠 때 여기를 고치고 다시 돌린다) |
| `test_train_scripts.py` | 자기시험 23건 — GPU·네트워크 없이 0.2초 |

## 1. 지금 상태 (2026-11-29 02:35)

- 학습 입력 **확정 train 438 · valid 52 (490건)** — 태화님 10% 눈검수 표본(50건) 승인(02:25 KST 「승인할게 학습 시작해」)
  뒤 `split.py --promote --approved mlc/qa/review-approved.json` 로 확정했습니다. 승인 근거·표본 ID·건수는 그 파일에 남아 있습니다.
- 초안 495건 가운데 AUP-5 검사기 통과 490건이 전부 확정됐고, 고침 필요 5건(`FTN1-CS-0055·0057·0122·0386·0387`)은 빠져 있습니다.
  `mlc/qa/train.jsonl`·`valid.jsonl` 이 확정 산출물이고, `mlc/qa/preview/` 는 초안 미리보기(모두 `status: draft`)로 그대로 남습니다.
- SFT 조립 **490건 전부 성공 · 빠진 0건**(지문 `cc03b93e908ebbd3`) — 산출물 `train.jsonl`·`valid.jsonl`·`manifest.json`.
  지침·근거·질문 글자 상한(4,200자)에 걸린 건 0, 시험 문항 겹침 0, 개인정보 모양 0, 거절 비중 24.5%.
- 토큰 길이(실측, Qwen3 토크나이저, 앞선 462건 기준): 중앙 **1,372** · p90 1,793 · p99 2,261 · 최대 **2,342**.
  → `max_seq_len = 2,560` 이면 전부 들어갑니다(2,048 이면 25건, 1,536 이면 125건이 빠짐).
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
| 답 토큰에만 손실 | `trl<=0.2x` 에서만 켜짐 | 지침·근거를 외우지 않고 답하는 법을 배우게. **trl 1.19 에는 `DataCollatorForCompletionOnlyLM` 이 없어** 2026-11-29 재실행은 전체 토큰 손실로 돈다 — 답 토큰만으로 바꾸려면 학습 입력을 `input_ids`+`labels`(앞부분 -100)로 미리 토큰화해 넘기거나 `messages`+`assistant_only_loss` 로 옮겨야 한다(FTN-3b 후보) |
| 시간 상한 | 150분 | Kaggle 주 30시간 중 6시간 비축 규칙 — 넘으면 스스로 멈춘다 |

T4 는 bf16 이 없어 fp16 으로 돕니다 — 노트북이 `torch.cuda.get_device_capability()` 로 판단합니다(8.0 이상만 bf16).
`is_bf16_supported()` 는 torch 2.11 에서 T4 에도 True 를 답하지만, trl 1.19 의 손실 커널이 bf16 gemm(fp32 누적)을 8.0 이상에서만 허용해 첫 backward 에서 멈춥니다(2026-11-29 v4). 8B(Kanana)로 바꾸면 `max_seq_len` 을 2,048 로 낮추세요.

## 6. 알아 둘 한계

- **1차 학습은 Kaggle 커널 `ccttsi/ftn-3-qlora-v1`(비공개·GPU T4)에 올려 시작했습니다** — 상태·결과는 커널 Output.
  재료(초안)가 늘면 `split.py --promote` → `prepare_sft.py` → Dataset 새 판 → 커널 다시 실행으로 같은 흐름을 반복합니다.
- **2026-11-29 06:03 첫 자동 실행은 `In[8]` 에서 멈췄습니다** — `TypeError: SFTConfig.__init__() got an unexpected keyword argument 'warmup_ratio'`.
  Kaggle 이미지의 transformers 가 5.20.2 로 오르면서 `warmup_ratio` 가 `TrainingArguments` 에서 빠졌기 때문입니다(로컬 5.24.1 에서도 같은 칸 목록 확인).
  노트북은 이제 비율을 스텝 수로 계산해 `warmup_steps` 로 넘기고, SFTConfig 가 실제로 받는 칸(dataclass fields)만 골라 넘깁니다.
  자기시험 `SftConfigTest` 가 5.x 모양(칸 없음)·4.x 모양(이름 다름) 두 판을 흨내 내어 이 자리를 계속 지킵니다.
- **학습기는 trl 의 fused LM head 를 쓰지 않습니다**(`PlainSFTTrainer`) — trl 1.19 는 손실을 청크 커널로 계산하고 지표용
  forward 를 한 번 더 도는데, T4 에서는 ① bf16 이면 `_addmm_fp32` 의 gemm(CC 8.0 이상)에서 ② fp16 이면 bf16 grad 로 AMP scaler 가
  `_amp_foreach_non_finite_check_and_unscale_cuda not implemented for 'BFloat16'` 에서 멈춥니다(v4~v9). 스텝 시간도 2배였습니다(v10: 84스텝 중 22스텝·150분).
  `compute_loss` 만 모델의 기본 손실로 바꾸면 두 함정과 느려짐을 함께 피합니다.
- **연산은 fp16** 입니다 — T4 텐서코어가 fp16 만 있어 bf16 은 3~6배 느립니다(v12: bf16 5스텝/27.7분 → 84스텝에 약 8시간).
  fp16 AMP 는 모델 안에 bf16 텐서가 하나라도 있으면 grad scaler 가 멈추므로(v5~v11), 노트북이 4비트 적재 뒤 **bf16 파라미터를 fp16 으로 못박고 개수를 찍어 확인**합니다.
- **Kaggle 이미지의 torchao 0.10.0 은 peft 0.21 과 맞지 않습니다** — 어댑터를 심을 때(병합 셀) `ImportError: only versions above 0.16.0 are supported`.
  노트북이 torchao 를 지웁니다(우리는 쓰지 않는다).
- **4비트로 올릴 때 dtype 을 함께 넘겨야 합니다** — transformers 5.x 는 dtype 을 주지 않으면 모델 카드의 bf16 으로 올려
  4비트가 아닌 층(임베딩·lm_head·LoRA)이 bf16 이 되고, fp16 AMP 의 grad scaler 가
  `_amp_foreach_non_finite_check_and_unscale_cuda not implemented for 'BFloat16'` 로 멈춥니다(2026-11-29 v5 실행). 노트북이 `dtype`(4.x 는 `torch_dtype`)을 항상 함께 넘깁니다.
- **T4 에서 bf16 으로 돌리면 첫 backward 에서 멈춥니다** — `RuntimeError: gemm input type at::BFloat16 and output type float is only supported for CUDA devices with compute capability 8.0 or higher`(trl 1.19 손실 커널).
  노트북이 compute capability 로 fp16/bf16 을 정합니다. `torch_dtype` → `dtype` 이름 변경도 판(version)에 맞춰 넘깁니다.
- **Kaggle 은 T4 두 장을 함께 보여줄 때가 있습니다** — trl 1.19 의 `SFTTrainer` 는 `nn.DataParallel` 을 거부해
  `ValueError: SFTTrainer does not support nn.DataParallel` 로 멈춥니다(2026-11-29 v3 실행 In[9]). 노트북이 torch 를 부르기 전에
  `CUDA_VISIBLE_DEVICES=0` 으로 한 장만 보이게 합니다(두 장을 쓰려면 `WITW_CUDA_VISIBLE_DEVICES=0,1`).
- trl·transformers 판이 오르면 이름이 바뀌는 인자(`max_seq_length`/`max_length`, `tokenizer`/`processing_class`)가 있어,
  노트북이 **있는 이름만 골라 넘기고** 없는 것은 화면에 알린 뒤 진행합니다.
- `prepare_sft.py` 는 정확한 토큰 길이를 `--tokenizer` 를 줬을 때만 잽니다(없으면 글자 수로 대신).
- Kaggle 노트북은 **공개하지 않습니다** — 학습 입력이 들어 있습니다.
- 자기시험은 아직 CI(`validate_repo.py`)에 묶지 않았습니다. 병렬 작업이 `validate_repo.py` 를 만지는 중이라
  충돌을 피했고, 다음 정비 때 `ftn` 검사에 한 줄로 붙이면 됩니다.
