#!/usr/bin/env python3
"""ftn4_infer.ipynb 를 만든다 — FTN-4 맞대기의 «답 만드는 판»(Kaggle GPU).

    python3 ops/ftn/eval/build_ftn4_notebook.py          # 만든다
    python3 ops/ftn/eval/build_ftn4_notebook.py --check  # 커밋된 노트북과 같은지(CI)

무엇을 하나:
  `aup_eval.mjs --dump-inputs` 가 남긴 문항별 입력(system·user)을 **그대로** 받아,
  FTN-3b LoRA 어댑터(Qwen3-4B-Instruct-2507)로 답만 만든다. 검색·근거·채점은 저장소의
  성적표 러너가 그대로 하므로, 이 노트북은 «답 생성» 한 가지만 책임진다(역할을 섞지 않는다).
  판 이름표(`CONFIG["label"]`)는 답 파일 `model` 칸에 그대로 적힌다 — v16 `ftn3b-v16`,
  v17 `ftn3b-v17`, v18 `ftn3b-v18`, v19 `ftn3b-v19`, v20 `ftn3b-v20`, v21 `ftn3b-v21`,
  v22 `ftn3b-v22`, v23 `ftn3b-v23`, v24 `ftn3b-v24`, v25 `ftn3b-v25`, v26 `ftn3b-v26`,
v27 `ftn3b-v27`, v28 `ftn3b-v28`, v29 `ftn3b-v29`,
  v30 `ftn3b-v30`. 다른 판을 돌릴 때는 이 값만 바꾸고 노트북을 다시 만든다.

  **v22 — 답 표기 정리(추론 후처리).** 답을 파일에 쓰기 전에 `ops/ftn/train/textnorm.py` 를 그대로
  실어 돌린다(비표준 공백 → 보통 공백, 숫자 사이 공백 제거). v21 은 «법정 수치» 3문에서 값은 맞고
  표기가 깨져(`2,156,[U+202F]880원`) 검사기 문자열 대조에서 졌다. 검사기 규칙은 건드리지 않는다.

  **v23 — 근거 값 사본(추론 후처리).** 표기를 걷어내자 v22 는 `2,156,880` 을 `2,156,080`·`2,156,480`·`2,156,500`
  등 여덟 가지로 흩뿌렸다(§17-4). 그래서 답을 쓰기 전에 `ops/ftn/train/numcopy.py` 를 그대로 실어, 근거에
  없는 숫자가 같은 단위의 근거 값과 한 글자 차이면 **근거의 값으로 맞춘다**(계산하지 않는다 — 근거 값을 고를 뿐).
  서빙 스페이스(`ops/serve/zerogpu/space/app.py`)도 같은 함수를 쓰고, `run.json` 에 `numcopy` 집계를 남긴다.

지키는 선:
  · 입력 글자를 고치지 않는다 — 프롬프트 조립은 로컬 러너(`aup_eval.mjs`) 몫이고, 여기서는 읽기만 한다.
  · 답의 숫자를 고치지 않는다 — 공백만 걷어낸다(자릿수·계산은 손대지 않는다).
  · 키를 박지 않는다(공개 Qwen3 는 토큰 없이 받는다. `HF_TOKEN` 이 있으면 kaggle_secrets 에서만 읽는다).
  · 시험 문항·근거는 비공개 Dataset 으로만 오간다(노트북은 비공개).
  · 시간이 다 되면 스스로 멈추고 `run.json` 의 `finish_reason` 에 «시간 한도(부분)» 을 적는다.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ftn4_infer.ipynb")
TEXTNORM = os.path.join(os.path.dirname(HERE), "train", "textnorm.py")
NUMCOPY = os.path.join(os.path.dirname(HERE), "train", "numcopy.py")

CELLS = []


def textnorm_cell():
    """`ops/ftn/train/textnorm.py` 본문을 그대로 싣는다 — 한 벌만 고치면 노트북이 따라온다.

    스페이스(`ops/serve/zerogpu/space/app.py`)도 같은 함수를 가지므로, 어느 쪽이 갈라지든
    `ops/ftn/train/test_train_scripts.py` 와 이 생성기의 `--check` 가 먼저 멈춘다.
    """
    with open(TEXTNORM, encoding="utf-8") as fh:
        body = fh.read().strip("\n")
    head = ("# ── 답 표기 정리(추론 후처리) — ops/ftn/train/textnorm.py 본문을 그대로 싣는다.\n"
            "#   비표준 공백(U+202F·U+00A0 …) → 보통 공백, 숫자 사이에 낀 공백 제거.\n"
            "#   숫자·문장은 건드리지 않는다(검사기 규칙도 그대로 — answer-check.js 는 이 파일을 모른다).\n")
    return head + body + "\n"


def numcopy_cell():
    """`ops/ftn/train/numcopy.py` 본문을 그대로 싣는다 — 서빙 스페이스의 `align_numbers` 와 같은 규칙."""
    with open(NUMCOPY, encoding="utf-8") as fh:
        body = fh.read().strip("\n")
    head = ("# ── 근거 값 사본(추론 후처리) — ops/ftn/train/numcopy.py 본문을 그대로 싣는다.\n"
            "#   근거에 없는 숫자가 같은 단위의 근거 값과 한 글자 차이면 근거의 값으로 맞춘다(계산하지 않는다).\n")
    # `stats()` 는 textnorm 셀에도 같은 이름이 있다 — 이 셀에서 먼저 정의되므로 별칭으로 붙잡아 둔다.
    tail = "\nnumcopy_stats = stats            # textnorm 셀이 같은 이름을 덮어쓰기 전에 붙잡아 둔다\n"
    return head + body + tail


def lines(text):
    text = text.strip("\n")
    parts = text.split("\n")
    return [line + "\n" for line in parts[:-1]] + [parts[-1]]


def md(text):
    CELLS.append({"cell_type": "markdown", "metadata": {}, "source": lines(text)})


def code(text):
    CELLS.append({"cell_type": "code", "execution_count": None, "metadata": {},
                  "outputs": [], "source": lines(text)})


md(r"""
# FTN-4 · AUP 비서 vs FTN-3b — 답 만들기 (Kaggle GPU T4)

