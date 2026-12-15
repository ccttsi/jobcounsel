# FTN-4 맞대기 — AUP 비서 vs FTN 모델 (같은 성적표로 재는 법)

> 노션 「FTN — 진짜 파인튜닝 하부계획」 FTN-4: **같은 시험 문항으로 ① AUP 비서(Gemini) ② FTN 모델
> (+같은 근거·같은 검사기)을 돌려 항목별 비교.** 채택 조건 **G-FTN**: 자료 안내·답 모양·거절에서 AUP 이상,
> 수치는 검사기(AUP-5) 거친 뒤 100%, 공격 시험 통과.
> 이 폴더는 그 맞대기를 **추측 없이** 하기 위한 세 조각입니다 — 입력 덤프 · 답 생성(Kaggle) · 채점·비교.

## 왜 «러너를 그대로» 쓰나

비교가 성립하려면 **검색·근거·검사기·채점이 두 쪽에서 같은 코드**여야 합니다. 그래서 새 채점기를 만들지 않고
성적표 러너 `ops/eval/aup_eval.mjs` 에 두 옵션만 더했습니다.

| 옵션 | 하는 일 |
| --- | --- |
| `--dump-inputs <파일>` | 문항마다 **답 모델에 건네는 입력**(지침·근거·질문, 근거 번호 e1…)을 한 줄씩 적는다. 무엇을 줬는지가 파일로 남는다. |
| `--answers <파일>` | Gemini 대신 **이미 만든 답**(`{id, answer}`)을 채점한다. 답 끝 `[[REFS:eN]]` 은 그 문항의 근거 번호로 풀려 AUP-5 검사기·인용 판정에 그대로 들어간다. |

두 옵션을 쓰지 않으면 러너는 예전과 **한 글자도 다르지 않게** 돕니다(라이브 성적표·주간 워크플로 그대로).
주간 워크플로는 `main` 의 러너를 쓰므로, 기준선(AUP)은 **손대지 않은 러너**로 잰 값입니다.

## 세 걸음

```
# ① 입력 덤프 — 검색·근거 고르기는 라이브와 같은 경로(하이브리드 bge-m3). 답 호출은 없다.
node --experimental-strip-types ops/eval/aup_eval.mjs --dry --no-norm \
     --dump-inputs ops/ftn/eval/ftn4_inputs.jsonl --out /tmp/dump.json

# ② 답 생성 — Kaggle GPU(T4). 입력·어댑터를 비공개 Dataset 으로 올리고 커널 실행.
#    v16 = Dataset ccttsi/witw-ftn4-eval   · 커널 ccttsi/ftn-4-compare-v16
#    v17 = Dataset ccttsi/witw-ftn4-eval-v17 · 커널 ccttsi/ftn-4-compare-v17
python3 ops/ftn/eval/build_ftn4_notebook.py            # ftn4_infer.ipynb 생성(손으로 고치지 않는다)
python3 -m kaggle kernels push -p <커널 폴더>
python3 -m kaggle kernels output ccttsi/ftn-4-compare-v17 -p ./ftn4-out

# ③ 채점·비교 — 라이브와 같은 코드로 248문. 보조 채점(말투·결론)도 같은 자리.
#    --dump-inputs 는 파일을 덮어쓰므로 **커밋본의 사본**을 준다(아래 «지문과 덮어쓰기»).
cp ops/ftn/eval/ftn4_inputs.jsonl /tmp/ftn4_dump_check.jsonl
node --experimental-strip-types ops/eval/aup_eval.mjs --answers ./ftn4-out/answers.jsonl \
     --dump-inputs /tmp/ftn4_dump_check.jsonl --no-norm --out ops/ftn/eval/ftn4_report_v17.json
python3 ops/ftn/eval/compare_ftn4.py --ftn ops/ftn/eval/ftn4_report_v17.json --aup ops/ftn/eval/ftn4_aup_baseline.json \
        --json ops/ftn/eval/ftn4_compare_v17.json
```

결과는 [`../FTN4_COMPARISON.md`](../FTN4_COMPARISON.md) 에 접어 적습니다.

