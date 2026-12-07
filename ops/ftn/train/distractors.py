#!/usr/bin/env python3
"""FTN-4 v22 — 학습 근거에 «배경 자료 잡음»을 섞는다(v21 에서 이어짐, v22 에서 세기 조정).

왜 필요한가(FTN4_COMPARISON.md §14-1·§15-4·§16-2):
  v20 까지 학습 490건의 근거 목록에는 «빼야 할 섹터»(theory·dacum·parsons·grad·library)가
  **그 섹터가 정답인 문답일 때만** 들어 있었고, 잡음으로 섞인 경우가 **0건**이었습니다.
  그래서 모델은 «근거 목록의 모든 조각은 답에 쓸 자료»라고 배웠고, 서빙에서 처음 섞여 온
  배경 조각의 제목을 그대로 추천·인용했습니다 — «빼야 할 자료 인용» 3문이 그 자리입니다.

  v21 은 유형별 비율(안내 30%·상담 30%·제도 5%·계산 5%)로 52건을 주입했지만 3문은 그대로였습니다.
  v22 가 본 v21 답의 구조는 두 가지입니다.
    ① 배경 조각이 **2개** 섞여 오는 문항이 있다 — `INT-YTH-016` 은 근거 5조각 중 2개(e4·e5)가
       이론 페이지였고, 모델은 둘 다 추천·인용했습니다. «배경 조각은 하나» 만 배운 탓에 둘째를
       «쓸 자료» 로 오해한 자리입니다.
    ② 배경 조각의 제목이 **화면 이름처럼** 보인다(«직무특성모형»·«직무분석·직업정보 활용»·
       «진로의사결정 발달이론»). 어휘가 문항과 비슷해 «가장 그럴듯한 추천»이 됩니다.

무엇을 하나(v22):
  · 주입 비율 — 안내 55% · 상담 55% · 제도 10% · 계산 5%(서빙에서 배경 조각이 섞여 오는 비율
    안내 21% · 상담 18% · 제도 3% · 계산 2% 의 2~3배). «보면 무시한다»를 익히는 자리라
    서빙보다 조금 더 자주 보여 준다.
  · 주입 레코드의 **1/3 은 배경 조각 2개** — 서빙에서 2개가 섞여 오는 자리(안내·상담)를 그대로
    흉내 낸다. 둘째까지 «쓰지 않는 근거»로 학습해야 ①이 막힌다.
  · `distractors.jsonl` 풀에 **화면 이름처럼 보이는 이론 조각 4개**를 더했다(`직무특성모형`·
    `직무분석·직업정보 활용`·`진로의사결정 발달이론`·`진로의사결정 어려움 분류`). 자료실 색인
    (`assistant/data/index.json` 의 theory 문서)의 제목·한 줄 요약에서 그대로 가져왔다 — 평가
    문항의 근거 글을 옮긴 것이 아니라, 검색이 실제로 물어 오는 «그럴듯한 제목의 배경 조각»을
    학습 쪽에도 세워 두는 것이다(하드 네거티브).

지키는 선:
  · 조각은 저장소 안 자체 자료(합성 문답의 근거·색인 요약)에서만 고른다 — 원문 저작물·개인정보 0.
  · 새 답을 만들지 않는다(모델 호출 0). 답이 이미 «그 조각을 안 쓴» 상태를 그대로 쓴다.
  · 정답·질문·본문 글자는 건드리지 않는다. 인용은 원래 가리키던 조각을 그대로 가리킨다.
  · 배경 섹터가 이미 근거에 있는 레코드(그 섹터가 정답인 문답)는 건드리지 않는다.
  · 같은 입력이면 언제 돌려도 같은 결과(레코드 id 의 sha256).
"""
import hashlib
import json
import os

import citation

HERE = os.path.dirname(os.path.abspath(__file__))
POOL_PATH = os.path.join(HERE, "distractors.jsonl")

BACKGROUND = tuple(citation.EXCLUDE_SECTORS)
# 유형별 주입 비율 — 서빙에서 배경 조각이 섞여 오는 비율(안내 21%·상담 18%·제도 3%·계산 2%)의 2~3배.
RATE = {"guide": 0.55, "counsel": 0.55, "policy": 0.10, "calc": 0.05}
DEFAULT_RATE = 0.05
# 주입 레코드 가운데 «배경 조각 2개» 를 넣는 몫 — 서빙에서 2개가 섞여 오는 자리를 흉내 낸다(§16-2 ①).
DOUBLE_SHARE = 1.0 / 3.0
# 섹터 고르는 무게 — v20 서빙 입력 29문에 섞여 온 배경 조각 수(theory 11 · dacum 6 · library 6 · grad 4 · parsons 1).
SECTOR_WEIGHT = {"theory": 11, "dacum": 6, "library": 6, "grad": 4, "parsons": 1}
SALT = "ftn4-v22-distract"


