#!/usr/bin/env python3
"""ftn3_qlora.ipynb 를 만든다 — 손으로 JSON 을 쓰지 않으려고 생성기를 둔다(고칠 때 여기를 고치고 다시 돌린다).

    python3 ops/ftn/train/build_notebook.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ftn3_qlora.ipynb")

CELLS = []
_n = 0


def md(text):
    CELLS.append({"cell_type": "markdown", "metadata": {}, "source": lines(text)})


def code(text, meta=None):
    CELLS.append({"cell_type": "code", "execution_count": None, "metadata": meta or {},
                  "outputs": [], "source": lines(text)})


def lines(text):
    """ipynb 의 source 는 «줄 목록»이다 — 끝에 \\n 을 붙인 줄들로 나눈다."""
    text = text.strip("\n")
    return [line + "\n" for line in text.split("\n")[:-1]] + [text.split("\n")[-1]]


md(r"""
# FTN-3 · QLoRA 학습 (Qwen3-4B-Instruct-2507 기본)

직업상담 자료실 비서를 작은 공개 모델 위에 LoRA 로 얹는 노트북입니다. **Kaggle 무료 GPU(T4 16GB×1)** 한 판
기준으로 짰고, 8B 후보(Kanana-1.5-8B)도 `CONFIG["base_model"]` 한 줄만 바꾸면 같은 흐름으로 돌아갑니다.

- 무엇을 배우나: **사실이 아니라 일하는 방식** — 근거를 읽고 답하는 법, 답 모양, 자료 안내, 거절, 말투.
- 데이터: `ops/ftn/train/prepare_sft.py` 가 만든 `train.jsonl`·`valid.jsonl`(ChatML `messages`). 눈검수 통과분만.
- 결과물: `adapter/`(LoRA 덧붙임 층) · `run.json`(학습 기록) · `samples.json`(표본 답 3건).
  병합본(`merged/`)은 `merge_after_train` 이 켜졌을 때만 만듭니다 — 끄면 산출물이 132MB 어댑터만 남습니다(FTN-4 v28~).
  보관은 비공개 저장소/Drive `WITW-ML-Center/ftn/` — 노션 「FTN-3」 규칙 그대로.

## 미리 할 일 (로컬 PC)

1. 문답집 눈검수·승격이 끝난 뒤 학습 입력을 만든다.
   ```
   python3 ops/ftn/train/prepare_sft.py --from mlc/qa --out ops/ftn/train/data
   python3 ops/ftn/train/test_train_scripts.py      # 자기시험
   ```
2. Kaggle 에 **Dataset** 하나를 올린다 — `ops/ftn/train/` 폴더 통째(스크립트 3개 + `data/`).
   이름 예: `ccttsi/ftn3-train`. 이 노트북은 `/kaggle/input/` 아래에서 `train.jsonl` 을 찾습니다.
3. 이 노트북을 Kaggle 에 올리고 **Accelerator = GPU T4 ×1**, **Internet = On** 으로 실행합니다.
   (모델 내려받기 때문에 Internet 이 필요합니다.)

## 지키는 선

- **키는 노트북에 박지 않는다** — HF 토큰은 Kaggle **Secrets**(이름 `HF_TOKEN`)에서만 읽습니다. 없으면 없는 채로 돕니다.
- 내담자 개인정보 0 — 학습 입력 단계에서 `prepare_sft.py` 가 전화·메일·주민번호 모양을 걸러 냅니다.
- 시험 문항 0 — 2-gram 겹침 검사를 통과한 것만 들어옵니다.
- 학습 시간은 `CONFIG["time_budget_min"]` 에서 스스로 멈춥니다(Kaggle 주 30시간 중 6시간 비축 규칙).
""")

md("## 1. 환경 확인·설치\n\nKaggle 이미지에 없는 것만 설치합니다. 버전은 2026-11-29 기준 최소선입니다.")

code(r'''
import subprocess, sys, os, json, math, time, random, re

# v24(2026-12-09 1차) 가 4비트 역전파에서 OOM 으로 멈췄다 — torch 가 «예약했지만 안 쓴» 조각 5.04GB 를 남겨
# 994MiB 하나를 못 잡았다(torch 자신의 안내 그대로). torch 를 부르기 **전에** 조각을 다시 붙이게 한다.
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

# Kaggle 은 T4 두 장을 함께 보여줄 때가 있다. 학습은 한 장으로 충분하고, 두 장이면 «DataParallel» 로 감싸
# dtype·grad 가 한 겹 더 섞이므로, torch 를 부르기 **전에** 한 장만 보이게 한다.
# 두 장을 다 쓰려면 `WITW_CUDA_VISIBLE_DEVICES=0,1` 로 실행(그때는 학습기 쪽도 손봐야 한다).
os.environ["CUDA_VISIBLE_DEVICES"] = os.environ.get("WITW_CUDA_VISIBLE_DEVICES", "0")

def ensure(*pkgs):
    """없거나 낡은 것만 설치한다 — 이미 있으면 그대로 쓴다(재시작 시간 아끼기)."""
    import importlib
    missing = []
    for name, spec in pkgs:
        try:
            mod = importlib.import_module(name)
            print(f"{name}: {getattr(mod, '__version__', '?')}")
        except Exception:
            missing.append(spec)
    if missing:
        print("설치:", missing)
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", *missing], check=False)

ensure(
    ("torch", "torch"),
    ("transformers", "transformers>=4.51"),
    ("datasets", "datasets>=2.20"),
    ("accelerate", "accelerate>=0.34"),
    ("peft", "peft>=0.13"),
    # trl 은 쓰지 않는다 — 7절이 Trainer 대신 순수 PyTorch 루프로 돌기 때문에 trl 의 fused 손실 커널이 필요 없다.
    ("bitsandbytes", "bitsandbytes>=0.44"),
)

# peft 0.21 은 어댑터를 심을 때 torchao 를 확인하는데, Kaggle 이미지의 torchao 0.10.0 을 «0.16.0 미만»이라며
# ImportError 로 멈춥니다(2026-11-29 v10, 병합 셀). 우리는 torchao 를 쓰지 않으니 지웁니다.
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
print("\ntorch", torch.__version__, "| cuda", torch.cuda.is_available())
print("PYTORCH_CUDA_ALLOC_CONF:", os.environ.get("PYTORCH_CUDA_ALLOC_CONF", "(없음)"))
if torch.cuda.is_available():
    props = torch.cuda.get_device_properties(0)
    print("GPU", torch.cuda.get_device_name(0), f"{props.total_memory/1024**3:.1f}GB", "| bf16", torch.cuda.is_bf16_supported())
    print("GPU 수:", torch.cuda.device_count())
else:
    print("!! GPU 가 없다 — Kaggle 오른쪽 Settings → Accelerator 를 GPU T4 로 바꾸고 다시 실행하세요.")
''')

md(r"""
## 2. 설정 — 바꾸는 곳은 여기 하나뿐