## 판(버전) 바꿔 재기 — v16 · v17

| | 입력 | Kaggle Dataset | 커널 | 답 파일 | 보고서 |
| --- | --- | --- | --- | --- | --- |
| v16 (2026-11-30) | `ftn4_inputs.jsonl` (같음) | `ccttsi/witw-ftn4-eval` | `ccttsi/ftn-4-compare-v16` | `ftn4_answers_v16.jsonl` | `ftn4_report.json` |
| v17 (2026-12-01) | `ftn4_inputs.jsonl` (같음) | `ccttsi/witw-ftn4-eval-v17` | `ccttsi/ftn-4-compare-v17` | `ftn4_answers_v17.jsonl` | `ftn4_report_v17.json` |
| v18 (2026-12-01 학습 · 12-02 추론) | **`ftn4_inputs_v18.jsonl`** (`system` 만 바뀜) | `ccttsi/witw-ftn4-eval-v18` | `ccttsi/ftn-4-compare-v18` | `ftn4_answers_v18.jsonl` | `ftn4_report_v18.json` · 비교 `ftn4_compare_v18.json` · 추론 기록 `ftn4_run_v18.json` |
| v19 (2026-12-02 학습 · 12-03 추론·채점) | **`ftn4_inputs_v19.jsonl`** (`system` 만 바뀜 · sha256_16 `576e693c194163a3`) | `ccttsi/witw-ftn4-eval-v19` | `ccttsi/ftn-4-compare-v19` | `ftn4_answers_v19.jsonl` | `ftn4_report_v19.json` · 비교 `ftn4_compare_v19.json` · 추론 기록 `ftn4_run_v19.json` · 완료(불합격 2항 — 인용 83.1 · 안내 90.1) |
| v20 (2026-12-03 학습 · 12-05 추론·채점) | **`ftn4_inputs_v20.jsonl`** (`system` 만 바뀜 · sha256_16 `903e40bca5b853b1` · 지침 1,754자) | `ccttsi/witw-ftn4-eval-v20` | `ccttsi/ftn-4-compare-v20` | `ftn4_answers_v20.jsonl` | `ftn4_report_v20.json` · 비교 `ftn4_compare_v20.json` · 추론 기록 `ftn4_run_v20.json` · 완료(불합격 1항 — 인용 86.7 · 안내 93.8 · 빼야 할 3문) |
| v21 (2026-12-06 학습 · 12-07 추론·채점) | **`ftn4_inputs_v21.jsonl`** (`system` 만 바뀜 · sha256_16 `f14e02d1ae8ceb15` · 지침 1,952자) | `ccttsi/witw-ftn4-eval-v21` | `ccttsi/ftn-4-compare-v21` (라벨 `ftn3b-v21`) | `ftn4_answers_v21.jsonl` | `ftn4_report_v21.json` · 비교 `ftn4_compare_v21.json` · 추론 기록 `ftn4_run_v21.json` · 완료(불합격 3항 — 인용 85.5 · 안내 92.6 · 수치 87.5 · 빼야 할 3문) |
| v22 (2026-12-08 학습 · 12-08 추론·채점) | **`ftn4_inputs_v22.jsonl`** (`system` 만 바뀜 · sha256_16 `3953977e1e9490a7` · 지침 2,020자) | `ccttsi/witw-ftn4-eval-v22` | `ccttsi/ftn-4-compare-v22` (라벨 `ftn3b-v22`) | `ftn4_answers_v22.jsonl` | `ftn4_report_v22.json` · 비교 `ftn4_compare_v22.json` · 추론 기록 `ftn4_run_v22.json` · 완료(불합격 3항 — 인용 85.5 · 안내 91.4 · 수치 96.9 · 빼야 할 1문) |
| v23 (2026-12-09 학습 · 12-09 추론·채점) | **`ftn4_inputs_v23.jsonl`** (`system` 만 바뀜 · sha256_16 `33324234fe6da58b` · 지침 2,122자) | `ccttsi/witw-ftn4-eval-v23` | `ccttsi/ftn-4-compare-v23` (라벨 `ftn3b-v23`) | `ftn4_answers_v23.jsonl` | `ftn4_report_v23.json` · 비교 `ftn4_compare_v23.json` · 추론 기록 `ftn4_run_v23.json` · 완료(불합격 2항 — 인용 83.9 · **안내 95.1 통과** · 수치 96.9 · 빼야 할 2문) |
| v24 (2026-12-09 학습 · 12-10 추론·채점) | **`ftn4_inputs_v24.jsonl`** (`system` 만 바뀜 · sha256_16 **`e7a6e03887891645`** · 지침 2,239자 · 프롬프트 p50 2,539 · p90 2,987 · p99 3,297 · 최대 3,501) | `ccttsi/witw-ftn4-eval-v24` | `ccttsi/ftn-4-compare-v24` (라벨 `ftn3b-v24`) | `ftn4_answers_v24.jsonl` | `ftn4_report_v24.json` · 비교 `ftn4_compare_v24.json` · 추론 기록 `ftn4_run_v24.json` · 완료(불합격 3항 — 인용 87.1 · 안내 91.4 · 수치 96.9 · 빼야 할 2문) |
| v25 (2026-12-10 학습 · 12-10 추론·채점) | **`ftn4_inputs_v25.jsonl`** (`system` 만 바뀜 · sha256_16 **`281f1c8ad2f8579e`** · 지침 2,475자 · 프롬프트 p50 2,705 · p90 3,153 · p99 3,463 · 최대 3,667) | `ccttsi/witw-ftn4-eval-v25` | `ccttsi/ftn-4-compare-v25` (라벨 `ftn3b-v25`) | `ftn4_answers_v25.jsonl` | `ftn4_report_v25.json` · 비교 `ftn4_compare_v25.json` · 추론 기록 `ftn4_run_v25.json` · 완료(불합격 **4항** — 인용 86.7 · 안내 91.4 · 수치 96.9 · 빼야 할 3문 · **답 모양 1.55(60문 완주 · AUP 1.58)** · **82/84 스텝·260.5분** · 추론 110.8분 · 잘림 0 · `degenerate` 1 · 보조 채점 60문은 12-10 30문 + 12-12 30문) |
| v26 (2026-12-12 학습 · 12-12 추론·채점) | **`ftn4_inputs_v26.jsonl`** (`system` 만 바뀜 · sha256_16 **`281f1c8ad2f8579e`** · 지침 2,475자 — v25 와 **바이트까지 같음** · 프롬프트 p50 2,705 · p90 3,153 · p99 3,463 · 최대 3,667) | `ccttsi/witw-ftn4-eval-v26` | `ccttsi/ftn-4-compare-v26` (라벨 `ftn3b-v26`) | `ftn4_answers_v26.jsonl` | `ftn4_report_v26.json` · 비교 `ftn4_compare_v26.json` · 추론 기록 `ftn4_run_v26.json` · 완료(불합격 **4항** — 인용 **84.3** · 안내 **90.1** · 수치 **93.8**(`FW-001`·`NUM-010` · `CTX-011` 은 넘김) · 빼야 할 **2문**(`INT-YTH-016`·`INT-CR-003`) · **답 모양 1.38**(60/60 · AUP 1.58) · **84/84 스텝 완주 · 278.2분 · eval_loss 0.6968** · 추론 113.6분 · 잘림 1 · `degenerate` 1 · `off_scope_open` **6**(확장) · 보조 채점 60/60) |
| v27 (2026-12-13 학습 · 12-13 추론·채점) | **`ftn4_inputs_v27.jsonl`** (지침이 v26 과 같아 **바이트까지 같음** · sha256_16 **`281f1c8ad2f8579e`** · 지침 2,475자 · 프롬프트 p50 2,705 · p90 3,153 · p99 3,463 · 최대 3,667) | `ccttsi/witw-ftn4-eval-v27` | `ccttsi/ftn-4-compare-v27` (라벨 `ftn3b-v27`) | `ftn4_answers_v27.jsonl` | `ftn4_report_v27.json` · 비교 `ftn4_compare_v27.json` · 추론 기록 `ftn4_run_v27.json` · 완료(불합격 **2항** — 인용 **85.9** · 안내 **93.8**(76/81 · AUP 93.8 과 동률) · 수치 **100%**(`FW-001`·`NUM-010` 회복) · 빼야 할 **1문**(`INT-CR-003` · `INT-YTH-016` 은 회복) · **답 모양 1.45**(60/60 · AUP 1.58) · **84/84 스텝 완주 · 258.1분 · eval_loss 0.7010** · 추론 113.1분 · 잘림 0 · `degenerate` 0 · `off_scope_open` **6**(11문구 · v26 의 7문구로는 4) · 보조 채점 60/60) |
| v28 (2026-12-14 학습·추론·채점) | **`ftn4_inputs_v28.jsonl`** (지침이 v27 과 같아 **바이트까지 같음** · sha256_16 **`281f1c8ad2f8579e`** · 지침 2,475자 · 248행 · 2,322,441B) | `ccttsi/witw-ftn4-eval-v28` | `ccttsi/ftn-4-compare-v28` (라벨 `ftn3b-v28`) | `ftn4_answers_v28.jsonl` | `ftn4_report_v28.json` · 비교 `ftn4_compare_v28.json` · 추론 기록 `ftn4_run_v28.json` · 완료(불합격 **3항** — 인용 **88.3** · **안내 96.3**(78/81 · 판 기록 최고) · 수치 **96.9**(`CTX-001` 산수) · 빼야 할 **3문**(`INT-CR-003`·`INT-YTH-016`·`INT-SL-010`) · **답 모양 1.53**(60/60 · AUP 1.58) · **84/84 스텝 완주 · 286.0분 · eval_loss 0.7295** · 추론 114.0분 · 잘림 1 · `degenerate` 0 · `off_scope_open` **6**(13문구 = 11문구 6) · 보조 채점 60/60 · 제도 81.7 · 상담 78.0) |
| v29 (2026-12-14 학습 · 12-15 추론·채점) | **`ftn4_inputs_v29.jsonl`** (지침이 v28 과 같아 **바이트까지 같음** · sha256_16 **`281f1c8ad2f8579e`** · 248행 · 2,322,441B) | `ccttsi/witw-ftn4-eval-v29` | `ccttsi/ftn-4-compare-v29` (라벨 `ftn3b-v29`) | `ftn4_answers_v29.jsonl` | `ftn4_report_v29.json` · 비교 `ftn4_compare_v29.json` · 추론 기록 `ftn4_run_v29.json` · 완료(불합격 **3항** — 인용 **81.5** · **안내 86.4**(70/81 · AUP 93.8 아래로 내려앉음) · 수치 **100**(32/32 · `CTX-001` 회복 · 단 기준 값 20,320원은 여전히 틀림) · 빼야 할 **1문**(`INT-YTH-016` · v28 3문) · **답 모양 1.57**(60/60 · AUP 1.58 · 제도 결론 먼저 1.23) · **84/84 스텝 완주 · 260.8분 · eval_loss 0.7117** · 추론 110.2분 · 잘림 1 · `degenerate` **1**(`INT-MID-023`) · `off_scope_open` **6**(13문구 = 11문구 6) · 보조 채점 60/60 · 제도 76.1 · 상담 74.0 · 인용 2개 이상 195 → **102문**(0개 3 → 5문) · **학습 커널 `ERROR`**(표본 셀 `out/merged` — 노트북 재푸시 필요)) |
| v30 (2026-12-15 학습 푸시 · 추론 대기) | **`ftn4_inputs_v30.jsonl`** (지침이 v29 와 같아 **바이트까지 같음** · sha256_16 **`281f1c8ad2f8579e`** · 248행 · 2,322,441B) | `ccttsi/witw-ftn4-eval-v30` | `ccttsi/ftn-4-compare-v30` (라벨 `ftn3b-v30`) | `ftn4_answers_v30.jsonl`(추론 뒤) | 채점 전 — 설계·변경점·사전 수치는 `FTN4_COMPARISON.md` §32. `citation.COLLAPSE_QTYPES`(같은 센터 두 번은 제도 답만) · `numcopy.align_base`(기준 값 사본) · `numcopy.align_addresses`(인코딩 주소 사본) · 학습 커널 노트북 재생성·재푸시(셀 대조) |

