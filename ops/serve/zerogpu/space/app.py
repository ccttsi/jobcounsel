"""직업상담 문답 서빙 스페이스 — HF Spaces ZeroGPU (2026-12-22 개통 예정)

모양(FTN-1): 입력 = 지침 요약 + 근거 조각 + 질문 / 출력 = 답
- 기본 모델: Qwen/Qwen3-4B-Instruct-2507 (Apache-2.0)
- 학습 뒤 LoRA: 환경변수 WITW_LORA_ADAPTER에 어댑터 리포 ID를 넣으면 병합해 서빙
"""
import os
import re

try:
    import spaces  # ZeroGPU 규칙: CUDA 를 건드리는 import(torch)보다 먼저
    import torch
except ImportError:  # 로컬 시험용 — 스페이스 밖에서는 GPU 장식자를 통과형으로 둔다
    class _SpacesShim:
        @staticmethod
        def GPU(*_args, **_kwargs):
            def deco(fn):
                return fn
            return deco
    spaces = _SpacesShim()
    import torch

import gradio as gr
from transformers import AutoModelForCausalLM, AutoTokenizer

MODEL_ID = os.environ.get("WITW_MODEL_ID", "Qwen/Qwen3-4B-Instruct-2507")
ADAPTER_ID = os.environ.get("WITW_LORA_ADAPTER", "").strip()

# 답 표기 정리 — `ops/ftn/train/textnorm.py` 와 «같은 함수» 다(스페이스는 저장소 모듈을 못 싣는다).
#   v21 은 «법정 수치» 3문에서 값은 맞고 표기가 깨져 졌다(`2,156,[U+202F]880원`) — 숫자 사이에 낀
#   비표준 공백(U+202F·U+00A0 …)을 걷어내고, 숫자 사이 공백을 붙인다. 숫자는 고치지 않는다.
#   두 벌이 갈라지지 않는지는 `test_train_scripts.py` 가 글자까지 대조한다.
NON_STANDARD = "\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000"
SPACE_CLASS = " \t" + NON_STANDARD
GAP_AFTER_COMMA = re.compile(r"(?<=\d,)[" + SPACE_CLASS + r"]+(?=\d{3}(?!\d))")
GAP_BETWEEN_DIGITS = re.compile(r"(?<=\d)[" + SPACE_CLASS + r"]+(?=\d)")


def normalize_answer(text):
    """답 글자의 비표준 공백 정리 — `textnorm.normalize()` 와 같은 규칙(숫자는 건드리지 않는다)."""
    out = "" if text is None else str(text)
    if not out:
        return out
    if any(ch in out for ch in NON_STANDARD):
        out = out.translate({ord(ch): " " for ch in NON_STANDARD})
    return GAP_BETWEEN_DIGITS.sub("", GAP_AFTER_COMMA.sub("", out))


# 근거 값 사본 — `ops/ftn/train/numcopy.py` 와 «같은 함수» 다(v23 → v30 → v31-prep).
#   스페이스는 저장소 모듈을 못 싣는 별도 배포라 본문을 그대로 싣는다 — 아래 «근거 값 사본» 절은
#   `ops/ftn/train/numcopy.py` 의 상수·함수를 그대로 옮긴 사본이고, 두 벌이 갈라지는지는
#   `ops/ftn/train/test_train_scripts.py` 의 `test_serving_space_uses_the_same_function` 이 글자까지 대조한다.
#   v23 `align_numbers()` → v25 한 글자 사본 → v30 `align_base`·`align_addresses` → v31-prep 감액 문형 확장.
# 답·근거에서 «숫자 + 단위» 만 잡는다. 소수(2,156.88만 원)는 단위가 바로 뒤에 오지 않으므로 빠진다.
NUMBER_UNIT = re.compile(r"(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+)(\s*(?:원|%))")
REL_TOL = 5e-4            # 0.05% — 한 글자 베낀 자리(2,156,080 vs 2,156,880 = 0.037%)를 덮는다
LOOSE_TOL = 3e-3          # 0.3% — v25 «앞 두 자리는 같은데 뒤가 어긋난» 사본(10,300 vs 10,320 = 0.19%)
LOOSE_PREFIX = 2          # 앞자리 몇 개까지 같은 값을 «같은 수의 사본»으로 보는가(원 단위만)
MIN_VALUE = {"원": 1000, "%": 1}