| 칸 | 뜻 |
|---|---|
| `base_model` | 기본 모델. 기본은 `Qwen/Qwen3-4B-Instruct-2507`(Apache-2.0). `kakaocorp/kanana-1.5-8b-instruct-2505` 로 바꾸면 8B 판 |
| `max_seq_len` | 한 문장 최대 토큰. v24 2차·v25 는 **3,072** — v23 이 이 값으로 84스텝을 완주했고, 3,200 은 T4 14.56GB 역전파에서 994MiB OOM 으로 멈췄다(v24 1차, 2026-12-09). v25 는 지침이 커져 3,072 를 넘는 문장이 **5건**(최대 `FTN1-CS-0062` 3,313토큰) — train 433 이 되고 스텝은 84 그대로다(27→28 스텝/에폭 경계). 8B 로 바꿀 때는 2,048(넘는 25건은 빠짐) |
| `lora_r`/`lora_alpha` | 덧붙임 층 크기. 4B 는 r=16/α=32, 8B 는 r=8~16 권장 |
| `epochs`·`lr` | 3회·2e-4 가 무난. 손실이 안 내려가면 lr 을 절반으로 |
| `time_budget_min` | 이 시간을 넘으면 스스로 멈춘다(비축 규칙). v24~v25 는 **260**(v25 가 82/84 스텝에서 260.5분에 걸렸다 — 84스텝에 모자랐다). v26 은 **300** — v25 의 스텝당 3.17분으로 84스텝이 266분 안에 든다(여유 34분) |
| `gen` | 표본·추론 생성 파라미터. `repetition_penalty` 1.12 + `no_repeat_ngram_size` 8 로 문장 반복 퇴화를 누릅니다(FTN-3b·v21, v23 도 그대로) |
| `merge_shard_size` | 병합본 조각 크기. `400MB` 로 나눠 저장해야 Kaggle Output 에서 내려받힙니다(FTN-3b) |
""")

code(r'''
CONFIG = {
    # ── 모델 ─────────────────────────────────────────────
    "base_model": "Qwen/Qwen3-4B-Instruct-2507",
    "load_bits": 4,                 # QLoRA — 4비트 NF4
    "max_seq_len": 3072,          # v24 2차~v25 — 3,200 은 T4 14.56GB 역전파에서 994MiB OOM(v24 1차). v23 이 84스텝 완주한 3,072 그대로(지침이 커져 넘는 문장 5건이 빠져 train 433)

    # ── LoRA ─────────────────────────────────────────────
    "lora_r": 16,
    "lora_alpha": 32,
    "lora_dropout": 0.05,
    "target_modules": ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],

    # ── 학습 ─────────────────────────────────────────────
    "epochs": 3,
    "lr": 2e-4,
    "batch_size": 1,
    "grad_accum": 16,
    "warmup_ratio": 0.03,
    "weight_decay": 0.0,
    "eval_every": 50,               # 스텝
    "save_every": 100,
    "seed": 42,
    "time_budget_min": 300,         # v26 — v25 가 82/84 스텝에서 「시간 한도」(260.5분)에 걸렸다. 스텝당 3.17분 × 84 = 266분이라 300 이면 완주(여유 34분, FTN4 §24-1)
    "allow_draft": False,           # 연습용: draft(눈검수 전)로도 돌려 보려면 True (기록에 남는다)

    # ── 생성(표본·추론) ─────────────────────────────────
    # v14 표본 3번(수습 1·3개월)이 같은 문장을 되풀이하는 퇴화를 보였다. 반복 벌점을 걸어 누른다.
    "gen": {
        "max_new_tokens": 320,
        "do_sample": False,             # 같은 질문에 같은 답(판끼리 비교가 되게)
        "repetition_penalty": 1.12,     # 이미 쓴 토큰에 벌점 — 같은 문장 반복 억제(FTN-3b)
        "no_repeat_ngram_size": 8,      # v21 — INT-WG-002 가 900토큰까지 같은 줄을 되풀이했다. 8-gram 은 긴 되풀이만 막고 정상 표현은 건드리지 않는다(4 는 정상까지 틀어짐)
    },

    # ── 병합본 ─────────────────────────────────────────
    "merge_shard_size": "400MB",     # 단일 7.6GB 파일은 Kaggle Output 내려받기에서 «File too large»(v14)

    # ── 자리 ─────────────────────────────────────────────
    "input_root": "/kaggle/input",  # Dataset 을 붙이면 여기 아래에 풀린다
    "out_dir": "/kaggle/working/out",
    "merge_after_train": False,     # v28 — 병합본(7.49GB·21조각)은 매 판 Kaggle 산출물에 남지만 이 작업장의
                                    #   512MiB 파일 한도(`Errno 27`) 때문에 받을 수 없고, 추론·서빙은 어댑터만 쓴다
                                    #   (`ops/serve/zerogpu/space/app.py` 가 `WITW_LORA_ADAPTER` 로 병합). 그래서 v28 은
                                    #   병합 셀을 끄고, 학습 루프(300분·84스텝)와 어댑터 산출만 남긴다(FTN4 §28-1 ⑤).
}
print(json.dumps(CONFIG, ensure_ascii=False, indent=2))
''')

md(r"""
## 3. 학습 데이터 찾기

