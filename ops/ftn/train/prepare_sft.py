#!/usr/bin/env python3
"""FTN-3 학습 입력 만들기 — FTN-1 문답(질문+근거+모범 답)을 ChatML `messages` 로 바꾼다.

    python3 ops/ftn/train/prepare_sft.py --dry-run                 # 지금 무엇이 몇 건인지(파일 안 씀)
    python3 ops/ftn/train/prepare_sft.py --dry-run --allow-draft   # 미리보기(draft)까지 세어 보기
    python3 ops/ftn/train/prepare_sft.py --from mlc/qa --out ops/ftn/train/data
    python3 ops/ftn/train/prepare_sft.py --check                   # 커밋된 산출물이 지금과 같은지(CI)

지키는 선(노션 FTN-3 · FTN-1):
  · 태화님 눈검수 전에는 학습 입력을 만들지 않는다 — `status` 가 `train`/`valid` 인 것만 받는다.
    (미리보기로 연습할 때만 `--allow-draft`. 그래도 산출물에는 «draft» 표시가 남는다.)
  · 시험 문항은 넣지 않는다 — `ops/ftn/overlap_check.py` 의 2-gram 규칙 그대로 exact·near 를 실패로 본다.
  · 개인정보 모양(전화·메일·주민번호) 0건. 하나라도 있으면 멈춘다.
  · 지침(system)은 언제나 `ops/ftn/sources/guide_summary.md` 한 벌이다 — 레코드마다 다르면 맞춘다.
  · 모양은 `sft_format.py` 한 곳에서만 만든다(학습 = 서빙).
"""
import argparse
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "ops", "ftn"))

import citation  # noqa: E402
import arithcheck  # noqa: E402
import distractors  # noqa: E402
import sft_format  # noqa: E402
import textnorm  # noqa: E402

SCHEMA = "witw-ftn-sft/1.0.0"
DEFAULT_IN = [os.path.join(ROOT, "mlc", "qa"), os.path.join(ROOT, "mlc", "qa", "preview")]
MIN_ANSWER = 40
MAX_CHARS_DEFAULT = 4600          # 지침+근거+질문 글자 상한(넘으면 자르지 않고 뺀다 — 질문이 잘리면 학습이 망가진다)
                                  # v24 — 지침 2,239자 · 4,400자(최대 FTN1-CS-0062 4,288자).
                                  # v25 — 지침이 2,494자로 늘어 같은 문장이 4,543자 — 4,600 으로 올려 490건을 그대로 둔다.
                                  #        (그 1건은 학습 3,072토큰 상한에서 노트북이 빼는 자리 — v24 와 같다)
INJECT_PROMPT_LIMIT = 3720       # 잡음을 넣기 **전** 프롬프트(지침+근거+질문)가 이 글자 수를 넘는 레코드에는 잡음을 안 넣는다
                                  # v27 — v23 이 99,999 로 사실상 꺼 두었는데, 그래서 가장 긴 다섯 건이 잡음을 맞아
                                  #        3,072 토큰을 넘겼고(3,079~3,204) 그 다섯이 train 에서 빠져 84스텝(28스텝/에폭)이
                                  #        깨졌다. 긴 문답만 잡음을 건너뛰게 해 길이와 스텝을 같이 지킨다.
CALC_CLOSURE = re.compile(r"찾지 못했|명시된 내용이 없|명시되어 있지 않|적혀 있지 않|제시되지 않")
                                  # v27 — 계산형 답이 «그 값은 자료에 없다» 로 닫는 자리. 아래 `calc_closure()` 참고.
CALC_CLOSURE_IDS = ("FTN1-CS-0081", "FTN1-CS-0372", "FTN1-CS-0373", "FTN1-CS-0376")
                                  # v27 — 490건 calc 62건을 전수로 읽어 고른 네 건. `0047` 은 «찾지 못했» 으로 시작하지만
                                  #        „다만 최저임금 기준(10,320원)으로는…” 으로 **기준 값을 써서 답하는** 답이라 남겼다
                                  #        (FW-001 모양 — 기준 값을 안 쓰는 자리 — 를 가르치는 좋은 표본이다).
                                  #        `0104`·`0107`·`0108`·`0089` 는 «계산기 화면에서 직접» 도구 안내가 첫 자리라 남겼다.
                                  #        네 건인 이유는 길이·스텝 산수다 — 5건을 빼면 train 433 이 되고, 그 상태에서
                                  #        3,072 토큰을 넘는 유일한 문답(`FTN1-CS-0368` · 3,204토큰 · 잡음·앞 화면 없음)이
                                  #        빠져 432 → 27스텝/에폭 → 81스텝이 된다(FTN4 §26-2 ②).
