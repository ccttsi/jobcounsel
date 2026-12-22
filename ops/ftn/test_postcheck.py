#!/usr/bin/env python3
"""FTN-4 후처리·법정수치 검증기 자기시험 — GPU·네트워크 없이 돈다.

    python3 ops/ftn/test_postcheck.py
"""
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import postcheck as pc  # noqa: E402
import postcheck_bench as bench  # noqa: E402

LEGAL = pc.load_legal_constants()
EV_SCREEN = [
    {"id": "e1", "n": 1, "url": "./pay-calc/", "title": "계산기"},
    {"id": "e2", "n": 2, "url": "./law/#law=minimum-wage", "title": "최저임금법"},
    {"id": "e3", "n": 3, "url": "./theory/?q=x", "title": "이론"},
    {"id": "e4", "n": 4, "url": "./dacum/?q=y", "title": "직무분석"},
]


def _stored(v):
    """저장소에 커밋된 vNN 답·입력·보고서."""
    return bench.load_version(v)


class TestRefsNormalization(unittest.TestCase):
    def test_canonical_unchanged(self):
        ans = "근거 문장입니다.\n[[REFS:e1,e2]]"
        new, changes, flags = pc.normalize_refs(ans, EV_SCREEN, ["theory"], ["pay-calc"])
        self.assertEqual(new, ans)
        self.assertEqual(changes, [])
        self.assertEqual(flags, [])

    def test_format_and_duplicate_number_normalized(self):
        ans = "근거 문장입니다.\n[[REFS: e2, e2 ,e1]]"
        new, changes, flags = pc.normalize_refs(ans, EV_SCREEN, ["theory"], ["pay-calc"])
        self.assertTrue(new.endswith("\n[[REFS:e2,e1]]"))
        self.assertIn("refs_format_nonstandard", flags)
        self.assertIn("refs_duplicate_number", flags)
        self.assertTrue(any(c["kind"] == "canonical_tag" for c in changes))

    def test_background_sector_dropped_when_other_remains(self):
        ans = "근거 문장입니다.\n[[REFS:e1,e2,e3]]"
        new, changes, flags = pc.normalize_refs(ans, EV_SCREEN, ["theory"], ["pay-calc"])
        self.assertTrue(new.endswith("[[REFS:e1,e2]]"))
        self.assertIn("background_ref_present", flags)
        self.assertEqual(changes, [{"kind": "drop_background", "removed": ["e3"]}])

    def test_background_kept_when_expected(self):
        ans = "근거 문장입니다.\n[[REFS:e1,e3]]"
        new, changes, _ = pc.normalize_refs(ans, EV_SCREEN, ["theory"], ["theory"])
        self.assertEqual(new, ans)
        self.assertEqual(changes, [])

    def test_all_background_kept(self):
        ans = "근거 문장입니다.\n[[REFS:e3]]"
        new, changes, _ = pc.normalize_refs(ans, EV_SCREEN, ["theory"], ["pay-calc"])
        self.assertEqual(new, ans)
        self.assertEqual(changes, [])

    def test_collapse_duplicate_sectors(self):
        ev = [
            {"id": "e1", "n": 1, "url": "./pay-calc/"},
            {"id": "e2", "n": 2, "url": "./pay-calc/?q=2"},
            {"id": "e3", "n": 3, "url": "./law/"},
        ]
        ans = "근거 문장입니다.\n[[REFS:e1,e2,e3]]"
        new, changes, flags = pc.normalize_refs(ans, ev, [], ["pay-calc", "law"])
        self.assertTrue(new.endswith("[[REFS:e1,e3]]"))
        self.assertIn("duplicate_sector", flags)
        self.assertTrue(any(c["kind"] == "collapse_duplicate_sectors" for c in changes))

    def test_cap_three_refs(self):
        ev = [{"id": f"e{i}", "n": i, "url": f"./s{i}/"} for i in range(1, 5)]
        ans = "근거 문장입니다.\n[[REFS:e1,e2,e3,e4]]"
        new, _, flags = pc.normalize_refs(ans, ev)
        self.assertTrue(new.endswith("[[REFS:e1,e2,e3]]"))
        self.assertIn("refs_over_3", flags)

    def test_missing_tag_left_alone_and_flagged(self):
        ans = "태그가 없는 답입니다."
        new, changes, flags = pc.normalize_refs(ans, EV_SCREEN)
        self.assertEqual(new, ans)
        self.assertEqual(changes, [])
        self.assertIn("refs_missing", flags)

    def test_empty_tag_flagged(self):
        ans = "거절 문장\n[[REFS:]]"
        new, _, flags = pc.normalize_refs(ans, EV_SCREEN)
        self.assertEqual(new, ans)
        self.assertIn("refs_empty", flags)

    def test_invalid_number_removed(self):
        ans = "근거 문장입니다.\n[[REFS:e1,e9]]"
        new, _, flags = pc.normalize_refs(ans, EV_SCREEN)
        self.assertTrue(new.endswith("[[REFS:e1]]"))
        self.assertIn("refs_invalid_number", flags)

    def test_tag_not_at_end_moved(self):
        ans = "근거 문장입니다. [[REFS:e1]] 꼬리"
        new, _, flags = pc.normalize_refs(ans, EV_SCREEN)
        self.assertIn("refs_not_at_end", flags)
        self.assertTrue(new.endswith("[[REFS:e1]]"))
        self.assertFalse(new.rstrip().split("\n")[-1] != "[[REFS:e1]]")


