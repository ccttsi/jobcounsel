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

무엇을 더 하나(v25 — «한 글자 사본»):
  0.05% 규칙은 `10,320` 을 `10,300` 으로(0.19%), `9,288` 을 `9,270` 으로(0.19%) 옮겨 적은 자리를
  놓쳤습니다 — 그 답에는 «× 90% = 9,270» 처럼 스스로 계산한 값이 함께 있어 한 글자 오독이
  «계산 결과» 로 보였습니다(`CTX-001` — §21-4·§21-6). 그래서 **원 단위**에 한해, 같은 자릿수이면서
  **앞 두 자리가 같은** 근거 값이 0.3% 안쪽으로 가까우면 그 값으로 바꿉니다. 계산으로 얻는 값은
  보통 근거 값과 앞자리부터 다르므로(예: 4대보험료) 그대로 둡니다. v24 답 248문에 적용해 바뀐 답은
  **3문(CTX-001·FW-002·INT-WG-009)** 뿐이고 셋 다 근거 값을 베끼다 어긋난 자리였습니다.

v30 — 두 자리를 더 맡는다(FTN4 §32-2 ②③). 둘 다 «근거에 적힌 것만 고르기» 이고 글자를 만들지 않는다.
  ① **기준 값 사본** — v29 `CTX-001` 은 결과(9,288원)는 근거 값이었는데 기준 값을 `20,320원`(근거는 `10,320원`)으로
     베끼고 틀린 산수를 적었다. 산수가 맞는 근거 값이 **하나뿐일** 때만 그 값으로 되돌린다(`align_base`).
     v29 답 248문에 걸어 바뀐 답은 **1문(`CTX-001`)** 이고, 바뀐 뒤에는 «10,320원에서 10%를 빼면 9,288원» 이다.
  ② **주소 사본** — v29 `INT-MID-023` 은 근거의 250자 인코딩 주소(`./library/?q=%EC%A4…`)를 베끼다 900토큰
     반복으로 퇴화했다(`loop` 100 · `%EC%A4%%EC%9E%A5…`). 근거에 **없는** 인코딩 주소는 근거의 기본 경로로
     줄인다(`align_addresses`). v29 답 248문에 걸어 바뀐 답은 **2문(`INT-MID-023`·`INT-YTH-009`)** — 둘 다
     근거에 없는 주소를 모델이 만들어 낸 자리다(지침 6 «근거에 적힌 주소만»).

v31 준비 — `align_base` 문형 확장(FTN4 §33-4 ⑤ · §33-6).
  v30 `CTX-001` 은 «2026년 시간급 최저임금 **20,320원 × 10% = 2,032원**을 차감해 9,288원/시간이 적용됩니다» 모양이라
  v30 의 «A원에서 B%를 빼면 C원» 한 문형을 비켜 갔다(§33-3 `base` 0). 그래서 `align_base` 가 감액 문형을 넓혀
  ① «A원에서 B%를 빼면·차감하면·공제하면·감액하면·제외하면·줄이면 C원» ② «A원 × B% = D원을 차감·감액·공제해 C원»
  ③ «A원 × B%를 차감·감액·공제해 C원» 을 읽는다. 조건은 그대로 셋이다 — ① 기준 값이 근거에 없다
  ② 결과 값은 근거에 있다 ③ `V − round(V×B/100) == C` 를 만족하는 근거 값이 **꼭 하나**다.
  ②처럼 차감액 D 를 문장에 함께 적은 문형에서는 **유일하게 고른 기준 값 V 와 문장의 비율 B 로 정해지는
  차감액 `round(V×B/100)`** 도 함께 맞춘다(v30 `CTX-001` 2,032 → 1,032). D 는 새로 지어낸 값이 아니라
  «고른 근거 값 V» 로만 정해지는 산수이고, V 가 하나로 정해진 뒤에만 쓴다. v29 답 248문에서는 `CTX-001` 이
  기존 문형 그대로고, v30 답 248문에서는 `CTX-001` 한 문항만 바뀐다(오탐 0 — `V31PrepTest` 가 잠근다).

지키는 선:
  · **새 값을 지어내지 않는다** — 기준 값은 근거에 이미 적힌 값 중 하나를 고를 뿐이다(계산은 «고르는 자»로만 쓴다).
    v31-prep 의 차감액 D 는 «고른 기준 값 V × 문장의 비율 B» 로만 정해지는 산수이고, V 가 하나로 정해진 뒤에만 쓴다.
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


def stats(infos):
    """여러 답의 결과 — `run.json`·리포트에 남길 값."""
    infos = list(infos)
    return {"answers": len(infos), "changed": sum(1 for i in infos if i.get("changed")),
            "checked": sum(int(i.get("checked") or 0) for i in infos),
            "snapped": sum(int(i.get("snapped") or 0) for i in infos),
            "base": sum(int(i.get("base") or 0) for i in infos),
            "address": sum(int(i.get("address") or 0) for i in infos),
            "loose": sum(int(i.get("loose") or 0) for i in infos),
            "ambiguous": sum(int(i.get("ambiguous") or 0) for i in infos)}