def pool(path=POOL_PATH):
    """`distractors.jsonl` → [{sector,title,body,from}] (파일 순)."""
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                row = json.loads(line)
                if row.get("sector") in BACKGROUND and row.get("body"):
                    rows.append(row)
    return rows


def should_inject(ident, qtype, rate=None):
    """이 레코드에 잡음을 넣을지 — id 해시로 결정론적으로 정한다(난수 없음)."""
    rate = RATE.get(qtype, DEFAULT_RATE) if rate is None else rate
    if rate <= 0:
        return False
    digest = hashlib.sha256((str(ident) + "|" + SALT).encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % 1000 < int(round(rate * 1000))


def pieces_for(ident, rate=None, salt=SALT):
    """주입할 조각 수(1 또는 2) — 레코드마다 결정론적, `DOUBLE_SHARE` 만큼 2개."""
    digest = hashlib.sha256((str(ident) + "|count|" + salt).encode("utf-8")).hexdigest()
    return 2 if int(digest[:8], 16) % 1000 < int(round(DOUBLE_SHARE * 1000)) else 1


def block_sectors(record, blocks):
    """근거 블록별 섹터 — `citation.expected_sectors()` 와 같은 규칙(기록 → 화면 주소)."""
    return citation.expected_sectors(record, blocks)


def _pick(candidates, seed):
    """후보에서 섹터 무게대로 하나 고른다 — 결정론적(난수 없음)."""
    grouped = {}
    for row in candidates:
        grouped.setdefault(row["sector"], []).append(row)
    ordered = [s for s in SECTOR_WEIGHT if s in grouped]
    if not ordered:
        return None
    total = sum(SECTOR_WEIGHT[s] for s in ordered) or 1
    point = seed % total
    chosen_sector = ordered[-1]
    for sector in ordered:
        if point < SECTOR_WEIGHT[sector]:
            chosen_sector = sector
            break
        point -= SECTOR_WEIGHT[sector]
    bucket = grouped[chosen_sector]
    return bucket[(seed >> 16) % len(bucket)]


def _rebuild_sequence(bodies, inserts):
    """근거 본문 목록에 `inserts`([(슬롯, 본문)])를 끼운 새 목록과 «옛 자리 → 새 번호» 표.

    슬롯은 0(맨 앞)부터 len(bodies)(맨 뒤)까지이고, 같은 슬롯이 겹치면 뒤 번호부터 밀어 넣는다.
    """
    by_slot = {}
    for slot, body in inserts:
        by_slot.setdefault(slot, []).append(body)
    sequence, where = [], {}
    for slot in range(len(bodies) + 1):
        for body in by_slot.get(slot, []):
            sequence.append((True, body))
        if slot < len(bodies):
            where[slot + 1] = len(sequence) + 1
            sequence.append((False, bodies[slot]))
    return sequence, where


def inject(record, rate=None, salt=SALT, count=None):
    """한 레코드에 배경 조각을 끼워 넣은 사본과 «무엇을 했는지»를 돌려준다.

    `rate` 를 주면 유형별 비율 대신 그 값을 쓴다(시험은 1.0). `count` 를 주면 조각 수(1·2)를
    고정한다(시험·재현용). `salt` 는 시험에서 자리를 바꿀 때만.
    """
    text = record.get("input", "") or ""
    blocks = citation.evidence_blocks(text)
    info = {"injected": False, "sector": "", "title": "", "position": 0, "count": 0,
            "qtype": record.get("qtype", ""),
            "rate": RATE.get(record.get("qtype", ""), DEFAULT_RATE) if rate is None else rate}
    if len(blocks) < 1:
        return dict(record), info
    if not should_inject(record.get("id", "?"), record.get("qtype", ""), rate):
        return dict(record), info

    sectors = block_sectors(record, blocks)
    if any(sector in BACKGROUND for sector in sectors):
        info["skip"] = "이미 배경 섹터가 근거에 있다"
        return dict(record), info

    ident = str(record.get("id", "?"))
    want = pieces_for(ident, salt=salt) if count is None else int(count)
    # 넣을 조각은 «배경 섹터» 가운데 이 문답의 정답 섹터가 아닌 것 — 정답 섹터를 잡음으로
    # 넣으면 배우는 것이 뒤집힌다. 레코드의 `exclude`(빼야 할 섹터)는 여기서 거르는 기준이 아니다
    # (그 목록이 바로 배경 섹터라서, 그것으로 거르면 넣을 조각이 하나도 남지 않는다).
    expect = {str(s) for s in (record.get("expect_sectors") or [])}
    answer = record.get("answer") or ""
    candidates = [row for row in pool()
                  if row["sector"] not in expect and citation.title_name(row["body"]) not in answer]
    if not candidates:
        info["skip"] = "넣을 배경 조각이 없다"
        return dict(record), info

    digest = hashlib.sha256((ident + "|" + salt).encode("utf-8")).hexdigest()
    seed = int(digest[:16], 16)
    chosen, used, tries = [], set(), 0
    while len(chosen) < min(want, len(candidates)) and tries < 12:
        row = _pick([c for c in candidates if c["title"] not in used], seed + tries * 7919)
        tries += 1
        if row is None:
            break
        used.add(row["title"])
        chosen.append(row)
    if not chosen:
        info["skip"] = "넣을 배경 조각이 없다"
        return dict(record), info

    # 자리 — 조각마다 서로 다른 슬롯(0 = 맨 앞, len(blocks) = 맨 뒤). 결정론적.
    inserts = []
    slots = list(range(len(blocks) + 1))
    for index, row in enumerate(chosen):
        slot = slots[(seed >> (8 * (index + 1))) % len(slots)]
        inserts.append((slot, " ".join(row["body"].split())))
        slots = [s for s in slots if s != slot] or slots

    bodies = [body for _n, body in blocks]
    sequence, where = _rebuild_sequence(bodies, inserts)
    shifted = []
    for ref in record.get("refs") or []:
        try:
            num = int(ref)
        except (TypeError, ValueError):
            continue
        if num in where:
            shifted.append(where[num])

    shaped = dict(record)
    shaped["input"] = _rewrite(text, sequence)
    shaped["refs"] = sorted(shifted)
    # 근거 목록(`evidence` 칸)이 블록 수와 같으면 거기에도 끼워 넣는다 — `citation.expected_sectors()` 가
    # «기록의 섹터» 를 그대로 쓰게 해, 화면 주소가 없는 조각이 섞여도 정답 섹터 판정이 흔들리지 않는다.
    listed = record.get("evidence")
    if isinstance(listed, list) and len(listed) == len(blocks):
        stamps = [{"s": row["sector"], "distract": True} for row in chosen]
        marked = _rebuild_sequence(listed, [(slot, stamp) for (slot, _body), stamp in zip(inserts, stamps)])
        shaped["evidence"] = [entry for _distract, entry in marked[0]]
    info.update({"injected": True, "sector": ",".join(row["sector"] for row in chosen),
                 "title": " + ".join(row["title"] for row in chosen),
                 "count": len(chosen), "sectors": [row["sector"] for row in chosen],
                 "titles": [row["title"] for row in chosen],
                 "position": sorted(slot for slot, _body in inserts),
                 "refs_before": list(record.get("refs") or []), "refs_after": sorted(shifted)})
    return shaped, info


def _rewrite(text, sequence):
    """근거 블록들을 `sequence`([(잡음인가, 본문)] …) 순서로 다시 쓴 입력 — 본문 글자는 그대로."""
    first = citation.EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in citation.EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    rebuilt = "\n".join(f'<evidence id="e{n}">{body}</evidence>'
                        for n, (_distract, body) in enumerate(sequence, 1))
    return text[: first.start()] + rebuilt + text[span_end:]


def stats(infos):
    """주입 결과 집계 — 리포트에 남길 값."""
    injected = [i for i in infos if i.get("injected")]
    by_sector, by_qtype = {}, {}
    for i in injected:
        for sector in i.get("sectors") or ([i["sector"]] if i.get("sector") else []):
            by_sector[sector] = by_sector.get(sector, 0) + 1
        by_qtype[i.get("qtype", "")] = by_qtype.get(i.get("qtype", ""), 0) + 1
    return {"injected": len(injected), "pieces": sum(int(i.get("count") or 0) for i in injected),
            "doubled": sum(1 for i in injected if int(i.get("count") or 0) > 1),
            "by_sector": dict(sorted(by_sector.items())),
            "by_qtype": dict(sorted(by_qtype.items())), "eligible": len(infos), "rate": dict(RATE)}