# ── FTN-4 v30 ① 기준 값 사본(`CTX-001`) ───────────────────────────────
#   «A원에서 B%를 빼면 C원» 의 **기준 값 A** 가 근거 값이 아닌 자리. v29 `CTX-001` 은 결과(9,288원)는
#   근거 값 그대로였는데 기준 값을 `20,320원`(근거는 `10,320원`)으로 베끼고 «20,320 − 10% = 9,288» 이라는
#   틀린 산수를 적었습니다(FTN4 §31-4 ③). 숫자 하나를 베끼다 어긋난 자리라 `align()` 의 «자릿수·비슷한 값»
#   규칙으로는 못 잡습니다(20,320 과 10,320 은 97% 차이). 그래서 **산수가 맞는 근거 값**을 기준 값으로
#   되돌립니다 — 조건이 셋 다 맞을 때만: ① 기준 값이 근거에 없다 ② 결과 값은 근거에 있다
#   ③ 근거 값 둘레에서 `V − round(V×B/100) == C` 를 만족하는 값이 **꼭 하나**다. 새 값을 만들지 않고
#   근거 값 하나를 고를 뿐이며(계산은 «고르는 자»로만 쓴다), 조건이 어긋나면 손대지 않습니다.
NUM = r"\d{1,3}(?:,\d{3})+|\d+"
# v30 ① «A원에서 B%를 빼면 C원» · v31-prep — 감액 동사를 넓힌다(«차감하면·공제하면·차감해·공제해 …»).
SUB_VERBS = r"(?:빼면|감액하면|제외하면|줄이면|차감하면|공제하면|차감해|감액해|공제해|빼고|줄여|감액한|차감한|공제한|뺀)"
SUB_CLAIM = re.compile(
    rf"(?<![\d,])({NUM})\s*원?\s*에서\s*({NUM})\s*%\s*를?\s*{SUB_VERBS}\s*({NUM})\s*원"
)
# v31-prep — «A원 × B% = D원을 차감/감액/공제해 C원»(곱셈으로 차감액을 밝힌 문형 · FTN4 §33-4 ⑤).
#   `×` 자리에는 `x`·`X`·`*`·`의` 도 읽는다(«20,320원의 10% = 2,032원을 차감해 9,288원»).
#   차감액 D 를 적은 꼴(MULT_CLAIM)과 적지 않은 꼴(MULT_NO_D)을 나눠 읽는다.
DEDUCT_VERBS = r"(?:차감|감액|공제|할인|삭감|덜어|빼|제외|줄이)"
DEDUCT_TAIL = r"(?:하여|해|하면|한다면|하고|되면|되어|되고|한|된|후|뒤|시|여|면)?"
MULT_CLAIM = re.compile(
    rf"(?<![\d,])({NUM})\s*원?\s*(?:[×xX*]|의)\s*({NUM})\s*%\s*(?:=|은|는|인|으로|,)?\s*"
    rf"({NUM})\s*원\s*(?:을|를|이|가)?\s*{DEDUCT_VERBS}{DEDUCT_TAIL}\s*"
    rf"(?:금액|값|금|결과|나머지|잔액)?\s*(?:은|는|이|가)?\s*({NUM})\s*원"
)
MULT_NO_D = re.compile(
    rf"(?<![\d,])({NUM})\s*원?\s*(?:[×xX*]|의)\s*({NUM})\s*%\s*(?:를|을)?\s*{DEDUCT_VERBS}{DEDUCT_TAIL}\s*"
    rf"(?:금액|값|금|결과|나머지|잔액)?\s*(?:은|는|이|가)?\s*({NUM})\s*원"
)