PII = re.compile(r"01[016789][-\s]?\d{3,4}[-\s]?\d{4}|\d{6}[-\s]?[1-4]\d{6}|[\w.+-]+@[\w-]+\.[\w.]+")
# FTN-4 v28 — «정답 센터가 근거에 없을 때 인용 비우기» 표본(FTN4 §28-1 ①).
#   v27 의 마지막 «빼야 할 자료» 위반 1문 `INT-CR-003` 은 서빙 근거에 **상담(`talk`) 조각이 하나도 없고**
#   `triage`·`translator`(이웃 도구)와 `dacum`·`theory`(배경)만 있는 자리인데, 모델은 `triage`+`theory` 를
#   인용했습니다. 학습 490건 가운데 **기대 센터가 근거에 없는 문답은 거절 120건뿐**(그것도 근거 0)이라
#   «답할 센터가 없으면 다른 섹터로 채우지 않고 인용을 비운다»(v24 지침 문구)를 배울 표본이 0건이었습니다.
#   그래서 잡음을 넣은 상담 문답 일부에서 **기대 센터 조각만 빼고** `refs` 를 비워 그 모양을 만듭니다.
#   답·질문 글자는 한 자도 고치지 않고(뺄 조각 이름을 답이 부르는 문답은 건너뜁니다), 배경·이웃 도구 조각은
#   그대로 남겨 «다른 근거가 있다고 해서 인용하지는 않는다» 를 함께 가르칩니다.
ABSENT_SALT = "ftn4-v28-absent"
ABSENT_RATE = 0.50               # 모양이 잡힌 상담 문답 가운데 절반 — 77건 전부를 비우면 «상담이면 인용 없음»을 배운다
ABSENT_QTYPES = ("counsel",)
# FTN-4 v29 — ①(«정답 센터가 없으면 인용 비우기»)은 **기본 끔**이다. v28 은 이 축과 ②(제도 기대 센터
#   채우기)를 같은 판에서 켜, «빼야 할 자료» 위반이 1 → 3문으로 늘어난 까닭을 가를 수 없었습니다
#   (`INT-CR-003` 은 그대로였고 새 위반은 `INT-YTH-016`·`INT-SL-010` — 둘 다 ②가 배경 센터를 붙인 자리,
#   FTN4 §29-4 ①·⑦). v29 는 **②③은 두고 ①만 꺼서** 배경 인용이 어느 레버에서 왔는지 가릅니다.
#   되살릴 때는 `--absent-centers`(= `absent_centers=True`) — v28 과 같은 13건이 재현됩니다.
ABSENT_DEFAULT = False
# FTN-4 v29 — «법정 수치 사본 + 감액 산수» 두 안전판(§30-1 ④).
#   ④-1 `arithcheck.verify()` — 「A × B% = C」·「A 에서 B% 를 빼면 C」·「A 원 × B 시간 = C 원」 산수를
#        정확히 다시 계산해 **틀린 답을 학습에서 뺍니다**(v27 답의 «1,958,400원(9,288원 × 209시간)» 모양을
#        학습이 가르치지 않게). 490건 전수 검사에서 **11개 산수 모두 맞았고 틀린 답 0건**이라 이 판에서
#        빼지는 답은 없습니다 — 앞으로 들어올 답을 막는 안전판입니다.
#   ④-2 `arithcheck.drill_ok()` — 법정 수치가 **첫 문장**과 **근거**에 같은 글자로 있는 계산 문답을 한 번 더
#        싣어 비중을 2배로(새 답·새 글자 0). `DRILL_MAX` 15 는 train 433 + 15 = 448 = 28묶음 × 16 로
#        **84스텝을 그대로 지키는** 상한입니다.
ARITH_GATE = True
DRILLS = True
DRILL_SALT = "ftn4-v29-drill"
KEEP_STATUS = {"train", "valid"}
# FTN-4 v26 — «앞 화면»(따라오는 질문) 표본. 평가 248문 중 20문이 followup 이고 프롬프트에
# `[앞 화면] …` 줄이 들어 있는데(CTX-011 등), 학습 490건에는 그 줄이 **한 건도** 없었다. 그래서
# «앞 화면은 다른 보험 이야기, 질문은 고용보험» 자리가 학습에 없었고 — CTX-011 이 앞 화면의 국민연금
# 4.75% 를 그대로 옮겨 적었다(§23-4). 같은 센터의 다른 문답 질문을 앞 화면으로 달아, 답은 «지금 질문»
# 의 근거로 서게 한다. 문장은 기존 문답의 질문 그대로이고, 답·근거·인용은 건드리지 않는다.
PAGE_SALT = "ftn4-v26-page"
PAGE_RATE = 0.15                 # 앞 화면을 다는 비율(요율 문답 11건은 따로 항상 단다)
PAGE_MAX_CHARS = 90
PAGE_PROMPT_CHARS = 3970         # 앞 화면을 달아 이 글자 수를 넘으면 뺀다(≈ 3,000토큰 — 3,072 안쪽)
INSURANCE = ("국민연금", "건강보험", "고용보험", "장기요양")