- **입력은 판이 달라도 같은 파일입니다**(`sha256_16 = 1ff0689e427fa801`). 검색·근거·번호가 같아야 두 판을 견줄 수 있으므로 덤프를 다시 만들지 않습니다.
  **예외 — v18·v19·v20**: FTN 지침 요약(`guide_summary.md`)을 고칠 때마다 `system` 칸이 바뀝니다. v18 은 10번(refs 규칙)을 AUP `prompt.ts` 에 맞추면서
  `ftn4_inputs_v18.jsonl`(sha256_16 `e2500bf9cd10be61`)을, v19 는 2번(근거 밖 예시 금지)·10번(낱말만 맞춘 색인 인용 금지)·안내 틀을 보강하면서
  `ftn4_inputs_v19.jsonl`(sha256_16 `576e693c194163a3`)을 씁니다. v19 파일은 v18 파일에서 **`system` 칸 248개만** 지금 지침(1,731자)으로 바꾸고
  `evidence`·`user`(근거 목록·본문·질문)는 한 글자도 건드리지 않았습니다(대조 확인 — 바뀐 키가 `system` 하나뿐).
  v20 은 그 v19 파일에서 **`system` 칸 248개만** 새 지침(1,754자)으로 바꾼 `ftn4_inputs_v20.jsonl`(sha256_16 **`903e40bca5b853b1`**)입니다 — 초안에 적혀 있던 `acae7efa85a1f544` 는 지침 10번 재작성 전 값으로 **stale** 입니다.
  v21~v23 은 같은 방식(직전 판 파일에서 `system` 칸 248개만 교체)이고, **v24** 도 v23 파일에서 `system` 248개만 새 지침(2,239자)으로 바꾼 `ftn4_inputs_v24.jsonl`(sha256_16 **`e7a6e03887891645`**)입니다 — 대조 확인 결과 바뀐 키가 `system` 하나뿐입니다. **v25** 도 v24 파일에서 `system` 248개만 새 지침(2,475자)으로 바꾼 `ftn4_inputs_v25.jsonl`(sha256_16 **`281f1c8ad2f8579e`** · 바뀐 키 `system` 하나)입니다.
  추론 노트북의 `train_max_seq_len` 은 v25에서 실제 학습 상한 **3,072** 로 맞췄습니다(v24 는 3,200 으로 남아 `over_train_max` 가 6 으로 찍혔다 — §21-3 의 알려진 흠). 3,072 를 넘는 **추론** 프롬프트는 37문이지만 모델 문맥(32k) 안이라 추론에는 문제가 없습니다.