`/kaggle/input/` 아래에서 `train.jsonl`·`valid.jsonl`·`manifest.json` 이 같이 있는 폴더를 찾습니다.
`manifest.json` 의 지문(`fingerprint`)을 그대로 다시 계산해, **학습 입력이 바뀌지 않았는지** 확인합니다.
""")

code(r'''
import hashlib

def find_sft(root):
    """데이터 폴더(train/valid/manifest)와 스크립트 폴더(sft_format.py)를 각각 찾는다. 없으면 어떻게 만들지 알려 준다."""
    data_dir = script_dir = ""
    for base, _dirs, files in os.walk(root):
        if not data_dir and {"train.jsonl", "valid.jsonl", "manifest.json"} <= set(files):
            data_dir = base
        if not script_dir and "sft_format.py" in files:
            script_dir = base
        if data_dir and script_dir:
            break
    if data_dir and script_dir:
        return data_dir, script_dir
    if data_dir:
        raise SystemExit(
            "학습 입력은 찾았는데 `sft_format.py` 가 없다 — 조립 규칙을 한 벌만 쓰기 위해 스크립트가 필요하다.\n"
            "Dataset 을 `ops/ftn/train/` 폴더 **째** 올리고(스크립트 + data/) Add Data 에 붙인다."
        )
    raise SystemExit(
        "학습 입력을 못 찾았다.\n"
        "① 로컬에서 `python3 ops/ftn/train/prepare_sft.py --from mlc/qa --out ops/ftn/train/data`\n"
        "② `ops/ftn/train/` 폴더를 Kaggle Dataset 으로 올리고 이 노트북 Add Data 에 붙인다\n"
        "③ 다시 실행"
    )

SFT_DIR, SCRIPT_DIR = find_sft(CONFIG["input_root"])
for path in (SCRIPT_DIR, SFT_DIR):
    if path not in sys.path:
        sys.path.insert(0, path)
print("학습 입력:", SFT_DIR, "| 스크립트:", SCRIPT_DIR)

import sft_format, prepare_sft          # noqa: E402 — 데이터셋에 들어 있는 같은 파일

def load_jsonl(path):
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]

train_rows = load_jsonl(os.path.join(SFT_DIR, "train.jsonl"))
valid_rows = load_jsonl(os.path.join(SFT_DIR, "valid.jsonl"))
manifest = json.load(open(os.path.join(SFT_DIR, "manifest.json"), encoding="utf-8"))

def digest(rows):
    raw = json.dumps(rows, ensure_ascii=False, sort_keys=True).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:16]

print(f"train {len(train_rows)} · valid {len(valid_rows)}")
# 지문은 «train + valid 전체»로 센다(prepare_sft.py 가 그렇게 남긴다).
data_fingerprint = digest(train_rows + valid_rows)
print("지문", data_fingerprint, "| manifest", manifest.get("fingerprint"))
assert data_fingerprint == manifest.get("fingerprint"), "학습 입력이 manifest 와 다르다 — prepare_sft 를 다시 돌린다"
drafts = [r["id"] for r in train_rows + valid_rows if r["meta"]["status"] == "draft"]
if drafts:
    assert CONFIG["allow_draft"], f"draft(눈검수 전) {len(drafts)}건이 섞여 있다 — split.py --promote 먼저. 연습이면 CONFIG['allow_draft']=True"
    print(f"!! 연습 실행 — draft {len(drafts)}건으로 학습한다(채택하면 안 됨)")
print("답 유형:", manifest.get("style"))
print("거절 비중:", manifest.get("refusal_share"))
''')

md(r"""
## 4. ChatML 로 펴고 «답 토큰에만» 라벨 달기 (FTN-3b)

`messages` → (input_ids, labels). Qwen 템플릿은 `<|im_start|>…<|im_end|>` 입니다.

- **프롬프트(지침+근거+질문) 토큰은 `-100`** — 손실을 걸지 않습니다. 지침·근거를 통째로 외우는 대신
  «근거를 읽고 답하는 법» 을 배우게 합니다(v14 는 전체 토큰에 손실을 걸어 표본에서 사실이 뒤집혔다).
- **어시스턴트 답 토큰과 끝 토큰(`<|im_end|>`)에만 손실** — 답을 끝내는 법까지 배웁니다.
- 길이를 넘는 줄은 **자르지 않고 뺍니다** — 질문·답이 잘리면 배우는 내용이 뒤집힙니다.
- 마스킹은 `sft_format.encode_supervised()` 한 곳에서만 만듭니다(학습·길이 계측·자기시험이 같은 함수).
""")

code(r'''
from transformers import AutoTokenizer

token = os.environ.get("HF_TOKEN") or None
tokenizer = AutoTokenizer.from_pretrained(CONFIG["base_model"], token=token)
if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token

def pack(rows, name):
    """레코드 → (input_ids, labels). 프롬프트는 -100, 답 토큰만 라벨. 길이 넘는 줄은 뺀다."""
    enc, dropped_long, dropped_empty, prompt_lens, answer_lens = [], 0, 0, [], []
    for row in rows:
        ids, labels = sft_format.encode_supervised(tokenizer, row["messages"])
        counts = sft_format.label_counts(ids, labels)
        if counts["tokens"] > CONFIG["max_seq_len"]:
            dropped_long += 1
            continue
        if counts["answer"] == 0:
            dropped_empty += 1
            continue
        enc.append({"input_ids": ids, "labels": labels})
        prompt_lens.append(counts["prompt"])
        answer_lens.append(counts["answer"])

    def mid(values):
        order = sorted(values)
        return order[len(order) // 2] if order else 0

    print(f"  {name}: {len(enc)}건 · 프롬프트 중앙 {mid(prompt_lens)} · 답 중앙 {mid(answer_lens)} 토큰"
          f" · 최대 {max((len(e['input_ids']) for e in enc), default=0)} 토큰"
          f" · 길이 초과 {dropped_long}건 · 답 없음 {dropped_empty}건")
    return enc

train_enc = pack(train_rows, "train")
valid_enc = pack(valid_rows, "valid")
assert len(train_enc) > 0, "학습할 문장이 0건이다"

first = train_enc[0]
masked = sum(1 for label in first["labels"] if label == sft_format.IGNORE_INDEX)
print(f"예시 1건: 전체 {len(first['input_ids'])} 토큰 · -100 {masked}개 · 라벨 {len(first['input_ids']) - masked}개")
print("라벨이 붙은 구간:", tokenizer.decode([l for l in first['labels'] if l != sft_format.IGNORE_INDEX])[:220])
''')

md(r"""
## 5. 키 읽기 — Kaggle Secrets (없어도 되는 것만)

공개 모델(Qwen3·Kanana, 둘 다 Apache-2.0)은 토큰 없이 받습니다. gated 모델(Gemma·Llama)로 바꿀 때만
`HF_TOKEN` 이 필요합니다. **값을 화면에 찍지 않습니다.**
""")

code(r'''
def read_secret(name):
    try:
        from kaggle_secrets import UserSecretsClient
        return UserSecretsClient().get_secret(name)
    except Exception:
        return os.environ.get(name) or ""

hf_token = read_secret("HF_TOKEN")
os.environ["HF_TOKEN"] = hf_token          # 여기서만 쓰고 출력하지 않는다
print("HF_TOKEN:", "있음" if hf_token else "없음(공개 모델은 없어도 된다)")
''')

md(r"""
## 6. 4비트로 모델 올리기

