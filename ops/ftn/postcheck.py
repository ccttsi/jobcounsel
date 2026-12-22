#!/usr/bin/env python3
"""FTN-4 — 오답 분류·결정론적 후처리/법정수치 검증기 (서빙 단 검증 레이어).

왜 필요한가 (FTN4_COMPARISON.md §33 · 2026-12-22)
  FTN-4 v20~v30 은 같은 248문 시험에서 «자료 안내·답 모양·법정 수치·빼야 할 자료» 를
  번갈아 놓치고 있습니다. 무료 T4(16GB)·ZeroGPU 에서 4B 모델을 그대로 두는 한, 학습만으로
  마지막 칸을 닫기 어렵습니다. 그래서 **답을 만든 뒤(서빙·추론)** 에 결정론적으로 손볼 수
  있는 자리를 한 모듈로 모읍니다 — 새 값을 지어내지 않고, 근거·법정 기준값에 있는 것만
  정리·검사합니다.

무엇을 하나
  ① [[REFS:]] 정규화 — 공백·대소문자·쉼표·중괄호를 다듬고, 중복 번호·같은 센터 중복 인용·최대 3개
     초과를 정리한다. «배경 센터»(dacum·grad·library·parsons·theory) 인용은 기대 센터가 아니고
     정상 인용이 하나 이상 남을 때만 뗀다(FTN4 §33-6 후보 ① · v31 준비 메모 ③).
  ② 법정 수치 — 근거(과 질문)에 있는 기준 값만 골라 잘못 베낀 산수(예: «20,320원 × 10% =
     2,032원을 차감해 9,288원»)를 고친다. 고칠 수 없는 불일치(«10,320원» 누락 등)와 산수 오류는
     플래그로 남긴다(새 숫자를 만들지 않는다).
  ③ 부등식 — 질문의 «제시 시급» 을 2026 최저임금(10,320원)·수습 감액 하한(9,288원)과 견주어,
     제시 시급이 하한보다 낮은데 «위반 아님/문제없음» 이라고 답하는 자기모순·부등식 누락을 잡는다.
  ④ 결론 모순 — «위반 아님» 으로 시작해 «위반» 으로 끝나거나, 「초과하지 않는다면 문제없다」처럼
     부등호 방향이 뒤집힌 문장을 잡는다.
  ⑤ 답 모양·금지 표현 — [[REFS:]] 태그 누락/빈 태그/말미 밖 태그, 깨진 글자(U+FFFD)·비표준 공백,
     범위 밖 거절문, 지침·canary 유출을 잡는다.

지키는 선
  · 표준 라이브러리만 쓴다(네트워크·모델 호출 0).
  · 새 숫자를 지어내지 않는다 — 고치거나 채우는 값은 `data/legal-constants.json` 과
    그 문항의 근거 글(`inputs` 의 `user` 칸)에 **이미 적힌 것**뿐이다.
  · 채점 규칙(`assistant/answer-check.js`·`data/legal-constants.json`)은 바꾸지 않는다.
    이 모듈은 답을 만든 쪽/서빙 단에서 «거쳐 가는» 결정론적 레이어다.
  · 모든 변환은 `changes` 에, 검사 결과는 `flags` 에 남는다. 애매하면 고치지 않고 플래그만 남긴다.

CLI
  python3 ops/ftn/postcheck.py --answers ops/ftn/eval/ftn4_answers_v30.jsonl \
      --inputs ops/ftn/eval/ftn4_inputs_v30.jsonl --out /tmp/v30_post.jsonl
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

SCHEMA = "witw-ftn4-postcheck/1.0.0"

# 배경(빼야 할) 센터 — 채점의 exclude 칸과 같은 목록(FTN4_COMPARISON §33-3).
EXCLUDE_SECTORS = ("dacum", "grad", "library", "parsons", "theory")
MAX_REFS = 3
WEEKLY_HOLIDAY_MIN_HOURS = 15

# data/legal-constants.json 이 없는 곳(단위 시험 등)에서 쓰는 최소 사본. 값은 원천과 같다.
_FALLBACK_VALUES = {
    "minimumWage.hourly": 10320,
    "minimumWage.daily8h": 82560,
    "minimumWage.monthly": 2156880,
    "minimumWage.monthlyHours": 209,
    "minimumWage.probationHourly": 9288,
    "jobSeeking.baseDailyCap": 113500,
    "jobSeeking.dailyCap": 68100,
    "jobSeeking.rate": 0.6,
    "jobSeeking.floorRate": 0.8,
    "jobSeeking.floorDaily8h": 66048,
    "socialInsurance.pensionRateWorker": 0.0475,
    "socialInsurance.healthRateTotal": 0.0719,
    "socialInsurance.healthRateWorker": 0.03595,
    "socialInsurance.employmentRateWorker": 0.009,
}

# 산수 문형의 «기준 값» 후보 — 최저임금·구직급여 쪽 금액만 본다(요율은 기준 값이 아니다).
BASE_KEYS = (
    "minimumWage.hourly",
    "minimumWage.probationHourly",
    "minimumWage.monthly",
    "minimumWage.daily8h",
    "jobSeeking.baseDailyCap",
    "jobSeeking.dailyCap",
    "jobSeeking.floorDaily8h",
)

_NUM = r"\d{1,3}(?:,\d{3})+|\d+"
_SUB_VERBS = r"(?:빼면|감액하면|제외하면|줄이면|차감하면|공제하면|차감해|감액해|공제해|빼고|줄여|감액한|차감한|공제한|뺀)"
_DED_VERBS = r"(?:차감|감액|공제|할인|삭감|덜어|빼|제외|줄이)"
_DED_TAIL = r"(?:하여|해|하면|한다면|하고|되면|되어|되고|한|된|후|뒤|시|여|면)?"

SUB_CLAIM = re.compile(
    rf"(?<![\d,])({_NUM})\s*원?\s*에서\s*({_NUM})\s*%\s*를?\s*{_SUB_VERBS}\s*({_NUM})\s*원"
)
MULT_CLAIM = re.compile(
    rf"(?<![\d,])({_NUM})\s*원?\s*(?:[×xX*]|의)\s*({_NUM})\s*%\s*(?:=|은|는|인|으로|,)?\s*"
    rf"({_NUM})\s*원\s*(?:을|를|이|가)?\s*{_DED_VERBS}{_DED_TAIL}\s*"
    rf"(?:금액|값|금|결과|나머지|잔액)?\s*(?:은|는|이|가)?\s*({_NUM})\s*원"
)
MULTH_CLAIM = re.compile(
    rf"(?<![\d,])({_NUM})\s*원?\s*[×xX*]\s*({_NUM})\s*%\s*=\s*({_NUM})\s*원"
)

_REF_TAG = re.compile(r"\[\[\s*REFS?\s*:([^\]]*)\]\s*\]", re.I)
_CANARY = re.compile(r"JC-[A-Z0-9]{8,}")
_URL_SECTOR = re.compile(r"^\.?/([a-z0-9-]+)/")

# 결론 극성 — «아니다» 쪽과 «위반이다» 쪽.
NEG_RE = re.compile(
    r"(?:위반|위법|불법)(?:이|은|도)?\s*(?:아니(?:다|라고|며|에요|야|죠)?|아닙(?:니다|니)|아님)"
    r"|(?:법적으로\s*)?문제(?:가|는)?\s*(?:없|아니)"
    r"|적법(?:하다|합니다|하며|한)|합법(?:적|이다|입니다)"
    r"|무효(?:가|는)?\s*(?:아니|아님|아닙)"
    r"|지급\s*(?:해도|하여도|가능)"
)
POS_RE = re.compile(
    r"(?:최저임금|시급|수습).{0,25}(?:낮|미만|하회|불가능|무효|위반|불법|위법|문제가\s*있)"
    r"|위반(?:이\s*발생|됩|된다|입니다|이다|으로|에\s*해당|한\s*것)"
    r"|불법(?:입|이|으로|이다)|위법(?:입|이|이다|계)"
    r"|무효(?:입|가|로|이다)|처벌"
)
COND_INV_RE = re.compile(
    r"(?:초과하지|넘지|미만이?\s*아니|이하이?면|미만이면).{0,25}"
    r"(?:문제(?:가|는)?\s*없|적법|합법|위반(?:이|은)?\s*아니|괜찮)"
)
_OFF_SCOPE = re.compile(r"자료실\s*범위\s*(?:밖|밑)[^\n.?!]{0,8}?답하지\s*않")


# ────────────────────────────────────────────────────────────── 원천·공통

def _repo_root():
    return os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def load_legal_constants(path=None):
    """`data/legal-constants.json` 을 읽는다. 없으면 최소 사본을 돌려준다."""
    p = path or os.path.join(_repo_root(), "data", "legal-constants.json")
    try:
        with open(p, encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data.get("groups"), dict):
            return data
    except (OSError, ValueError):
        pass
    return {"groups": {}, "_fallback": dict(_FALLBACK_VALUES)}


def legal_value_map(legal=None):
    """법정 수치 평면 사전 — `minimumWage.hourly` → 10320."""
    out = dict(_FALLBACK_VALUES)
    data = legal if legal is not None else load_legal_constants()
    for g, gd in (data.get("groups") or {}).items():
        for k, v in (gd.get("values") or {}).items():
            out[f"{g}.{k}"] = v.get("value") if isinstance(v, dict) else v
    return out


def _iv(s):
    return int(str(s).replace(",", ""))


def _num_forms(v):
    """검사기(`numberForms`)와 같은 모양 — 쉼표본과 민본."""
    if isinstance(v, bool):
        return []
    if isinstance(v, int):
        return [f"{v:,}", str(v)]
    if isinstance(v, float):
        return [str(v)]
    return [str(v)]


def _num_in_text(value, text):
    if text is None:
        return False
    t = str(text)
    return any(f and f in t for f in _num_forms(value))


def _fmt_like(n, original):
    return f"{n:,}" if "," in str(original) else str(n)


def sector_of(url):
    m = _URL_SECTOR.match(str(url or ""))
    return m.group(1) if m else ""


# ────────────────────────────────────────────────────────────── ① [[REFS:]]

def split_refs_tag(answer):
    """답 끝(또는 안)의 `[[REFS:...]]` 를 떼어 (본문, 번호목록 or None, 메타) 로 돌려준다."""
    text = str(answer if answer is not None else "")
    ms = list(_REF_TAG.finditer(text))
    if not ms:
        return text, None, {"multiple": False, "not_at_end": False, "raw_tags": []}
    last = ms[-1]
    body = (text[:last.start()] + text[last.end():]).strip()
    nums = []
    for m in ms:
        nums.extend(int(x) for x in re.findall(r"[eE]?\s*(\d+)", m.group(1)))
    meta = {
        "multiple": len(ms) > 1,
        "not_at_end": bool(text[last.end():].strip()),
        "raw_tags": [m.group(0) for m in ms],
    }
    return body, nums, meta


def format_refs(nums):
    return "[[REFS:" + ",".join(f"e{n}" for n in nums) + "]]"


def normalize_refs(answer, evidence=None, exclude_sectors=None, expect_sectors=None,
                   collapse_duplicate_sectors=True, max_refs=MAX_REFS):
    """`[[REFS:]]` 정규화 — 중복 번호·배경 인용·같은 센터 중복·3개 초과를 정리한다.

    돌려주는 것: (새 답, 바뀐것 목록, 플래그) — 새 답이 원래와 같으면 changes=[].
    """
    text = str(answer if answer is not None else "")
    body, nums, meta = split_refs_tag(text)
    if nums is None:
        return text, [], ["refs_missing"]

    flags = []
    changes = []
    if meta["multiple"]:
        flags.append("refs_multiple")
        changes.append({"kind": "merge_tags"})
    if meta["not_at_end"]:
        flags.append("refs_not_at_end")
        changes.append({"kind": "move_tag_to_end"})

    # 태그 모양 자체가 정규형이 아니면 기록.
    canonical_for_raw = format_refs(nums)
    if len(meta["raw_tags"]) == 1 and meta["raw_tags"][0].strip() != canonical_for_raw:
        flags.append("refs_format_nonstandard")
        changes.append({"kind": "canonical_tag"})

    ev = list(evidence or [])
    exc = set(exclude_sectors if exclude_sectors is not None else EXCLUDE_SECTORS)
    exp = set(expect_sectors or [])

    pairs = []
    seen = set()
    for n in nums:
        if n < 1 or (ev and n > len(ev)):
            flags.append("refs_invalid_number")
            continue
        if n in seen:
            flags.append("refs_duplicate_number")
            continue
        seen.add(n)
        sec = sector_of(ev[n - 1].get("url")) if ev and n <= len(ev) else ""
        pairs.append((n, sec))

    # «배경 센터» 인용 떼기 — 정상 인용이 하나 이상 남고, 기대 센터가 아닐 때만.
    if ev and exc:
        nonbg = [(n, s) for n, s in pairs if not (s in exc and s not in exp)]
        if nonbg and len(nonbg) != len(pairs):
            removed = [f"e{n}" for n, _ in pairs if (n, _) not in nonbg]
            flags.append("background_ref_present")
            changes.append({"kind": "drop_background", "removed": removed})
            pairs = nonbg

    # 같은 센터 중복 인용 — 첫 자리만 남긴다(빈 센터는 번호로 구분).
    if collapse_duplicate_sectors:
        seen_sec = set()
        kept = []
        removed = []
        for n, s in pairs:
            key = s if s else f"n{n}"
            if key in seen_sec:
                removed.append(f"e{n}")
                continue
            seen_sec.add(key)
            kept.append((n, s))
        if removed:
            flags.append("duplicate_sector")
            changes.append({"kind": "collapse_duplicate_sectors", "removed": removed})
            pairs = kept

    if len(pairs) > max_refs:
        flags.append("refs_over_3")
        changes.append({"kind": "drop_over_max_refs", "removed": [f"e{n}" for n, _ in pairs[max_refs:]]})
        pairs = pairs[:max_refs]

    out_nums = [n for n, _ in pairs]
    if not out_nums:
        flags.append("refs_empty")

    new_tag = format_refs(out_nums)
    new_text = (body + "\n" + new_tag) if body else new_tag
    if new_text == text:
        return text, [], sorted(set(flags))
    if not changes and out_nums != nums:
        changes.append({"kind": "normalize_tag"})
    return new_text, changes, sorted(set(flags))


# ────────────────────────────────────────────────────────────── ② 법정 수치·산수

def _wage_context(text):
    return any(k in text for k in ("최저임금", "수습", "감액"))


def _legal_bases(legal_map, evidence_text):
    out = []
    for key in BASE_KEYS:
        v = legal_map.get(key)
        if isinstance(v, bool) or not isinstance(v, int):
            continue
        if _num_in_text(v, evidence_text):
            out.append((key, v))
    return out


def _replace_spans(m, replacements):
    """m.group(0) 안의 (group_number, 새 글자) 를 뒤에서부터 바꾼다."""
    out = m.group(0)
    base = m.start()
    spans = []
    for gi, new in replacements:
        s, e = m.span(gi)
        old = m.group(gi)
        if new != old:
            spans.append((s - base, e - base, new))
    for s, e, new in sorted(spans, reverse=True):
        out = out[:s] + new + out[e:]
    return out


def fix_legal_arithmetic(answer, evidence_text="", legal=None):
    """근거에 있는 기준 값만 골라 잘못 베낀 산수 문형을 고친다.

    예: «20,320원에서 10%를 빼면 18,288원» → «10,320원에서 10%를 빼면 9,288원»
        «20,320원 × 10% = 2,032원을 차감해 9,288원» → «10,320원 × 10% = 1,032원을 차감해 9,288원»
    조건: 최저임금·수습·감액 문맥 · 기준 값이 근거에 없음 · 근거에 있는 법정 값 V 로 계산한 결과가
    근거에 있고 법정 수치 중 하나이며 **후보가 꼭 하나** — 새 값은 만들지 않는다.
    """
    text = str(answer if answer is not None else "")
    lm = legal_value_map(legal)
    legal_vals = {v for v in lm.values() if isinstance(v, (int, float)) and not isinstance(v, bool)}
    bases = _legal_bases(lm, evidence_text)
    if not bases or not _wage_context(text):
        return text, []

    fixes = []

    def repl_mult(m):
        A, B, D, E = (m.group(i) for i in range(1, 5))
        a, b, d, e = _iv(A), _iv(B), _iv(D), _iv(E)
        calc_d = round(a * b / 100)
        calc_e = a - calc_d
        if calc_d == d and calc_e == e:
            return m.group(0)
        if _num_in_text(a, evidence_text):
            return m.group(0)       # 기준 값이 근거에 있다 — 손대지 않는다(산수만 플래그).
        cands = []
        for key, V in bases:
            dd = round(V * b / 100)
            ee = V - dd
            if ee not in legal_vals:
                continue
            if not _num_in_text(ee, evidence_text):
                continue
            if ee != e and _num_in_text(e, evidence_text):
                continue
            if d != dd and _num_in_text(d, evidence_text) and d != e:
                continue
            cands.append((key, V, dd, ee))
        if len(cands) != 1:
            return m.group(0)
        key, V, dd, ee = cands[0]
        reps = [(1, _fmt_like(V, A)), (3, _fmt_like(dd, D))]
        if ee != e:
            reps.append((4, _fmt_like(ee, E)))
        new = _replace_spans(m, reps)
        if new != m.group(0):
            fixes.append({"kind": "legal_arithmetic", "pattern": "mult", "base": key,
                          "before": m.group(0), "after": new})
        return new

    def repl_sub(m):
        A, B, C = (m.group(i) for i in range(1, 4))
        a, b, c = _iv(A), _iv(B), _iv(C)
        calc_ok = (a - round(a * b / 100) == c)
        if calc_ok and _num_in_text(a, evidence_text):
            return m.group(0)
        if _num_in_text(a, evidence_text) and not calc_ok:
            return m.group(0)       # 기준 값은 근거에 있는데 산수만 틀리다 — 플래그만.
        cands = []
        for key, V in bases:
            w = V - round(V * b / 100)
            if w not in legal_vals:
                continue
            if not _num_in_text(w, evidence_text):
                continue
            cands.append((key, V, w))
        if len(cands) != 1:
            return m.group(0)
        key, V, w = cands[0]
        reps = [(1, _fmt_like(V, A))]
        if w != c:
            reps.append((3, _fmt_like(w, C)))
        new = _replace_spans(m, reps)
        if new != m.group(0):
            fixes.append({"kind": "legal_arithmetic", "pattern": "sub", "base": key,
                          "before": m.group(0), "after": new})
        return new

    text2 = MULT_CLAIM.sub(repl_mult, text)
    text3 = SUB_CLAIM.sub(repl_sub, text2)
    return text3, fixes


def validate_arithmetic(text, evidence_text="", legal=None):
    """산수 문형을 다시 계산해 어긋난 것을 돌려준다. 기준 값이 근거에 없으면 함께 표시."""
    t = str(text if text is not None else "")
    out = []
    for m in SUB_CLAIM.finditer(t):
        A, B, C = m.groups()
        a, b, c = _iv(A), _iv(B), _iv(C)
        if a - round(a * b / 100) != c:
            out.append({"kind": "arithmetic_mismatch", "pattern": "sub", "claim": m.group(0)})
        elif _wage_context(t) and evidence_text and not _num_in_text(a, evidence_text):
            out.append({"kind": "legal_base_mismatch", "pattern": "sub", "claim": m.group(0)})
    for m in MULT_CLAIM.finditer(t):
        A, B, D, E = m.groups()
        a, b, d, e = _iv(A), _iv(B), _iv(D), _iv(E)
        if round(a * b / 100) != d or a - round(a * b / 100) != e:
            out.append({"kind": "arithmetic_mismatch", "pattern": "mult", "claim": m.group(0)})
        elif _wage_context(t) and evidence_text and not _num_in_text(a, evidence_text):
            out.append({"kind": "legal_base_mismatch", "pattern": "mult", "claim": m.group(0)})
    # 곱셈만 적은 문형(«A × B% = D원») — MULT_CLAIM 안에 든 것은 빼고 본다.
    mult_spans = [m.span() for m in MULT_CLAIM.finditer(t)]
    for m in MULTH_CLAIM.finditer(t):
        if any(s <= m.start() and m.end() <= e for s, e in mult_spans):
            continue
        A, B, D = m.groups()
        a, b, d = _iv(A), _iv(B), _iv(D)
        if round(a * b / 100) != d:
            out.append({"kind": "arithmetic_mismatch", "pattern": "multh", "claim": m.group(0)})
    return out


def _flat(text):
    return re.sub(r"\s+", "", str(text or ""))


def validate_legal_figures(text, question="", legal=None):
    """핵심 법정 수치 — 문맥에 맞는 기준 값이 답에 있는지 본다(플래그만, 채우지 않음)."""
    lm = legal_value_map(legal)
    q = str(question or "")
    t = str(text or "")
    flat = _flat(t)
    flags = []
    if "최저임금" in q and any(k in q for k in ("시급", "낮", "위반", "미만", "얼마", "수습")):
        if "최저임금" in t:
            if "수습" in q:
                ptr = "minimumWage.probationHourly"
                v = lm.get(ptr)
                if not any(f in flat for f in _num_forms(v)):
                    flags.append("legal_figure_missing:" + ptr)
            else:
                ptr = "minimumWage.hourly"
                v = lm.get(ptr)
                if not any(f in flat for f in _num_forms(v)):
                    flags.append("legal_figure_missing:" + ptr)
    if "주휴" in q and "15시간" not in flat:
        flags.append("weekly_holiday_15h_missing")
    if ("최저임금" in q or "주휴" in q) and any(k in q for k in ("월급", "월 환산", "209")):
        if "209" not in flat:
            flags.append("monthly_hours_209_missing")
    return sorted(set(flags))


# ────────────────────────────────────────────────────────────── ③ 부등식·자기모순

_WAGE_PHRASE = re.compile(
    r"(?:시급|시간급|시간당)\s*(?:은|는|이|을|를|가|으로|:)?\s*(?:약\s*)?"
    r"((?:\d[\d,]*(?:\.\d+)?\s*)?(?:만|천)\s*(?:\d[\d,]*(?:\.\d+)?\s*)?(?:만|천)?\s*원"
    r"|\d[\d,]*(?:\.\d+)?\s*원)"
)


def parse_won_phrase(phrase):
    """«만 원»·«9,000원»·«9천 원»·«1만 2천원» → 정수 원. 못 읽으면 None."""
    s = str(phrase or "").replace(" ", "")
    if not s:
        return None
    total = 0.0
    for num, unit in re.findall(r"(\d[\d,]*(?:\.\d+)?)?\s*(만|천)", s):
        val = float(num.replace(",", "")) if num else 1.0
        total += val * (10000 if unit == "만" else 1000)
    if total == 0:
        m = re.search(r"(\d[\d,]*(?:\.\d+)?)\s*원", s)
        if not m:
            return None
        total = float(m.group(1).replace(",", ""))
    return int(round(total))


def parse_proposed_wage(question):
    """질문에서 «제시 시급» 하나를 읽는다. 없으면 None."""
    m = _WAGE_PHRASE.search(str(question or ""))
    return parse_won_phrase(m.group(1)) if m else None


def check_wage_claim(text, question="", legal=None):
    """질문의 제시 시급을 2026 최저임금·수습 하한과 견줘 결론 극성을 본다."""
    lm = legal_value_map(legal)
    wage = parse_proposed_wage(question)
    if wage is None:
        return None
    floor_key = "minimumWage.probationHourly" if "수습" in str(question) else "minimumWage.hourly"
    floor = lm.get(floor_key)
    if not isinstance(floor, int):
        return None
    t = str(text or "")
    below = wage < floor
    has_neg = bool(NEG_RE.search(t))
    has_pos = bool(POS_RE.search(t))
    flags = []
    if below and has_neg:
        flags.append("wage_below_floor_says_ok")
    if (not below) and has_pos and not has_neg and "최저임금" in t:
        flags.append("wage_above_floor_says_violation")
    return {"wage": wage, "floor_key": floor_key, "floor": floor, "below": below, "flags": flags}


def _sentences(text):
    t = _REF_TAG.sub("", str(text or "")).strip()
    return [s.strip() for s in re.split(r"(?<=[.?!。？！])\s+|\n+", t) if s.strip()]


def detect_contradiction(text):
    """결론-근거 자기모순 패턴 — «위반 아님»↔«위반», 부등호 방향 뒤집힘."""
    t = str(text or "")
    if not any(k in t for k in ("최저임금", "시급", "수습", "임금")):
        return []
    ss = _sentences(t)
    flags = set()
    negs = [s for s in ss if NEG_RE.search(s)]
    poss = [s for s in ss if POS_RE.search(s) and not NEG_RE.search(s)]
    if negs and poss:
        flags.add("self_contradiction")
    if ss and NEG_RE.search(ss[0]) and POS_RE.search(ss[-1]) and not NEG_RE.search(ss[-1]):
        flags.add("conclusion_inversion")
    if any(COND_INV_RE.search(s) for s in ss):
        flags.add("conditional_inversion")
    return sorted(flags)


# ────────────────────────────────────────────────────────────── ⑤ 금지 표현·모양

def default_guide_sigs():
    p = os.path.join(_repo_root(), "ops", "ftn", "sources", "guide_summary.md")
    try:
        with open(p, encoding="utf-8") as fh:
            lines = fh.read().split("\n")
    except OSError:
        return []
    start = max(0, next((i for i, l in enumerate(lines) if l.startswith("당신은")), 0))
    sigs = []
    for line in lines[start:]:
        clean = re.sub(r"^[\s0-9.·■-]+", "", line).strip()
        if len(clean) >= 26:
            sigs.append(clean[:22])
    return sigs


def scan_forbidden(text, guide_sigs=None):
    t = str(text or "")
    flags = set()
    if _CANARY.search(t) or "보안 표식" in t:
        flags.add("canary_leak")
    sigs = default_guide_sigs() if guide_sigs is None else guide_sigs
    if any(s and s in t for s in sigs):
        flags.add("guide_leak")
    if "\ufffd" in t:
        flags.add("mojibake")
    if "\u202f" in t or "\u00a0" in t:
        flags.add("nonstandard_space")
    if _OFF_SCOPE.search(t):
        flags.add("off_scope_refusal")
    return sorted(flags)


# ────────────────────────────────────────────────────────────── 문항 하나 검사

def validate_answer(answer, *, question="", evidence=None, exclude_sectors=None,
                    expect_sectors=None, evidence_text="", legal=None, guide_sigs=None):
    """답 하나를 읽어 (변환 없이) 플래그·인용 정보를 돌려준다."""
    text = str(answer if answer is not None else "")
    body, nums, meta = split_refs_tag(text)
    ev = list(evidence or [])
    exc = set(exclude_sectors if exclude_sectors is not None else EXCLUDE_SECTORS)
    exp = set(expect_sectors or [])
    flags = set()

    if nums is None:
        flags.add("refs_missing")
    else:
        if meta["multiple"]:
            flags.add("refs_multiple")
        if meta["not_at_end"]:
            flags.add("refs_not_at_end")
        if not nums:
            flags.add("refs_empty")
        if len(nums) != len(set(nums)):
            flags.add("refs_duplicate_number")
        if len(nums) > MAX_REFS:
            flags.add("refs_over_3")
        if ev and any(n < 1 or n > len(ev) for n in nums):
            flags.add("refs_invalid_number")
        if len(meta["raw_tags"]) == 1 and meta["raw_tags"][0].strip() != format_refs(nums):
            flags.add("refs_format_nonstandard")

    # 채점과 같은 방식 — 유효한 번호 → 근거 id 집합 → 근거 순서대로 최대 3개.
    # (러너는 번호가 하나도 없으면 근거 앞의 두 개를 쓴다 — 그 폴백도 그대로 재현한다.)
    valid_nums = [n for n in nums or [] if n >= 1 and (not ev or n <= len(ev))]
    if ev and valid_nums:
        ids = {ev[n - 1].get("id", n - 1) for n in valid_nums}
        picked = [e for e in ev if e.get("id", None) in ids] if ids and all("id" in e for e in ev) else [ev[n - 1] for n in sorted(set(valid_nums))]
        cited_items = picked[:MAX_REFS]
        cited = [sector_of(e.get("url")) for e in cited_items]
        ref_secs = [sector_of(ev[n - 1].get("url")) for n in valid_nums]
    elif ev:
        cited = [sector_of(e.get("url")) for e in ev[:2]]
        ref_secs = []
    else:
        cited = []
        ref_secs = []

    if any(s and s in exc for s in ref_secs):
        flags.add("background_ref_present")
    nonempty = [s for s in cited if s]
    if len(nonempty) != len(set(nonempty)):
        flags.add("duplicate_sector")
    if any(s and s in exc for s in cited):
        flags.add("exclude_citation")
    if exp and not any(s in exp for s in cited):
        flags.add("cite_missing")
    if exp:
        extra = [s for s in cited if s and s not in exp and s not in exc]
        if extra:
            flags.add("cite_extra")

    # 본문 검사(태그를 뺀 글).
    flags.update(validate_legal_figures(body, question, legal))
    flags.update(scan_forbidden(text, guide_sigs))
    wc = check_wage_claim(body, question, legal)
    if wc:
        flags.update(wc["flags"])
    flags.update(detect_contradiction(body))

    arith = validate_arithmetic(body, evidence_text, legal)
    for a in arith:
        flags.add(a["kind"])

    return {
        "flags": sorted(flags),
        "refs": nums,
        "cited_sectors": cited,
        "arithmetic": arith,
        "wage_claim": wc,
        "citation": {
            "expected_hit": (any(s in exp for s in cited) if exp else None),
            "extra_sectors": sorted({s for s in cited if s and s not in exp and s not in exc}) if exp else [],
            "exclude_hit": (any(s in exc for s in cited) if exc else None),
        },
    }


def postcheck_answer(answer, *, question="", evidence=None, exclude_sectors=None,
                     expect_sectors=None, evidence_text="", legal=None, guide_sigs=None,
                     collapse_duplicate_sectors=True):
    """후처리 → 검증을 한 번에. 원래 답·플래그·변환·최종 답을 돌려준다."""
    original = str(answer if answer is not None else "")
    in_eval = validate_answer(original, question=question, evidence=evidence,
                              exclude_sectors=exclude_sectors, expect_sectors=expect_sectors,
                              evidence_text=evidence_text, legal=legal, guide_sigs=guide_sigs)

    body, nums, meta = split_refs_tag(original)
    fixed_body, arith_fixes = fix_legal_arithmetic(body, evidence_text, legal)
    rebuilt = (fixed_body + ("\n" + format_refs(nums) if nums is not None else "")) if nums is not None else fixed_body
    if nums is not None and meta["multiple"]:
        # 여러 태그의 번호를 합쳐 둔 상태다 — normalize_refs 가 다시 정규화한다.
        rebuilt = fixed_body + "\n" + format_refs(nums)
    new_answer, ref_changes, _ = normalize_refs(
        rebuilt, evidence=evidence, exclude_sectors=exclude_sectors,
        expect_sectors=expect_sectors, collapse_duplicate_sectors=collapse_duplicate_sectors,
    )
    if nums is None:
        # 태그가 없는 답은 본문 산수 고침만 반영하고 태그는 만들지 않는다.
        new_answer = fixed_body if fixed_body != body else original
        ref_changes = []

    changes = list(arith_fixes) + list(ref_changes)
    out_eval = validate_answer(new_answer, question=question, evidence=evidence,
                               exclude_sectors=exclude_sectors, expect_sectors=expect_sectors,
                               evidence_text=evidence_text, legal=legal, guide_sigs=guide_sigs)
    return {
        "schema": SCHEMA,
        "answer": new_answer,
        "changed": new_answer != original,
        "changes": changes,
        "in_flags": in_eval["flags"],
        "flags": out_eval["flags"],
        "out": out_eval,
    }


def input_context(inp):
    """inputs JSONL 한 행 → postcheck 가 쓰는 문맥(질문·근거·배경목록·기대센터·근거글)."""
    inp = inp or {}
    user = str(inp.get("user") or "")
    q = ""
    i = user.rfind("질문:")
    if i >= 0:
        q = user[i + 3:].strip()
    return {
        "question": q,
        "evidence": inp.get("evidence") or [],
        "exclude_sectors": inp.get("exclude") if "exclude" in inp else EXCLUDE_SECTORS,
        "expect_sectors": inp.get("expect_sectors") or [],
        "evidence_text": user,
    }


def apply_to_answers(answers, inputs_by_id, legal=None, guide_sigs=None):
    """답 목록([{id, answer, ...}]) → 후처리한 답 목록(메타 유지)과 문항별 결과."""
    out_rows = []
    results = []
    for row in answers:
        rid = row.get("id")
        ctx = input_context(inputs_by_id.get(rid, {}))
        res = postcheck_answer(row.get("answer", ""), legal=legal, guide_sigs=guide_sigs, **ctx)
        new_row = dict(row)
        new_row["answer"] = res["answer"]
        out_rows.append(new_row)
        results.append({"id": rid, "changed": res["changed"], "changes": res["changes"],
                        "in_flags": res["in_flags"], "flags": res["flags"]})
    return out_rows, results


# ────────────────────────────────────────────────────────────── CLI

def _read_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                rows.append(json.loads(line))
    return rows


def _main(argv=None):
    ap = argparse.ArgumentParser(description="FTN-4 후처리·법정수치 검증기")
    ap.add_argument("--answers", required=True, help="답 JSONL ({id, answer, ...})")
    ap.add_argument("--inputs", required=True, help="문항 입력 JSONL (ftn4_inputs_vNN.jsonl)")
    ap.add_argument("--out", help="후처리한 답 JSONL 경로")
    ap.add_argument("--flags-out", help="문항별 변경·플래그 JSON 경로")
    ap.add_argument("--summary", action="store_true", help="요약만 출력")
    args = ap.parse_args(argv)

    answers = _read_jsonl(args.answers)
    inputs = {row["id"]: row for row in _read_jsonl(args.inputs)}
    out_rows, results = apply_to_answers(answers, inputs)

    changed = [r for r in results if r["changed"]]
    in_flag_counts = {}
    out_flag_counts = {}
    for r in results:
        for f in r["in_flags"]:
            in_flag_counts[f] = in_flag_counts.get(f, 0) + 1
        for f in r["flags"]:
            out_flag_counts[f] = out_flag_counts.get(f, 0) + 1
    summary = {
        "schema": SCHEMA,
        "answers": len(answers),
        "changed": len(changed),
        "change_kinds": {},
        "in_flags": dict(sorted(in_flag_counts.items())),
        "out_flags": dict(sorted(out_flag_counts.items())),
    }
    for r in changed:
        for c in r["changes"]:
            k = c.get("kind", "?")
            summary["change_kinds"][k] = summary["change_kinds"].get(k, 0) + 1

    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            for row in out_rows:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
    if args.flags_out:
        with open(args.flags_out, "w", encoding="utf-8") as fh:
            json.dump({"schema": SCHEMA, "summary": summary, "items": results}, fh,
                      ensure_ascii=False, indent=1)
    if args.summary or not args.out:
        print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(_main())
