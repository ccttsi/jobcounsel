#!/usr/bin/env python3
"""FTN-4 v23 — 답의 숫자를 «근거에 적힌 값»으로 맞춘다(추론·서빙 후처리, 학습 답에도 같은 규칙).

왜 필요한가(FTN4_COMPARISON.md §17-4·§17-6 ①):
  v22 는 «법정 수치» 에서 값은 맞고 표기가 깨지던 자리(U+202F)를 `textnorm.py` 로 걷어냈습니다.
  그런데 표기를 걷어낸 자리에 **자릿수 오독**이 들어앉았습니다 — 근거에는 `2,156,880 원/월` 이
  또렷이 적혀 있는데, 모델이 `10,320원 × 209시간` 을 스스로 곱하다가 `2,156,080`·`2,156,480`·
  `2,156,500`·`2,156,800`·`2,156,840`·`2,156,900`·`2,156,280`·`2,156,000` 여덟 가지로 흩뿌렸고,
  답 248문 어디에도 `2,156,880` 은 한 번도 나오지 않았습니다. 같은 일이 `113,501`(→ `113,500`),
  `10,321`(→ `10,320`), `9,183,380`(→ `9,183,480`)에도 있었습니다.
  즉 모델이 틀린 자리는 «없는 수를 지어낸» 것이 아니라 **근거에 있는 수를 한 글자 잘못 베낀** 자리입니다.

무엇을 하나(한 규칙):
  답의 숫자 가운데 **근거(과 질문)에 없는 값**이, 같은 단위의 **근거 값 하나**와 자릿수가 같고
  0.05% 안쪽으로 가까우면 **근거의 값으로 바꾼다**. 예: 답 `2,156,080원` + 근거 `2,156,880 원/월`
  → `2,156,880원`. 후보가 둘 이상이면(어느 값인지 가릴 수 없으면) **건드리지 않는다**.

지키는 선:
  · **계산하지 않는다** — 새 값을 만들지 않고, 근거에 이미 적힌 값 중 하나를 고를 뿐이다.
  · **근거에 없는 값은 그대로 둔다** — 계산으로 얻은 값(예: 4대보험료 291,517원)은 근거 값과
    가깝지 않으므로 손대지 않는다. 질문(내담자가 준 금액)에 적힌 수도 «출처» 로 보고 건드리지 않는다.
  · **검사기 규칙을 바꾸지 않는다** — `answer-check.js`·`check-data.js`·성적표 러너는 그대로다.
    이 파일은 «답을 만든 쪽»에서만 쓰인다(추론 노트북·서빙 스페이스·학습 답 조립).
  · 단위는 `원`·`%` 만 본다(그 밖의 수는 뜻이 여럿이라 자동으로 고치지 않는다). 연도·날짜·조문 번호는
    단위가 붙지 않으므로 애초에 대상이 아니다.
  · 모든 바꿈은 `info["items"]` 에 남는다 — `run.json` 에 몇 문항·몇 자리를 바꿨는지 적는다.

한 벌만 쓴다:
  · 학습 답 조립 — `sft_format.build_messages()` (v23 실측: 490건에서 바뀐 답 **0** — 학습 답에는
    이미 근거 값이 그대로 적혀 있었다. 규칙을 걸어 두는 것은 «앞으로 들어올 답»을 위한 안전망이다)
  · 추론 노트북 — `ops/ftn/eval/build_ftn4_notebook.py` 가 이 파일 본문을 그대로 실어 만든다
  · 서빙 — `ops/serve/zerogpu/space/app.py` (`align_numbers`, `test_train_scripts.py` 가 글자까지 대조)
"""
import re

# 답·근거에서 «숫자 + 단위» 만 잡는다. 소수(2,156.88만 원)는 단위가 바로 뒤에 오지 않으므로 빠진다.
NUMBER_UNIT = re.compile(r"(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+)(\s*(?:원|%))")
REL_TOL = 5e-4            # 0.05% — 한 글자 베낀 자리(2,156,080 vs 2,156,880 = 0.037%)를 덮는다
MIN_VALUE = {"원": 1000, "%": 1}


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


def source_values(text):
    """출처(근거·질문)의 값 집합 — {(단위, 값): 그 글자}. 같은 값이 여러 표기면 처음 것을 쓴다."""
    values = {}
    for raw, unit, value, _start, _end in _numbers(text):
        values.setdefault((unit, value), raw)
    return values


def align(answer, source):
    """답 → (근거 값으로 맞춘 답, 무엇을 바꿨는지).

    `source` 는 «근거 + 앞 화면 + 질문» 글자다(서빙은 근거와 질문을 이어 붙여 넘긴다).
    """
    text = "" if answer is None else str(answer)
    info = {"checked": 0, "snapped": 0, "ambiguous": 0, "changed": False, "items": []}
    if not text or not source:
        return text, info
    values = source_values(source)
    if not values:
        return text, info

    replacements = []
    for raw, unit, value, start, end in _numbers(text):
        info["checked"] += 1
        if (unit, value) in values:
            continue
        floor = MIN_VALUE.get(unit, 0)
        candidates = [(abs(other - value), other, shown) for (other_unit, other), shown in values.items()
                      if other_unit == unit and other >= floor
                      and len(str(other)) == len(str(value))
                      and abs(other - value) <= max(1, other) * REL_TOL]
        if not candidates:
            continue
        candidates.sort()
        best = candidates[0]
        # 같은 거리의 후보가 둘 이상이면 어느 값인지 가릴 수 없다 — 건드리지 않는다.
        if len(candidates) > 1 and candidates[1][0] == best[0]:
            info["ambiguous"] += 1
            continue
        replacements.append((start, end, best[2], raw, best[1]))

    if not replacements:
        return text, info

    # 여러 자리를 한 번에 바꾼다 — 같은 숫자가 여러 번 나와도 자리마다 정확히 바꾼다.
    pieces, cursor = [], 0
    for start, end, new, raw, value in sorted(replacements):
        pieces.append(text[cursor:start])
        pieces.append(new)
        cursor = end
        info["items"].append({"from": raw, "to": new, "unit": text[end:end + 1] if end < len(text) else "",
                              "value": value})
    pieces.append(text[cursor:])
    out = "".join(pieces)
    info["snapped"] = len(replacements)
    info["changed"] = out != text
    return out, info


def stats(infos):
    """여러 답의 결과 — `run.json`·리포트에 남길 값."""
    infos = list(infos)
    return {"answers": len(infos), "changed": sum(1 for i in infos if i.get("changed")),
            "checked": sum(int(i.get("checked") or 0) for i in infos),
            "snapped": sum(int(i.get("snapped") or 0) for i in infos),
            "ambiguous": sum(int(i.get("ambiguous") or 0) for i in infos)}
