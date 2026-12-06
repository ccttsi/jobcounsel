#!/usr/bin/env python3
"""결정론적 계산 툴 — 서버·브라우저가 읽는 값 사본을 만든다

  python3 ops/scripts/build_calc_data.py           # assistant/calc-data.js 를 다시 만든다
  python3 ops/scripts/build_calc_data.py --check    # 원천과 같은지만 본다(다르면 종료 코드 1)

왜 만드나
---------
비서의 앞단 라우터(assistant/router.js)는 「실업급여 얼마예요」 같은 정형 계산 질문을 LLM 없이
계산 툴(assistant/calc-tools.js)로 바로 답한다. 그때 쓰는 숫자가 두 곳에 손으로 적혀 있으면
언젠가 어긋난다 — 그래서 계산 툴은 숫자를 직접 갖지 않고 이 스크립트가 만든 사본만 읽는다.

  · 금액·요율·상한·하한 → `data/legal-constants.json` (AUP-5 답 검사기와 같은 원천)
  · 표·산식 상수        → `data/calc-tables.json` (소정급여일수 표·주휴·연차·퇴직금·국취 수당)
  · 간이세액표          → `pay-calc/data/taxtable.js` (소득세법 시행령 별표 2 — 계산기와 같은 정본)
  · 훈련장려금 단가     → `kdt-calc/data/rules-2026.json` (국민내일배움카드 운영규정 — 계산기와 같은 정본)
  · 자료실 주소         → `assets/tools.js` 의 섹터 id 로 확인한 뒤 링크로 넣는다

원칙
----
- 값을 지어내지 않는다. 원천에 있는 숫자만 옮긴다.
- 정본 파일(간이세액표·훈련장려금)은 숫자를 다시 적지 않고 그 파일을 그대로 읽어 싣는다 — 사본이 둘이 되지 않게.
- 원천에 값이 늘었는데 이 사본에 빠지면 --check 가 어긋남으로 잡는다(전부 옮긴다).
- 만든 파일은 손으로 고치지 않는다. 고치면 --check 가 잡는다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LEGAL = ROOT / "data" / "legal-constants.json"
TABLES = ROOT / "data" / "calc-tables.json"
TOOLS = ROOT / "assets" / "tools.js"
TAXTABLE = ROOT / "pay-calc" / "data" / "taxtable.js"
KDT_RULES = ROOT / "kdt-calc" / "data" / "rules-2026.json"
# 생성물은 서버 폴더 한 곳에만 둔다 — Edge Function 번들은 자기 폴더 파일만 읽는다(check-data.js 와 같은 방식).
TARGET = ROOT / "supabase" / "functions" / "assistant-proxy" / "calc-data.js"

HEADER = """/* 자동 생성 — 손으로 고치지 않는다.
   원천: data/legal-constants.json (금액·요율) + data/calc-tables.json (표·산식 상수) + assets/tools.js (섹터 주소)
         + pay-calc/data/taxtable.js (근로소득 간이세액표 — 소득세법 시행령 별표 2)
         + kdt-calc/data/rules-2026.json (훈련장려금·특별훈련수당 단가 — 국민내일배움카드 운영규정)
   다시 만들기: python3 ops/scripts/build_calc_data.py
   원천과 같은지: python3 ops/scripts/build_calc_data.py --check
   앞단 라우터(assistant/router.js)·계산 툴(assistant/calc-tools.js)이 이 값만 읽는다. 값은 원천에 있는 그대로다. */