# ── FTN-4 v30 ② 주소 사본(`INT-MID-023`) ───────────────────────
#   ?q=%EC%A4… 처럼 긴 인코딩 질의가 붙은 근거 주소를 모델이 그대로 베끼려다 900토큰 반복으로 퇴화한 자리입니다
#   (v29 `INT-MID-023` — `loop` 100 · `loop_ratio` 0.73 · `%EC%A4%%EC%9E%A5…` 로 깨져 되풀이). 근거에 **그 주소**가
#   없고 질의에 인코딩 문자가 있으며 **기본 경로**(`./library/`)는 근거에 있을 때, 기본 경로로 줄입니다 —
#   세 조건을 다 지켜야 하고 실패하면 손대지 않습니다(글자를 만들지 않음).
ADDRESS = re.compile(r"(?:\.{0,2}/)+(?:[A-Za-z0-9._~%?=&#/+\-])*")
ADDRESS_TAIL = ".,;:!?)]}>\"'」』〉】"


def _numbers(text):
    """글 → [(숫자글자, 단위, 값, 시작, 끝)] — 시작·끝은 «숫자 글자»의 자리(단위는 뺀다)."""
    out = []
    for match in NUMBER_UNIT.finditer("" if text is None else str(text)):
        raw = match.group(1)
        unit = match.group(2).strip()
        try:
            value = int(raw.replace(",", ""))
        except ValueError:
            continue
        out.append((raw, unit, value, match.start(1), match.end(1)))
    return out


def _int(raw):
    return int(str(raw).replace(",", ""))


def source_values(text):
    """출처(근거·질문)의 값 집합 — {(단위, 값): 그 글자}. 같은 값이 여러 표기면 처음 것을 쓴다."""
    values = {}
    for raw, unit, value, _start, _end in _numbers(text):
        values.setdefault((unit, value), raw)
    return values