T4 는 bf16 이 없어 **fp16** 으로 계산합니다. NF4 + double quant 로 4B 는 약 2.5GB, 8B 는 약 5GB —
T4 16GB 에 학습 여유(그래디언트·활성값)까지 남습니다.
""")

code(r'''
import transformers
from transformers import AutoModelForCausalLM, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training

# transformers 5.x 는 `torch_dtype` → `dtype` 으로 이름이 바뀌었다(4비트 적재·병합·추론 셀이 같이 쓴다).
DTYPE_KEY = "dtype" if int(transformers.__version__.split(".")[0]) >= 5 else "torch_dtype"

def load_model_dtype(model_id, dtype, **kwargs):
    """이 판이 받는 이름으로 dtype 을 넘겨 모델을 올린다."""
    return AutoModelForCausalLM.from_pretrained(model_id, **{DTYPE_KEY: dtype}, **kwargs)

# T4(compute capability 7.5)는 fp16 텐서코어만 있어 bf16 은 3~6배 느리다(v12: bf16 5스텝/27.7분 → 84스텝에 8시간).
# 모델 카드가 bf16 이라 dtype 을 줘도 일부 층이 bf16 으로 남을 수 있으므로, 아래에서 fp16 으로 못박고 개수를 찍어 확인한다.
use_bf16 = False
compute_dtype = torch.float16
print("연산 dtype:", compute_dtype, "| compute capability", torch.cuda.get_device_capability(0), "| autocast fp16")
bnb = BitsAndBytesConfig(
    load_in_4bit=CONFIG["load_bits"] == 4,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=compute_dtype,
)
# dtype 을 **반드시 함께** 넘긴다 — transformers 5.x 는 dtype 을 주지 않으면 모델 카드의 bf16 으로 올려,
# 4비트가 아닌 층(임베딩·lm_head)만 bf16 이 되고 grad 에 bf16 이 섞인다(2026-11-29 v5 실행).
model = load_model_dtype(
    CONFIG["base_model"], compute_dtype, quantization_config=bnb, device_map={"": 0}, token=token or None,
)
# bf16 으로 남은 비양자화 층과 4비트 층의 계산 dtype 을 fp16 으로 못박는다(위 설명).
_bf16_before = sum(1 for _n, p in model.named_parameters() if p.dtype == torch.bfloat16)
for _n, param in model.named_parameters():
    if param.dtype == torch.bfloat16:
        param.data = param.data.to(torch.float16)
for _module in model.modules():
    if getattr(_module, "compute_dtype", None) == torch.bfloat16:
        _module.compute_dtype = torch.float16
print(f"bf16 파라미터 {_bf16_before}개 → fp16 으로 바꿈",
      "| 남은 bf16:", sum(1 for _n, p in model.named_parameters() if p.dtype == torch.bfloat16))

model.config.use_cache = False
model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
print("VRAM 사용:", round(torch.cuda.memory_allocated() / 1024**3, 2), "GB")
''')

code(r'''
lora = LoraConfig(
    r=CONFIG["lora_r"], lora_alpha=CONFIG["lora_alpha"], lora_dropout=CONFIG["lora_dropout"],
    target_modules=CONFIG["target_modules"], bias="none", task_type="CAUSAL_LM",
)
model = get_peft_model(model, lora)

# LoRA 덧붙임 층은 fp32 로 만든다 — autocast 가 계산을 fp16 으로 하고, 그 grad 는 fp32 로 쌓이는 QLoRA 관례.
# (2026-11-29 v5~v13 은 이 자리가 bf16 으로 만들어져 GradScaler 가 첫 스텝에서 멈췄다. 7절은 scaler 를 쓰지 않고,
#  나오는 grad 의 dtype 을 원장으로 찍어 같은 자리가 다시 생기면 바로 보이게 했다.)
def trainable_dtypes(tag):
    counts = {}
    for _name, param in model.named_parameters():
        if param.requires_grad:
            counts[str(param.dtype).replace("torch.", "")] = counts.get(str(param.dtype).replace("torch.", ""), 0) + 1
    print(f"학습 파라미터 dtype({tag}):", counts)

trainable_dtypes("손대기 전")
for _name, param in model.named_parameters():
    if param.requires_grad and param.dtype != torch.float32:
        param.data = param.data.float()
trainable_dtypes("fp32 로 올린 뒤")
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
total = sum(p.numel() for p in model.parameters())
print(f"학습하는 파라미터 {trainable:,} / 전체 {total:,} = {trainable/total:.2%}")
''')

md(r"""
## 7. 학습 — Trainer 없이 순수 PyTorch 루프