"""

# 금액 무리 → 자료실 계산기 화면. 첫 칸(섹터 id)이 assets/tools.js 에 있어야 한다.
LINKS = {
    "minimumWage": {"url": "/pay-calc/#net", "title": "실업급여·근로조건 계산기 — 실수령액·주휴수당"},
    "weeklyHoliday": {"url": "/pay-calc/#net", "title": "실업급여·근로조건 계산기 — 주휴수당"},
    "jobSeeking": {"url": "/pay-calc/#ben", "title": "실업급여·근로조건 계산기 — 구직급여"},
    "severance": {"url": "/pay-calc/#leave", "title": "실업급여·근로조건 계산기 — 퇴직금"},
    "annualLeave": {"url": "/pay-calc/#leave", "title": "실업급여·근로조건 계산기 — 미사용 연차수당"},
    "socialInsurance": {"url": "/pay-calc/#net", "title": "실업급여·근로조건 계산기 — 4대보험"},
    "kukchwi": {"url": "/hud/", "title": "실무 상담 HUD — 구직촉진수당"},
    "netPay": {"url": "/pay-calc/#net", "title": "실업급여·근로조건 계산기 — 실수령액"},
    "training": {"url": "/kdt-calc/", "title": "국비지원 자부담 계산기 — 훈련장려금·특별훈련수당"},
    "kukchwiParticipation": {"url": "/hud/", "title": "실무 상담 HUD — Ⅱ유형 참여수당"},
}


def load(path: Path) -> dict:
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def sector_ids() -> list[str]:
    text = TOOLS.read_text(encoding="utf-8")
    ids = re.findall(r"\bid\s*:\s*'([a-z0-9-]+)'", text)
    seen, out = set(), []
    for one in ids:
        if one not in seen:
            seen.add(one)
            out.append(one)
    return out


def tax_rows() -> list[list[int]]:
    """간이세액표 — pay-calc 계산기가 쓰는 정본(pay-calc/data/taxtable.js)을 그대로 읽는다."""
    if not TAXTABLE.exists():
        raise SystemExit(f"✗ 간이세액표 정본이 없다: {TAXTABLE.relative_to(ROOT)}")
    text = TAXTABLE.read_text(encoding="utf-8")
    found = re.search(r"PAY_TAX_ROWS\s*=\s*(\[.*?\])\s*;", text, re.S)
    if not found:
        raise SystemExit("✗ taxtable.js 에서 PAY_TAX_ROWS 를 찾지 못했다")
    try:
        rows = json.loads(found.group(1))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"✗ 간이세액표를 읽지 못했다: {exc.msg}")
    if not isinstance(rows, list) or not rows:
        raise SystemExit("✗ 간이세액표가 비었다")
    for row in rows:
        if not isinstance(row, list) or len(row) != 12 or not all(isinstance(v, int) for v in row):
            raise SystemExit("✗ 간이세액표 한 행이 [월급여 하한, 가족 1~11명] 12칸이 아니다")
    lows = [row[0] for row in rows]
    if any(b <= a for a, b in zip(lows, lows[1:])):
        raise SystemExit("✗ 간이세액표의 월급여 하한이 오름차순이 아니다")
    return rows


def training_rates() -> dict:
    """훈련장려금·특별훈련수당 — kdt-calc 계산기가 쓰는 정본(kdt-calc/data/rules-2026.json)에서 단가만 옮긴다."""
    if not KDT_RULES.exists():
        raise SystemExit(f"✗ 훈련장려금 정본이 없다: {KDT_RULES.relative_to(ROOT)}")
    rules = load(KDT_RULES)
    allowance = rules.get("allowance") or {}
    special = rules.get("specialAllowance") or {}
    processes = rules.get("processes") or []
    for key in ("special", "general", "selfEmployed"):
        conf = allowance.get(key) or {}
        for field in ("day5", "dayShort", "cap5", "capShort"):
            if not isinstance(conf.get(field), int):
                raise SystemExit(f"✗ 훈련장려금 단가 {key}.{field} 가 숫자가 아니다")
    if not isinstance(allowance.get("minHours"), int) or not isinstance(allowance.get("attendance"), (int, float)):
        raise SystemExit("✗ 훈련장려금의 훈련시간·출석률 기준이 없다")
    return {
        "minHours": allowance["minHours"],
        "attendance": allowance["attendance"],
        "specialMinHours": special.get("minHours"),
        "rates": {
            "special": allowance["special"],
            "general": allowance["general"],
            "selfEmployed": allowance["selfEmployed"],
            "specialAllowance": {"base": special.get("base") or {}, "boosted": special.get("boosted") or {}},
            "processes": [
                {"id": one.get("id"), "label": one.get("label"), "kind": one.get("kind"),
                 "specialAllowance": bool(one.get("specialAllowance"))}
                for one in processes if isinstance(one, dict) and one.get("id")
            ],
        },
    }


def build() -> dict:
    legal = load(LEGAL)
    tables = load(TABLES)
    sectors = sector_ids()

    values: dict[str, float | int] = {}
    units: dict[str, str] = {}
    labels: dict[str, str] = {}
    groups: dict[str, dict] = {}
    for group_key, group in (legal.get("groups") or {}).items():
        groups[group_key] = {
            "label": group.get("label") or group_key,
            "law": group.get("law") or "",
            "applies": group.get("applies") or {},
        }
        for value_key, spec in (group.get("values") or {}).items():
            full = f"{group_key}.{value_key}"
            if not isinstance(spec.get("value"), (int, float)):
                raise SystemExit(f"✗ {full} 의 값이 숫자가 아니다 — 계산 툴은 숫자만 쓴다")
            values[full] = spec["value"]
            units[full] = str(spec.get("unit") or "")
            labels[full] = str(spec.get("note") or value_key)

    links = {}
    for key, spec in LINKS.items():
        seg = spec["url"].strip("/").split("/")[0]
        if seg and seg not in sectors:
            raise SystemExit(f"✗ 링크 {key} 의 섹터 '{seg}' 가 assets/tools.js 장부에 없다")
        links[key] = spec

    for key in tables.get("tables") or {}:
        src = (tables["tables"][key] or {}).get("source")
        if src and src != "—" and src not in (tables.get("sources") or {}):
            raise SystemExit(f"✗ 표 {key} 의 출처 '{src}' 가 sources 에 없다")

    # 정본 파일에서 옮겨 싣는 표 두 가지 — 간이세액표(실수령액)·훈련장려금 단가.
    built_tables = dict(tables.get("tables") or {})
    net_meta = built_tables.get("netPay") or {}
    rows = tax_rows()
    if net_meta:
        in_text = float(net_meta.get("taxFreeBelow", 0)) / 1000
        over_text = float(net_meta.get("tableOver", 0)) / 1000
        if rows[0][0] != int(in_text) or rows[-1][0] > int(over_text):
            raise SystemExit("✗ calc-tables.json 의 간이세액표 범위(taxFreeBelow·tableOver)가 정본 표와 어긋난다")
    built_tables["taxTable"] = {
        "label": "근로소득 간이세액표(2026년 귀속) — 월급여액 천원 단위 하한 · 공제대상가족 1~11명 세액",
        "law": "소득세법 시행령 별표 2(2026. 2. 27. 개정, 2026. 3. 1. 이후 원천징수분부터 적용)",
        "source": (net_meta.get("source") or "nts-simplified-2026"),
        "rowsSource": (net_meta.get("rowsSource") or "pay-calc/data/taxtable.js"),
        "rows": rows,
    }
    training = training_rates()
    training_meta = built_tables.get("training") or {}
    if training_meta:
        training_meta = dict(training_meta)
        for field in ("minHours", "attendance"):
            if training_meta.get(field) != training[field]:
                raise SystemExit(f"✗ calc-tables.json 의 훈련장려금 {field} 가 정본(kdt-calc rules-2026.json)과 어긋난다")
        training_meta["specialMinHours"] = training["specialMinHours"]
        training_meta["rates"] = training["rates"]
        built_tables["training"] = training_meta
    else:
        built_tables["training"] = training

    return {
        "v": "witw-assist-calc-data/1.1.0",
        "updatedAt": tables.get("updated_at"),
        "baseYear": (legal.get("groups") or {}).get("baseYear", {}).get("values", {}).get("year", {}).get("value"),
        "legalUpdatedAt": legal.get("updated_at"),
        "values": values,
        "units": units,
        "labels": labels,
        "groups": groups,
        "tables": built_tables,
        "sources": tables.get("sources") or {},
        "links": links,
    }


def render() -> str:
    body = json.dumps(build(), ensure_ascii=False, indent=1)
    return HEADER + "globalThis.JCAssistCalcData = " + body + ";\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="계산 툴 값 사본 생성·대조")
    parser.add_argument("--check", action="store_true", help="파일을 고치지 않고 원천과 같은지만 본다")
    args = parser.parse_args()

    for path in (LEGAL, TABLES):
        if not path.exists():
            print(f"✗ 원천이 없다: {path.relative_to(ROOT)}", file=sys.stderr)
            return 1
    try:
        wanted = render()
    except json.JSONDecodeError as exc:
        print(f"✗ 원천 JSON을 읽지 못했다 {exc.lineno}행: {exc.msg}", file=sys.stderr)
        return 1

    current = TARGET.read_text(encoding="utf-8") if TARGET.exists() else None
    if args.check:
        if current == wanted:
            print(f"✓ {TARGET.relative_to(ROOT)} 가 원천과 같다")
            return 0
        print(f"✗ {TARGET.relative_to(ROOT)} 가 원천과 다르다 — python3 ops/scripts/build_calc_data.py 로 다시 만든다",
              file=sys.stderr)
        return 1

    if current == wanted:
        print(f"· {TARGET.relative_to(ROOT)} 는 이미 원천과 같다")
        return 0
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(wanted, encoding="utf-8")
    print(f"✓ {TARGET.relative_to(ROOT)} 를 원천에서 다시 만들었다")
    return 0


if __name__ == "__main__":
    sys.exit(main())