def align_base(text, values):
    """감액 산수의 기준 값이 근거 값이 아니면 산수가 맞는 근거 값으로 되돌린다(v30 ① → v31-prep 확장).

    `values` 는 `source_values()` 가 돌려준 {(단위, 값): 근거 표기} 다. 문형은 셋을 읽는다 —
      · «A원에서 B%를 빼면/차감하면/공제하면/감액하면/제외하면/줄이면 C원» (SUB_CLAIM)
      · «A원 × B% = D원을 차감/감액/공제해 C원» (MULT_CLAIM · 차감액 D 를 함께 적은 꼴)
      · «A원 × B%를 차감/감액/공제해 C원» (MULT_NO_D)
    조건 셋이 다 맞을 때만 바꿉니다 — ① 기준 값이 근거에 없다 ② 결과 값은 근거에 있다
    ③ `V − round(V×B/100) == C` 를 만족하는 근거 값이 하나뿐이다.
    MULT_CLAIM 처럼 차감액 D 를 함께 적었으면 **유일하게 고른 근거 값 V 와 문장의 비율 B 로 정해지는**
    `round(V×B/100)` 로 D 도 맞춘다(v30 `CTX-001`: 2,032 → 1,032). V 가 정해진 뒤에만 쓰며,
    원래 D 가 이미 맞으면 건드리지 않는다.
    돌려주는 값 — (바뀜 목록, 기준 값을 되돌린 횟수).
    """
    if not text:
        return [], 0
    won_values = {value: shown for (unit, value), shown in values.items() if unit == "원"}
    if not won_values:
        return [], 0

    def unique_base(rate, result):
        if not 0 < rate < 100:
            return None
        fits = [value for value in won_values
                if value > 0 and value - round(value * rate / 100) == result]
        return fits[0] if len(fits) == 1 else None

    fixes, claims = [], 0            # (시작, 끝, 원글자, 새글자, 값, 규칙, 주장 번호)
    for match in SUB_CLAIM.finditer(text):
        base, rate, result = (_int(match.group(k)) for k in (1, 2, 3))
        if base in won_values or result not in won_values:
            continue                   # 기준 값이 이미 근거 값이거나 결과가 근거 값이 아니다
        picked = unique_base(rate, result)
        if picked is None:
            continue                   # 산수가 맞는 근거 값이 없거나 둘 이상 — 가릴 수 없다
        fixes.append((match.start(1), match.end(1), match.group(1), won_values[picked],
                      picked, "base", claims))
        claims += 1

    for match in MULT_CLAIM.finditer(text):
        base, rate, deduct, result = (_int(match.group(k)) for k in (1, 2, 3, 4))
        if base in won_values or result not in won_values:
            continue
        picked = unique_base(rate, result)
        if picked is None:
            continue
        fixes.append((match.start(1), match.end(1), match.group(1), won_values[picked],
                      picked, "base", claims))
        expected = round(picked * rate / 100)
        if deduct != expected:
            fixes.append((match.start(3), match.end(3), match.group(3), f"{expected:,}",
                          expected, "base_deduct", claims))
        claims += 1

    for match in MULT_NO_D.finditer(text):
        base, rate, result = (_int(match.group(k)) for k in (1, 2, 3))
        if base in won_values or result not in won_values:
            continue
        picked = unique_base(rate, result)
        if picked is None:
            continue
        fixes.append((match.start(1), match.end(1), match.group(1), won_values[picked],
                      picked, "base", claims))
        claims += 1

    fixes.sort(key=lambda fix: fix[0])
    items, cursor, touched = [], 0, set()
    for start, end, raw, shown, value, rule, claim in fixes:
        if start < cursor:             # 앞의 바꿈과 겹치면 건너뛴다
            continue
        items.append({"start": start, "end": end, "from": raw, "to": shown,
                      "unit": "원", "value": value, "rule": rule})
        touched.add(claim)
        cursor = end
    return items, len(touched)


def align_addresses(text, source):
    """근거에 없는 «인코딩된 긴 주소» 를 근거의 기본 경로로 줄인다(v30 ②).

    조건 셋 — ① 인용한 주소에 `%`(인코딩 문자)가 있다 ② 그 주소가 근거에 **그대로** 있지는 않다
    ③ 물음표 앞의 기본 경로(`./library/`)는 근거에 있다. 셋이 다 맞을 때만 줄입니다(글자를 만들지 않음).
    """
    items = []
    if not text or not source or "%" not in text:
        return items, 0
    for match in ADDRESS.finditer(text):
        addr = match.group(0).rstrip(ADDRESS_TAIL)
        if "%" not in addr or addr in source:
            continue
        base = addr.split("?", 1)[0]
        if base == addr or base not in source:
            continue
        items.append({"start": match.start(), "end": match.start() + len(addr),
                      "from": addr, "to": base, "unit": "address", "value": 0, "rule": "address"})
    return items, len(items)