**2026-11-29 v13 은 첫 스텝의 grad clip 에서 같은 오류로 멈췄습니다** —
`trainer._clip_grad_norm` → `accelerate.unscale_gradients` → `GradScaler.unscale_` →
`NotImplementedError: "_amp_foreach_non_finite_check_and_unscale_cuda" not implemented for 'BFloat16'`.
파라미터는 bf16 이 0개(학습하는 504개 전부 fp32)였는데도 grad 묶음에 bf16 이 섞였습니다. 이 자리는
`Trainer` → `accelerate` → torch `GradScaler` 세 겹을 지나야 해서, 거기를 두 번(PR #597·#598) 고쳐도 v13 에서 또 멈췄습니다.
그래서 **그 세 겹을 드러내고** 학습 루프를 직접 씁니다(지시: «안된다면 그냥 드러내던가 처음부터 다시 논리를 만들던가»).

- 옮긴 것: `model.train()` → `outputs = model(**batch)` → `loss.backward()` → `clip_grad_norm_` → `optimizer.step()`
- 없앤 것: `Trainer` · `accelerate` 의 `GradScaler` · `SFTConfig` · trl (그 fused 손실 커널과 `DataParallel` 거부도 함께 사라집니다)
- 직접 쓴 것: warmup 3% → 스텝 수(`plan_warmup`) · cosine 스케줄 · 누적 16 · 시간 상한 · 50스텝마다 검증 · 어댑터 저장
- grad 는 **고정 배율**(`LOSS_SCALE`)로 키웠다가 되돌립니다 — 동적 `GradScaler` 를 쓰지 않으니
  bf16 검사 커널(`_amp_foreach_non_finite_check_and_unscale_`)을 아예 부르지 않습니다. 그래도 fp32 가 아닌 grad 가
  나오면 fp32 로 바꾸고 **개수를 기록**합니다(run.json 의 `grad_dtypes`).
- 손실은 **답 토큰에만** 걷힙니다 — 4절이 만든 labels 가 프롬프트를 `-100` 으로 가렸습니다(FTN-3b).
  루프는 `model(**batch)` 가 돌려준 손실을 그대로 쓰고, 패딩도 `-100` 이라 손실에서 빠집니다.
  재는 자리가 달라졌으므로(v14 는 전체 토큰) **손실 값을 v14 와 직접 비교하지 않습니다** — 답 품질은 10절 표본으로 봅니다.
""")

code(r'''
import math

def plan_warmup(train_rows, batch_size, grad_accum, epochs, ratio):
    """비율(`warmup_ratio`) → 스텝 수. 3에폭·84스텝이면 비율 0.03 은 3스텝."""
    per_epoch = math.ceil(train_rows / max(1, batch_size * grad_accum))
    total = max(1, per_epoch * epochs)
    return max(1, min(total, int(round(total * ratio)))), total

def plan_chunks(n_rows, batch_size, grad_accum):
    """스텝마다 «몇 마이크로배치를 누적하는지» — 에폭 끝의 모자란 묶음도 나누는 수를 맞춘다."""
    chunks, left = [], n_rows
    while left > 0:
        take = min(grad_accum * batch_size, left)
        chunks.append(min(grad_accum, math.ceil(take / batch_size)))
        left -= take
    return chunks

def lr_at(step):
    """warmup(선형) → cosine(끝 0). step 은 1부터 센다."""
    if step <= WARMUP_STEPS:
        return CONFIG["lr"] * step / max(1, WARMUP_STEPS)
    done = (step - WARMUP_STEPS) / max(1, TOTAL_STEPS - WARMUP_STEPS)
    return CONFIG["lr"] * 0.5 * (1.0 + math.cos(math.pi * min(1.0, done)))

assert plan_chunks(22, 1, 16) == [16, 6], plan_chunks(22, 1, 16)   # 모자란 묶음도 나누는 수가 맞다
''')

code(r'''
# 4절이 이미 (input_ids, labels) 로 만들어 두었다 — 프롬프트는 -100, 답 토큰만 라벨(FTN-3b).
LEN = CONFIG["max_seq_len"]
assert all(len(row["input_ids"]) <= LEN for row in train_enc + valid_enc), \
    "max_seq_len 을 넘는 줄이 남아 있다 — 4절에서 빠져야 한다"
_counts = [sft_format.label_counts(row["input_ids"], row["labels"]) for row in train_enc]
prompt_tokens = sum(c["prompt"] for c in _counts)
answer_tokens = sum(c["answer"] for c in _counts)

WARMUP_STEPS, TOTAL_STEPS = plan_warmup(
    len(train_enc), CONFIG["batch_size"], CONFIG["grad_accum"], CONFIG["epochs"], CONFIG["warmup_ratio"])
CHUNKS = plan_chunks(len(train_enc), CONFIG["batch_size"], CONFIG["grad_accum"])
assert len(CHUNKS) * CONFIG["epochs"] == TOTAL_STEPS, (len(CHUNKS), CONFIG["epochs"], TOTAL_STEPS)
print(f"토큰화: train {len(train_enc)}건 · valid {len(valid_enc)}건 · 최대 {max(len(x['input_ids']) for x in train_enc)} 토큰")
print(f"손실 자리: 프롬프트 {prompt_tokens:,} 토큰은 -100 · 답 {answer_tokens:,} 토큰에만 손실"
      f"(답 비중 {answer_tokens / max(1, prompt_tokens + answer_tokens):.1%})")
print(f"max seq {LEN} · 총 스텝 {TOTAL_STEPS} · warmup {WARMUP_STEPS}스텝(비율 {CONFIG['warmup_ratio']}) "
      f"· 에폭당 {len(CHUNKS)}스텝")
''')

code(r'''
def make_batch(rows):
    """배치 하나 — 오른쪽 패딩. 손실은 패딩과 프롬프트(-100)에서 빠진다."""
    width = max(len(row["input_ids"]) for row in rows)
    pad = tokenizer.pad_token_id
    input_ids, attn, labels = [], [], []
    for row in rows:
        n = width - len(row["input_ids"])
        input_ids.append(list(row["input_ids"]) + [pad] * n)
        attn.append([1] * len(row["input_ids"]) + [0] * n)
        labels.append(list(row["labels"]) + [sft_format.IGNORE_INDEX] * n)
    def as_tensor(x):
        return torch.tensor(x, dtype=torch.long, device="cuda")
    return {"input_ids": as_tensor(input_ids), "attention_mask": as_tensor(attn), "labels": as_tensor(labels)}

def batches(enc, batch_size):
    for i in range(0, len(enc), batch_size):
        yield make_batch(enc[i:i + batch_size])

def step_groups(enc, batch_size, grad_accum):
    """스텝 하나 = 마이크로배치 묶음. 나누는 수는 plan_chunks 와 같은 순서로 센다."""
    idx = 0
    for divisor in plan_chunks(len(enc), batch_size, grad_accum):
        group = [make_batch(enc[idx + j * batch_size: idx + (j + 1) * batch_size]) for j in range(divisor)]
        idx += divisor * batch_size
        yield group
''')

code(r'''
# 학습하는 파라미터만 AdamW 로 — 33M × 12B ≈ 0.4GB(fused·8bit 페이지 옵티마이저를 쓰지 않는다).
trainable_params = [p for p in model.parameters() if p.requires_grad]
optimizer = torch.optim.AdamW(trainable_params, lr=CONFIG["lr"], betas=(0.9, 0.95), eps=1e-8,
                        weight_decay=CONFIG["weight_decay"])

class TimeGuard:
    """정해진 시간을 넘으면 학습을 멈춘다 — Kaggle 주간 한도(6시간 비축)를 지키는 장치. 멈춘 까닭을 run.json 에 남긴다."""
    def __init__(self, minutes):
        self.limit = minutes * 60
        self.t0 = time.time()
        self.stopped = False
    def expired(self):
        if time.time() - self.t0 > self.limit:
            self.stopped = True
        return self.stopped

time_guard = TimeGuard(CONFIG["time_budget_min"])

@torch.no_grad()
def evaluate():
    """검증 손실 — 한 줄씩(배치 1)돈다. no_grad 라 활성값이 쌓이지 않는다."""
    model.eval()
    total, n = 0.0, 0
    for batch in batches(valid_enc, 1):
        with torch.autocast("cuda", dtype=torch.float16):
            out = model(**batch)
        total += float(out.loss.detach())
        n += 1
    model.train()
    return total / max(1, n), n

LOSS_SCALE = 32.0          # fp16 언더플로 방지용 «고정» 배율 — 동적 GradScaler 가 아니다
MAX_GRAD_NORM = 1.0
GRAD_ACCUM = CONFIG["grad_accum"]
print("준비: 학습 파라미터", f"{sum(p.numel() for p in trainable_params):,}",
      f"| AdamW | autocast fp16 | GradScaler 없음(고정 배율 {LOSS_SCALE})")
''')

code(r'''
model.train()
optimizer.zero_grad(set_to_none=True)
loss_log, eval_log = [], []
grad_dtypes, fixed_grads, skipped_steps = {}, 0, 0
GLOBAL_STEP, micro_done = 0, 0
stop_early = False
t0 = time.time()

for epoch in range(CONFIG["epochs"]):
    if stop_early:
        break
    for group in step_groups(train_enc, CONFIG["batch_size"], GRAD_ACCUM):
        divisor = max(1, len(group))          # 모자란 묶음은 그 수로 나눠 «평균» 을 지킨다
        scale = LOSS_SCALE
        for j, batch in enumerate(group):
            with torch.autocast("cuda", dtype=torch.float16):
                out = model(**batch)
            loss = out.loss
            if j == 0 and float(loss.detach()) * LOSS_SCALE >= 60000:   # fp16 최대(65504)에 닿지 않게
                scale = 1.0
            (loss * scale / divisor).backward()
            loss_log.append(float(loss.detach()))
            micro_done += 1

        GLOBAL_STEP += 1
        # grad 원장 — 첫 스텝에서만 찍는다. bf16 이 섞였는지 보는 자리(2026-11-29 v5~v13 오류).
        for p in trainable_params:
            if p.grad is None:
                continue
            if p.grad.dtype != torch.float32:
                p.grad = p.grad.float()
                fixed_grads += 1
            p.grad.div_(scale)                # 고정 배율 되돌리기
            if GLOBAL_STEP == 1:
                key = str(p.grad.dtype).replace("torch.", "")
                grad_dtypes[key] = grad_dtypes.get(key, 0) + 1

        norm_val = float(torch.nn.utils.clip_grad_norm_(trainable_params, MAX_GRAD_NORM))
        if not math.isfinite(norm_val):
            skipped_steps += 1                 # inf/nan 스텝은 밟지 않는다(GradScaler 없이 하는 안전장치)
            optimizer.zero_grad(set_to_none=True)
        else:
            for g in optimizer.param_groups:
                g["lr"] = lr_at(GLOBAL_STEP)
            optimizer.step()
            optimizer.zero_grad(set_to_none=True)

        if GLOBAL_STEP == 1 or GLOBAL_STEP % 10 == 0:
            spent = (time.time() - t0) / 60
            recent = sum(loss_log[-10:]) / len(loss_log[-10:])
            eta = spent / GLOBAL_STEP * (TOTAL_STEPS - GLOBAL_STEP)
            print(f"스텝 {GLOBAL_STEP}/{TOTAL_STEPS} · 손실 {recent:.3f} · lr {lr_at(GLOBAL_STEP):.2e} "
                  f"· |grad| {norm_val:.3f} · {spent:.1f}분 경과 · 남은 어림 {eta:.0f}분")
            if GLOBAL_STEP == 1:
                autocast_dtype = torch.get_autocast_dtype("cuda") if hasattr(torch, "get_autocast_dtype") else "-"
                print(f"  grad dtype 원장: {grad_dtypes} · fp32 로 바꾼 grad: {fixed_grads} · autocast: {autocast_dtype}")

        if CONFIG["eval_every"] and GLOBAL_STEP % CONFIG["eval_every"] == 0 and GLOBAL_STEP < TOTAL_STEPS:
            ev, n_eval = evaluate()
            eval_log.append(round(ev, 4))
            print(f"  평가(검증 {n_eval}건): {ev:.4f} · {(time.time() - t0) / 60:.1f}분")

        if time_guard.expired():
            print(f"!! 시간 한도 {CONFIG['time_budget_min']}분 — 스텝 {GLOBAL_STEP} 에서 멈춘다")
            stop_early = True
            break

minutes = round((time.time() - t0) / 60, 1)
print(f"학습 끝 — {minutes}분 · 스텝 {GLOBAL_STEP}/{TOTAL_STEPS} · 마이크로배치 {micro_done} · 건너뛴 스텝 {skipped_steps}")
print("학습 손실(마지막 5개):", [round(v, 4) for v in loss_log[-5:]])
''')

md("## 8. 덧붙임 층(saved adapter) 저장 + 학습 기록")

code(r'''
adapter_dir = os.path.join(CONFIG["out_dir"], "adapter")
os.makedirs(adapter_dir, exist_ok=True)
model.save_pretrained(adapter_dir)
tokenizer.save_pretrained(adapter_dir)

losses = loss_log            # 순수 루프가 스텝마다 쌓은 손실
evals = eval_log             # 50스텝마다 돈 검증 손실
run = {
    "schema": "witw-ftn3-run/1.0.0",
    "trained_at": time.strftime("%Y-%m-%dT%H:%M:%S"),
    "base_model": CONFIG["base_model"],
    "data_fingerprint": data_fingerprint,
    "data": {"train": len(train_enc), "valid": len(valid_enc), "manifest_style": manifest.get("style")},
    "lora": {k: CONFIG[k] for k in ("lora_r", "lora_alpha", "lora_dropout", "target_modules")},
    "train": {k: CONFIG[k] for k in ("epochs", "lr", "batch_size", "grad_accum", "max_seq_len")},
    "steps": GLOBAL_STEP,
    "total_steps": TOTAL_STEPS,
    "train_loss_first": round(losses[0], 4) if losses else None,
    "train_loss_last": round(losses[-1], 4) if losses else None,
    "eval_loss": [round(v, 4) for v in evals],
    "minutes": minutes,
    "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu",
    "finish_reason": "시간 한도(부분 학습)" if time_guard.stopped else ("완주" if GLOBAL_STEP >= TOTAL_STEPS else "중간 종료"),
    "time_budget_min": CONFIG["time_budget_min"],
    "notes": "답 토큰에만 손실(completion-only) — 프롬프트(지침+근거+질문)는 -100. v14 는 전체 토큰 손실",
    "loss_mask": {"prompt": sft_format.IGNORE_INDEX, "answer": ">=0",
                  "prompt_tokens": prompt_tokens, "answer_tokens": answer_tokens,
                  "answer_share": round(answer_tokens / max(1, prompt_tokens + answer_tokens), 4)},
    "gen": CONFIG["gen"],
    "trainer": "pure-loop/1 — Trainer·accelerate·GradScaler 없음",
    "compute": {"autocast": "float16", "loss_scale": LOSS_SCALE, "grad_scaler": False,
                "lr_schedule": "warmup+cosine", "warmup_steps": WARMUP_STEPS},
    "grad_dtypes": grad_dtypes,
    "grad_dtype_fixed": fixed_grads,
    "skipped_steps": skipped_steps,
}
with open(os.path.join(CONFIG["out_dir"], "run.json"), "w", encoding="utf-8") as fh:
    json.dump(run, fh, ensure_ascii=False, indent=2)
print(json.dumps(run, ensure_ascii=False, indent=2)[:1200])
''')

md(r"""
## 9. 병합본 만들기 (서빙용) — `ops/serve/zerogpu/` 와 바로 이어지는 자리

ZeroGPU 스페이스(`space/app.py`)는 `WITW_LORA_ADAPTER` 에 **어댑터 리포 이름**을 넣으면 병합해 서빙합니다.
여기서는 병합본을 만들어 Kaggle 산출물로 남깁니다(12-22 개통 때 올릴 것).
""")

code(r'''
if CONFIG["merge_after_train"]:
    from peft import PeftModel
    del model, optimizer
    torch.cuda.empty_cache()

    base = load_model_dtype(
        CONFIG["base_model"], compute_dtype, device_map={"": 0}, token=token or None,
    )
    merged = PeftModel.from_pretrained(base, adapter_dir).merge_and_unload()
    merged_dir = os.path.join(CONFIG["out_dir"], "merged")
    # FTN-3b: 400MB 조각으로 나눠 저장한다 — v14 는 단일 7.6GB 파일이라 Kaggle Output 에서
    # 내려받을 때 «File too large» 로 막혔다(파일 하나당 크기 한도).
    merged.save_pretrained(merged_dir, safe_serialization=True, max_shard_size=CONFIG["merge_shard_size"])
    tokenizer.save_pretrained(merged_dir)
    shards = sorted(name for name in os.listdir(merged_dir) if name.endswith(".safetensors"))
    shard_gb = {name: round(os.path.getsize(os.path.join(merged_dir, name)) / 1024**3, 3) for name in shards}
    biggest = max(shard_gb.values()) if shard_gb else 0.0
    over = {name: gb for name, gb in shard_gb.items() if gb > 0.45}
    print("병합본:", merged_dir, f"| 조각 {len(shards)}개 · 가장 큰 조각 {biggest:.2f}GB"
          " | VRAM", round(torch.cuda.memory_allocated() / 1024**3, 2), "GB")
    # safetensors 는 «텐서 하나» 를 쪼개지 못한다 — Qwen3-4B 는 임베딩(151,936×2,560 fp16 ≈ 742MB)이 한 덩이라
    # 그 조각만 0.72GB 를 넘는다(2026-11-29 v15 실측: 21조각 중 20개 ≤ 0.4GB · 임베딩 1개 0.72GB).
    # 이것을 실패로 보면 학습을 다 끝낸 뒤에 멈춘다(v15 는 그렇게 ERROR 가 됐다) — 크기를 찍고 기록만 한다.
    if over:
        print(f"  참고: 400MB 를 넘는 조각 {len(over)}개 · 텐서 하나가 커서 나눌 수 없다: "
              + ", ".join(f"{name} {gb:.2f}GB" for name, gb in over.items()))
    run_path = os.path.join(CONFIG["out_dir"], "run.json")
    if os.path.exists(run_path):
        with open(run_path, encoding="utf-8") as fh:
            run_rec = json.load(fh)
        run_rec["merged"] = {"dir": "merged", "shards": len(shards), "shard_gb": shard_gb,
                             "max_shard_size": CONFIG["merge_shard_size"],
                             "shards_over_limit": over,
                             "total_gb": round(sum(shard_gb.values()), 2)}
        with open(run_path, "w", encoding="utf-8") as fh:
            json.dump(run_rec, fh, ensure_ascii=False, indent=2)
        print("run.json 에 병합본 조각 기록:", run_rec["merged"]["shards"], "개")
    del base, merged
    torch.cuda.empty_cache()
else:
    print("병합 건너뜀(CONFIG.merge_after_train=False)")
''')

md(r"""
## 10. 추론 검증 — 학습본이 «근거를 보고」 답하는가

valid 에서 몇 건을 골라 ① 원래 모범 답 ② 학습본 답을 나란히 놓습니다.

- **생성 파라미터는 `CONFIG["gen"]`** 한 곳에 있습니다. `repetition_penalty` 1.12 로 이미 쓴 토큰에 벌점을 줘
  «같은 문장을 다시 쓰는» 퇴화를 누룹니다(v14 표본 3번). greedy(`do_sample=False`)라 판끼리 같은 질문에 같은 답을 냅니다.
- `rep` 칸은 답을 문장으로 나눠 **되풀이된 문장 수**를 센 것입니다 — 0 이면 퇴화 없음.
- 숫자(법정 수치)가 답에 살아 있는지도 기계로 확인합니다.
- **검사 대상은 «학습이 끝난 모델» 그 자체**입니다 — `merge_after_train` 이 켜져 있으면 병합본(`out/merged`)으로,
  꺼져 있으면(권장 · 저장 공간) 방금 학습한 **어댑터를 그대로 단 모델**로 돌립니다. 두 길이 같은 생성기를 쓰므로 답을
  견줄 수 있습니다. v28 은 병합을 끈 판인데도 이 셀이 `out/merged` 만 열려다
  `OSError: Repo id must be in the form ...` 로 죽었습니다 — 84/84 학습은 이미 끝난 뒤였고 커널 상태만 `ERROR` 가 됐습니다.
""")

code(r'''
def generate(chat_model, tok, instruction, evidence, question):
    """서빙(`space/app.py`)과 같은 조립 — sft_format 이 만든 세 칸을 그대로 쓴다."""
    messages = [
        {"role": "system", "content": instruction},
        {"role": "user", "content": ("근거:\n" + evidence + "\n\n" if evidence else "") + "질문: " + question},
    ]
    prompt = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    ids = tok(prompt, return_tensors="pt").to(chat_model.device)
    with torch.no_grad():
        out = chat_model.generate(**ids, **CONFIG["gen"], pad_token_id=tok.pad_token_id or tok.eos_token_id)
    return tok.decode(out[0][ids["input_ids"].shape[1]:], skip_special_tokens=True).strip()

def repetition_stats(text, min_chars=25):
    """같은 문장이 되풀이되는지 — v14 표본 3번의 퇴화를 기계로 잡는다(0 이면 정상)."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?。])\s+|\n+", text) if len(p.strip()) >= min_chars]
    seen, repeated = set(), 0
    for part in parts:
        key = re.sub(r"\s+", " ", part)
        if key in seen:
            repeated += 1
        seen.add(key)
    return {"sentences": len(parts), "repeated": repeated}