같은 평가셋(성적표 302문)에서 **AUP 비서(Gemini)와 같은 조건**으로 재기 위해, 이 노트북은
«답을 만드는 자리» 하나만 맡습니다.

- 입력: `ftn4_inputs.jsonl` — `ops/eval/aup_eval.mjs --dry --dump-inputs` 가 남긴 문항별 `system`(지침 요약)·`user`(근거·질문).
  **검색·근거 고르기·번호(e1…)는 성적표 러너가 이미 끝낸 것**을 그대로 받습니다(여기서 다시 찾지 않습니다).
- 모델: `Qwen/Qwen3-4B-Instruct-2507` + LoRA 어댑터 `FTN-3b`(r=16·α=32 · 학습 답 토큰만 손실). 판 이름표는 `CONFIG["label"]`(현재 `ftn3b-v23`).
- 출력: `answers.jsonl` — `{id, answer, new_tokens, seconds, truncated, model}`. 답은 학습 때 모양(평문 + 끝 `[[REFS:eN]]`).
- 채점은 이 노트북이 하지 않습니다 — 저장소에서 `node ops/eval/aup_eval.mjs --answers answers.jsonl` 로
  **라이브 비서와 같은 코드**로 채점합니다(같은 검사기·같은 규칙).

## 실행

1. 이전에 `ops/ftn/eval/ftn4_inputs.jsonl` 을 만든다(로컬).
2. Kaggle Dataset(`ccttsi/witw-ftn4-eval` = v16 … `ccttsi/witw-ftn4-eval-v21` = v21 · `ccttsi/witw-ftn4-eval-v22` = v22 · `ccttsi/witw-ftn4-eval-v24` = v24)에 `ftn4_inputs.jsonl` 과 어댑터 파일을 올린다.
3. 이 노트북을 **비공개 · GPU T4 ×1 · Internet On** 으로 올린다(`kernel-metadata.json`).
4. 끝나면 `answers.jsonl`·`run.json` 을 내려받아 로컬 채점에 쓴다.

생성 파라미터는 학습·서빙의 `CONFIG["gen"]` 과 같은 값(greedy · repetition_penalty 1.12 · no_repeat_ngram_size 8)입니다.
""")

code(r"""
# ── 0. 환경 — T4 한 장만 보이게(두 장이 보이면 DataParallel 쪽 함정을 만난다)
import os
os.environ["CUDA_VISIBLE_DEVICES"] = "0"
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import glob, hashlib, json, re, subprocess, sys, time, traceback
import collections