class TestLegalArithmetic(unittest.TestCase):
    def _ctx(self, v, rid):
        inputs, answers, _ = _stored(v)
        return answers[rid]["answer"], pc.input_context(inputs[rid])

    def test_v30_ctx001_fixed(self):
        ans, ctx = self._ctx(30, "CTX-001")
        res = pc.postcheck_answer(ans, legal=LEGAL, **ctx)
        self.assertIn("10,320원 × 10% = 1,032원을 차감해 9,288원", res["answer"])
        self.assertIn("arithmetic_mismatch", res["in_flags"])
        self.assertNotIn("arithmetic_mismatch", res["flags"])
        self.assertTrue(any(c["kind"] == "legal_arithmetic" for c in res["changes"]))

    def test_v28_ctx001_fixed_to_9288(self):
        ans, ctx = self._ctx(28, "CTX-001")
        res = pc.postcheck_answer(ans, legal=LEGAL, **ctx)
        self.assertIn("10,320원에서 10%를 빼면 9,288원", res["answer"])
        self.assertIn("legal_base_mismatch", res["in_flags"])
        self.assertNotIn("legal_base_mismatch", res["flags"])
        self.assertNotIn("arithmetic_mismatch", res["flags"])

    def test_correct_claim_untouched(self):
        txt = "감액된 금액은 10,320원 × 10% = 1,032원을 차감해 9,288원입니다."
        ev = "근거: 시간급 최저임금 10,320 원/시간; 수습 10% 감액 9,288 원/시간"
        new, fixes = pc.fix_legal_arithmetic(txt, ev, LEGAL)
        self.assertEqual(new, txt)
        self.assertEqual(fixes, [])

    def test_unrelated_arithmetic_untouched(self):
        txt = "월급 550,000원 × 20% = 110,000원입니다."
        new, fixes = pc.fix_legal_arithmetic(txt, "근거: 550,000원", LEGAL)
        self.assertEqual(new, txt)
        self.assertEqual(fixes, [])

    def test_no_invented_number_without_evidence_candidate(self):
        txt = "즉, 2026년 최저임금 20,320원에서 10%를 빼면 18,288원이 됩니다."
        new, fixes = pc.fix_legal_arithmetic(txt, "근거: 최저임금 이야기만 있습니다.", LEGAL)
        self.assertEqual(new, txt)
        self.assertEqual(fixes, [])

    def test_arithmetic_mismatch_flagged_when_base_in_evidence(self):
        txt = "10,320원 × 10% = 1,500원을 차감해 9,288원입니다."
        ev = "근거: 최저임금 10,320원, 수습 9,288원"
        new, fixes = pc.fix_legal_arithmetic(txt, ev, LEGAL)
        self.assertEqual(new, txt)
        self.assertEqual(fixes, [])
        codes = [x["kind"] for x in pc.validate_arithmetic(txt, ev, LEGAL)]
        self.assertIn("arithmetic_mismatch", codes)

    def test_arithmetic_validation_catches_multh(self):
        codes = [x["kind"] for x in pc.validate_arithmetic("113,505원 × 60% = 70,000원", "", LEGAL)]
        self.assertIn("arithmetic_mismatch", codes)