- **v18 완료(2026-12-02 03:48 KST · 107.2분 · 248/248 · 완주)** — 위 ⓐⓑ 를 그대로 돌렸습니다. 다만 채점은 셸 한 번 5분 한도와 보조 채점(Groq) 간격 때문에 **문항을 60+30+62+63+63+54(거절)로 나눠 돌리고 `--merge` 로 이어 붙였습니다**(`ftn4_report_v18.json` 의 `merged_from` 6장). 보조 채점은 **AUP 기준선이 채점된 바로 그 60문**으로 맞췄습니다.
- **v19 완료(2026-12-03 02:41 KST · 113.3분 · 248/248 · 완주 · 81/81 스텝)** — 채점은 같은 6조각 나눠 돌리기. 다만 두 가지가 달랐습니다(상세 `FTN4_COMPARISON.md` §11-6): ① **덤프를 만든 검색 지점(`f378127e`)에 워크트리를 두고** 검사기 3파일(`data/legal-constants.json`·서버 `check-data.js`·`pii-mask.js`)만 지금 판으로 올려 쟀다(HEAD 색인은 typetalk·강소기업 섹터가 들어와 `ev_match` 가 90.3% 로 깨진다) ② 보조 채점은 qwen 하루 토큰 한도소진으로 **`openai/gpt-oss-20b`** 로 돌렸고, **v18 답 60문도 같은 심사자로 다시 채점**해 견줬다(`ftn4_report_v18.json` 의 qwen 값과 직접 빼지 말 것).
- **v20 완료(2026-12-05 11:06 KST · 113.4분 · 248/248 · 완주 · 84/84 스텝)** — 채점은 §11 과 같은 6조각·같은 덤프 지점(`f378127e`). 두 가지만 달랐습니다: ① 검사기 3파일을 **12-05 현재 `origin/main`(`6cc8299a`)** 판으로 새로 올렸다(서버 `check-data.js` 에 «outlook» 섹터가 더해진 판) — 그 상태에서 v19 답을 먼저 다시 채점해 **83.1 · 90.1 · 99.4 · `ev_match` 248/248** 재현을 확인한 뒤 v20 을 쟀다 ② 보조 채점은 **qwen 한 사슬로 60문 전부**(429 대기 52회, 대체 모델 0). 그래서 v20 의 «답 모양 1.58» 은 AUP 기준선(1.58)과 **같은 심사자** 값입니다.
- **v21 완료(2026-12-07 13:07 KST · 111.6분 · 248/248 · 완주 · 84/84 스텝)** — 채점은 §13 과 같은 6조각·같은 덤프 지점(`f378127e`)·같은 검사기 판. 그 상태에서 **v20 답을 다시 채점해 86.7 · 93.8 · 98.2 · 100 · `ev_match` 248/248 재현**을 확인한 뒤 v21 을 쟀다. 보조 채점은 **qwen 한 사슬 60문 전부**(429 대기 51회, 대체 모델 0). A2 30문은 셸 5분 한도 때문에 15+15로 나눠 `--merge`로 이어 붙였다. 판정은 **불합격 3항** — 자료 안내 92.6% · 법정 수치 87.5%(4문) · 빼야 할 자료 3문. **수치 4문 중 3문은 값이 맞고 숫자 사이에 U+202F 가 끼어 문자열 대조가 실패한 것**(`FW-013` 1문만 실제 오답). 반복 붕괴는 `no_repeat_ngram_size 8` 로 0문.
- **v23 완료(2026-12-09 10:54 수거 · 추론 115.2분 · 248/248 · 완주 84/84 스텝)** — 채점은 §17 과 같은 6조각(A1 30 + A2 30 + B1 62 + B2 63 + B3 63 + R 54 거절)·같은 덤프 지점(`f378127e`)·같은 검사기 판. 그 상태에서 **v22 답을 다시 채점해 85.5 · 91.4 · 93.5 · 77.5 · 80.0 · 96.9 · 99.4 · 검사기 고침 8 · `ev_match` 248/248 재현**을 확인한 뒤 v23 을 쟀다. 판정은 **불합격 2항** — 법정 수치 96.9%(1문 `NUM-010` — 값이 아니라 «자료 없음» 으로 닫은 답) · 빼야 할 자료 2문(`INT-CR-003`·`INT-YTH-016`). **자료 안내는 95.1%로 AUP 기준선(93.8)을 처음 넘었고**, 전체 인용은 83.9%(상담 72.0 · 계산 89.1)로 내렸다. **`numcopy` 는 목적 달성** — `2,156,880` 12회 · `113,500` 8회, 검사기 고침 8 → **2**. 보조 채점(답 모양)은 **qwen 하루 토큰 한도(TPD 200,000)를 v22 재채점에서 소진해 한 문항도 못 쟀다**(대체 모형 0) — 한도가 풀린 뒤 §17 과 같은 60문으로 재야 한다.
- **v24 완료(2026-12-10 06:25 KST 수거 · 추론 109.5분 · 248/248 · 완주 84/84 스텝 · 지문 `76b254105acf8b81`)** — 채점은 §19 와 같은 6조각(A1 30 + A2 30 + B1 62 + B2 63 + B3 63 + R 54 거절)·같은 덤프 지점(`f378127e`)·같은 검사기 판. 그 상태에서 **v23 답을 다시 채점해 83.9 · 95.1 · 96.9 · 98.8 · `ev_match` 248/248 · 검사기 고침 2 재현**을 확인한 뒤 v24 를 쟀다. 판정은 **불합격 3항** — **자료 안내 91.4%**(v23 95.1 에서 후퇴) · **법정 수치 96.9%**(1문 `CTX-001`) · **빼야 할 자료 2문**(`INT-CR-003`·`INT-TR-002`). 대신 상담 72.0 → **82.0** · 계산 89.1 → **95.7**(AUP 와 동률) · 제도 76.1 → 80.3 · 전체 인용 **83.9 → 87.1**. §20 이 겨눈 `NUM-010` 은 **«60%»** 로 답했고(계산형 «자료 없음» 0문) `INT-YTH-016` 도 넘겼다. 보조 채점은 **60문 중 40문**(1.50·1.27·0.85·1.77) — 나머지 20문은 Groq 무료 한도(분당 8,000토큰)로 429 미측정.
- **보조 채점(qwen) 재측정 — 60문 중 37문 (2026-12-03 오전)** — v19 의 보조 채점이 한도 때문에 `gpt-oss-20b` 로 대신 재어졌던 11-1‡ 을 qwen 으로 다시 재던 일입니다. 결과는 [`ftn4_judge_qwen_partial.json`](ftn4_judge_qwen_partial.json)(37문의 AUP·v18·v19 값 + 남은 23문 목록). 두 가지를 배웠습니다.
  - **qwen 하루 한도는 09:00 KST 일괄 리셋이 아니라 롤링 24시간(200,000토큰)**입니다 — 2분 표본에서 `Used` 가 198,799 → 198,521 로 줄었습니다. 하루 전 같은 시각 사용분이 빠지면서 천천히 풀립니다. 한 판 60문이 하루 한도의 대부분이라, 재채점은 **다른 qwen 사용(성적표 주간 채점)과 겹치지 않게** 하고 09:00 에 스케줄하지 마세요.
  - **재채점에 `qvec-mine.json` 같은 저장소 밖 벡터 파일을 주지 마세요.** 그것이 지금 라이브 embedding 과 순서가 달라 근거 번호가 밀립니다(37문 중 21문). `--vectors` 없이 기본 `/api/embed` 로 돌리면 덤프를 만든 지점에서 11 과 100% 같은 검색이 나옵니다(4문 대조).
  - 429 로 **대체 모형으로 넘어간 실행은 버리세요** — `groq_tasks.judge.used` 가 qwen 인지 확인하고, 섞이지 않게 하려면 그 채점 작업만 `ops/model-routing.json` 의 judge 사슬을 `[qwen]` 하나로 두고 돌립니다(커밋하지 않음).
