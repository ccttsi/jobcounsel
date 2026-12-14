#!/usr/bin/env python3
"""FTN-4 v29 — «법정 수치 사본 + 감액 산수» 점검(학습 표본 쪽, FTN4 §30-1 ④).

왜 필요한가(FTN4 §29-4 ⑤·§29-6):
  v28 의 법정 수치 96.9%(`CTX-001`)는 값이 없어서가 아니라 **기준 값을 한 글자 잘못 베끼고 그 위에서
  스스로 계산한** 자리였습니다 — 근거에는 «시간급 10,320 원/시간»·«수습 10% 감액 9,288 원/시간» 이
  또렷이 적혀 있는데, 답은 «2026년 최고 시간급 최저임금 **20,320원**에서 10%를 빼면 **18,288원**» 이라고
  적었습니다. v27 도 «20,320원» 은 똑같이 틀렸고, 결과 자리에 «9,288원» 이라는 문자열이 있어 검사만
  통과했습니다(§29-4 ⑤). 두 판 모두 «근거에 적힌 결과 값을 그대로 옮긴다» 대신 «기준 값으로 계산한다» 를
  골랐고, 기준 값을 읽는 자리에서 미끄러졌습니다.

무엇을 하나 — 셋 다 «글자를 만들지 않는» 자리입니다.
  ① `verify()` — 답에 적힌 산수(«A × B% = C»·«A 에서 B% 를 빼면 C»·«A × B = C»)를 **정확히** 다시 계산해
     틀린 답을 가려냅니다. `prepare_sft` 가 이 답을 학습에서 뺍니다(산수 틀린 답을 가르치지 않는다).
  ② `stated()` / `first_sentence()` — 답이 말한 **법정 수치**(`data/legal-constants.json` 의 `scan` 값 가운데
     원 단위)와 그 값이 **첫 문장**에 있는지 셉니다. «결론 먼저» 와 «값 그대로 옮기기» 가 같은 자리입니다.
  ③ `drill_ok()` — 그 값이 **근거에도 같은 글자로 적혀 있는** 계산 문답을 «사본 표본» 으로 골라,
     `prepare_sft` 가 그 문답을 **한 번 더**(비중 2배) 싣게 합니다. 새 답·새 글자 0 — 이미 옳게 적힌
     표본의 몫만 올립니다(`DRILL_MAX` 15건은 84스텝 산수에서 온 값 — 아래 «지키는 선»).

지키는 선:
  · **값을 지어내지 않는다** — 상수는 `data/legal-constants.json` 의 사본이고, `test_train_scripts.py` 가
    두 파일이 어긋나면 실패합니다(한 벌 원칙).
  · **답 글자를 고치지 않는다** — `verify()` 는 «틀렸다» 만 말하고 고치는 일은 하지 않습니다(계산으로 새
    값을 만들면 그게 곧 지어내기입니다). 틀린 답은 **빼는** 것이 이 파일의 몫입니다.
  · **문답을 새로 쓰지 않고 «비중» 만 올린다** — 사본 표본은 같은 레코드를 한 번 더 세는 것이고,
    `DRILL_MAX` 15 는 train 433 + 15 = 448 = 28묶음 × 16 로 **84스텝을 그대로 지키는** 상한입니다
    (§26-2 ② 의 산수와 같은 자).
"""
import re

# 법정 수치 사본 — `data/legal-constants.json` 의 `values[*].scan == True` 이고 단위가 `원` 인 값.
#   (전수 9개: 최저임금 4 · 구직급여 3 · 건강보험료 2.) 두 파일이 어긋나면 자기시험이 실패한다.
SCAN_WON = {
    "minimumWage.hourly": 10320,
    "minimumWage.daily8h": 82560,
    "minimumWage.monthly": 2156880,
    "minimumWage.probationHourly": 9288,
    "jobSeeking.baseDailyCap": 113500,
    "jobSeeking.dailyCap": 68100,
    "jobSeeking.floorDaily8h": 66048,
    "socialInsurance.healthPremiumMin": 20160,
    "socialInsurance.healthPremiumMax": 9183480,
}
DRILL_MAX = 15          # train 433 + 15 = 448 = 28묶음 × 16 → 84스텝(3에폭)이 그대로 선다
DRILL_QTYPES = ("calc",)

