#!/usr/bin/env python3
"""FTN-4 v21 — 학습 근거에 «배경 자료 잡음»을 섞는다.

왜 필요한가(FTN4_COMPARISON.md §14-1):
  v20 까지 학습 490건의 근거 목록에는 «빼야 할 섹터»(theory·dacum·parsons·grad·library)가
  **그 섹터가 정답인 문답일 때만** 들어 있었고, 잡음으로 섞인 경우가 **0건**이었습니다.
  그래서 모델은 «근거 목록의 모든 조각은 답에 쓸 자료»라고 배웠고, 서빙에서 처음 섞여 온
  배경 조각의 제목(«직무특성모형» 등)을 그대로 추천·인용했습니다 — v20 의 «빼야 할 자료 인용»
  3문(INT-YTH-016·INT-CR-003·INT-SL-009)이 모두 그 자리입니다.

  서빙(검색)에서는 배경 조각이 실제로 섞여 옵니다 — v20 입력 248문 중 29문(안내 21%·상담 18%,
  제도 2.8%·계산 2.2%). 그래서 학습에도 같은 빈도로 «쓰지 않는 배경 조각»을 넣어, 제목이
  그럴듯해도 답에 쓰지 않으면 부르지도 인용하지도 않는 법을 배우게 합니다.

무엇을 하나:
  · `distractors.jsonl` 의 조각(자체 자료실 조각, 화면 주소 포함) 하나를 레코드의 근거 목록
    **중간(결정론적 자리)** 에 끼워 넣고, 기존 `refs` 번호를 새 자리에 맞게 옮긴다.
  · 정답·질문·본문 글자는 건드리지 않는다. 인용은 원래 가리키던 조각을 그대로 가리킨다.
  · 배경 섹터가 이미 근거에 있는 레코드(그 섹터가 정답인 문답)는 건드리지 않는다.
  · 비율은 유형별 — 안내 30% · 상담 30% · 제도 5% · 계산 5%(서빙 빈도의 약 1.5배).
    같은 입력이면 언제 돌려도 같은 결과(레코드 id 의 sha256).

지키는 선:
  · 조각은 저장소 안 자체 자료(합성 문답의 근거)에서만 고른다 — 원문 저작물·개인정보 0.
  · 새 답을 만들지 않는다(모델 호출 0). 답이 이미 «그 조각을 안 쓴» 상태를 그대로 쓴다.
  · 근거 수가 1개 미만(거절 문답)이거나 이미 배경 조각이 있으면 그대로 돌려준다.
"""
import hashlib
import json
import os

import citation

HERE = os.path.dirname(os.path.abspath(__file__))
POOL_PATH = os.path.join(HERE, "distractors.jsonl")

BACKGROUND = tuple(citation.EXCLUDE_SECTORS)
# 유형별 주입 비율 — 서빙에서 배경 조각이 섞여 오는 비율(안내 21%·상담 18%·제도 3%·계산 2%)의 약 1.5배.
RATE = {"guide": 0.30, "counsel": 0.30, "policy": 0.05, "calc": 0.05}
DEFAULT_RATE = 0.05
# 섹터 고르는 무게 — v20 서빙 입력 29문에 섞여 온 배경 조각 수(theory 11 · dacum 6 · library 6 · grad 4 · parsons 1).
SECTOR_WEIGHT = {"theory": 11, "dacum": 6, "library": 6, "grad": 4, "parsons": 1}
SALT = "ftn4-v21-distract"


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


def block_sectors(record, blocks):
    """근거 블록별 섹터 — `citation.expected_sectors()` 와 같은 규칙(기록 → 화면 주소)."""
    return citation.expected_sectors(record, blocks)


def _rebuild(text, blocks):
    """근거 블록들을 `blocks`(번호, 본문) 순서로 다시 쓴 입력 — 본문 글자는 그대로."""
    first = citation.EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in citation.EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    rebuilt = "\n".join(f'<evidence id="e{n}">{body}</evidence>' for n, body in blocks)
    return text[: first.start()] + rebuilt + text[span_end:]