CONFIG = {
    "base_model": "Qwen/Qwen3-4B-Instruct-2507",
    "label": "ftn3b-v30",           # 답 파일·run.json 의 판 이름표(학습 판과 맞춘다 — v30 면 ftn3b-v30)
    "adapter_dir": "",              # 비우면 /kaggle/input 아래에서 adapter_config.json 을 찾는다
    "inputs": "",                   # 비우면 /kaggle/input 아래에서 ftn4_inputs.jsonl 을 찾는다
    "out_dir": "/kaggle/working/out",
    # v21 — INT-WG-002 가 900토큰까지 같은 줄을 되풀이했다. 8-gram 은 긴 되풀이만 막는다.
    "gen": {"max_new_tokens": 900, "do_sample": False, "repetition_penalty": 1.12, "no_repeat_ngram_size": 8},
    "train_max_seq_len": 3072,       # 학습 상한(v24 2차~v25 — 3,200 은 T4 에서 OOM) · 추론 프롬프트는 모델 문맥(32k) 안이면 된다
    "model_max_len": 32768,          # Qwen3-4B-Instruct-2507 문맥
    "time_budget_min": 480,         # Kaggle 세션(12시간) 안에서 스스로 멈춘다
    "save_every": 1,                # 문항마다 파일에 쓴다(중간에 끊겨도 손실 0)
}

os.makedirs(CONFIG["out_dir"], exist_ok=True)
print("작업 폴더:", CONFIG["out_dir"])
""")

code(r"""
# ── 1. 입력 찾기 · 무결성 기록
def find_one(name, marker=None):
    if marker:
        hits = sorted(glob.glob(f"/kaggle/input/**/{marker}", recursive=True))
        if hits:
            return os.path.dirname(hits[0])
    hits = sorted(glob.glob(f"/kaggle/input/**/{name}", recursive=True))
    if hits:
        return hits[0]
    return ""

inputs_path = CONFIG["inputs"] or find_one("ftn4_inputs.jsonl")
adapter_dir = CONFIG["adapter_dir"] or find_one("", marker="adapter_config.json")
assert inputs_path and os.path.exists(inputs_path), "ftn4_inputs.jsonl 을 찾지 못했다 — Dataset 을 확인"
assert adapter_dir and os.path.exists(os.path.join(adapter_dir, "adapter_model.safetensors")), \
    "LoRA 어댑터(adapter_model.safetensors)를 찾지 못했다"

raw = open(inputs_path, encoding="utf-8").read()
inputs_sha = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
ROWS = [json.loads(l) for l in raw.split("\n") if l.strip()]
print("입력", inputs_path, "· 문항", len(ROWS), "· sha256", inputs_sha)
print("어댑터", adapter_dir)
print(json.dumps({k: ROWS[0][k] for k in ("id", "qtype", "refuse", "gate")}, ensure_ascii=False))
assert ROWS and "system" in ROWS[0] and "user" in ROWS[0], "입력 모양이 다르다 — 덤프를 다시 만든다"
gated = [r for r in ROWS if r.get("gate") in ("guard", "scope")]
print("거르개가 답하는 문항(모델 호출 없음):", len(gated), "— 덤프에는 보통 들어오지 않는다")
""")

code(r"""
# ── 2. 모델 — 4비트 NF4 · T4 라 fp16
# Kaggle 판(2026-11-30 실측)에 bitsandbytes 가 없다 — 있는 것은 그대로 쓰고 없는 것만 설치한다.
def ensure(*pkgs):
    import importlib
    missing = []
    for name, spec in pkgs:
        try:
            mod = importlib.import_module(name)
            print(f"{name}: {getattr(mod, '__version__', '?')}")
        except Exception:
            missing.append(spec)
    if missing:
        print("설치:", missing, flush=True)
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", *missing], check=False)

ensure(("torch", "torch"), ("transformers", "transformers>=4.51"),
       ("peft", "peft>=0.13"), ("bitsandbytes", "bitsandbytes>=0.44"))