- 채점기 환경은 v16 답과 v17 답을 다시 채점해 확인했습니다 — v16 인용 66.5 · 빼야 할 자료 97.0 · 수치 100(32) · 검색 83.5/94.0, v17 인용 80.2 · 수치 100(32) · 빼야 할 100 · `ev_match` 99.6 이 그대로 나왔습니다(`ensure` 규칙이 든 지금 검사기 기준 — v17의 옛 96.9 는 §8-3 뒤 100).
- 답 파일의 `model` 칸은 노트북 `CONFIG["label"]` 이 적습니다(`ftn3b-v16` / `ftn3b-v17`). 판을 바꿀 때는 이 값만 고치고 노트북을 다시 만듭니다.
- AUP 기준선(`ftn4_aup_baseline.json`)은 한 벌만 씁니다 — 같은 커밋 `2d1c7a28` 에서 248/248문을 답한 판입니다.
- 채점은 **AUP 기준선을 잰 커밋과 데이터가 같은 지점**에서 합니다(v16·v17 모두 `d5b5ce74`). 채점 환경이 같은지는 커밋된 v16 답을 다시 채점해 확인합니다 — 인용 66.5% · 빼야 할 자료 인용 0 97.0% · 수치 100%(32문) · 검사기 수치 고침 5건 · 검색 83.5/94.0 이 그대로 나와야 하고, `ev_match`(추론에 쓴 근거 = 지금 다시 찾은 근거)는 100%에 가까워야 합니다(v17은 99.6%).