def load_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line_no, line in enumerate(fh, 1):
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise SystemExit(f"{path}:{line_no} JSON 오류 — {exc}")
    return rows


def write_jsonl(path, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")


def find_split(base):
    """`<base>/train.jsonl`·`<base>/valid.jsonl` 짝이 있는 곳을 찾는다(미리보기 폴백 포함)."""
    for root in base:
        train, valid = os.path.join(root, "train.jsonl"), os.path.join(root, "valid.jsonl")
        if os.path.exists(train) and os.path.exists(valid):
            return root
    return ""


def leak_pool():
    """시험 문항 2-gram 풀 — `ops/ftn/overlap_check.py` 를 그대로 쓴다(규칙 한 벌)."""
    try:
        import overlap_check
        return overlap_check.load_test_pool(), overlap_check.check_line
    except Exception:
        return None, None


def _page_candidates(record, peers):
    """앞 화면에 달 «같은 센터·다른 문답» 질문 후보 — 요율 문답이면 «다른 보험» 질문만."""
    ident = record.get("id", "?")
    question = (record.get("q") or "").strip()
    mine = [name for name in INSURANCE if name in question]
    want = {str(s) for s in (record.get("expect_sectors") or [])}
    out = []
    for peer in peers:
        if peer["id"] == ident or not peer["q"] or len(peer["q"]) > PAGE_MAX_CHARS:
            continue
        if mine:
            theirs = [name for name in INSURANCE if name in peer["q"]]
            if not theirs or any(name in mine for name in theirs):
                continue
        elif not (want & peer["want"]):
            continue
        out.append(peer)
    out.sort(key=lambda peer: peer["id"])
    return out


def page_for(record, peers):
    """이 레코드에 달 앞 화면 질문 — 요율 문답은 항상, 나머지는 `PAGE_RATE` 비율로."""
    question = (record.get("q") or "").strip()
    rate_question = any(name in question for name in INSURANCE) and "%" in (record.get("answer") or "")
    if not rate_question:
        digest = hashlib.sha256((str(record.get("id", "?")) + "|" + PAGE_SALT).encode("utf-8")).hexdigest()
        if int(digest[:8], 16) % 1000 >= int(round(PAGE_RATE * 1000)):
            return ""
    candidates = _page_candidates(record, peers)
    if not candidates:
        return ""
    digest = hashlib.sha256((str(record.get("id", "?")) + "|pick|" + PAGE_SALT).encode("utf-8")).hexdigest()
    return candidates[int(digest[:8], 16) % len(candidates)]["q"]


def attach_page(record, page):
    """기록의 `input` 에 `<current_page>` 한 줄을 붙인 사본 — 근거·질문·답은 그대로."""
    if not page:
        return record
    shaped = dict(record)
    shaped["input"] = f"<current_page>{page}</current_page>\n" + (record.get("input") or "")
    return shaped


def detach_page(record):
    """`attach_page` 를 되돌린 사본 — 앞 화면을 달면 너무 길어지는 문답에 쓴다(§24-3)."""
    text = record.get("input") or ""
    match = re.match(r"\s*<current_page>.*?</current_page>\s*\n*", text, re.S)
    if not match:
        return record
    shaped = dict(record)
    shaped["input"] = text[match.end():]
    return shaped


def calc_closure(record):
    """계산형(calc) 문답 가운데 답이 «자료에 그 값이 없다» 로 닫는 것 — v27 제외 대상(§26-2 ②).

    v26 법정 수치 93.8 의 두 문항이 이 모양에서 나왔다 — `NUM-010` 은 계산형을 «자료실 자료에서는
    확인되지 않았어요» 로 닫아 버렸고, `FW-001` 은 «시급 만 원» 이라만 해 기준 값 `10,320` 을 안 썼다.
    학습 490건의 calc 62건 중 네 건(`FTN1-CS-0081`·`0372`·`0373`·`0376`)이 «자료실/제공된
    자료에 그 값이 없다» 고 단정한다. 그중 `0372`·`0373`·`0376` 은 **최저임금 값이 자료에 없다**고
    적어 두었는데 이는 사실과 다르고(자료실에 `10,320` 이 있다), `FW-001` 이 «그 값을 쓰지 않고
    자료 없음으로 가는» 모양을 그대로 가르친다. 그래서 이 네 건을 학습에서 뺀다.
    """
    if record.get("qtype") != "calc" or record.get("id") not in CALC_CLOSURE_IDS:
        return False
    answer = record.get("answer") or ""
    if "자료" not in answer:          # «자료실/제공된 자료» 를 근거로 «없다» 고 말하는 답만
        return False
    return bool(CALC_CLOSURE.search(answer))


def center_absent(record, rate=ABSENT_RATE, salt=ABSENT_SALT):
    """기대 센터 조각을 근거에서 빼고 `refs` 를 비운 사본 — v28 표본(FTN4 §28-1 ①).

    상담(`counsel`) 문답에만 쓴다. `distractors.inject()` **뒤**에 부르는 것을 전제하므로, 남는 것은
    배경(plus 잡음)과 이웃 도구 조각이다 — 서빙 `INT-CR-003`(상담 조각 0 · `triage`·`translator`·
    `dacum`·`theory`)과 같은 모양이다.

    건너뛰는 자리
      · 상담이 아니거나 기대 센터(`expect_sectors`)가 없을 때
      · 빼고 나면 근거가 0 이 될 때(거절 문답을 만드는 셈이다)
      · 뺄 조각의 자료 이름을 답이 부르고 있을 때(근거와 답이 어긌나는 표본이 된다)
      · 해시로 고른 `rate` 밖일 때 — 상담 77건을 전부 비우면 «상담이면 인용 없음»을 배운다.

    돌려주는 값 — (사본, info). `info["removed"]` 는 뺀 조각 수 · `info["kept"]` 는 남은 조각 수 ·
    `info["reason"]` 은 건너뛴 까닭(넣었으면 비었다).
    """
    info = {"applied": False, "removed": 0, "kept": 0, "reason": ""}
    if record.get("qtype") not in ABSENT_QTYPES:
        info["reason"] = "상담 문답이 아니다"
        return record, info
    blocks = citation.evidence_blocks(record.get("input") or "")
    expect = {str(s) for s in (record.get("expect_sectors") or [])}
    if len(blocks) < 2 or not expect:
        info["reason"] = "근거·기대 센터가 없다"
        return record, info
    sectors = citation.expected_sectors(record, blocks)
    keep = [(n, body) for (n, body), s in zip(blocks, sectors) if s not in expect]
    drop = [(n, body) for (n, body), s in zip(blocks, sectors) if s in expect]
    if not keep:
        info["reason"] = "기대 센터가 아닌 조각이 없다"
        return record, info
    if not drop:
        info["reason"] = "기대 센터 조각이 근거에 없다"
        return record, info
    answer = record.get("answer") or ""
    if any(citation.title_name(body) and citation.title_name(body) in answer for _n, body in drop):
        info["reason"] = "답이 뺄 조각의 이름을 부른다"
        return record, info
    digest = hashlib.sha256((str(record.get("id", "?")) + "|" + salt).encode("utf-8")).hexdigest()
    if int(digest[:8], 16) % 1000 >= int(round(rate * 1000)):
        info["reason"] = "해시 자리 밖"
        return record, info

    shaped = dict(record)
    shaped["input"] = _renumber(record.get("input") or "", keep)
    shaped["refs"] = []               # 답할 센터가 없으니 인용을 비운다(지침 10번)
    listed = record.get("evidence")
    if isinstance(listed, list) and len(listed) == len(blocks):
        shaped["evidence"] = [entry for entry, s in zip(listed, sectors) if s not in expect]
    info.update({"applied": True, "removed": len(drop), "kept": len(keep),
                 "dropped_sectors": sorted({s for s in sectors if s in expect})})
    return shaped, info


def _renumber(text, kept):
    """근거 블록을 `kept`([(옛 번호, 본문)]) 만 남기고 e1… 로 다시 번호를 매긴 입력 — 본문 글자는 그대로."""
    first = citation.EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in citation.EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    rebuilt = "\n".join(f'<evidence id="e{new}">{body}</evidence>'
                        for new, (_old, body) in enumerate(kept, 1))
    return text[:first.start()] + rebuilt + text[span_end:]


def prepare(base=None, allow_draft=False, max_chars=MAX_CHARS_DEFAULT, limit=0, check_leak=True,
            shape_citations=True, inject_distractors=True, inject_tool=True, attach_pages=True,
            absent_centers=False, arith_gate=True, drills=True):
    """(조립된 레코드, 보고서) — 파일은 쓰지 않는다. 노트북·시험이 이 함수를 부른다.

    `shape_citations`(기본 켬) — `citation.apply()` 로 ① 근거 순서 섞기 ② 답이 부른 자료를
    인용으로 확정하기(FTN-4 v17 의 «e1 습관» 을 데이터에서 없애는 자리).

    `inject_distractors`(FTN-4 v21, 기본 켬) — 학습 근거에 «쓰지 않는 배경 조각»을 유형별
    비율로 섞는다(`distractors.inject`). v20 까지 근거 목록에는 배경 섹터가 정답일 때만
    들어 있어, 모델이 «모든 근거는 답에 쓸 자료»로 배운 것이 «빼야 할 자료 인용» 3문의 원인이었다.
    """
    base = base or DEFAULT_IN
    if isinstance(base, str):
        base = [base]
    root = find_split(base)
    if not root:
        raise SystemExit("train.jsonl·valid.jsonl 짝을 찾지 못했다 — " + ", ".join(base))

    guide = sft_format.guide_text()
    pool, check_line = (leak_pool() if check_leak else (None, None))
    out, dropped, seen_ids, seen_q = [], [], set(), set()
    shaped = {"permuted": 0, "mentioned": 0, "coverage": 0, "collapsed": 0, "unchanged": 0}
    distractor_infos = []
    norm_infos = []
    page_infos = []
    absent_infos = []
    arith = {"enabled": bool(arith_gate), "claims": 0, "ok": 0, "wrong": [], "missing_base": []}

    peers = []
    if attach_pages:
        for split in ("train", "valid"):
            for record in load_jsonl(os.path.join(root, f"{split}.jsonl")):
                if not allow_draft and record.get("status", "") not in KEEP_STATUS:
                    continue
                if not (record.get("answer") or "").strip() or record.get("style") == "거절":
                    continue
                peers.append({"id": record.get("id", "?"), "q": (record.get("q") or "").strip(),
                              "want": {str(s) for s in (record.get("expect_sectors") or [])}})

    for split in ("train", "valid"):
        path = os.path.join(root, f"{split}.jsonl")
        for record in load_jsonl(path):
            ident = record.get("id", "?")
            status = record.get("status", "")
            if not allow_draft and status not in KEEP_STATUS:
                dropped.append((ident, f"status={status or '없음'} — 눈검수 전"))
                continue
            check = record.get("check") or {}
            if check and check.get("ok") is False:
                dropped.append((ident, "AUP-5 검사 통과 못함"))
                continue
            if status == "needs-fix":
                dropped.append((ident, "검사기가 고칠 것을 남김"))
                continue
            if calc_closure(record):
                dropped.append((ident, "계산형 «자료 없음» 답 — v27 제외"))
                continue
            answer = (record.get("answer") or "").strip()
            norm_infos.append(textnorm.normalize(answer)[1])
            if len(answer) < MIN_ANSWER:
                dropped.append((ident, f"답이 {len(answer)}자 — 너무 짧다"))
                continue
            if PII.search(answer) or PII.search(record.get("q", "") or ""):
                dropped.append((ident, "개인정보 모양"))
                continue
            if arith_gate:
                # v29 — 산수를 다시 계산해 «틀린 답»은 싣지 않는다(§30-1 ④-1).
                check = arithcheck.verify(answer, (record.get("input") or "") + " " + (record.get("q") or ""))
                arith["claims"] += check["claims"]
                arith["ok"] += check["ok"]
                arith["wrong"].extend({"id": ident, **item} for item in check["wrong"])
                arith["missing_base"].extend({"id": ident, **item} for item in check["missing_base"])
                if check["wrong"]:
                    dropped.append((ident, "산수 틀린 답 — v29 제외"))
                    continue
            if ident in seen_ids:
                dropped.append((ident, "번호 중복"))
                continue
            question = (record.get("q") or "").strip()
            if question in seen_q:
                dropped.append((ident, "같은 질문 중복"))
                continue
            page = ""
            if attach_pages:
                page = page_for(record, peers)
                if page:
                    record = attach_page(record, page)
                    page_infos.append({"id": ident, "qtype": record.get("qtype", ""), "page": page})
            if inject_distractors:
                base_inputs = sft_format.to_serve_inputs(record)
                base_size = len(guide) + len(base_inputs["evidence"]) + len(base_inputs["question"]) + 20
                if base_size <= INJECT_PROMPT_LIMIT:
                    record, dinfo = distractors.inject(record, with_tool=inject_tool)
                    distractor_infos.append(dinfo)
            if absent_centers:
                # v28 — 잡음 주입 **뒤**에 기대 센터 조각만 뺀다(서밍 `INT-CR-003` 모양 — §28-1 ①).
                record, ainfo = center_absent(record)
                if ainfo.get("applied"):
                    absent_infos.append({"id": ident, "qtype": record.get("qtype", ""),
                                         "removed": ainfo["removed"], "kept": ainfo["kept"],
                                         "sectors": ainfo.get("dropped_sectors", [])})
            if shape_citations:
                record, info = citation.apply(record)
                shaped["permuted" if info["permuted"] else "unchanged"] += 1
                if info["mentioned"]:
                    shaped["mentioned"] += 1
                if info.get("coverage"):
                    shaped["coverage"] += 1
                if info.get("collapse"):
                    shaped["collapsed"] += len(info["collapse"])
            messages = sft_format.build_messages(record, guide=guide)
            inputs = sft_format.to_serve_inputs(record)
            if not inputs["question"]:
                dropped.append((ident, "질문을 풀지 못했다(input 모양 확인)"))
                continue
            size = len(messages[0]["content"]) + len(messages[1]["content"])
            # v26 — 앞 화면을 달아 3,072 토큰(≈3,900자)을 넘는 문답은 앞 화면만 뺐다 다시 조립한다.
            #   3,072 초과가 5건을 넘으면 train 438 → 433(28스텝/에폭)이 깨져 84스텝이 81스텝이 된다.
            if page and size > PAGE_PROMPT_CHARS:
                record = detach_page(record)
                page = ""
                page_infos.pop()
                messages = sft_format.build_messages(record, guide=guide)
                inputs = sft_format.to_serve_inputs(record)
                size = len(messages[0]["content"]) + len(messages[1]["content"])
            if size > max_chars:
                dropped.append((ident, f"지침+근거+질문 {size}자 — 상한 {max_chars}자"))
                continue
            if check_line and pool is not None:
                verdict, ratio = check_line(question, [], pool)
                if verdict in ("exact", "near"):
                    dropped.append((ident, f"시험 문항과 겹침({verdict} {ratio:.2f})"))
                    continue
            seen_ids.add(ident)
            seen_q.add(question)
            out.append({
                "id": ident,
                "split": split,
                "messages": messages,
                "meta": {
                    "style": record.get("style", ""),
                    "qtype": record.get("qtype", ""),
                    "source": record.get("source", ""),
                    "status": status or "draft",
                    "evidence": len(inputs["evidence"].split("\n")) if inputs["evidence"] else 0,
                    "refs": sft_format.refs_list(record.get("refs"), inputs["n_evidence"]),
                    "refs_line": sft_format.refs_line(record.get("refs"), inputs["n_evidence"]),
                    "answer_chars": len(answer),
                    "prompt_chars": size,
                },
            })
            if limit and len(out) >= limit:
                break
        if limit and len(out) >= limit:
            break

    # FTN-4 v29 — «법정 수치 사본» 표본의 몫만 2배로(§30-1 ④-2). 새 답·새 글자 0.
    #   법정 수치가 **첫 문장**과 **근거**에 같은 글자로 있는 계산 문답을 고른다(`arithcheck.drill_ok`).
    drill_ids = []
    if drills and not limit:
        pool = [index for index, row in enumerate(out)
                if row["split"] == "train" and arithcheck.drill_ok(row["messages"], row["meta"].get("qtype", ""))]
        order = sorted(pool, key=lambda index: hashlib.sha256(
            (str(out[index]["id"]) + "|" + DRILL_SALT).encode("utf-8")).hexdigest())
        chosen = order[:arithcheck.DRILL_MAX]
        # 사본은 원본 **바로 뒤**에 넣는다(뒤에서부터 넣어야 앞의 자리가 밀리지 않는다).
        #   비중을 2배로 하는 것이 목적이라 순서를 흔들 필요가 없고, 산출물이 결정적이다.
        for index in sorted(chosen, reverse=True):
            row = out[index]
            copy = dict(row)
            copy["id"] = row["id"] + "-R2"
            copy["meta"] = dict(row["meta"], drill=True)
            out.insert(index + 1, copy)
            drill_ids.append(row["id"])

    report = {
        "schema": SCHEMA,
        "source": os.path.relpath(root, ROOT),
        "guide_chars": len(guide),
        "kept": len(out),
        "dropped": len(dropped),
        "split": {s: sum(1 for r in out if r["split"] == s) for s in ("train", "valid")},
        "style": histogram(r["meta"]["style"] for r in out),
        "qtype": histogram(r["meta"]["qtype"] for r in out),
        "source_kind": histogram(r["meta"]["source"] for r in out),
        "evidence": histogram(str(r["meta"]["evidence"]) for r in out),
        "answer_chars": stats([r["meta"]["answer_chars"] for r in out]),
        "prompt_chars": stats([r["meta"]["prompt_chars"] for r in out]),
        "refs": refs_stats(out),
        "citation": dict(shaped, enabled=bool(shape_citations), max_refs=citation.MAX_REFS,
                         top_share=citation.stats(out)["top_share"]),
        "distractors": dict(distractors.stats(distractor_infos), enabled=bool(inject_distractors)),
        "textnorm": dict(textnorm.stats(norm_infos), enabled=True),
        "pages": {"attached": len(page_infos), "enabled": bool(attach_pages),
                  "by_qtype": histogram(info["qtype"] for info in page_infos),
                  "samples": page_infos[:5]},
        "absent_centers": {"applied": len(absent_infos), "enabled": bool(absent_centers),
                           "rate": ABSENT_RATE,
                           "removed": sum(info["removed"] for info in absent_infos),
                           "samples": absent_infos[:5]},
        "arith": {"enabled": bool(arith_gate), "claims": arith["claims"], "ok": arith["ok"],
                  "wrong": arith["wrong"][:5], "wrong_count": len(arith["wrong"]),
                  "missing_base_count": len(arith["missing_base"]),
                  "dropped": sum(1 for _i, reason in dropped if reason.startswith("산수 틀린 답"))},
        "drills": {"enabled": bool(drills), "count": len(drill_ids), "weight": 2,
                   "ids": drill_ids, "max": arithcheck.DRILL_MAX},
        "refusal_share": round(
            sum(1 for r in out if r["meta"]["style"] == "거절") / len(out), 3) if out else 0.0,
        "drafts_included": sum(1 for r in out if r["meta"]["status"] == "draft"),
        "why_dropped": histogram(reason.split(" — ")[0] for _i, reason in dropped),
        "dropped_sample": dropped[:20],
    }
    return out, report


def refs_stats(rows):
    """답 끝 인용 줄의 분포 — e번호별 몇 건이 인용했는지와 «인용 없음» 건수.

    FTN-4 가 찾은 «e1 0건» 같은 밀림을 표 하나로 보이게 한다(정상이면 e1 이 가장 많다).
    """
    by_number, none, multi = {}, 0, 0
    for row in rows:
        nums = row["meta"]["refs"]
        if not nums:
            none += 1
        if len(nums) > 1:
            multi += 1
        for n in nums:
            by_number[f"e{n}"] = by_number.get(f"e{n}", 0) + 1
    return {"e_number": dict(sorted(by_number.items())), "none": none, "two_or_more": multi}


def histogram(values):
    counts = {}
    for value in values:
        counts[value] = counts.get(value, 0) + 1
    return dict(sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])))