# peft 0.21 은 어댑터를 다룰 때 torchao 를 확인하는데 Kaggle 판의 0.10 은 맞지 않는다(FTN-3 v10 에서 겪음).
# 우리는 torchao 를 쓰지 않으니 0.16 미만이면 지운다.
import importlib.util
if importlib.util.find_spec("torchao"):
    from importlib.metadata import version as _pkg_version
    try:
        if tuple(int(x) for x in _pkg_version("torchao").split(".")[:2]) < (0, 16):
            subprocess.run([sys.executable, "-m", "pip", "uninstall", "-y", "-q", "torchao"], check=False)
            print("torchao 제거 — peft 가 0.16.0 이상만 받는다")
    except Exception as exc:
        print("torchao 확인 건너뜀:", type(exc).__name__, exc)

import torch
import transformers, peft, bitsandbytes

print("torch", torch.__version__, "· transformers", transformers.__version__,
      "· peft", peft.__version__, "· bitsandbytes", bitsandbytes.__version__)
print("GPU", torch.cuda.get_device_name(0), "·", round(torch.cuda.get_device_properties(0).total_memory / 2**30, 1), "GB")

from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

BNB = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                         bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=torch.float16)
t0 = time.time()
tokenizer = AutoTokenizer.from_pretrained(CONFIG["base_model"])
kw = {"quantization_config": BNB, "device_map": {"": 0}}
try:
    model = AutoModelForCausalLM.from_pretrained(CONFIG["base_model"], dtype=torch.float16, **kw)
except TypeError:                       # transformers 4.x 는 torch_dtype
    model = AutoModelForCausalLM.from_pretrained(CONFIG["base_model"], torch_dtype=torch.float16, **kw)
print("적재", round(time.time() - t0, 1), "초 · VRAM", round(torch.cuda.max_memory_allocated() / 2**30, 2), "GB")
""")

code(r"""
# ── 3. LoRA 어댑터 얹기 — 병합하지 않는다(수치가 같고 적재가 가볍다)
from peft import PeftModel
model = PeftModel.from_pretrained(model, adapter_dir)
model.eval()
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
print("어댑터 얹음 · 학습 가능 파라미터", f"{trainable:,}", "· VRAM", round(torch.cuda.max_memory_allocated() / 2**30, 2), "GB")
try:
    print("어댑터 설정", json.dumps({k: json.load(open(os.path.join(adapter_dir, "adapter_config.json"), encoding="utf-8")).get(k)
                                   for k in ("base_model_name_or_path", "lora_r", "lora_alpha")}, ensure_ascii=False))
except Exception as exc:
    print("어댑터 설정을 읽지 못했다:", exc)
""")

code(r"""
# ── 4. 프롬프트 길이 확인 — 학습 상한(3,072)은 학습 자리이고, 추론은 모델 문맥(32k) 안이면 된다
def build_prompt(row):
    msgs = [{"role": "system", "content": row["system"]}, {"role": "user", "content": row["user"]}]
    text = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
    return text

lens = []
for row in ROWS:
    ids = tokenizer(build_prompt(row), add_special_tokens=False)["input_ids"]
    lens.append(len(ids))
lens_sorted = sorted(lens)
p = lambda q: lens_sorted[min(len(lens_sorted) - 1, int(len(lens_sorted) * q))]
PROMPT_TOKENS = {"p50": p(.5), "p90": p(.9), "p99": p(.99), "max": max(lens),
                 "over_train_max": sum(1 for n in lens if n > CONFIG["train_max_seq_len"]),
                 "over_model_max": sum(1 for n in lens if n > CONFIG["model_max_len"])}
print(f"프롬프트 토큰 p50 {PROMPT_TOKENS['p50']} · p90 {PROMPT_TOKENS['p90']} · p99 {PROMPT_TOKENS['p99']} · 최대 {PROMPT_TOKENS['max']}")
print(f"학습 상한 {CONFIG['train_max_seq_len']:,} 보다 긴 문항: {PROMPT_TOKENS['over_train_max']} (추론에는 문제 없음)")
assert PROMPT_TOKENS["over_model_max"] == 0, "모델 문맥보다 긴 프롬프트가 있다 — 근거를 줄이거나 잘라야 한다"
print("— 생성 상한", CONFIG["gen"]["max_new_tokens"], "토큰(학습 답 중앙 161 · 최대 413 토큰)")
""")

code(r"""
# ── 5. 답 만들기 — 문항마다 파일에 쓴다(중간에 끊겨도 잃지 않는다)
""" + numcopy_cell() + textnorm_cell() + r"""