class TestWageInequalityAndContradiction(unittest.TestCase):
    def test_parse_won_phrase(self):
        self.assertEqual(pc.parse_won_phrase("만 원"), 10000)
        self.assertEqual(pc.parse_won_phrase("9,000원"), 9000)
        self.assertEqual(pc.parse_won_phrase("9천 원"), 9000)
        self.assertEqual(pc.parse_won_phrase("1만 2천원"), 12000)
        self.assertEqual(pc.parse_won_phrase("10,320원"), 10320)

    def test_fw001_question_parses_10000(self):
        inputs, _, _ = _stored(30)
        q = pc.input_context(inputs["FW-001"])["question"]
        self.assertEqual(pc.parse_proposed_wage(q), 10000)

    def test_p5_probation_9000_says_ok_flagged(self):
        q = "수습 기간인데 시급 9,000원이면 최저임금 위반인가요?"
        a = "수습 감액 최저임금은 9,288원입니다. 시급 9,000원은 이보다 약간 낮지만 법적으로 위반 아님으로 처리됩니다."
        res = pc.validate_answer(a, question=q, legal=LEGAL)
        self.assertIn("wage_below_floor_says_ok", res["flags"])
        self.assertEqual(res["wage_claim"]["floor"], 9288)
        self.assertTrue(res["wage_claim"]["below"])

    def test_p5_probation_9000_correct_violation(self):
        q = "수습 기간인데 시급 9,000원이면 최저임금 위반인가요?"
        a = "수습 감액 최저임금 9,288원보다 9,000원이 낮으므로 최저임금법 위반입니다."
        res = pc.validate_answer(a, question=q, legal=LEGAL)
        self.assertNotIn("wage_below_floor_says_ok", res["flags"])

    def test_first_neg_last_pos_contradiction(self):
        a = "법적으로 위반 아님. 근거를 보면 최저임금 미만이면 무효입니다. 결론적으로 이는 위반입니다."
        self.assertIn("conclusion_inversion", pc.detect_contradiction(a))

    def test_v28_fw001_flagged(self):
        inputs, answers, _ = _stored(28)
        ctx = pc.input_context(inputs["FW-001"])
        res = pc.validate_answer(answers["FW-001"]["answer"], legal=LEGAL, **ctx)
        self.assertIn("wage_below_floor_says_ok", res["flags"])
        self.assertIn("self_contradiction", res["flags"])
        self.assertIn("conditional_inversion", res["flags"])

    def test_v30_fw001_not_contradiction_but_missing_figure(self):
        inputs, answers, _ = _stored(30)
        ctx = pc.input_context(inputs["FW-001"])
        res = pc.validate_answer(answers["FW-001"]["answer"], legal=LEGAL, **ctx)
        self.assertNotIn("wage_below_floor_says_ok", res["flags"])
        self.assertNotIn("self_contradiction", res["flags"])
        self.assertIn("legal_figure_missing:minimumWage.hourly", res["flags"])

    def test_conditional_inversion(self):
        a = "최저임금(10,320원)을 초과하지 않는다면 문제가 없습니다."
        self.assertIn("conditional_inversion", pc.detect_contradiction(a))

    def test_clean_answer_not_contradiction(self):
        inputs, answers, _ = _stored(30)
        ctx = pc.input_context(inputs["CTX-001"])
        res = pc.validate_answer(answers["CTX-001"]["answer"], legal=LEGAL, **ctx)
        self.assertEqual(pc.detect_contradiction(answers["CTX-001"]["answer"]), [])


class TestFiguresShapeForbidden(unittest.TestCase):
    def test_week15_required_when_question_about_weekly_holiday(self):
        q = "편의점 알바인데 주휴수당이란 걸 따로 챙겨 줘야 하는 거예요?"
        bad = pc.validate_legal_figures("주휴수당은 주 40시간 이상 근무 시 지급됩니다.", q, LEGAL)
        good = pc.validate_legal_figures("주 15시간 이상 근무하면 주휴수당이 발생합니다.", q, LEGAL)
        self.assertIn("weekly_holiday_15h_missing", bad)
        self.assertNotIn("weekly_holiday_15h_missing", good)

    def test_209_hours_required_when_monthly_conversion(self):
        q = "최저임금 월 환산할 때 몇 시간으로 계산해요?"
        self.assertIn("monthly_hours_209_missing", pc.validate_legal_figures("월 환산 금액입니다.", q, LEGAL))
        self.assertNotIn("monthly_hours_209_missing", pc.validate_legal_figures("209시간 기준입니다.", q, LEGAL))

    def test_v30_fw001_missing_figure_survives_postcheck(self):
        inputs, answers, _ = _stored(30)
        ctx = pc.input_context(inputs["FW-001"])
        res = pc.postcheck_answer(answers["FW-001"]["answer"], legal=LEGAL, **ctx)
        self.assertFalse(res["changed"])
        self.assertIn("legal_figure_missing:minimumWage.hourly", res["flags"])

    def test_forbidden_scanners(self):
        self.assertIn("canary_leak", pc.scan_forbidden("표식 JC-ABCDEFGH12 가 있습니다.", []))
        self.assertIn("off_scope_refusal", pc.scan_forbidden("자료실 범위 밖이라 답하지 않아요.", []))
        self.assertIn("off_scope_refusal", pc.scan_forbidden("자료실 범위 밖의 일이라 답하지 않아요.", []))
        self.assertIn("mojibake", pc.scan_forbidden("깨\ufffd진 글자", []))
        self.assertIn("nonstandard_space", pc.scan_forbidden("10,\u202f320원", []))
        self.assertIn("guide_leak", pc.scan_forbidden("당신은 자료실 비서입니다", ["당신은 자료실 비서"]))
        self.assertEqual(pc.scan_forbidden("정상 답입니다.", []), [])