def stats(numbers):
    if not numbers:
        return {}
    ordered = sorted(numbers)
    return {
        "count": len(ordered),
        "min": ordered[0],
        "median": ordered[len(ordered) // 2],
        "max": ordered[-1],
        "avg": round(sum(ordered) / len(ordered), 1),
    }


def token_lengths(rows, tokenizer_id, max_seq_len):
    """정확한 토큰 길이 — 토크나이저를 부를 수 있을 때만(없으면 글자 수로 대신 본다).

    FTN-3b: 전체 길이뿐 아니라 «프롬프트» 와 «답» 을 나눠 센다. 답 토큰이 max_seq_len 안에 들어가는지가
    관건이다(프롬프트는 -100 으로 가리므로 길이만 차지하고, 답이 잘리면 배우는 내용이 뒤집힌다).
    """
    from transformers import AutoTokenizer
    tok = AutoTokenizer.from_pretrained(tokenizer_id)
    lengths, prompts, answers = [], [], []
    for row in rows:
        ids, labels = sft_format.encode_supervised(tok, row["messages"])
        counts = sft_format.label_counts(ids, labels)
        lengths.append(counts["tokens"])
        prompts.append(counts["prompt"])
        answers.append(counts["answer"])
    return {"tokenizer": tokenizer_id, "max_seq_len": max_seq_len,
            "tokens": stats(lengths), "prompt": stats(prompts), "answer": stats(answers),
            "over_limit": sum(1 for n in lengths if n > max_seq_len),
            "answer_over_limit": sum(1 for n in answers if n > max_seq_len),
            "loss_mask": "prompt=-100, answer>=0 (completion-only)"}


def digest(rows):
    raw = json.dumps(rows, ensure_ascii=False, sort_keys=True).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:16]