def align(answer, source):
    """답 → (근거 값으로 맞춘 답, 무엇을 바꿨는지).

    `source` 는 «근거 + 앞 화면 + 질문» 글자다(서빙은 근거와 질문을 이어 붙여 넘긴다).
    """
    text = "" if answer is None else str(answer)
    info = {"checked": 0, "snapped": 0, "ambiguous": 0, "loose": 0, "base": 0, "address": 0,
            "changed": False, "items": []}
    if not text or not source:
        return text, info
    values = source_values(source)
    if not values:
        return text, info

    # v30 ②·① — 숫자 사본보다 먼저 본다. 주소를 줄이면 본문 숫자 자리가 움직이므로 앞에 둔다.
    original = text
    base_items, info["base"] = align_base(text, values)
    addr_items, info["address"] = align_addresses(text, source)
    early = sorted([item for item in base_items + addr_items], key=lambda item: item["start"])
    if early:
        pieces, cursor = [], 0
        for item in early:
            if item["start"] < cursor:          # 앞의 바꿈과 겹치면 뒤엣것을 건너뛴다(주소 안의 숫자)
                continue
            pieces.append(text[cursor:item["start"]])
            pieces.append(item["to"])
            cursor = item["end"]
            info["items"].append({"from": item["from"], "to": item["to"], "unit": item["unit"],
                                  "value": item["value"], "rule": item["rule"]})
        pieces.append(text[cursor:])
        text = "".join(pieces)

    replacements = []
    for raw, unit, value, start, end in _numbers(text):
        info["checked"] += 1
        if (unit, value) in values:
            continue
        floor = MIN_VALUE.get(unit, 0)
        digits = str(value)
        candidates = []
        for (other_unit, other), shown in values.items():
            if other_unit != unit or other < floor or len(str(other)) != len(digits):
                continue
            diff = abs(other - value)
            if diff == 0:
                continue
            if diff <= max(1, other) * REL_TOL:
                candidates.append((diff, other, shown, "strict"))
            elif unit == "원" and diff <= other * LOOSE_TOL and str(other)[:LOOSE_PREFIX] == digits[:LOOSE_PREFIX]:
                # v25 — 앞 두 자리는 같은데 뒤가 어긋난 한두 글자 사본만(원 단위)
                candidates.append((diff, other, shown, "loose"))
        if not candidates:
            continue
        candidates.sort(key=lambda item: item[0])
        best = candidates[0]
        # 같은 거리의 후보가 둘 이상이면 어느 값인지 가릴 수 없다 — 건드리지 않는다.
        if len(candidates) > 1 and candidates[1][0] == best[0]:
            info["ambiguous"] += 1
            continue
        if best[3] == "loose":
            info["loose"] = int(info.get("loose") or 0) + 1
        replacements.append((start, end, best[2], raw, best[1], best[3]))

    if not replacements:
        info["snapped"] = len(base_items)
        info["changed"] = text != original
        return text, info

    # 여러 자리를 한 번에 바꾼다 — 같은 숫자가 여러 번 나와도 자리마다 정확히 바꾼다.
    pieces, cursor = [], 0
    for start, end, new, raw, value, rule in sorted(replacements):
        pieces.append(text[cursor:start])
        pieces.append(new)
        cursor = end
        info["items"].append({"from": raw, "to": new, "unit": text[end:end + 1] if end < len(text) else "",
                              "value": value, "rule": rule})
    pieces.append(text[cursor:])
    out = "".join(pieces)
    info["snapped"] = len(base_items) + len(replacements)
    info["changed"] = out != original
    return out, info


def align_numbers(answer, source):
    """답 → 근거 값으로 맞춘 답 — `numcopy.align()` 과 같은 규칙(두 벌이 갈라지면 시험이 멈춘다)."""
    return align(answer, source)[0]


DEFAULT_INSTRUCTION = (
    "당신은 직업상담 자료실의 문답 비서입니다. "
    "주어진 근거 조각 안에서만 답하고, 근거에 없는 사실·수치는 만들지 않습니다. "
    "첫 문장에 결론을 먼저 적습니다."
)

print(f"[witw] 모델 적재 시작: {MODEL_ID}")
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
model = AutoModelForCausalLM.from_pretrained(MODEL_ID, torch_dtype=torch.bfloat16)
if ADAPTER_ID:
    from peft import PeftModel
    print(f"[witw] LoRA 어댑터 병합: {ADAPTER_ID}")
    # ZeroGPU 스페이스에서는 torch.cuda.is_available() 가 참으로 에뮬레이션돼 peft 의 infer_device() 가
    # "cuda" 를 고른다 → @spaces.GPU 밖(모듈 적재 시점)에서 safetensors 가 어댑터를 CUDA 로 올리려다
    # `RuntimeError: No CUDA GPUs are available` 로 죽는다(2026-12-22 실측). CPU 에서 읽어 병합한 뒤
    # 바로 아래 `.to("cuda")` 로 넘긴다. 토큰은 스페이스 Secret `HF_TOKEN` 을 huggingface_hub 이 환경변수에서 읽는다.
    model = PeftModel.from_pretrained(model, ADAPTER_ID, torch_device="cpu").merge_and_unload()