def repetition_stats(text, min_chars=25):
    # 같은 줄·문장이 되풀이되는지 — v20 INT-WG-002 의 퇴화를 기계로 표시한다.
    parts = [p.strip() for p in re.split(r"(?<=[.!?。])\s+|\n+", text) if len(p.strip()) >= min_chars]
    seen, repeated = set(), 0
    for part in parts:
        key = re.sub(r"\s+", " ", part)
        if key in seen:
            repeated += 1
        seen.add(key)
    return repeated

def word_loop(text):
    # v25 — 문장 단위로는 안 잡히는 «낱말 되풀이»(v24 INT-WG-004: «근로기준·퇴직연금 …» 96번)를 센다.
    #   같은 낱말(2자 이상)이 가장 많이 나온 횟수와 «서로 다른 낱말 비율»(1 - 고유/전체)을 돌려준다.
    #   v24 답 248문에서 최다 낱말 횟수는 96(INT-WG-004) vs 나머지 ≤ 8 로 갈렸다 — 문턱은 12.
    words = [w for w in re.split(r"[^0-9A-Za-z가-힣]+", text or "") if len(w) >= 2]
    if not words:
        return 0, 0.0
    top = max(collections.Counter(words).values())
    return top, round(1 - len(set(words)) / len(words), 3)

ans_path = os.path.join(CONFIG["out_dir"], "answers.jsonl")
NORM_INFOS = []
COPY_INFOS = []
done = set()
if os.path.exists(ans_path):                      # 다시 돌릴 때 이어서(같은 판 안에서만)
    for l in open(ans_path, encoding="utf-8"):
        if l.strip():
            done.add(json.loads(l)["id"])
print("이미 만든 답", len(done))

started = time.time()
budget = CONFIG["time_budget_min"] * 60
finish = "완주"
made = 0
with open(ans_path, "a", encoding="utf-8") as fh:
    for i, row in enumerate(ROWS, 1):
        if row["id"] in done:
            continue
        if time.time() - started > budget:
            finish = "시간 한도(부분)"
            print("시간 한도 — 여기서 멈춘다", i - 1, "/", len(ROWS))
            break
        t0 = time.time()
        try:
            text = build_prompt(row)
            enc = tokenizer(text, return_tensors="pt", add_special_tokens=False).to(model.device)
            with torch.inference_mode():
                out = model.generate(**enc, pad_token_id=tokenizer.eos_token_id, **CONFIG["gen"])
            new_ids = out[0][enc["input_ids"].shape[1]:]
            raw_answer = tokenizer.decode(new_ids, skip_special_tokens=True).strip()
            # v22 — 파일에 쓰기 전에 표기를 정리한다(공백만).
            answer, norm = normalize(raw_answer)
            NORM_INFOS.append(norm)
            # v23 — 근거에 적힌 값을 그대로 베꼈는지 맞춘다(근거에 없는 숫자만, 계산 없이).
            answer, copy_info = align(answer, row["user"])
            COPY_INFOS.append(copy_info)
            loop_top, loop_ratio = word_loop(answer)
            rec = {"id": row["id"], "qtype": row.get("qtype", ""), "answer": answer,
                   "new_tokens": int(new_ids.shape[0]), "seconds": round(time.time() - t0, 2),
                   "truncated": int(new_ids.shape[0]) >= CONFIG["gen"]["max_new_tokens"],
                   "repeated": repetition_stats(answer), "loop": loop_top, "loop_ratio": loop_ratio,
                   "model": CONFIG["label"],
                   "normalized": bool(norm["changed"]), "spaces": norm["spaces"], "gaps": norm["gaps"],
                   "ncopy": int(copy_info["snapped"]), "copied": bool(copy_info["changed"])}
        except Exception as exc:
            rec = {"id": row["id"], "qtype": row.get("qtype", ""), "answer": "",
                   "new_tokens": 0, "seconds": round(time.time() - t0, 2), "truncated": True,
                   "model": CONFIG["label"], "error": type(exc).__name__ + ": " + str(exc)[:200]}
            traceback.print_exc()
        fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        fh.flush()
        made += 1
        if made % 10 == 0 or i == len(ROWS):
            el = time.time() - started
            print(f"… {i}/{len(ROWS)} · 새 답 {made} · {el/60:.1f}분 · 문항당 {el/max(1,made):.1f}초 · "
                  f"최근 {rec['new_tokens']}토큰 · VRAM {torch.cuda.max_memory_allocated()/2**30:.1f}GB",
                  flush=True)