import random
random.seed(CONFIG["seed"])
sample_rows = random.sample(valid_rows, min(3, len(valid_rows)))
for row in sample_rows:
    question = row["messages"][1]["content"].rsplit("질문: ", 1)[-1]
    print("=" * 78)
    print("질문:", question)
    print("모범 답:", sft_format.strip_refs(row["messages"][2]["content"])[0][:300])
''')

code(r'''
# 학습이 끝난 모델로 같은 세 건을 다시 돌려 «학습 뒤» 답을 본다.
# v29 — 병합을 끈 판(`merge_after_train: False`)에서도 이 셀이 살아 있게 두 길을 둔다:
#   ① 병합본이 있으면 그걸 연다(서빙과 같은 모양). ② 없으면 **방금 학습한 어댑터를 단 모델**을 그대로 쓴다.
# v28 은 길을 하나만 두어 `out/merged` 를 열다 `OSError: Repo id must be in the form ...` 로 죽었다
#   (학습 84/84 는 이미 끝난 뒤 — 커널 상태만 ERROR 가 됐고 어댑터는 정상이었다).
merged_dir = os.path.join(CONFIG["out_dir"], "merged")
use_merged = (CONFIG["merge_after_train"] and os.path.isdir(merged_dir)
              and any(name.endswith(".safetensors") for name in os.listdir(merged_dir)))