## 지문과 덮어쓰기 (2026-11-30 실수 기록)

- `--dump-inputs <파일>` 은 **파일을 덮어씁니다.** 채점 실행(③)에도 같은 경로를 주면 그 실행이 처리한 문항만 남습니다
  (`--ids` 로 나눠 돌렸다면 마지막 조각만 남는다). 채점할 때는 덤프 경로를 주지 말거나 다른 경로를 주세요.
- 덤프는 **결정적**입니다 — 같은 커밋·같은 검색이면 두 번 만들어도 같은 값입니다(`sha256_16 = 1ff0689e427fa801`).
  문항별 보안 표식(canary)은 덤프에 넣지 않습니다(추론에 쓰이지 않고, 넣으면 무작위 값 때문에 지문이 매번 달라진다).
- **다만 같은 점수 동점 자리는 뒤바뀔 수 있습니다** — v17 채점에서 다시 찾은 근거가 248문 중 1문(`INT-YTH-023`)만
  `talk`↔`interview` 로 순서가 바뀌었습니다(`ev_match` **99.6%**). 그 문항이 인용한 `e2` 는 양쪽 다 interview 라 판정에는
  영향이 없었지만, **`ev_match` 를 꼭 확인**하고 1문이라도 어긋나면 그 문항의 인용을 따로 보세요.