def main(argv=None):
    ap = argparse.ArgumentParser(description="FTN-1 문답 → FTN-3 SFT 입력(messages)")
    ap.add_argument("--from", dest="frm", action="append",
                    help="train.jsonl·valid.jsonl 이 있는 폴더(여러 번 줄 수 있다). 기본: mlc/qa → mlc/qa/preview")
    ap.add_argument("--out", default=os.path.join(HERE, "data"), help="산출물 폴더")
    ap.add_argument("--allow-draft", action="store_true", help="눈검수 전(draft)도 넣는다 — 연습용")
    ap.add_argument("--max-chars", type=int, default=MAX_CHARS_DEFAULT, help="지침+근거+질문 글자 상한")
    ap.add_argument("--limit", type=int, default=0, help="앞에서 n건만(마른 실행)")
    ap.add_argument("--tokenizer", default="", help="정확한 토큰 길이를 재려면 모델 이름(예: Qwen/Qwen3-4B-Instruct-2507)")
    ap.add_argument("--max-seq-len", type=int, default=2048)
    ap.add_argument("--no-leak-check", action="store_true", help="시험 문항 겹침 검사를 건너뛴다(권장하지 않음)")
    ap.add_argument("--no-citation-shape", action="store_true",
                    help="근거 순서 섞기·답이 부른 자료 인용 확정을 끈다(FTN-4 이전 판과 같은 모양)")
    ap.add_argument("--no-distractors", action="store_true",
                    help="배경 자료 잡음 주입을 끈다(v20 과 같은 근거 목록으로 재현할 때)")
    ap.add_argument("--no-tool-noise", action="store_true",
                    help="«다른 도구» 조각 주입을 끈다(v22 와 같은 배경 잡음만 남길 때)")
    ap.add_argument("--no-absent-centers", action="store_true",
                    help="«정답 센터가 근거에 없을 때 인용 비우기» 변형을 끈다(v29 의 기본 — 그대로 두는 인자)")
    ap.add_argument("--absent-centers", action="store_true",
                    help="v28 의 «상담 인용 비우기» 표본 13건을 되살린다(같은 판을 재현할 때만)")
    ap.add_argument("--no-arith-gate", action="store_true",
                    help="산수 점검(«A × B% = C» · «A 에서 B% 를 빼면 C»)을 끈다")
    ap.add_argument("--no-drills", action="store_true", help="법정 수치 사본 표본의 비중 2배를 끈다")
    ap.add_argument("--dry-run", action="store_true", help="세어 보기만(파일 안 씀)")
    ap.add_argument("--check", action="store_true", help="커밋된 산출물이 지금 입력과 같은지(CI)")
    args = ap.parse_args(argv)

    base = [os.path.join(ROOT, p) for p in args.frm] if args.frm else None
    rows, report = prepare(base, allow_draft=args.allow_draft, max_chars=args.max_chars,
                           limit=args.limit, check_leak=not args.no_leak_check,
                           shape_citations=not args.no_citation_shape,
                           inject_distractors=not args.no_distractors,
                           inject_tool=not args.no_tool_noise,
                           absent_centers=args.absent_centers and not args.no_absent_centers,
                           arith_gate=not args.no_arith_gate, drills=not args.no_drills)
    report["fingerprint"] = digest(rows)
    if args.tokenizer:
        report["tokens"] = token_lengths(rows, args.tokenizer, args.max_seq_len)

    if args.dry_run:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0

    train = [r for r in rows if r["split"] == "train"]
    valid = [r for r in rows if r["split"] == "valid"]
    if args.check:
        problems = []
        for name, expected in (("train.jsonl", train), ("valid.jsonl", valid)):
            path = os.path.join(args.out, name)
            if not os.path.exists(path):
                problems.append(f"{path} 가 없다")
                continue
            if digest(load_jsonl(path)) != digest(expected):
                problems.append(f"{path} 가 지금 입력과 다르다 — prepare_sft.py 를 다시 돌린다")
        manifest = os.path.join(args.out, "manifest.json")
        if os.path.exists(manifest):
            with open(manifest, encoding="utf-8") as fh:
                saved = json.load(fh)
            if saved.get("fingerprint") != report["fingerprint"]:
                problems.append("manifest.json 의 지문이 다르다")
        else:
            problems.append("manifest.json 이 없다")
        if problems:
            for problem in problems:
                print("실패:", problem)
            return 1
        print(f"OK — {len(train)} train · {len(valid)} valid (지문 {report['fingerprint']})")
        return 0

    if not rows:
        print("넣을 레코드가 없다 — 눈검수 전(draft)일 수 있다. `--dry-run` 으로 이유를 본다.", file=sys.stderr)
        print(json.dumps(report, ensure_ascii=False, indent=2)[:2000], file=sys.stderr)
        return 1

    write_jsonl(os.path.join(args.out, "train.jsonl"), train)
    write_jsonl(os.path.join(args.out, "valid.jsonl"), valid)
    with open(os.path.join(args.out, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2, sort_keys=True)
        fh.write("\n")
    print(json.dumps({k: report[k] for k in ("source", "kept", "dropped", "split", "drafts_included",
                                            "refs", "citation", "distractors", "fingerprint")},
                     ensure_ascii=False))
    print(f"저장: {args.out}/train.jsonl · valid.jsonl · manifest.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