if use_merged:
    ft_model = load_model_dtype(merged_dir, compute_dtype, device_map={"": 0})
    ft_tok = AutoTokenizer.from_pretrained(merged_dir)
    print("검사 대상: 병합본", merged_dir)
else:
    # 7절이 학습한 모델이 메모리에 그대로 있다(병합하지 않았으니 어댑터가 붙은 상태).
    #   노트북을 중간부터 다시 돌려 그 자리가 비었으면 기저 모델 + 어댑터로 다시 세운다.
    if "model" not in globals():
        from peft import PeftModel
        base_for_test = load_model_dtype(CONFIG["base_model"], compute_dtype, device_map={"": 0},
                                         token=token or None)
        model = PeftModel.from_pretrained(base_for_test, adapter_dir)
    ft_model = model
    ft_tok = tokenizer
    print("검사 대상: 어댑터", adapter_dir, "| 병합본 없음(CONFIG.merge_after_train=False) — 어댑터로 잰다")
ft_model.eval()

answer_log = []
for row in sample_rows:
    body = row["messages"][1]["content"]
    evidence = body.split("근거:\n", 1)[1].rsplit("\n\n질문: ", 1)[0] if body.startswith("근거:\n") else ""
    question = body.rsplit("질문: ", 1)[-1]
    answer = generate(ft_model, ft_tok, row["messages"][0]["content"], evidence, question)
    rep = repetition_stats(answer)
    answer_log.append({"id": row["id"], "question": question, "answer": answer, "rep": rep})
    print("=" * 78)
    print("질문:", question)
    print("학습본:", answer[:400])
    print("되풀이 문장:", rep["repeated"], "/", rep["sentences"])