# ZeroGPU 규칙: 모델은 모듈 범위에서 .to("cuda") 로 올린다(문자열 "cuda" 고정 — 기기 번호 금지).
# spaces 가 심은 CUDA 에뮬레이션 덕에 GPU 없이도 통과하고, 첫 GPU 호출 때 VRAM으로 흘러든다.
model = model.to("cuda")
print("[witw] 모델 적재 완료(cuda) — 첫 호출(GPU worker) 때 가중치가 VRAM으로 흘러든다")


def build_messages(instruction, evidence, question):
    inst = (instruction or "").strip() or DEFAULT_INSTRUCTION
    ev = (evidence or "").strip()
    q = (question or "").strip()
    # question 이 비어 있으면 evidence 글을 user 메시지로 그대로 쓴다 — 일다리·자료실 비서(functions/api/desk-ask.js)가
    # 자기 chat.user(근거·지도·앞 질문·질문·형식 지시)를 통째로 보내는 길(LLS-1 연동, 2026-12-22).
    # 실측 프롬프트(p1~p6)는 question 이 늘 있어 기존 조립("근거:\n…\n\n질문: …") 그대로다.
    body = ev if (ev and not q) else ("근거:\n" + ev + "\n\n" if ev else "") + "질문: " + q
    return [
        {"role": "system", "content": inst},
        {"role": "user", "content": body},
    ]


@spaces.GPU(duration=60)  # 무료 하루 쿼터 300초·요청당 상한 120초 — 실제 최악(적재+800토큰 생성)에 맞춘 60초
def generate(instruction, evidence, question, max_new_tokens):
    global model
    if not next(model.parameters()).is_cuda:
        model = model.to("cuda")
    messages = build_messages(instruction, evidence, question)
    # transformers 5.x 는 apply_chat_template(return_tensors="pt") 가 BatchEncoding(dict) 을 돌려준다 —
    # 4.x 처럼 Tensor 라고 가정하면 generate 가 inputs_tensor.shape 에서 AttributeError 로 죽는다(12-22 실측).
    encoded = tokenizer.apply_chat_template(
        messages, add_generation_prompt=True, return_tensors="pt", return_dict=True
    )
    ids = encoded["input_ids"].to("cuda")
    attention_mask = encoded.get("attention_mask")
    if attention_mask is not None:
        attention_mask = attention_mask.to("cuda")
    out = model.generate(
        ids, attention_mask=attention_mask, max_new_tokens=int(max_new_tokens), do_sample=False
    )
    answer = normalize_answer(tokenizer.decode(out[0][ids.shape[1]:], skip_special_tokens=True))
    return align_numbers(answer, (evidence or "") + "\n" + (question or ""))


demo = gr.Interface(
    fn=generate,
    inputs=[
        gr.Textbox(label="지침 요약 (비우면 기본 지침)", lines=2, value=""),
        gr.Textbox(label="근거 조각", lines=6),
        gr.Textbox(label="질문", lines=2),
        gr.Slider(64, 1024, value=512, step=64, label="최대 새 토큰"),
    ],
    outputs=gr.Textbox(label="답", lines=12),
    title="직업상담 문답 서빙 (시험)",
    description="근거를 보고 답하는 모양의 서빙 실측용. 이름·연락처 같은 개인정보는 넣지 않는다.",
    api_name="generate",
)

if __name__ == "__main__":
    demo.launch()
