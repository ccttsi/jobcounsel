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
  · 자료실 주소         → `assets/tools.js` 의 섹터 id 로 확인한 뒤 링크로 넣는다

원칙
----
- 값을 지어내지 않는다. 두 원천에 있는 숫자만 옮긴다.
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
# 생성물은 서버 폴더 한 곳에만 둔다 — Edge Function 번들은 자기 폴더 파일만 읽는다(check-data.js 와 같은 방식).
TARGET = ROOT / "supabase" / "functions" / "assistant-proxy" / "calc-data.js"

HEADER = """/* 자동 생성 — 손으로 고치지 않는다.
   원천: data/legal-constants.json (금액·요율) + data/calc-tables.json (표·산식 상수) + assets/tools.js (섹터 주소)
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

    return {
        "v": "witw-assist-calc-data/1.0.0",
        "updatedAt": tables.get("updated_at"),
        "baseYear": (legal.get("groups") or {}).get("baseYear", {}).get("values", {}).get("year", {}).get("value"),
        "legalUpdatedAt": legal.get("updated_at"),
        "values": values,
        "units": units,
        "labels": labels,
        "groups": groups,
        "tables": tables.get("tables") or {},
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
