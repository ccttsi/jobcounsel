#!/usr/bin/env python3
"""FTN-4 «근거 고르기» 다듬기 — 학습 답의 인용을 **위치가 아니라 내용**으로 고르게 만든다.

왜 필요한가(FTN4_COMPARISON.md §7):
  v16 은 답 248문 중 208문에서 `e2` 만, v17 은 172문에서 `e1` 만 인용했습니다. 번호 밀림을 고치자
  습관이 `e2` 에서 `e1` 로 옮겨 갔을 뿐입니다 — 모델은 «질문에 맞는 근거»가 아니라 «목록의 첫 번째»
  를 골랐습니다. 학습 답의 인용이 `e1` 283건(전체 350 인용 중 81%)에 몰려 있었으니, 데이터가
  «첫째를 골라라»고 가르친 셈입니다. 서빙에서는 검색 1순위가 정답인 비율이 83.5%(248문)라
  첫째를 고르는 습관만으로도 80%가 나오지만, 안내 유형에서 AUP(93.8%)를 넘으려면 **1순위가
  틀린 17%에서 2~5순위 중 맞는 것을 내용으로 골라야** 합니다.

두 가지를 한다(둘 다 학습 입력 조립 단계 — 서빙·채점·검색은 건드리지 않는다):
  ① **위치 지름길 끊기** — 근거 목록(`e1…eN`)의 순서를 레코드마다 결정론적으로 섞고, 정답
     `refs` 번호를 새 위치로 다시 매긴다. 같은 질문·같은 근거·같은 답인데 정답 번호만 달라지므로,
     «첫째라서» 맞히는 길이 막히고 «제목·본문이 질문에 맞아서» 고르는 길만 남는다.
     씨앗은 레코드 id 의 sha256 → 같은 입력이면 언제 돌려도 같은 순서(지문이 흔들리지 않는다).
  ② **답에 쓴 근거 확정** — 답 본문이 근거의 자료 이름(`【…】`)을 그대로 부르는데 `refs` 에 빠져
     있으면 그 번호를 더한다. 지침 10(«인용은 답에 실제로 쓴 근거만»)과 안내 틀(«추천 자료
     2~3개»)을 학습 답이 지키게 하는 것이고, 새 인용을 지어내는 것과는 다르다 — 답에 적힌 이름만 본다.

지키는 선:
  · 근거 본문·질문·답 글자는 한 글자도 고치지 않는다(번호표와 순서만 다시 쓴다).
  · 인용은 최대 `MAX_REFS`개 — 답 한 편이 근거를 5개씩 달고 다니면 «빼야 할 자료 인용 0» 이 깨진다.
  · 거절 문답(근거 0)은 손대지 않는다.
"""
import hashlib
import random
import re

EVIDENCE_BLOCK = re.compile(r'<evidence id="e(\d+)">\s*(.*?)\s*</evidence>', re.S)
TITLE = re.compile(r"^\s*【(.+?)】")
TITLE_CUT = re.compile(r"\s+[—–-]\s+")
MAX_REFS = 3
MIN_TITLE = 3            # 자료 이름이 2자 이하면 우연히 본문에 나온다(「공고」·「법전」)


def evidence_blocks(text):
    """`<evidence id="eN">…</evidence>` → [(n, 본문)] (번호 순)."""
    blocks = [(int(n), body.strip()) for n, body in EVIDENCE_BLOCK.findall(text or "")]
    blocks.sort(key=lambda pair: pair[0])
    return blocks


def title_name(body):
    """근거 본문 첫머리의 자료 이름 — `【커리어넷 — 직업 사전】` → `커리어넷`."""
    match = TITLE.match(body or "")
    if not match:
        return ""
    return TITLE_CUT.split(match.group(1).strip())[0].strip()


def mentioned_refs(answer, blocks, skip=(), limit=MAX_REFS):
    """답 본문이 이름으로 부른 자료의 번호 — `skip`(이미 인용한 번호)은 빼고, `limit`까지만."""
    text = re.sub(r"\[\[REFS:[^\]]*\]\]", " ", answer or "")
    out = []
    if limit <= 0:
        return out
    for num, body in blocks:
        if len(out) >= limit:
            break
        if num in skip or num in out:
            continue
        name = title_name(body)
        if len(name) < MIN_TITLE or name not in text:
            continue
        out.append(num)
    return out