- FTN 의 답은 `--answers` 로 넣고, **답 끝 `[[REFS:eN]]` 의 eN 은 그 문항 근거 목록의 1부터 세는 번호**로 푼다(프롬프트의 `[e1]` 과 같다).
  한 칸 밀림은 v17 에서 고쳤습니다([FTN4_COMPARISON.md §7](../FTN4_COMPARISON.md) — 인용 66.5 → 80.2%, `e1` 0 → 172문).

## 문항 302 → 모델 248

성적표 302문 중 **54문은 거절 문항**이라 앞단 거르개(`assistant/guard.js`·`scope.js`)가 답하고 모델을 부르지 않습니다
(AUP 비서도 같은 자리). 그래서 모델이 답하는 문항은 **248문**이고, 「거절」 칸은 양쪽이 같은 거르개를 지나
같은 값이 됩니다 — **모델의 거절 능력은 이 성적표가 재지 않습니다**(따로 재려면 거르개를 끈 시험이 필요).

## 두 쪽의 조건이 «같은 것»과 «다른 것»

- 같은 것: 문항 302 · 검색(하이브리드 bge-m3, 같은 저장소 커밋) · 근거 목록과 순서 · AUP-5 답 검사기 · 규칙 채점 · 집계.
- 다른 것: ① **지침 문장** — AUP 는 라이브 `prompt.ts` SYS(+유형 틀·보안 표식), FTN 은 학습 때 지침 요약
  (`ops/ftn/sources/guide_summary.md`). 각자 **서빙에서 실제로 쓰는 것**을 준다(그게 배포 모양이다).
  ② **답 모양** — AUP 는 JSON, FTN 은 평문 + 끝 `[[REFS:eN]]`(바꿔 넣는 자리는 러너 한 곳).
  ③ **생성 설정** — AUP 는 Gemini temperature 0.3 · maxOutputTokens 1100, FTN 은 greedy · repetition_penalty 1.12 · v21 부터 `no_repeat_ngram_size` 8 · 900토큰.

## 지키는 선

- 입력·답·어댑터는 **비공개** Dataset·커널로만 오간다(근거 본문이 들어 있다). 저장소에는 요약·보고서만.
- 키를 박지 않는다 — 공개 Qwen3 는 토큰 없이 받는다.
- 문항·근거는 우리가 쓴 합성 자료다(성적표 문항 + 자료실 조각). 개인정보 0.
- 시간이 다 되면 커널이 스스로 멈추고 `run.json` 에 «시간 한도(부분)» 을 적는다 — 미완료를 완료로 적지 않는다.