def inject(record, rate=None, salt=SALT):
    """한 레코드에 배경 조각을 끼워 넣은 사본과 «무엇을 했는지»를 돌려준다.

    `rate` 를 주면 유형별 비율 대신 그 값을 쓴다(시험은 1.0). `salt` 는 시험에서 자리를 바꿀 때만.
    """
    text = record.get("input", "") or ""
    blocks = citation.evidence_blocks(text)
    info = {"injected": False, "sector": "", "title": "", "position": 0, "qtype": record.get("qtype", ""),
            "rate": RATE.get(record.get("qtype", ""), DEFAULT_RATE) if rate is None else rate}
    if len(blocks) < 1:
        return dict(record), info
    if not should_inject(record.get("id", "?"), record.get("qtype", ""), rate):
        return dict(record), info

    sectors = block_sectors(record, blocks)
    if any(sector in BACKGROUND for sector in sectors):
        info["skip"] = "이미 배경 섹터가 근거에 있다"
        return dict(record), info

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

    digest = hashlib.sha256((str(record.get("id", "?")) + "|" + salt).encode("utf-8")).hexdigest()
    seed = int(digest[:16], 16)
    # 섞여 오는 빈도에 맞춰 섹터를 고른 뒤, 그 섹터 안에서 조각을 고른다(결정론적).
    grouped = {}
    for row in candidates:
        grouped.setdefault(row["sector"], []).append(row)
    ordered = [s for s in SECTOR_WEIGHT if s in grouped]
    total = sum(SECTOR_WEIGHT[s] for s in ordered) or 1
    point = seed % total
    chosen_sector = ordered[-1]
    for sector in ordered:
        if point < SECTOR_WEIGHT[sector]:
            chosen_sector = sector
            break
        point -= SECTOR_WEIGHT[sector]
    bucket = grouped[chosen_sector]
    chosen = bucket[(seed >> 16) % len(bucket)]
    position = (seed >> 24) % (len(blocks) + 1)          # 0 = 맨 앞, len = 맨 뒤

    bodies = [body for _n, body in blocks]
    bodies.insert(position, " ".join(chosen["body"].split()))
    renumbered = [(index + 1, body) for index, body in enumerate(bodies)]
    shifted = []
    for ref in record.get("refs") or []:
        try:
            num = int(ref)
        except (TypeError, ValueError):
            continue
        shifted.append(num + 1 if num > position else num)

    shaped = dict(record)
    shaped["input"] = _rebuild(text, renumbered)
    shaped["refs"] = shifted
    # 근거 목록(`evidence` 칸)이 블록 수와 같으면 거기에도 끼워 넣는다 — `citation.expected_sectors()` 가
    # «기록의 섹터» 를 그대로 쓰게 해, 화면 주소가 없는 조각이 섞여도 정답 섹터 판정이 흔들리지 않는다.
    listed = record.get("evidence")
    if isinstance(listed, list) and len(listed) == len(blocks):
        shaped["evidence"] = listed[:position] + [{"s": chosen["sector"], "distract": True}] + listed[position:]
    info.update({"injected": True, "sector": chosen["sector"], "title": chosen["title"],
                 "position": position, "refs_before": list(record.get("refs") or []),
                 "refs_after": shifted})
    return shaped, info


def stats(infos):
    """주입 결과 집계 — 리포트에 남길 값."""
    injected = [i for i in infos if i.get("injected")]
    by_sector, by_qtype = {}, {}
    for i in injected:
        by_sector[i["sector"]] = by_sector.get(i["sector"], 0) + 1
        by_qtype[i.get("qtype", "")] = by_qtype.get(i.get("qtype", ""), 0) + 1
    return {"injected": len(injected), "by_sector": dict(sorted(by_sector.items())),
            "by_qtype": dict(sorted(by_qtype.items())), "eligible": len(infos), "rate": dict(RATE)}