with open(os.path.join(CONFIG["out_dir"], "samples.json"), "w", encoding="utf-8") as fh:
    json.dump({"source": "merged" if use_merged else "adapter", "samples": answer_log},
              fh, ensure_ascii=False, indent=2)

# 화면·서빙에 보일 때는 인용 줄을 뗀다(자료실 파이프라인과 같은 규칙)
print("\n인용 줄 뗀 예시:", sft_format.strip_refs(answer_log[0]["answer"])[0][:160])
''')

md(r"""
## 11. 산출물 정리 — 어디에 무엇이 남았나

| 파일 | 쓰임 |
|---|---|
| `out/adapter/` | LoRA 덧붙임 층 — 재학습·이어학습에 씀 |
| `out/merged/` | 병합본 — `merge_after_train` 이 켜졌을 때만. 400MB 조각 여러 개(`model-0000x-of-0000y.safetensors`)로 나뉘어 저장됨(FTN-3b) |
| `out/run.json` | FTN-3 기록(데이터 지문·하이퍼파라미터·손실·시간·손실 자리·생성 파라미터·병합본 조각) |
| `out/samples.json` | 눈으로 본 표본 답 3건(어느 모델로 쟀는지도 함께) |

보관: 비공개 저장소 또는 Drive `WITW-ML-Center/ftn/v1/`. **Kaggle 노트북은 공개하지 않는다**(학습 입력이 들어 있음).
""")

code(r'''
for base, _dirs, files in os.walk(CONFIG["out_dir"]):
    for name in sorted(files)[:8]:
        path = os.path.join(base, name)
        print(f"{os.path.relpath(path, CONFIG['out_dir']):60s} {os.path.getsize(path)/1024/1024:7.1f}MB")
''')

md(r"""
## 다음 (FTN-4)

1. 이 학습본을 **같은 시험 문항**으로 AUP 비서(Gemini)와 맞대기 — 성적표 항목별 비교.
2. 채택 조건 **G-FTN**: 자료 안내·답 모양·거절에서 AUP 이상, 수치는 검사기(AUP-5) 통과 뒤 100%, 공격 시험 통과.
3. 못 미치면 이 노트북의 `CONFIG` 로 후보를 바꿔 다시 — 또는 FTN-1 문답을 보강해서 다시.

### 알아 둘 한계

- 작은 모델은 긴 추론·복잡한 법 해석에서 Gemini 보다 약합니다. 그런 질문은 «자료 안내 + 확인할 곳»으로 답하도록 가르칩니다.
- 파인튜닝은 사실을 넣는 수단이 아닙니다. 새 법령·수치는 언제나 근거 조각(AUP-3)을 갱신해 넣습니다.
- T4 는 bf16 이 없어 fp16 으로 돕니다. 손실이 발산하면 `CONFIG["lr"]` 을 절반으로 낮춥니다.
- 8B(Kanana)로 바꾸면 `batch_size` 1·`grad_accum` 16 은 그대로 두되 `max_seq_len` 을 2,048 로 낮추는 편이 안전합니다(그러면 25건이 빠집니다).
""")


def main():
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
        cell["id"] = f"ftn3-{i:02d}"
        nb["cells"].append(cell)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(nb, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{OUT} — 셀 {len(CELLS)}개")


if __name__ == "__main__":
    main()
