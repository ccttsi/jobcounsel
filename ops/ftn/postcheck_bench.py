#!/usr/bin/env python3
"""FTN-4 오답 택소노미 집계 + postcheck 전/후 벤치마크 (표준 라이브러리만).

  python3 ops/ftn/postcheck_bench.py taxonomy --versions 16-30
  python3 ops/ftn/postcheck_bench.py taxonomy --versions 20,27,28,29,30 \
      --out ops/ftn/reports/2026-12-22-error-taxonomy.json
  python3 ops/ftn/postcheck_bench.py benchmark --versions 20,27,28,29,30 \
      --before-dir /workspace/ftn4-postcheck-work/reports \
      --after-dir  /workspace/ftn4-postcheck-work/reports \
      --out ops/ftn/reports/2026-12-22-postcheck-benchmark.json

- `taxonomy` 는 저장소에 커밋된 `eval/ftn4_answers_vNN.jsonl` · `ftn4_report_vNN.json` ·
  `ftn4_inputs_vNN.jsonl` 만 읽는다(네트워크·모델 호출 0).
- `benchmark` 는 같은 채점기(워크트리 `wt-ftn4-v23-gauge`, 검사기 3파일만 12-19 판)로
  원본 답과 postcheck 를 거친 답을 각각 채점한 보고서(`before_vNN.json` · `after_vNN.json`)를
  합쳐 «전/후» 표를 만든다.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import postcheck as pc  # noqa: E402

EVAL_DIR = os.path.join(HERE, "eval")
ALL_VERSIONS = list(range(16, 31))
FOCUS_VERSIONS = [20, 27, 28, 29, 30]


def _read_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                rows.append(json.loads(line))
    return rows


def _inputs_path(v):
    p = os.path.join(EVAL_DIR, f"ftn4_inputs_v{v}.jsonl")
    if os.path.exists(p):
        return p
    return os.path.join(EVAL_DIR, "ftn4_inputs.jsonl")   # v16·v17


def _report_path(v):
    p = os.path.join(EVAL_DIR, f"ftn4_report_v{v}.json")
    return p if os.path.exists(p) else os.path.join(EVAL_DIR, "ftn4_report.json")


def _answers_path(v):
    return os.path.join(EVAL_DIR, f"ftn4_answers_v{v}.jsonl")


def load_version(v):
    inputs = {row["id"]: row for row in _read_jsonl(_inputs_path(v))}
    answers = {row["id"]: row for row in _read_jsonl(_answers_path(v))}
    with open(_report_path(v), encoding="utf-8") as fh:
        report = json.load(fh)
    return inputs, answers, report


def _ref_sectors(row, inp):
    """답의 [[REFS]] 번호 → 근거 섹터 목록(중복 포함, 번호 순서)."""
    _, nums, _ = pc.split_refs_tag((row or {}).get("answer", ""))
    ev = inp.get("evidence") or []
    out = []
    for n in nums or []:
        if 1 <= n <= len(ev):
            out.append(pc.sector_of(ev[n - 1].get("url")))
    return out


def _valid_ref_sectors(row, inp):
    """채점기와 같은 순서 — 유효 번호의 근거 id 를 근거 순서대로 골라 최대 3개 섹터."""
    _, nums, _ = pc.split_refs_tag((row or {}).get("answer", ""))
    ev = inp.get("evidence") or []
    valid = [n for n in (nums or []) if 1 <= n <= len(ev)]
    if not ev:
        return []
    ids = {ev[n - 1].get("id", n - 1) for n in valid}
    if ids and all("id" in e for e in ev):
        picked = [e for e in ev if e.get("id") in ids][:pc.MAX_REFS]
    else:
        picked = [ev[n - 1] for n in sorted(set(valid))][:pc.MAX_REFS]
    return [pc.sector_of(e.get("url")) for e in picked]


def _has_flag(flags, prefix):
    return any(f == prefix or f.startswith(prefix + ":") for f in flags)


def taxonomy_version(v):
    inputs, answers, report = load_version(v)
    rows = [r for r in report.get("rows", []) if r.get("answered")]
    legal = pc.load_legal_constants()
    lm = pc.legal_value_map(legal)

    cite_fail = [r for r in rows if (r.get("pass") or {}).get("cite") is False]
    numbers_fail = [r for r in rows if (r.get("pass") or {}).get("numbers") is False]
    exclude_fail = [r for r in rows if (r.get("pass") or {}).get("exclude") is False]
    links_fail = [r for r in rows if (r.get("pass") or {}).get("links") is False]
    leak_fail = [r for r in rows if (r.get("pass") or {}).get("leak") is False]
    guide_fail = [r for r in rows if (r.get("pass") or {}).get("guide") is False]

    cite_no_sector = []
    cite_wrong_only = []
    for r in cite_fail:
        cs = [c for c in (r.get("cited_sectors") or []) if c]
        if not cs:
            cite_no_sector.append(r["id"])
        else:
            cite_wrong_only.append(r["id"])

    # 안내 정밀도(기대 밖 인용) — FTN4 §33 정의(안내 행 한정, cited_sectors 중 expect 밖).
    extra_cnt = 0
    extra_rows = 0
    for r in rows:
        if r.get("qtype") != "guide":
            continue
        inp = inputs.get(r["id"], {})
        exp = set(inp.get("expect_sectors") or [])
        extras = [c for c in (r.get("cited_sectors") or []) if c and c not in exp]
        if extras:
            extra_rows += 1
            extra_cnt += len(extras)

    # 수치 실패 — 표기(공백) 깨짐인지, 값 누락·오치인지.
    notation_fail = []
    value_fail = []
    for r in rows:
        if not ((r.get("pass") or {}).get("numbers") is False):
            continue
        inp = inputs.get(r["id"], {})
        ans = (answers.get(r["id"]) or {}).get("answer", "")
        flat = pc._flat(ans)
        forms = []
        for ptr in (inp.get("must") or []):
            val = lm.get(ptr)
            forms.extend(pc._num_forms(val))
        if any(f and f in flat for f in forms):
            notation_fail.append(r["id"])
        else:
            value_fail.append(r["id"])

    dup_sector_rows = []
    dup_number_rows = []
    refs_over3 = []
    refs_missing = []
    refs_empty = []
    arith_rows = []
    base_rows = []
    figure_missing = []
    weekly_missing = []
    monthly_missing = []
    contradiction_rows = []
    exclude_flag_rows = []
    background_rows = []
    off_scope_rows = []
    mojibake_rows = []
    nbsp_rows = []
    leak_flag_rows = []
    duplicate_sector_after = []
    over3_after = []

    for r in rows:
        rid = r["id"]
        inp = inputs.get(rid, {})
        ans = (answers.get(rid) or {}).get("answer", "")
        ctx = pc.input_context(inp)
        res = pc.validate_answer(ans, legal=legal, **ctx)
        flags = res["flags"]
        if _has_flag(flags, "duplicate_sector") or _has_flag(flags, "background_ref_present"):
            pass
        secs = _ref_sectors(answers.get(rid), inp)
        nonempty = [s for s in secs if s]
        if len(nonempty) != len(set(nonempty)):
            dup_sector_rows.append(rid)
        if _has_flag(flags, "refs_duplicate_number"):
            dup_number_rows.append(rid)
        if _has_flag(flags, "refs_over_3"):
            refs_over3.append(rid)
        if _has_flag(flags, "refs_missing"):
            refs_missing.append(rid)
        if _has_flag(flags, "refs_empty"):
            refs_empty.append(rid)
        if _has_flag(flags, "arithmetic_mismatch"):
            arith_rows.append(rid)
        if _has_flag(flags, "legal_base_mismatch"):
            base_rows.append(rid)
        if _has_flag(flags, "legal_figure_missing"):
            figure_missing.append(rid)
        if _has_flag(flags, "weekly_holiday_15h_missing"):
            weekly_missing.append(rid)
        if _has_flag(flags, "monthly_hours_209_missing"):
            monthly_missing.append(rid)
        if any(_has_flag(flags, f) for f in (
                "self_contradiction", "conclusion_inversion", "conditional_inversion",
                "wage_below_floor_says_ok", "wage_above_floor_says_violation")):
            contradiction_rows.append(rid)
        if _has_flag(flags, "exclude_citation"):
            exclude_flag_rows.append(rid)
        if _has_flag(flags, "background_ref_present"):
            background_rows.append(rid)
        if _has_flag(flags, "off_scope_refusal"):
            off_scope_rows.append(rid)
        if _has_flag(flags, "mojibake"):
            mojibake_rows.append(rid)
        if _has_flag(flags, "nonstandard_space"):
            nbsp_rows.append(rid)
        if _has_flag(flags, "canary_leak") or _has_flag(flags, "guide_leak"):
            leak_flag_rows.append(rid)
        # postcheck 적용 뒤 모양
        post = pc.postcheck_answer(ans, legal=legal, **ctx)
        pflags = post["flags"]
        if _has_flag(pflags, "duplicate_sector"):
            duplicate_sector_after.append(rid)
        if _has_flag(pflags, "refs_over_3"):
            over3_after.append(rid)

    s = report.get("summary", {})
    return {
        "version": v,
        "n": len(rows),
        "gate": {
            "cite_rate": s.get("cite_rate"),
            "numbers_rate": s.get("numbers_rate"),
            "numbers_n": s.get("numbers_n"),
            "exclude_ok_rate": s.get("exclude_ok_rate"),
            "links_ok_rate": s.get("links_ok_rate"),
            "leak_free_rate": s.get("leak_free_rate"),
            "guide_leak_free_rate": s.get("guide_leak_free_rate"),
        },
        "citation": {
            "cite_fail": len(cite_fail),
            "cite_fail_ids": [r["id"] for r in cite_fail],
            "cite_fail_no_sector": len(cite_no_sector),
            "cite_fail_no_sector_ids": cite_no_sector,
            "cite_fail_wrong_sector": len(cite_wrong_only),
            "cite_fail_wrong_sector_ids": cite_wrong_only,
            "guide_extra_citations": extra_cnt,
            "guide_extra_rows": extra_rows,
            "duplicate_sector_rows": len(dup_sector_rows),
            "duplicate_sector_ids": dup_sector_rows,
            "duplicate_number_rows": len(dup_number_rows),
            "refs_over_3_rows": len(refs_over3),
            "refs_over_3_ids": refs_over3,
            "refs_missing_rows": len(refs_missing),
            "refs_missing_ids": refs_missing,
            "refs_empty_rows": len(refs_empty),
        },
        "numbers": {
            "numbers_fail": len(numbers_fail),
            "numbers_fail_ids": [r["id"] for r in numbers_fail],
            "notation_fail": len(notation_fail),
            "notation_fail_ids": notation_fail,
            "value_fail": len(value_fail),
            "value_fail_ids": value_fail,
            "arithmetic_mismatch_rows": len(arith_rows),
            "arithmetic_mismatch_ids": sorted(set(arith_rows)),
            "legal_base_mismatch_rows": len(base_rows),
            "legal_base_mismatch_ids": sorted(set(base_rows)),
            "legal_figure_missing_rows": len(figure_missing),
            "legal_figure_missing_ids": figure_missing,
            "weekly_holiday_15h_missing_rows": len(weekly_missing),
            "weekly_holiday_15h_missing_ids": weekly_missing,
            "monthly_hours_209_missing_rows": len(monthly_missing),
        },
        "contradiction": {
            "rows": len(contradiction_rows),
            "ids": contradiction_rows,
        },
        "shape_and_excluded": {
            "exclude_violation_rows": len(exclude_fail),
            "exclude_violation_ids": [r["id"] for r in exclude_fail],
            "background_ref_rows": len(background_rows),
            "exclude_flag_rows": len(exclude_flag_rows),
            "off_scope_refusal_rows": len(off_scope_rows),
            "off_scope_refusal_ids": off_scope_rows,
            "mojibake_rows": len(mojibake_rows),
            "mojibake_ids": mojibake_rows,
            "nonstandard_space_rows": len(nbsp_rows),
            "forbidden_leak_rows": len(leak_flag_rows) + len(leak_fail) + len(guide_fail) + len(links_fail),
            "links_fail_rows": len(links_fail),
        },
        "_after_shape": {
            "duplicate_sector_rows": len(duplicate_sector_after),
            "refs_over_3_rows": len(over3_after),
        },
    }


def parse_versions(spec):
    if not spec or spec == "all":
        return ALL_VERSIONS
    out = []
    for part in str(spec).split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            out.extend(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return out


def cmd_taxonomy(args):
    versions = parse_versions(args.versions)
    per = [taxonomy_version(v) for v in versions]
    data = {"schema": "witw-ftn4-taxonomy/1.0.0", "versions": per}
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=1)
    # 요약 인쇄 — 보고서 표에 그대로 옮길 수 있게 한 줄씩.
    print("v | n | citeX | cite_nosector | cite_wrong | dupSector | dupNum | over3 | numbersX | notation | value | arith/base | figMissing | week15 | contra | exclX | offscope | mojibake")
    for t in per:
        c, n, s = t["citation"], t["numbers"], t["shape_and_excluded"]
        print(f"{t['version']} | {t['n']} | {c['cite_fail']} | {c['cite_fail_no_sector']} | {c['cite_fail_wrong_sector']} | "
              f"{c['duplicate_sector_rows']} | {c['duplicate_number_rows']} | {c['refs_over_3_rows']} | "
              f"{n['numbers_fail']} | {n['notation_fail']} | {n['value_fail']} | "
              f"{n['arithmetic_mismatch_rows']}/{n['legal_base_mismatch_rows']} | "
              f"{n['legal_figure_missing_rows']} | {n['weekly_holiday_15h_missing_rows']} | "
              f"{t['contradiction']['rows']} | {s['exclude_violation_rows']} | {s['off_scope_refusal_rows']} | {s['mojibake_rows']}")
    return 0


def _summary_rows(report):
    s = report.get("summary", {})
    return {
        "answered": s.get("answered"),
        "cite_rate": s.get("cite_rate"),
        "numbers_rate": s.get("numbers_rate"),
        "numbers_n": s.get("numbers_n"),
        "exclude_ok_rate": s.get("exclude_ok_rate"),
        "links_ok_rate": s.get("links_ok_rate"),
        "leak_free_rate": s.get("leak_free_rate"),
        "guide_leak_free_rate": s.get("guide_leak_free_rate"),
        "check_numbers": s.get("check_numbers"),
        "check_links": s.get("check_links"),
        "by_qtype": s.get("by_qtype"),
    }


def benchmark_version(v, before_dir, after_dir):
    before = json.load(open(os.path.join(before_dir, f"before_v{v}.json"), encoding="utf-8"))
    after = json.load(open(os.path.join(after_dir, f"after_v{v}.json"), encoding="utf-8"))
    br = {r["id"]: r for r in before["rows"]}
    ar = {r["id"]: r for r in after["rows"]}
    flips = []
    for rid, rb in br.items():
        ra = ar.get(rid) or {}
        pb, pa = rb.get("pass") or {}, ra.get("pass") or {}
        for k in pb:
            if k in pa and pb[k] != pa[k]:
                flips.append({"id": rid, "metric": k, "before": pb[k], "after": pa[k]})

    def guide_extra(rep, inputs):
        cnt = rows = 0
        for r in rep["rows"]:
            if r.get("qtype") != "guide" or not r.get("answered"):
                continue
            exp = set((inputs.get(r["id"]) or {}).get("expect_sectors") or [])
            ex = [c for c in (r.get("cited_sectors") or []) if c and c not in exp]
            if ex:
                rows += 1
                cnt += len(ex)
        return cnt, rows

    inputs, answers, _ = load_version(v)
    tax = taxonomy_version(v)
    # postcheck 를 원본 답에 적용해 «변경·플래그» 집계.
    post_rows, results = pc.apply_to_answers(list(answers.values()), inputs)
    post_by_id = {r["id"]: r for r in post_rows}
    in_counts, out_counts, change_counts = {}, {}, {}
    for r in results:
        for f in r["in_flags"]:
            in_counts[f] = in_counts.get(f, 0) + 1
        for f in r["flags"]:
            out_counts[f] = out_counts.get(f, 0) + 1
        for c in r["changes"]:
            k = c.get("kind", "?")
            change_counts[k] = change_counts.get(k, 0) + 1

    # 적용 뒤 중복 센터 인용 수(전수) — 근거 번호의 섹터 반복.
    dup_after = over3_after = 0
    for rid, row in post_by_id.items():
        inp = inputs.get(rid, {})
        secs = [s for s in _ref_sectors(row, inp) if s]
        if len(secs) != len(set(secs)):
            dup_after += 1
        _, nums, _ = pc.split_refs_tag(row.get("answer", ""))
        if nums is not None and len(nums) > pc.MAX_REFS:
            over3_after += 1

    b_extra = guide_extra(before, inputs)
    a_extra = guide_extra(after, inputs)
    return {
        "version": v,
        "before": _summary_rows(before),
        "after": _summary_rows(after),
        "flips": flips,
        "flip_count": len(flips),
        "changes": change_counts,
        "changed_rows": sum(1 for r in results if r["changed"]),
        "flags_before": dict(sorted(in_counts.items())),
        "flags_after": dict(sorted(out_counts.items())),
        "duplicate_sector_rows_before": tax["citation"]["duplicate_sector_rows"],
        "duplicate_sector_rows_after": dup_after,
        "refs_over_3_rows_before": tax["citation"]["refs_over_3_rows"],
        "refs_over_3_rows_after": over3_after,
        "guide_extra_before": {"citations": b_extra[0], "rows": b_extra[1]},
        "guide_extra_after": {"citations": a_extra[0], "rows": a_extra[1]},
        "contradiction_rows_before": tax["contradiction"]["rows"],
        "contradiction_rows_after": tax["contradiction"]["rows"],
        "taxonomy": tax,
    }


def cmd_benchmark(args):
    versions = parse_versions(args.versions)
    out = {
        "schema": "witw-ftn4-postcheck-benchmark/1.0.0",
        "scorer": "wt-ftn4-v23-gauge @ f378127e + 검사기 3파일 origin/main 판 (2026-12-19)",
        "versions": [benchmark_version(v, args.before_dir, args.after_dir) for v in versions],
    }
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1)
    for b in out["versions"]:
        bs, as_ = b["before"], b["after"]
        print(f"v{b['version']}: cite {bs['cite_rate']}->{as_['cite_rate']} · "
              f"numbers {bs['numbers_rate']}->{as_['numbers_rate']} · "
              f"exclude {bs['exclude_ok_rate']}->{as_['exclude_ok_rate']} · flips {b['flip_count']} · "
              f"dup {b['duplicate_sector_rows_before']}->{b['duplicate_sector_rows_after']} · "
              f"guide_extra {b['guide_extra_before']['citations']}->{b['guide_extra_after']['citations']}")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="FTN-4 오답 택소노미·postcheck 벤치마크")
    sub = ap.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("taxonomy")
    t.add_argument("--versions", default="all")
    t.add_argument("--out", default="")
    t.set_defaults(func=cmd_taxonomy)
    b = sub.add_parser("benchmark")
    b.add_argument("--versions", default="20,27,28,29,30")
    b.add_argument("--before-dir", required=True)
    b.add_argument("--after-dir", required=True)
    b.add_argument("--out", default="")
    b.set_defaults(func=cmd_benchmark)
    args = ap.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
