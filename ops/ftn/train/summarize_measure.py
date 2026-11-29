#!/usr/bin/env python3
"""FTN-2 실측 결과(`ftn2_measure.json`)를 표로 접는다 — `MODEL_COMPARISON.md` §3 의 숫자를 여기서 다시 뽑는다.

    python3 ops/ftn/train/summarize_measure.py            # 기본: ops/ftn/train/ftn2_measure.json
    python3 ops/ftn/train/summarize_measure.py <측정파일>

무엇을 보이나: 모델별 적재 시간·최대 VRAM·토큰/초와, 프롬프트 묶음(상담·근거·수치)별
응답 시간·글자 수·한글 비율·다른 문자권·정답 수치 적중. GPU·네트워크 없이 돈다(JSON 만 읽는다).
"""
import argparse
import json
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT = os.path.join(HERE, "ftn2_measure.json")
GROUPS = ("상담", "근거·계산", "수치")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def fold(model):
    """모델 하나 → 묶음별 요약. 빈 칸은 «잰 값이 없다»로 남긴다(0 으로 채우지 않는다)."""
    rows = model.get("rows") or []
    out = {"key": model.get("key"), "load_seconds": model.get("load_seconds"),
           "peak_vram_gb": model.get("peak_vram_gb"), "rows": len(rows), "groups": {}}
    for group in GROUPS + ("전체",):
        picked = rows if group == "전체" else [r for r in rows if r.get("kind") == group]
        if not picked:
            out["groups"][group] = None
            continue
        hits = [r.get("number_hit") for r in picked if "number_hit" in r]
        out["groups"][group] = {
            "n": len(picked),
            "seconds_avg": round(statistics.mean(r["seconds"] for r in picked), 2),
            "tokens_per_s_avg": round(statistics.mean(r["tokens_per_s"] for r in picked), 2),
            "chars_min": min(r["chars"] for r in picked),
            "chars_max": max(r["chars"] for r in picked),
            "hangul_ratio_min": min(r["hangul_ratio"] for r in picked),
            "foreign_script_max": max(r["foreign_script"] for r in picked),
            "number_hit": f"{sum(1 for h in hits if h)}/{len(hits)}" if hits else "-",
            "capped": sum(1 for r in picked if r.get("new_tokens") in (150, 300, 400)),
        }
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description="FTN-2 실측 결과 요약")
    ap.add_argument("path", nargs="?", default=DEFAULT, help="측정 JSON(기본: ftn2_measure.json)")
    args = ap.parse_args(argv)
    if not os.path.exists(args.path):
        print(f"측정 파일이 없다: {args.path}", file=sys.stderr)
        return 2
    data = load(args.path)
    hw = data.get("hardware", {})
    print(f"{data.get('schema')} · 측정 {data.get('measured_at')} · {data.get('bits')}비트 · "
          f"{hw.get('gpu')} {hw.get('vram_gb')}GB · 프롬프트 {len(data.get('prompts', []))}건")
    for model in data.get("models", []):
        if "skipped" in model or "failed" in model:
            print(f"\n== {model.get('key')} — 못 잼: {model.get('skipped') or model.get('failed')}")
            continue
        folded = fold(model)
        print(f"\n== {folded['key']} — 적재 {folded['load_seconds']}초 · 최대 VRAM {folded['peak_vram_gb']}GB")
        for group in GROUPS + ("전체",):
            body = folded["groups"][group]
            if body is None:
                continue
            print(f"  {group:6s} {body['n']}건 · {body['seconds_avg']}초 · {body['tokens_per_s_avg']}토큰/초 · "
                  f"{body['chars_min']}~{body['chars_max']}자 · 한글 {body['hangul_ratio_min']} · "
                  f"다른 문자권 {body['foreign_script_max']} · 정답 {body['number_hit']} · 상한 닿음 {body['capped']}건")
    return 0


if __name__ == "__main__":
    sys.exit(main())
