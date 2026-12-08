#!/usr/bin/env python3
"""FTN-3 학습·서빙 공용 프롬프트 조립 — 모양은 이 파일 한 곳에서만 만든다.

왜 한 곳인가:
  학습 입력과 서빙 입력이 1글자라도 다르면 LoRA 가 배운 «근거를 읽는 자리»를 서빙에서 못 찾는다.
  그래서 ① 학습용 messages ② 서빙 스페이스(`ops/serve/zerogpu/space/app.py`)에 그대로 넣을 세 칸
  (지침·근거·질문)을 같은 함수에서 만든다.

서빙 스페이스의 조립 규칙(고정):
  system = 지침(instruction)
  user   = ("근거:\\n" + evidence + "\\n\\n" if evidence else "") + "질문: " + question
  → `to_serve_inputs()` 가 돌려주는 세 값을 스페이스의 세 칸에 넣으면 두 모양이 같아진다.
  (스페이스 코드는 다른 작업 뭉텅이라 고치지 않는다. 코드 수정 없이 맞추는 쪽을 택했다.)

지키는 선:
  · 근거는 FTN-1 초안이 이미 푼 `<evidence id="eN">` 본문을 그대로 쓴다(조각을 다시 풀지 않는다).
  · 근거 번호(e1…)는 답 끝 `[[REFS:e1,e3]]` 와 이어진다. 순서를 바꾸면 인용이 어긋난다.

손실 자리(FTN-3b):
  · `encode_supervised()` 가 학습용 (input_ids, labels) 를 만든다. 프롬프트(지침+근거+질문) 토큰은
    `-100` 으로 가리고, 어시스턴트 답 토큰과 끝 토큰(`<|im_end|>`)에만 손실을 건다. v14 는 프롬프트까지
    손실을 걸어 «지침·근거를 외우는» 쪽으로 배웠고, 표본에서 사실이 뒤집히고 같은 문장을 반복했다.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import textnorm  # noqa: E402  (같은 폴더 — 학습 답 표기 정리, FTN-4 v22)
import numcopy  # noqa: E402  (같은 폴더 — 답의 숫자를 근거 값으로 맞춤, FTN-4 v23)
GUIDE = os.path.join(ROOT, "ops", "ftn", "sources", "guide_summary.md")

REFS_TAIL = re.compile(r"\s*\[\[REFS:([^\]]*)\]\]\s*$")
REFS_INLINE = re.compile(r"\s*\[\[REFS:[^\]]*\]\]")
GUIDE_BLOCK = re.compile(r"<guide>\s*(.*?)\s*</guide>", re.S)
PAGE_BLOCK = re.compile(r"<current_page>\s*(.*?)\s*</current_page>", re.S)
EVIDENCE_BLOCK = re.compile(r'<evidence id="e(\d+)">\s*(.*?)\s*</evidence>', re.S)
QUESTION_BLOCK = re.compile(r"\[질문\]\s*(.*)", re.S)


def guide_text(path=GUIDE):
    """지침 요약 — 머리말(«이 문서는 …»)은 뺀다. `ops/ftn/draft.py` 와 같은 규칙."""
    with open(path, encoding="utf-8") as fh:
        lines = fh.read().splitlines()
    start = next((i for i, line in enumerate(lines) if line.startswith("당신은")), 0)
    return "\n".join(lines[start:]).strip()


def parse_input(text):
    """FTN-1 `input` 한 덩이를 (지침, 앞 화면, [근거 본문…], 질문) 으로 푼다.

    질문 뒤의 «답은 평문으로, 결론부터 3~6문장 …» 안내문은 서식 지시라 뺀다 —
    서빙에서는 그 문장을 넣지 않으므로 학습에도 넣으면 안 된다.
    """
    text = text or ""
    guide = ""
    m = GUIDE_BLOCK.search(text)
    if m:
        guide = m.group(1).strip()
        text = text[: m.start()] + text[m.end():]
    page = ""
    m = PAGE_BLOCK.search(text)
    if m:
        page = m.group(1).strip()
        text = text[: m.start()] + text[m.end():]
    evidence = [(int(n), body.strip()) for n, body in EVIDENCE_BLOCK.findall(text)]
    evidence.sort(key=lambda pair: pair[0])
    text = EVIDENCE_BLOCK.sub("", text)
    question = ""
    m = QUESTION_BLOCK.search(text)
    if m:
        question = m.group(1).strip()
    question = re.split(r"\n\s*답은 평문으로,", question)[0].strip()
    return guide, page, [body for _n, body in evidence], question


def refs_list(refs, n_evidence=None):
    """FTN-1 `refs` → 답에 쓰는 e번호. `refs` 는 근거 목록에서 **1부터** 세는 번호다.

    FTN-1 초안(`ops/ftn/draft.py` 의 `parse_refs`)·검사기(`ops/ftn/check.py`)·AUP-5 검사기가 모두
    `refs` 를 1부터 세는 번호로 읽는다 — 초안에 `0` 이 한 번도 없는 것이 그 증거다. 그래서 여기서
    **더하지 않고 그대로** e번호로 옮긴다(v16 학습 정답이 한 칸씩 밀린 원인은 여기서 +1 을 더한 것).

    · `0` 이 섞여 있으면 0부터 세던 옛 초안으로 보고 한 칸 올린다(1-based 초안에는 0 이 나오지 않는다).
    · `n_evidence` 를 주면 근거 목록 밖 번호는 버린다 — 서빙 근거에 없는 e번호는 가리킬 수 없다.
    """
    raw = []
    for ref in refs or []:
        try:
            raw.append(int(ref))
        except (TypeError, ValueError):
            continue
    if any(n == 0 for n in raw):
        raw = [n + 1 for n in raw]
    out = []
    for n in raw:
        if n < 1 or n in out:
            continue
        if n_evidence is not None and n > n_evidence:
            continue
        out.append(n)
    return out


def refs_line(refs, n_evidence=None):
    """답 끝에 붙는 인용 줄. 근거를 하나도 안 썼으면 `[[REFS:]]`."""
    nums = refs_list(refs, n_evidence)
    return "[[REFS:" + ",".join(f"e{n}" for n in nums) + "]]"


def strip_inline_refs(text):
    """답 본문에 섞여 있는 `[[REFS:…]]` 를 모두 뗀다 — 인용 줄은 답 끝 한 줄로만 붙인다.

    초안 단계에서 답 본문에 남은 인용 표시는 검수 뒤 `refs` 칸과 어긋날 수 있다(17/490건).
    그대로 두면 학습 답에 «본문 중간 인용 + 낡은 번호 + 끝 인용» 이 함께 들어간다.
    """
    return REFS_INLINE.sub("", text or "").strip()


def strip_refs(text):
    """답 끝 `[[REFS:…]]` 를 떼고 (본문, [e번호…]) 로 나눈다 — 화면에 보일 때는 뗀다."""
    text = (text or "").strip()
    m = REFS_TAIL.search(text)
    if not m:
        return text, []
    nums = [int(x) for x in re.findall(r"e(\d+)", m.group(1))]
    return text[: m.start()].strip(), nums


def evidence_text(bodies):
    """근거 본문 여러 개 → 서빙 근거 칸 글자. 번호표 `[e1]` 이 인용의 닻이다."""
    lines = []
    for n, body in enumerate(bodies, 1):
        body = " ".join(str(body).split())
        lines.append(f"[e{n}] {body}")
    return "\n".join(lines)


def to_serve_inputs(record):
    """한 레코드 → 스페이스 세 칸(지침·근거·질문). 스페이스 코드를 고치지 않고 그대로 넣는다.

    `n_evidence` 는 근거 조각 수(앞 화면 줄 제외) — 인용 번호를 이 수로 자를 때 쓴다.
    스페이스는 앞의 세 값만 읽는다.
    """
    guide, page, bodies, question = parse_input(record.get("input", ""))
    evidence = evidence_text(bodies)
    if page:
        evidence = (evidence + "\n\n" if evidence else "") + f"[앞 화면] {page}"
    return {"instruction": guide or guide_text(), "evidence": evidence, "question": question,
            "n_evidence": len(bodies)}


def build_messages(record, guide=None, with_refs=True):
    """한 레코드 → ChatML messages. system=지침, user=근거+질문, assistant=모범 답."""
    inputs = to_serve_inputs(record)
    system = guide or inputs["instruction"]
    body = ("근거:\n" + inputs["evidence"] + "\n\n" if inputs["evidence"] else "") + \
           "질문: " + inputs["question"]
    # FTN-4 v22 — 학습 답의 비표준 공백(U+202F 등)을 보통 공백으로, 숫자 사이 공백은 붙인다.
    #   학습 답 63건이 U+202F 를 띄어쓰기로 쓰고 있었고, 모델이 그 글자를 그대로 배워 v21 답 48문에
    #   섞였다(«법정 수치» 3문이 값은 맞는데 표기가 깨져 실패). 답 글자·순서는 그대로, 공백만 정리한다.
    # FTN-4 v23 — 그 위에 «근거 값 사본» 을 건다. 근거에 없는 숫자가 근거 값과 한 글자 차이면 근거의
    #   값으로 바꾼다(`numcopy.align`). v22 답이 `2,156,880` 을 여덟 가지로 흩뿌린 자리를 데이터에서도
    #   막는 안전망이다(490건 실측: 바뀐 답 0 — 학습 답에는 이미 근거 값이 그대로 적혀 있었다).
    answer = textnorm.normalize((record.get("answer") or "").strip())[0]
    answer, _copy_info = numcopy.align(answer, " ".join([inputs["evidence"], inputs["question"]]))
    if with_refs:
        answer = strip_inline_refs(answer)
        answer = (answer + "\n" + refs_line(record.get("refs"), inputs["n_evidence"])) if answer else answer
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": body},
        {"role": "assistant", "content": answer},
    ]


IGNORE_INDEX = -100          # torch CrossEntropyLoss 의 «손실 안 검» 자리


def split_prompt(messages):
    """마지막 assistant 차례를 «답», 그 앞 전부를 «프롬프트» 로 가른다."""
    for i in range(len(messages) - 1, -1, -1):
        if messages[i].get("role") == "assistant":
            return list(messages[:i]), messages[i]
    return list(messages), None


def mask_prompt(prompt_ids, full_ids, ignore_index=IGNORE_INDEX):
    """프롬프트와 같은 «앞자리» 를 -100 으로 가린 labels 와, 가린 개수를 돌려준다.

    두 토큰열의 공통 앞자리 수로 센다 — 채팅 템플릿이 특수 토큰(예: BOS)을 붙여도 두 열에 똑같이
    붙으므로 어긋나지 않고, 토크나이저가 글자 경계를 다르게 잡아도 «같은 자리까지만» 가린다.
    """
    k = 0
    for a, b in zip(prompt_ids, full_ids):
        if a != b:
            break
        k += 1
    labels = [ignore_index] * k + list(full_ids[k:])
    return labels, k


def encode_supervised(tokenizer, messages, ignore_index=IGNORE_INDEX):
    """한 레코드 → (input_ids, labels). 프롬프트는 -100, 답 토큰(끝 토큰 포함)만 라벨.

    잘라내지 않는다 — `max_seq_len` 을 넘는 줄은 부르는 쪽이 뺀다(질문·답이 잘리면 배우는 내용이 뒤집힌다).
    """
    prompt_msgs, answer_msg = split_prompt(messages)
    if answer_msg is None:
        raise ValueError("assistant 차례가 없다 — 학습할 답이 없다")
    prompt_text = tokenizer.apply_chat_template(prompt_msgs, tokenize=False, add_generation_prompt=True)
    full_text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=False)
    ids = list(tokenizer(full_text)["input_ids"])
    prompt_ids = list(tokenizer(prompt_text)["input_ids"])
    labels, n_prompt = mask_prompt(prompt_ids, ids, ignore_index)
    if n_prompt < len(prompt_ids) - 2:
        raise ValueError(
            f"프롬프트가 토큰열의 앞자리와 어긋난다({n_prompt}/{len(prompt_ids)}) — 템플릿·토크나이저를 확인한다")
    if all(label == ignore_index for label in labels):
        raise ValueError("라벨이 전부 -100 이다 — 답 토큰이 없다(템플릿 모양 확인)")
    return ids, labels


def label_counts(ids, labels, ignore_index=IGNORE_INDEX):
    """(전체 토큰, 프롬프트 토큰, 답 토큰) — 기록·시험용."""
    answer = sum(1 for label in labels if label != ignore_index)
    return {"tokens": len(ids), "prompt": len(ids) - answer, "answer": answer}


def render_plain(messages):
    """눈으로 볼 때 쓰는 평문 모양 — 테스트·미리보기용."""
    parts = []
    for msg in messages:
        parts.append(f"<|{msg['role']}|>\n{msg['content']}")
    return "\n".join(parts)