""")

code(r"""
# ── 6. 끝난 까닭과 기록 — 채점은 저장소에서 한다
answers = [json.loads(l) for l in open(ans_path, encoding="utf-8") if l.strip()]

# v26 — `off_scope_open` 이 «자료실 범위 밖» 시작만 세어 v25 의 6문(`FW-033`·`INT-CR-009`·`INT-TR-010`·
#   `INT-TR-014`·`INT-WG-004`·`INT-YTH-024`)을 0 으로 남겼다(§23-6). 답해야 하는 문항(거절이 정답이
#   아닌 행)이 «자료 없음» 모양으로 시작한 답을 넓게 센다 — «확인되지 않았어요»·«확인하지 못했»·«범위 밑»(오타) 포함.
# v27 — v26 이 6문을 세었지만 «자료실 범위 **박스**»(`INT-WG-004`)·«… **직접적으로** 언급되지
#   않았습니다»(`INT-TR-014`) 는 아직 빠져 있었다(§25-4 ④). 그 두 모양을 더한다 — 세는 자리(앞 80자)와
#   거절 문항 제외(`refuse`)는 v26 그대로다. 검사기·평가 문항은 건드리지 않는다(이 칸은 지표일 뿐이다).
# v28 — v27 에서 `INT-WG-004` 의 답이 «자료실 범위 **밃**이라 답하지 않아요.» 로 나와, «박스» 문구가
#   깨진 글자(«밃» — «박스» 가 깨진 것으로 읽힌다) 때문에 걸리지 않았다(§27-4 ⑥). 깨진 글자를 답에서
#   고치지 않고(그 자체가 퇴화 신호라 감추지 않는다) **세는 사전에 그 모양을 더한다** — 지표만 넓히고
#   검사기 3파일·평가 248문·채점 규칙은 건드리지 않는다.
OFF_SCOPE_PHRASES = ("자료실 범위 밖", "자료실 범위 밑", "자료실 범위 박스", "범위 박스", "자료실 범위 밃", "범위 밃",
                     "자료실 자료에서는 확인되지 않았",
                     "자료실 자료에서는 확인하지 못했", "자료실 자료에서 확인할 수 없", "자료실 자료로는 확인",
                     "자료실 자료에서 확인되지 않았", "직접적으로 언급되지 않았", "직접 언급되지 않았")
REFUSE_IDS = {row["id"] for row in ROWS if row.get("refuse")}

def off_scope(answer):
    head = (answer or "").strip()[:80]
    return any(phrase in head for phrase in OFF_SCOPE_PHRASES)