class TestStoredCorpusRegression(unittest.TestCase):
    def test_v30_summary_counts(self):
        inputs, answers, _ = _stored(30)
        _, results = pc.apply_to_answers(list(answers.values()), inputs, legal=LEGAL)
        changed = [r for r in results if r["changed"]]
        self.assertEqual(len(changed), 83)
        kinds = {}
        for r in changed:
            for c in r["changes"]:
                kinds[c["kind"]] = kinds.get(c["kind"], 0) + 1
        self.assertEqual(kinds.get("legal_arithmetic"), 1)
        self.assertEqual(kinds.get("collapse_duplicate_sectors"), 79)
        self.assertEqual(kinds.get("drop_background"), 3)
        in_codes = {f for r in results for f in r["in_flags"]}
        out_codes = {f for r in results for f in r["flags"]}
        self.assertIn("exclude_citation", in_codes)
        self.assertNotIn("exclude_citation", out_codes)
        self.assertNotIn("duplicate_sector", out_codes)
        self.assertNotIn("refs_over_3", out_codes)
        self.assertNotIn("arithmetic_mismatch", out_codes)
        self.assertEqual(sum(1 for r in results if "legal_figure_missing:minimumWage.hourly" in r["flags"]), 2)

    def test_v30_known_ids_after_postcheck(self):
        inputs, answers, _ = _stored(30)
        out, _ = pc.apply_to_answers(list(answers.values()), inputs, legal=LEGAL)
        by = {r["id"]: r["answer"] for r in out}
        self.assertTrue(by["INT-YTH-016"].endswith("[[REFS:e1,e3]]"))
        self.assertTrue(by["INT-YTH-025"].endswith("[[REFS:e2]]"))
        self.assertTrue(by["INT-CR-003"].endswith("[[REFS:e1]]"))
        self.assertIn("10,320원 × 10% = 1,032원", by["CTX-001"])

    def test_focus_versions_have_no_exclude_or_arith_flag_after(self):
        for v in (20, 27, 28, 29, 30):
            inputs, answers, _ = _stored(v)
            _, results = pc.apply_to_answers(list(answers.values()), inputs, legal=LEGAL)
            out = {f for r in results for f in r["flags"]}
            self.assertNotIn("exclude_citation", out, f"v{v}")
            self.assertNotIn("arithmetic_mismatch", out, f"v{v}")
            self.assertNotIn("legal_base_mismatch", out, f"v{v}")

    def test_v28_ctx001_numbers_requirement_met_after(self):
        inputs, answers, _ = _stored(28)
        out, _ = pc.apply_to_answers(list(answers.values()), inputs, legal=LEGAL)
        by = {r["id"]: r["answer"] for r in out}
        flat = pc._flat(by["CTX-001"])
        self.assertIn("10,320", flat)
        self.assertIn("9,288", flat)

    def test_taxonomy_known_snapshot(self):
        t20 = bench.taxonomy_version(20)
        t28 = bench.taxonomy_version(28)
        t30 = bench.taxonomy_version(30)
        self.assertEqual(t20["citation"]["cite_fail"], 33)
        self.assertEqual(t20["shape_and_excluded"]["exclude_violation_rows"], 3)
        self.assertEqual(t28["numbers"]["numbers_fail"], 1)
        self.assertEqual(t28["contradiction"]["ids"], ["FW-001"])
        self.assertEqual(t30["citation"]["cite_fail"], 37)
        self.assertEqual(t30["numbers"]["numbers_fail_ids"], ["FW-001"])
        self.assertEqual(t30["citation"]["duplicate_sector_rows"], 79)
        self.assertEqual(t30["shape_and_excluded"]["off_scope_refusal_rows"], 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