NUM = r"\d{1,3}(?:,\d{3})+|\d+"
# 「%」가 낀 두 모양만 잰다 — «A × B% = C»·«A 에서 B% 를 빼면 C». 단위 환산 줄
# («8시간 × 4주 = 209시간» — 4.345주/월)은 곱셈이 아니라서 넣지 않는다(넣으면 209 를 32 로 «틀렸다» 고 한다).
MUL_PCT = re.compile(rf"(?<![\d,])({NUM})\s*원?\s*[×xX*]\s*({NUM})\s*%\s*=\s*({NUM})\s*원")
SUB_PCT = re.compile(rf"(?<![\d,])({NUM})\s*원?\s*에서\s*({NUM})\s*%\s*를?\s*(?:빼면|감액하면|제외하면|줄이면)\s*({NUM})\s*원")
# «9,288 원 × 209 시간 = 1,941,192 원» — 앞 수에 «원», 뒤 수에 «시간·일·개월·명» 이 붙은 곱셈만.
MUL_UNIT = re.compile(rf"(?<![\d,])({NUM})\s*원\s*[×xX*]\s*({NUM})\s*(?:시간|일|개월|명)\s*=\s*({NUM})\s*원")
SENTENCE = re.compile(r"(?<=[.!?。])\s+|\n+")


def won(value):
    """정수 → `10,320` 꼴 글자(근거·답이 쓰는 표기)."""
    return f"{int(value):,}"


def first_sentence(text):
    """답의 첫 문장 — «결론 먼저» 를 재는 자리(`drill_ok`)."""
    parts = [part.strip() for part in SENTENCE.split((text or "").strip()) if part.strip()]
    return parts[0] if parts else ""


def stated(text):
    """글자가 말한 법정 수치의 이름들."""
    text = text or ""
    return [name for name, value in SCAN_WON.items() if won(value) in text]


def _int(raw):
    return int(str(raw).replace(",", ""))


def verify(answer, source=""):
    """답에 적힌 산수를 다시 계산해 «틀린 자리»를 돌려준다 — 고치지는 않는다.

    돌려주는 값 — `{claims, ok, wrong: [{shape, text, expected}], missing_base: [...]}`.
    `expected` 는 다시 계산한 값(정수), `wrong` 은 그 값이 답과 다른 자리입니다.
    `missing_base` 는 산수의 **기준 값이 근거(과 질문)에 없는** 자리입니다 — v28 `CTX-001` 이 그 모양입니다
    (근거에 `10,320` 이 있는데 답이 `20,320` 으로 계산). 학습 답에서는 0건이 정상이고, 0 이 아니면
    표본이 «베끼다 어긋난» 것이므로 그 사실을 보고합니다(빼지는 않습니다 — 위 «지키는 선»).
    """
    text = answer or ""
    src = source or ""
    info = {"claims": 0, "ok": 0, "wrong": [], "missing_base": []}
    shapes = (("pct", MUL_PCT), ("sub", SUB_PCT), ("unit", MUL_UNIT))
    for shape, pattern in shapes:
        for match in pattern.finditer(text):
            base, rate, result = (_int(match.group(1)), _int(match.group(2)), _int(match.group(3)))
            if shape == "pct":
                expected = round(base * rate / 100)
            elif shape == "sub":
                expected = base - round(base * rate / 100)
            else:
                expected = base * rate
            info["claims"] += 1
            if won(base) not in src:
                info["missing_base"].append({"shape": shape, "text": match.group(0).strip(),
                                             "base": won(base), "expected": expected})
            if expected == result:
                info["ok"] += 1
                continue
            info["wrong"].append({"shape": shape, "text": match.group(0).strip(), "expected": expected})
    return info


def drill_ok(messages, qtype=""):
    """«사본 표본» 으로 셀 문답인가 — 계산 답이고, 법정 수치가 **첫 문장**과 **근거**에 같은 글자로 있다.

    `messages` 는 ChatML 세 칸(system·user·assistant)이고, user 칸이 «근거: … 질문: …» 입니다.
    첫 문장에 값이 있어야 «결론 먼저 + 값 그대로» 가 한 자리에서 배워집니다(§30-1 ④).
    """
    if qtype and qtype not in DRILL_QTYPES:
        return False
    answer = evidence = ""
    for message in messages or []:
        role = message.get("role")
        if role == "assistant":
            answer = message.get("content") or ""
        elif role == "user":
            evidence = message.get("content") or ""
    if not answer:
        return False
    named = set(stated(first_sentence(answer)))
    if not named:
        return False
    # 근거에 같은 글자로 적혀 있어야 «옮긴» 것이지 «계산한» 것이 아니다.
    return any(won(SCAN_WON[name]) in evidence for name in named)


def own_values(answer, source):
    """답이 근거에 없는 법정 수치를 말하고 있는지 — `verify().missing_base` 를 사람이 읽기 좋게."""
    return [{"value": name, "shown": won(value)}
            for name, value in SCAN_WON.items()
            if won(value) in (answer or "") and won(value) not in (source or "")]