def plan_order(ident, n, refs=()):
    """레코드마다 정해지는 근거 순서 — `order[i]` 는 새 i번째 자리에 올 **옛 0-based 자리**.

    인용 번호가 그대로 남는 순서(=제자리)는 고르지 않는다. 그래야 학습 답의 번호가 실제로 움직이고,
    «첫째를 고르면 맞는다»는 지름길이 데이터에서 사라진다(같은 순서가 나오면 다시 뽑고, 끝내
    안 되면 한 칸씩 돌린다).
    """
    if n < 2:
        return list(range(n))
    seed = int(hashlib.sha256(str(ident).encode("utf-8")).hexdigest()[:16], 16)
    rng = random.Random(seed)
    identity = list(range(n))
    old_refs = sorted(int(r) - 1 for r in refs if 1 <= int(r) <= n)

    def same_numbers(order):
        moved = sorted(order.index(old) + 1 for old in old_refs)
        return moved == sorted(int(r) for r in refs if 1 <= int(r) <= n)

    for _ in range(12):
        order = rng.sample(identity, n)
        if order == identity:
            continue
        if old_refs and same_numbers(order):
            continue
        return order
    shift = 1 + (seed % (n - 1))
    return identity[shift:] + identity[:shift]


def apply(record, max_refs=MAX_REFS):
    """한 레코드에 ①·②를 적용한 사본과 «무엇을 했는지»를 돌려준다.

    돌려주는 사본의 `input` 은 근거 블록의 순서·번호만 바뀌고(본문은 그대로), `refs` 는 새 번호다.
    근거가 1개 이하거나 거절 문답이면 그대로 돌려준다(했음 = False).
    """
    text = record.get("input", "") or ""
    blocks = evidence_blocks(text)
    info = {"permuted": False, "refs_before": list(record.get("refs") or []), "mentioned": [], "order": []}
    if len(blocks) < 2:
        return dict(record), info

    bodies = {num: body for num, body in blocks}
    refs, seen = [], set()
    for ref in record.get("refs") or []:
        try:
            num = int(ref)
        except (TypeError, ValueError):
            continue
        if 1 <= num <= len(blocks) and num not in seen:
            seen.add(num)
            refs.append(num)
    extra = mentioned_refs(record.get("answer") or "", blocks, skip=seen, limit=max_refs - len(refs))
    if len(refs) < max_refs:
        refs.extend(extra)
    info["mentioned"] = extra

    order = plan_order(record.get("id", "?"), len(blocks), refs)
    info["order"] = order
    info["permuted"] = order != list(range(len(blocks)))

    # 새 번호 = 새 자리 + 1. 인용은 새 번호 순으로 다시 적는다.
    where = {old + 1: new + 1 for new, old in enumerate(order)}
    new_refs = sorted(where[num] for num in refs)

    rebuilt = "\n".join(f'<evidence id="e{new + 1}">{bodies[old + 1]}</evidence>' for new, old in enumerate(order))
    first = EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    out = text[: first.start()] + rebuilt + text[span_end:]

    shaped = dict(record)
    shaped["input"] = out
    shaped["refs"] = new_refs
    return shaped, info


def stats(rows):
    """조립된 학습 입력의 인용 분포 — 한 자리에 몰렸는지 한눈에 보려고."""
    by_position, none, multi = {}, 0, 0
    for row in rows:
        nums = (row.get("meta") or {}).get("refs") or []
        if not nums:
            none += 1
        if len(nums) > 1:
            multi += 1
        for num in nums:
            by_position[f"e{num}"] = by_position.get(f"e{num}", 0) + 1
    total = sum(by_position.values()) or 1
    top = max(by_position.values()) if by_position else 0
    return {"e_number": dict(sorted(by_position.items())), "none": none, "two_or_more": multi,
            "top_share": round(top / total, 3)}