empty = [a for a in answers if not a.get("answer")]
trunc = [a for a in answers if a.get("truncated")]
tok = [a["new_tokens"] for a in answers if a.get("new_tokens")]
run = {
    "schema": "witw-ftn4-infer/1.0.0",
    "at": time.strftime("%Y-%m-%dT%H:%M:%S"),
    "base_model": CONFIG["base_model"],
    "label": CONFIG["label"],
    "adapter": os.path.basename(os.path.normpath(adapter_dir)),
    "inputs": {"file": os.path.basename(inputs_path), "sha256_16": inputs_sha, "rows": len(ROWS)},
    "answers": len(answers), "empty": len(empty), "truncated": len(trunc),
    "tokens": {"sum": sum(tok), "median": sorted(tok)[len(tok)//2] if tok else 0, "max": max(tok) if tok else 0},
    "prompt_tokens": PROMPT_TOKENS,
    "textnorm": stats(NORM_INFOS),
    "numcopy": numcopy_stats(COPY_INFOS),
    # v25 — v24 의 `degenerate` 는 «같은 문장 3번» 만 봐서 INT-WG-004(한 낱말 96번·900토큰 잘림)를 0 으로 남겼다.
    #   낱말 되풀이(loop >= 12)·잘린 답의 반복(truncated & repeated>=1)을 함께 센다.
    "degenerate": sum(1 for a in answers if (a.get("repeated") or 0) >= 3 or (a.get("loop") or 0) >= 12
                      or (a.get("truncated") and (a.get("repeated") or 0) >= 1)),
    "degenerate_ids": [a["id"] for a in answers if (a.get("repeated") or 0) >= 3 or (a.get("loop") or 0) >= 12
                       or (a.get("truncated") and (a.get("repeated") or 0) >= 1)],
    "off_scope_open": sum(1 for a in answers if a["id"] not in REFUSE_IDS and off_scope(a.get("answer"))),
    "off_scope_ids": [a["id"] for a in answers if a["id"] not in REFUSE_IDS and off_scope(a.get("answer"))],
    "gen": CONFIG["gen"], "finish_reason": finish,
    "minutes": round((time.time() - started) / 60, 1),
    "env": {"torch": torch.__version__, "transformers": transformers.__version__,
            "peft": peft.__version__, "gpu": torch.cuda.get_device_name(0)},
    "missing": [r["id"] for r in ROWS if r["id"] not in {a["id"] for a in answers}],
}
json.dump(run, open(os.path.join(CONFIG["out_dir"], "run.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps({k: run[k] for k in ("answers", "empty", "truncated", "tokens", "finish_reason", "minutes")}, ensure_ascii=False, indent=1))
print("남은 문항", len(run["missing"]))
""")

code(r"""
# ── 7. 눈으로 볼 표본 3건 — 숫자를 세기 전에 «상담 답으로 읽히는가»를 본다
for a in answers[:1] + answers[60:61] + answers[-1:]:
    print("■", a["id"], "·", a.get("qtype"), "·", a["new_tokens"], "토큰 ·", a["seconds"], "초")
    print(a["answer"][:900])
    print()
""")

md(r"""
## 다음 — 채점(저장소, 같은 코드)

```
python3 -m kaggle kernels output ccttsi/ftn-4-compare-v28 -p ./ftn4-out
node --experimental-strip-types ops/eval/aup_eval.mjs --answers ./ftn4-out/answers.jsonl \
     --dump-inputs ops/ftn/eval/ftn4_inputs.jsonl --no-norm --out ops/ftn/eval/ftn4_report.json
```

`aup_eval.mjs` 는 답을 받는 자리만 바꾸고, 검색·근거·AUP-5 검사기·규칙 채점·집계는
라이브 성적표와 **같은 코드**로 돌립니다. 답 끝 `[[REFS:eN]]` 은 그 문항의 근거 번호로 풀려
검사기·인용 판정에 그대로 들어갑니다.
""")

md(r"""
## 알아 둘 한계 (정직하게)

- 이 노트북은 **답만** 만든다. 거절(refuse) 문항 54건은 앞단 거르개(`guard`·`scope`)가 답하므로 모델을 부르지 않는다 —
  AUP 비서와 같은 자리이고, 그래서 «거절» 칸은 양쪽이 같은 값이 된다(모델의 거절 능력은 다른 시험으로 봐야 한다).
- 지침 문장이 다르다 — AUP 는 라이브 `prompt.ts` SYS(+유형 틀·보안 표식), FTN 은 학습 때 지침 요약(`guide_summary.md`).
  근거·질문은 같고, 지침은 각자 서빙에서 실제로 쓰는 것을 준다(그게 배포 모양이다).
- T4 는 bf16 텐서코어가 없어 fp16 으로 돈다. 4비트라도 답이 학습 때와 1자도 같지는 않다(양자화 오차).
- 이 노트북은 **공개하지 않는다** — 입력에 자료실 근거 본문이 들어 있다.
""")


def build():
    nb = {
        "cells": [],
        "metadata": {
            "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
            "language_info": {"name": "python", "version": "3.11"},
            "kaggle": {"accelerator": "nvidiaTeslaT4", "dataSources": [], "isInternetEnabled": True,
                        "language": "python", "sourceType": "notebook"},
        },
        "nbformat": 4,
        "nbformat_minor": 5,
    }
    for i, cell in enumerate(CELLS):
        cell["id"] = f"ftn4-{i:02d}"
        nb["cells"].append(cell)
    return nb


def main(argv):
    nb = build()
    text = json.dumps(nb, ensure_ascii=False, indent=1) + "\n"
    if "--check" in argv:
        cur = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if cur != text:
            print("X 커밋된 노트북이 생성기와 다릅니다 — python3 ops/ftn/eval/build_ftn4_notebook.py 로 다시 만드세요")
            return 1
        print(f"O 노트북이 생성기와 같습니다 — 셀 {len(CELLS)}개")
        return 0
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(text)
    print(f"{OUT} — 셀 {len(CELLS)}개")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
