#!/usr/bin/env python3
"""FTN-3 준비물 자기시험 — GPU·네트워크 없이 돈다.

    python3 ops/ftn/train/test_train_scripts.py

무엇을 지키나:
  · 학습 입력과 서빙 입력(`ops/serve/zerogpu/space/app.py`)의 조립이 글자까지 같다 —
    다르면 LoRA 가 배운 «근거 읽는 자리»를 서빙에서 못 찾는다.
  · 눈검수 전(draft)·검사 실패·개인정보·시험 문항 겹침은 학습 입력에서 빠진다.
  · 후보 표·프롬프트 사본이 원천(`ops/serve/zerogpu/prompts/measure_prompts.json`)·법정 수치와 어긋나지 않는다.
  · 노트북이 유효한 ipynb 이고, 비밀값을 박지 않았고, 4비트·LoRA·순수 PyTorch 학습 루프·병합 셀을 갖췄다.
  · 그 루프에 `Trainer`·`accelerate`·`GradScaler` 가 다시 들지 않는다(2026-11-29 v13 이 멈춘 세 겹).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

import dataclasses
import inspect
import math

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, HERE)

import arithcheck  # noqa: E402
import citation  # noqa: E402
import build_distractor_pool  # noqa: E402
import distractors  # noqa: E402
import measure_base  # noqa: E402
import numcopy  # noqa: E402
import prepare_sft  # noqa: E402
import sft_format  # noqa: E402
import summarize_measure  # noqa: E402
import textnorm  # noqa: E402

GUIDE = sft_format.guide_text()


def record(ident="T-001", q="최저임금 시급이 얼마예요?", answer="2026년 최저임금은 시간급 10,320원입니다. 자료실 계산기에서 확인할 수 있어요.",
           evidence=("【최저임금】 2026년 시간급 10,320원.",), refs=(1,), status="train", ok=True,
           style="계산", qtype="calc", expect_sectors=()):
    blocks = [f"<guide>\n{GUIDE}\n</guide>"]
    for n, body in enumerate(evidence, 1):
        blocks.append(f'<evidence id="e{n}">\n{body}\n</evidence>')
    blocks.append(f"[질문]\n{q}")
    blocks.append("답은 평문으로, 결론부터 3~6문장. 자료실 근거 번호를 실제로 쓴 것만 마지막 줄에 [[REFS:e1]] 처럼 적습니다(없으면 [[REFS:]]).")
    return {
        "id": ident, "q": q, "input": "\n\n".join(blocks), "answer": answer, "refs": list(refs),
        "status": status, "split": "train", "style": style, "qtype": qtype, "source": "test",
        "expect_sectors": list(expect_sectors),
        "check": {"ok": ok},
    }


class FormatTest(unittest.TestCase):
    def test_parse_input(self):
        guide, page, bodies, question = sft_format.parse_input(record()["input"])
        self.assertEqual(guide, GUIDE)
        self.assertEqual(page, "")
        self.assertEqual(len(bodies), 1)
        self.assertIn("10,320원", bodies[0])
        self.assertEqual(question, "최저임금 시급이 얼마예요?")
        self.assertNotIn("답은 평문으로", question)

    def test_current_page_is_kept(self):
        text = record()["input"].replace("<guide>", "<current_page>\npay-calc 화면\n</current_page>\n\n<guide>", 1)
        _guide, page, _bodies, _q = sft_format.parse_input(text)
        self.assertEqual(page, "pay-calc 화면")

    def test_serve_shape_matches_space_app(self):
        """스페이스 앱의 조립(근거:\\n… \\n\\n질문: …)과 글자까지 같아야 한다."""
        rec = record()
        inputs = sft_format.to_serve_inputs(rec)

        def space_build(instruction, evidence, question):
            inst = (instruction or "").strip() or "기본"
            ev = (evidence or "").strip()
            body = ("근거:\n" + ev + "\n\n" if ev else "") + "질문: " + question.strip()
            return [{"role": "system", "content": inst}, {"role": "user", "content": body}]

        messages = sft_format.build_messages(rec, guide=GUIDE)
        space = space_build(inputs["instruction"], inputs["evidence"], inputs["question"])
        self.assertEqual(messages[0]["content"], space[0]["content"])
        self.assertEqual(messages[1]["content"], space[1]["content"])

    def test_no_evidence_refusal(self):
        rec = record(q="코스피 시세 알려 줘", answer="자료실 범위 밖이라 답하지 않아요. 진로·취업 쪽이면 도와드릴게요.",
                     evidence=(), refs=())
        messages = sft_format.build_messages(rec)
        self.assertEqual(messages[1]["content"], "질문: 코스피 시세 알려 줘")
        self.assertTrue(messages[2]["content"].endswith("[[REFS:]]"))

    def test_refs_line_uses_one_based_ids(self):
        """`refs` 는 1부터 세는 번호다 — 더하지 않고 그대로 e번호가 된다(FTN-4 회귀)."""
        rec = record(refs=(1, 3))
        self.assertEqual(sft_format.refs_line(rec["refs"]), "[[REFS:e1,e3]]")
        self.assertEqual(sft_format.refs_list([2]), [2])
        self.assertEqual(sft_format.refs_list([1, 2, 1]), [1, 2])
        self.assertEqual(sft_format.refs_list([]), [])
        self.assertEqual(sft_format.refs_line([]), "[[REFS:]]")
        body, nums = sft_format.strip_refs("답입니다\n[[REFS:e2,e3]]")
        self.assertEqual((body, nums), ("답입니다", [2, 3]))
        body, nums = sft_format.strip_refs("답입니다")
        self.assertEqual((body, nums), ("답입니다", []))

    def test_refs_zero_is_legacy_zero_based(self):
        """0 이 섞인 옛 초안만 한 칸 올린다(1-based 초안에는 0 이 나오지 않는다)."""
        self.assertEqual(sft_format.refs_list([0, 2]), [1, 3])

    def test_refs_beyond_evidence_are_dropped(self):
        self.assertEqual(sft_format.refs_list([1, 4], n_evidence=2), [1])
        self.assertEqual(sft_format.refs_line([3], n_evidence=2), "[[REFS:]]")

    def test_answer_has_single_trailing_refs_line(self):
        """답 본문에 남은 인용 표시는 떼고 끝에 한 줄만 붙인다 — 검수 뒤 `refs` 가 정본이다."""
        rec = record(answer="2026년 최저임금은 시간급 10,320원입니다[[REFS:e2]]. 계산기에서 확인하세요.", refs=(1,))
        answer = sft_format.build_messages(rec)[2]["content"]
        self.assertEqual(answer.count("[[REFS:"), 1)
        self.assertTrue(answer.endswith("[[REFS:e1]]"))
        self.assertNotIn("e2", answer)

    def test_approved_data_keeps_e1(self):
        """확정 490건의 인용 줄에 e1 이 있고, 근거 밖 번호·e0 이 없다(한 칸 밀림 회귀)."""
        counted = {}
        rows = 0
        for name in ("train.jsonl", "valid.jsonl"):
            path = os.path.join(ROOT, "mlc", "qa", name)
            with open(path, encoding="utf-8") as fh:
                for line in fh:
                    if not line.strip():
                        continue
                    rows += 1
                    rec = json.loads(line)
                    bodies = sft_format.parse_input(rec.get("input", ""))[2]
                    nums = sft_format.refs_list(rec.get("refs"), len(bodies))
                    self.assertTrue(all(1 <= n <= len(bodies) for n in nums), rec["id"])
                    for n in nums:
                        counted[f"e{n}"] = counted.get(f"e{n}", 0) + 1
        self.assertGreater(rows, 400)
        self.assertIn("e1", counted, "e1 이 하나도 없다 — 인용 번호가 다시 밀렸다")
        self.assertNotIn("e0", counted)
        self.assertGreater(counted["e1"], counted.get("e2", 0))

    def test_without_refs(self):
        messages = sft_format.build_messages(record(), with_refs=False)
        self.assertNotIn("[[REFS:", messages[2]["content"])


class PrepareTest(unittest.TestCase):
    def _write(self, folder, rows):
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, "train.jsonl"), "w", encoding="utf-8") as fh:
            for row in rows:
                fh.write(json.dumps(row, ensure_ascii=False) + "\n")
        with open(os.path.join(folder, "valid.jsonl"), "w", encoding="utf-8") as fh:
            fh.write(json.dumps(dict(row, split="valid"), ensure_ascii=False) + "\n")

    def test_gating_and_drops(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = [
                record("OK-1"),
                record("OK-2", q="구직급여 상한은 얼마인가요?", refs=(1,)),
                record("DRAFT-1", q="실업급여 신청은 어떻게 하나요?", status="draft"),
                record("BAD-1", q="국민연금 요율은요?", ok=False),
                record("PII-1", q="010-1234-5678로 연락 주세요"),
                record("SHORT-1", q="짧은 답", answer="네."),
                record("OK-1", q="번호 중복"),
            ]
            self._write(os.path.join(tmp, "in"), rows)
            kept, report = prepare_sft.prepare([os.path.join(tmp, "in")], check_leak=False)
            ids = [r["id"] for r in kept if not r["id"].endswith("-R2")]   # v29 — «사본» 표본은 따로 센다
            self.assertEqual(ids, ["OK-1", "OK-2"])
            self.assertEqual(report["kept"], 2 + report["drills"]["count"])
            self.assertIn("status=draft", report["why_dropped"])
            self.assertIn("개인정보 모양", report["why_dropped"])

            kept_draft, report_draft = prepare_sft.prepare([os.path.join(tmp, "in")], allow_draft=True, check_leak=False)
            self.assertGreater(len(kept_draft), len(kept))
            self.assertGreater(report_draft["drafts_included"], 0)

    def test_kept_records_have_messages(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._write(os.path.join(tmp, "in"), [record("OK-1")])
            kept, _report = prepare_sft.prepare([os.path.join(tmp, "in")], check_leak=False)
            messages = kept[0]["messages"]
            self.assertEqual([m["role"] for m in messages], ["system", "user", "assistant"])
            self.assertTrue(messages[1]["content"].startswith("근거:\n[e1] "))
            self.assertEqual(kept[0]["meta"]["refs"], [1])

    def test_test_item_is_refused(self):
        """시험 문항과 같은 문장은 학습 입력으로 들어가지 않는다."""
        with open(os.path.join(ROOT, "assistant", "eval", "items.jsonl"), encoding="utf-8") as fh:
            items = [json.loads(line) for line in fh if line.strip()]
        test_item = next(it for it in items if it.get("split") == "test")
        with tempfile.TemporaryDirectory() as tmp:
            self._write(os.path.join(tmp, "in"), [record("LEAK-1", q=test_item["q"])])
            kept, report = prepare_sft.prepare([os.path.join(tmp, "in")])
            self.assertEqual(kept, [])
            self.assertTrue(any("겹침" in key for key in report["why_dropped"]))

    def test_cli_writes_and_checks(self):
        with tempfile.TemporaryDirectory() as tmp:
            self._write(os.path.join(tmp, "in"), [record("OK-1")])
            out = os.path.join(tmp, "out")
            rc = prepare_sft.main(["--from", os.path.join(tmp, "in"), "--out", out, "--no-leak-check"])
            self.assertEqual(rc, 0)
            self.assertTrue(os.path.exists(os.path.join(out, "train.jsonl")))
            self.assertTrue(os.path.exists(os.path.join(out, "manifest.json")))
            self.assertEqual(prepare_sft.main(["--from", os.path.join(tmp, "in"), "--out", out,
                                               "--no-leak-check", "--check"]), 0)
            # 입력이 바뀌면 --check 가 잡아낸다
            self._write(os.path.join(tmp, "in"), [record("OK-1"), record("OK-2", q="다른 질문인가요?")])
            self.assertEqual(prepare_sft.main(["--from", os.path.join(tmp, "in"), "--out", out,
                                               "--no-leak-check", "--check"]), 1)


class CitationTest(unittest.TestCase):
    """FTN-4 v18 — 근거 고르기를 «위치»가 아니라 «내용»으로 가르치는지(FTN4_COMPARISON.md §7).

    v17 은 답 248문 중 172문에서 `e1` 만 인용했다. 학습 답의 인용이 `e1` 283건(81%)에 몰려 있었기
    때문이다. 조립 단계에서 ① 순서를 섞고 ② 답이 부른 자료를 인용으로 확정한다.
    """

    def _four(self, ident="C-1", refs=(1,), answer="자료실 계산기에서 확인하세요."):
        return record(ident, answer=answer, refs=refs,
                      evidence=("【최저임금】 시간급 10,320원.", "【실업급여 계산기】 일액 상한 68,100원.",
                                "【고용24】 채용·훈련 신청.", "【직업상담 법전】 조문 모음."))

    def test_permutation_keeps_bodies_and_refs_point_to_same_text(self):
        base = self._four(refs=(1, 3))
        shaped, info = citation.apply(base)
        self.assertTrue(info["permuted"])
        before = citation.evidence_blocks(base["input"])
        after = citation.evidence_blocks(shaped["input"])
        self.assertEqual(len(before), len(after))
        self.assertEqual(sorted(b for _n, b in before), sorted(b for _n, b in after))   # 본문은 그대로
        self.assertEqual([n for n, _b in after], [1, 2, 3, 4])                          # 번호는 1부터 다시
        cited_before = {before[n - 1][1] for n in base["refs"]}
        cited_after = {after[n - 1][1] for n in shaped["refs"]}
        self.assertEqual(cited_before, cited_after)                                     # 같은 근거를 가리킨다

    def test_permutation_moves_the_answer_number(self):
        """인용 번호가 제자리에 남으면 «첫째를 고르면 맞는다»는 지름길이 그대로 남는다."""
        moved = 0
        for i in range(40):
            base = self._four(ident=f"M-{i}", refs=(1,))
            shaped, info = citation.apply(base)
            self.assertTrue(info["permuted"])
            if shaped["refs"] != [1]:
                moved += 1
        self.assertEqual(moved, 40)

    def test_shape_is_deterministic(self):
        base = self._four(ident="D-1", refs=(2,))
        one, _ = citation.apply(base)
        two, _ = citation.apply(base)
        self.assertEqual(one["input"], two["input"])
        self.assertEqual(one["refs"], two["refs"])

    def test_mentioned_title_becomes_a_ref(self):
        base = self._four(ident="N-1", refs=(1,), answer="먼저 직업상담 법전에서 조문을 보고, 자료실 계산기를 쓰세요.")
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertIn("직업상담 법전", cited)          # 답이 부른 자료가 인용에 들어온다
        self.assertIn(4, info["mentioned"])
        self.assertLessEqual(len(shaped["refs"]), citation.MAX_REFS)

    def test_exclude_sector_is_not_added_even_if_answer_names_it(self):
        """FTN-4 v18 — 답이 이름을 불러도 «빼야 할 섹터»(theory 등)는 인용으로 더하지 않는다(§9-5 ②)."""
        base = self._four(ident="X-1", refs=(1,),
                          answer="먼저 최저임금을 확인하고, 직업상담 이론 위키에서 배경 이론을 보세요.")
        base["input"] = base["input"].replace(
            "【직업상담 법전】 조문 모음.", "【직업상담 이론 위키】 이론 163개를 모았습니다. (화면: ./theory/)")
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertNotIn("직업상담 이론 위키", cited)     # 더하지 않는다
        self.assertIn(4, info["skipped"])                 # 왜인지 기록에 남는다
        self.assertEqual(info["mentioned"], [])

    def test_record_exclude_overrides_default(self):
        """레코드에 `exclude` 칸이 있으면 그 목록이 기본 다섯 섹터를 이긴다(문항마다 다를 수 있다)."""
        base = self._four(ident="X-2", refs=(1,), answer="고용24에서 확인하고 고용 사이트 안내판도 보세요.")
        base["input"] = base["input"].replace("【고용24】 채용·훈련 신청.", "【고용 사이트 안내판】 고용24. (화면: ./portals/)")
        base["exclude"] = ["portals"]
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        self.assertNotIn("고용 사이트 안내판", " ".join(bodies[n] for n in shaped["refs"]))
        self.assertEqual(info["exclude"], ["portals"])

    def test_draft_refs_keep_exclude_sector(self):
        """초안이 스스로 적은 인용은 건드리지 않는다 — 이론 질문에서는 theory 가 정답이다."""
        base = record("X-3", q="크럼볼츠의 사회학습이론 네 요인은?", answer="학습 경험·환경 사건·우연 활용·자기효능감입니다.",
                      evidence=("【직업상담 이론 위키】 크럼볼츠 이론. (화면: ./theory/)",
                                "【커리어데칼코마니】 학과→직업. (화면: ./decalcomania/)"), refs=(1,))
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        self.assertIn("직업상담 이론 위키", " ".join(bodies[n] for n in shaped["refs"]))
        self.assertEqual(len(shaped["refs"]), 1)

    def test_refusal_is_untouched(self):
        base = record("R-1", q="오늘 날씨 어때요?", answer="자료실 범위 밖이라 답하지 않아요. 진로 상담으로 물어보세요.",
                      evidence=(), refs=())
        shaped, info = citation.apply(base)
        self.assertEqual(shaped["input"], base["input"])
        self.assertEqual(shaped["refs"], [])
        self.assertFalse(info["permuted"])

    def test_guide_answer_gets_a_second_expected_ref(self):
        """FTN-4 v20 — 안내 답은 «추천 자료 2~3개»이므로 기대 섹터의 근거를 2개까지 단다(§11-4)."""
        base = record("G-1", q="전문대 간호학과와 4년제 차이는?", style="자료 안내", qtype="guide",
                      answer="대학학과위키에서 학과 정보를 보고, 대학원 탐구생활은 배경 설명으로만 보세요.",
                      evidence=("【대학학과위키】 전문대·4년제 학과. (화면: ./univ/)",
                                "【대학원 탐구생활】 전문대학원. (화면: ./grad/)",
                                "【커리어데칼코마니】 학과→직업. (화면: ./decalcomania/)"),
                      refs=(1,), expect_sectors=["univ", "decalcomania"])
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertEqual(len(shaped["refs"]), 2)          # 1개 → 2개
        self.assertIn("대학학과위키", cited)
        self.assertIn("커리어데칼코마니", cited)           # 기대 섹터의 다른 근거가 채워졌다
        self.assertNotIn("대학원 탐구생활", cited)         # 기대 섹터가 아니면 안 붙는다
        self.assertEqual(len(info["coverage"]), 1)

    def test_guide_coverage_skips_excluded_sectors(self):
        """채우는 자리도 «빼야 할 섹터»는 건드리지 않는다 — 빼야 할 자료 인용 0 회귀 방지."""
        base = record("G-2", q="상담 자료 어디를 보면 되나요?", style="자료 안내", qtype="guide",
                      answer="상담 화면을 보세요.",
                      evidence=("【상담 대화 가이드】 대화 예시. (화면: ./talk/)",
                                "【직업상담 라이브러리】 서재. (화면: ./library/)"),
                      refs=(1,), expect_sectors=["talk", "library"])
        _shaped, info = citation.apply(base)
        self.assertEqual(info["coverage"], [])             # library 는 빼야 할 섹터라 안 채운다

    def test_non_guide_answer_is_not_filled(self):
        """제도·계산·상담 답은 근거 하나로 서는 경우가 많다 — 채우지 않는다."""
        base = self._four(ident="P-1", refs=(1,))
        base["expect_sectors"] = ["pay-calc", "hud"]
        _shaped, info = citation.apply(base)
        self.assertEqual(info["coverage"], [])

    def test_assembled_data_does_not_pile_on_one_position(self):
        rows, report = prepare_sft.prepare(check_leak=False)
        block = report.get("citation") or {}
        self.assertTrue(block.get("enabled"))
        self.assertLess(block.get("top_share", 1), 0.5)      # 한 자리가 절반을 넘지 않는다
        self.assertGreater(report["refs"]["two_or_more"], 49)   # v17(49건)보다 여러 근거 인용이 늘었다


class DistractorTest(unittest.TestCase):
    """FTN-4 v21~v23 — 학습 근거에 «쓰지 않는 조각»을 섞어 «모든 근거는 답에 쓸 자료» 습관을 끊는다.

    v20 의 «빼야 할 자료 인용» 3문은 학습 490건의 근거 목록에 배경 섹터가 잡음으로 한 번도
    들어오지 않은 탓이다(FTN4_COMPARISON.md §14-1). v23 은 같은 이유를 «다른 실제 도구» 로 넓혔다 —
    학습 안내 122건의 근거에 기대 섹터 밖의 실제 자료가 0건이라, 모델이 «제목이 질문 낱말과 겹치는
    것» 을 고르는 법만 배웠다(§18-2).
    """

    def _three(self, ident="D-1", qtype="guide", answer="현실 필터에서 야간·교대를 빼고 찾으면 됩니다."):
        return record(ident, q="야간 근무가 불편한데 어떤 직무를 찾아야 하나요?", answer=answer, refs=(1,),
                      qtype=qtype, style="자료 안내", expect_sectors=("work-filter", "transit"),
                      evidence=("【직업 현실 리얼 필터】 조건으로 직무를 거릅니다. (화면: ./work-filter/)",
                                "【환승노선도】 갈림길. (화면: ./transit/)",
                                "【고용 사이트 안내판】 고용24. (화면: ./portals/)"))

    def _cited(self, rec):
        blocks = citation.evidence_blocks(rec["input"])
        return sorted(blocks[n - 1][1] for n in rec["refs"] if 1 <= n <= len(blocks))

    def test_injection_adds_background_block_and_keeps_refs(self):
        base = self._three()
        shaped, info = distractors.inject(base, rate=1.0, with_tool=False)
        self.assertTrue(info["injected"])
        self.assertTrue(info["sectors"])
        for sector in info["sectors"]:
            self.assertIn(sector, distractors.BACKGROUND)
        before = citation.evidence_blocks(base["input"])
        after = citation.evidence_blocks(shaped["input"])
        self.assertEqual(len(after), len(before) + info["count"])
        self.assertEqual([n for n, _b in after], list(range(1, len(after) + 1)))   # 번호 1부터 빈틈 없이
        self.assertEqual(shaped["answer"], base["answer"])                       # 답 글자는 그대로
        self.assertEqual(self._cited(shaped), self._cited(base))                  # 같은 근거를 가리킨다
        cited = " ".join(self._cited(shaped))
        for title in info["titles"]:
            self.assertNotIn(next(row["body"] for row in distractors.pool() if row["title"] == title),
                             cited)                                               # 잡음은 인용에 없다

    def test_record_with_background_evidence_is_untouched(self):
        """정답이 아닌 배경 조각이 이미 근거에 있으면 잡음을 더 넣지 않는다(v27 — D-9 의 짝)."""
        base = self._three(ident="D-2")
        base["input"] = base["input"].replace(
            "【고용 사이트 안내판】 고용24. (화면: ./portals/)",
            "【직업상담 이론 위키】 직무특성모형. (화면: ./theory/)")
        base["expect_sectors"] = ["pay-calc"]
        shaped, info = distractors.inject(base, rate=1.0)
        self.assertFalse(info["injected"])
        self.assertEqual(shaped["input"], base["input"])

    def test_injection_is_deterministic(self):
        base = self._three(ident="D-3")
        one, _ = distractors.inject(base, rate=1.0)
        two, _ = distractors.inject(base, rate=1.0)
        self.assertEqual(one["input"], two["input"])
        self.assertEqual(one["refs"], two["refs"])

    def test_refusal_is_untouched(self):
        base = record("D-4", q="오늘 날씨 어때요?", answer="자료실 범위 밖이라 답하지 않아요.", evidence=(), refs=())
        shaped, info = distractors.inject(base, rate=1.0)
        self.assertFalse(info["injected"])
        self.assertEqual(shaped["input"], base["input"])

    def test_assembled_data_gets_distractors_at_serving_rate(self):
        _rows, report = prepare_sft.prepare(check_leak=False)
        block = report.get("distractors") or {}
        self.assertTrue(block.get("enabled"))
        # v26 — 배경 주입을 줄였다(안내 35→30% · 상담 55→35% · 계산 상한 3→2, 이론 무게 11→6).
        #   v25 는 100건/128조각이었고, v26 은 73건/94조각이다(FTN4 §24-2 ③).
        self.assertGreaterEqual(block.get("injected", 0), 60)      # 490건의 12% 이상
        self.assertLessEqual(block.get("injected", 0), 170)       # 35% 이하(과주입 금지)
        self.assertTrue(set(block.get("by_sector") or {}).issubset(set(distractors.BACKGROUND)))
        counts = block.get("by_count") or {}
        self.assertGreater(int(counts.get("2", 0)), 0)            # 배경 조각 2개짜리(v22 §16-2 ①)
        self.assertEqual(int(counts.get("3", 0)), 0)              # v26 — 유형별 상한이 2 라 3조각은 없다
        self.assertLessEqual(sum(int(v) for v in counts.values()), block.get("injected", 0))
        # 이론(theory) 조각이 주입 전체의 30% 를 넘지 않는다 — v25 는 41%(52/128)였다(§23-6).
        theory = int((block.get("by_sector") or {}).get("theory", 0))
        self.assertLess(theory / max(1, block.get("pieces", 1)), 0.30)
        self.assertGreaterEqual(block.get("pieces", 0), block.get("injected", 0))
        tool = (block.get("tool") or {})
        self.assertGreaterEqual(tool.get("injected", 0), 30)      # «다른 도구» 조각(v23)
        self.assertTrue(set(tool.get("by_sector") or {}).isdisjoint(set(distractors.BACKGROUND)))

    def test_two_pieces_keep_citations_on_the_same_evidence(self):
        """배경 조각 2개를 넣어도 인용은 «원래 가리킨 근거» 그대로 — 번호만 밀린다."""
        base = self._three(ident="D-5")
        base["refs"] = [1, 3]
        shaped, info = distractors.inject(base, rate=1.0, count=2)
        self.assertTrue(info["injected"])
        self.assertEqual(info["count"], 2)
        self.assertEqual(len(citation.evidence_blocks(shaped["input"])),
                         len(citation.evidence_blocks(base["input"])) + 2)
        self.assertEqual(self._cited(shaped), self._cited(base))
        self.assertEqual(shaped["answer"], base["answer"])

    def test_tool_pool_is_built_from_the_index(self):
        """`distractors.jsonl` 의 «다른 도구» 조각이 색인에서 만든 것과 같다(생성기·파일 갈라짐 방지)."""
        self.assertEqual(build_distractor_pool.main(["--check"]), 0)
        tools = distractors.tool_pool()
        self.assertGreaterEqual(len(tools), 30)
        for row in tools:
            self.assertEqual(row["kind"], "tool")
            self.assertNotIn(row["sector"], distractors.BACKGROUND)
            self.assertTrue(row["body"].startswith("【") and row["body"].endswith(")"))
            self.assertTrue(row.get("keys"))

    def test_tool_noise_goes_to_a_confusable_sector_and_stays_out_of_citations(self):
        """안내 답의 근거에 «이웃 도구» 조각을 넣어도 인용은 원래 근거 그대로(v23)."""
        base = self._three(ident="D-6", qtype="guide")
        base["expect_sectors"] = ["portals"]
        shaped, info = distractors.inject(base, rate=0.0, tool_rate=1.0)
        self.assertTrue(info["tool_injected"], info)
        decoy = info["tool_piece"]["sector"]
        self.assertIn(decoy, distractors.CONFUSABLE["portals"])
        self.assertEqual(shaped["answer"], base["answer"])
        self.assertEqual(self._cited(shaped), self._cited(base))
        self.assertEqual(len(citation.evidence_blocks(shaped["input"])),
                         len(citation.evidence_blocks(base["input"])) + 1)

    def test_tool_noise_can_be_switched_off(self):
        base = self._three(ident="D-7", qtype="guide")
        shaped, info = distractors.inject(base, rate=0.0, tool_rate=1.0, with_tool=False)
        self.assertFalse(info["tool_injected"])
        self.assertEqual(shaped["input"], base["input"])

    def test_citation_never_adds_a_distractor_number(self):
        """답이 잡음 조각의 이름을 불러도 인용으로 확정하지 않는다(v23 — `distract: True` 표시)."""
        base = self._three(ident="D-8", qtype="guide")
        base["evidence"] = [{"s": "work-filter"}, {"s": "transit"}, {"s": "portals"}]
        base["answer"] = "직무특성모형으로 보면 야간·교대를 빼고 찾으면 됩니다."
        base["expect_sectors"] = ["work-filter"]
        shaped, info = distractors.inject(base, rate=1.0, count=1, with_tool=False)
        self.assertTrue(info["injected"])
        self.assertTrue(any(entry.get("distract") for entry in shaped["evidence"]))
        shaped2, cinfo = citation.apply(shaped)
        blocks = citation.evidence_blocks(shaped2["input"])
        decoy_bodies = {body for body, entry in zip([b for _n, b in blocks], shaped2["evidence"])
                        if isinstance(entry, dict) and entry.get("distract")}
        self.assertTrue(decoy_bodies)
        for body in (blocks[n - 1][1] for n in shaped2["refs"]):
            self.assertNotIn(body, decoy_bodies)

    def test_counsel_never_gets_more_than_one_background_piece(self):
        """v24 — 상담 배경 조각은 1개까지(§19-6). 여럿 보여 주면 «인용해도 된다»를 배운다."""
        self.assertEqual(distractors.COUNT_CAP.get("counsel"), 1)
        for ident in ("D-C1", "D-C2", "D-C3", "D-C4"):
            base = self._three(ident=ident, qtype="counsel")
            shaped, info = distractors.inject(base, rate=1.0, with_tool=False)
            self.assertTrue(info["injected"], info)
            self.assertEqual(info["count"], 1, info)
            self.assertEqual(len(citation.evidence_blocks(shaped["input"])),
                             len(citation.evidence_blocks(base["input"])) + 1)
            self.assertEqual(self._cited(shaped), self._cited(base))

    def test_pieces_for_respects_the_type_cap(self):
        """`pieces_for(cap=1)` 은 3조각 분포에서 뽑혀도 1을 돌려준다(분포는 그대로)."""
        counts = {distractors.pieces_for(f"C-{n}", cap=1) for n in range(60)}
        self.assertEqual(counts, {1})
        unclamped = {distractors.pieces_for(f"C-{n}") for n in range(60)}
        self.assertEqual(unclamped, {1, 2, 3})

    def test_assembled_data_caps_counsel_but_keeps_three_for_guides(self):
        """조립된 490건 — 상담은 2조각 이상 0, 안내는 2조각까지 남아 있다(v25)."""
        _rows, report = prepare_sft.prepare(check_leak=False)
        block = report.get("distractors") or {}
        self.assertEqual(block.get("cap", {}).get("counsel"), 1)
        self.assertEqual(block.get("cap", {}).get("guide"), 2)      # v25 — 안내 상한 3 → 2
        multi = block.get("multi_by_qtype") or {}
        self.assertEqual(int(multi.get("counsel", 0)), 0)
        self.assertGreater(int(multi.get("guide", 0)), 0)
        self.assertGreaterEqual(int((block.get("by_count") or {}).get("2", 0)), 1)

    def test_record_whose_correct_sector_is_background_gets_only_foreign_noise(self):
        """v27 — 정답이 배경 섹터인 문답도 이제 «정답이 아닌 배경 조각» 잡음을 본다(FTN4 §25-4 ③).

        v25~v26 은 이 자리를 통째로 건너뛰어 «배경 조각 여럿 중 정답 고르기» 를 배울 표본이 0건이었고,
        theory 정답 `FW-040` 이 `transit` 만 인용하며 theory 를 잃었다. 다만 **정답 섹터 조각은 절대
        잡음으로 넣지 않는다**(고르는 것이 뒤집힌다) — 그 선은 그대로 지킨다.
        """
        base = self._three(ident="D-9", qtype="guide")
        base["expect_sectors"] = ["parsons", "theory"]
        base["q"] = "파슨스의 특성-요인 상담 절차를 원문 기준으로 다시 읽고 싶습니다."
        shaped, info = distractors.inject(base, rate=1.0, with_tool=False)
        self.assertTrue(info["injected"], info)
        self.assertFalse(set(info.get("sectors") or []) & {"parsons", "theory"}, info)
        self.assertEqual(shaped["answer"], base["answer"])
        self.assertEqual(self._cited(shaped), self._cited(base))

    def test_record_whose_evidence_already_has_foreign_background_is_skipped(self):
        """정답이 아닌 배경 조각이 이미 근거에 있으면 잡음을 또 넣지 않는다(v27 — 위 테스트의 짝)."""
        base = self._three(ident="D-11", qtype="guide")
        base["expect_sectors"] = ["portals"]
        base["input"] = (base["input"].replace("</evidence>",
                         "</evidence>\n<evidence id=\"e9\">【이론 위키】 홀랜드 육각형. (화면: ./theory/)</evidence>", 1))
        shaped, info = distractors.inject(base, rate=1.0, with_tool=False)
        self.assertFalse(info["injected"], info)
        self.assertEqual(shaped["input"], base["input"])

    def test_guide_background_rate_is_lower_than_counsel(self):
        """v25 — 안내 배경 주입 55% → 35%(안내 답이 배경을 함께 인용한 `INT-TR-002` — §21-4)."""
        self.assertEqual(distractors.COUNT_CAP.get("guide"), 2)
        self.assertLess(distractors.RATE["guide"], 0.55)
        self.assertLessEqual(distractors.RATE["guide"], distractors.RATE["counsel"])

    def test_new_serving_shaped_titles_are_in_the_pool(self):
        """서빙에서 «화면 이름처럼» 보이는 이론 조각이 풀에 있다(하드 네거티브)."""
        titles = {row["title"] for row in distractors.pool()}
        for title in ("직무특성모형", "직무분석·직업정보 활용", "진로의사결정 발달이론", "진로의사결정 어려움 분류"):
            self.assertIn(title, titles)
            self.assertTrue(next(row for row in distractors.pool() if row["title"] == title)["body"].endswith(")"))


class GuideV24Test(unittest.TestCase):
    """v24 지침 — 상담 인용은 배경 섹터 이름으로만 금지하고, 계산형은 «자료 없음»으로 닫지 않는다.

    v23 의 상담 틀 «인용은 상담에 쓴 근거만(배경 제외)» 이 상담 밖 근거까지 좁혀 상담 인용이
    72.0 으로 내려앉았다(FTN4_COMPARISON.md §19-4). 문장이 되돌아가지 않게 글자로 잠근다.
    """

    def test_counsel_frame_names_the_background_sectors(self):
        line = next(row for row in GUIDE.splitlines() if row.startswith("- **상담 진행**"))
        self.assertNotIn("상담에 쓴 근거만", line)
        self.assertIn("상담 밖 제도·자격·화면 근거도 넣고", line)
        for sector in ("theory", "dacum", "library", "grad", "parsons"):
            self.assertIn(sector, line)

    def test_calc_frame_does_not_close_on_no_data(self):
        line = next(row for row in GUIDE.splitlines() if row.startswith("- **계산**"))
        self.assertIn("«자료 없음»으로 닫지 않습니다", line)
        self.assertIn("평균임금↔기초일액", line)

    def test_standard_spellings_are_stated(self):
        self.assertIn("최저임금·시급·기준일급·유급주휴", GUIDE)

    def test_eval_dump_uses_the_guide_of_its_version(self):
        """평가 입력 덤프의 `system` 칸이 이 지침과 같은 글자인지(v25 는 system 만 교체한다)."""
        path = os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_inputs_v25.jsonl")
        if not os.path.exists(path):
            self.skipTest("ftn4_inputs_v25.jsonl 이 아직 없다 — 입력 덤프를 만들기 전")
        seen = set()
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    seen.add(json.loads(line)["system"])
        self.assertEqual(seen, {GUIDE})


class GuideV25Test(unittest.TestCase):
    """v25 지침 — 안내는 화면 근거를 빠뜨리지 않고, 사본은 한 글자도 바꾸지 않는다.

    v24 는 다섯 자리 중 넷을 얻었지만 자료 안내가 95.1 → 91.4 로 되돌아갔고(§21-4),
    `CTX-001`(기준 시급 10,320 → 10,300)·`INT-CR-003`·`INT-TR-002` 가 남았다. 문장이 되돌아가지 않게 잡는다.
    """

    def test_guide_frame_keeps_every_screen_citation(self):
        line = next(row for row in GUIDE.splitlines() if row.startswith("- **안내**"))
        self.assertIn("추천한 자료마다 그 화면 근거를 하나씩 빠뜨리지 않습니다", line)
        self.assertIn("«자료 없음»으로 닫지 않습니다", line)
        self.assertIn("3~6문장", line)
        for sector in ("theory", "dacum", "library", "grad", "parsons"):
            self.assertIn(sector, line)

    def test_calc_frame_says_copy_the_result_value(self):
        line = next(row for row in GUIDE.splitlines() if row.startswith("- **계산**"))
        self.assertIn("곱하지 말고 그대로 적습니다", line)
        self.assertIn("9,288", line)

    def test_counsel_frame_says_cite_nothing_when_the_sector_is_absent(self):
        line = next(row for row in GUIDE.splitlines() if row.startswith("- **상담 진행**"))
        self.assertIn("답할 섹터 근거가 없으면 다른 섹터로 채우지 않고 인용을 비웁니다", line)

    def test_law_number_copy_is_locked(self):
        self.assertIn("10,320 을 10,300 으로 적지 않습니다", GUIDE)


class GuideV26Test(unittest.TestCase):
    """v26 — 지침 문구는 늘리지 않고 «표본»을 고쳤다(FTN4_COMPARISON.md §24-2).

    v25 는 안내 틀 ②③④를 더하고도 91.4 그대로였고 실패 7문이 절반 바뀌었다(§23-4) —
    "문구만 더하는 판은 그만" 이 이번 판의 전제다. 그래서 ① 안내 인용은 «기대 센터 인용끼리»
    세고 서로 다른 기대 센터를 2개까지 함께 달며 ② 요율 문답에는 «다른 보험» 질문을 앞 화면으로
    달고 ③ 배경 theory 비중을 낮추고 안내 «다른 도구» 함정을 늘렸다.
    """

    def test_coverage_adds_a_second_expected_sector_even_when_refs_are_full(self):
        """초안이 이미 둘(기대 1 + 엉뚱한 1)을 달았어도 기대 센터가 둘 다 있으면 하나 더 단다."""
        base = record("G-26A", q="지원하는 회사가 중견기업인지 어디서 확인해요?", style="자료 안내", qtype="guide",
                      answer="확인하는 화면이 두 곳이라 둘 다 보시면 됩니다.",
                      evidence=("【고용24】 채용·훈련 신청. (화면: ./portals/)",
                                "【중견기업정보마당】 확인서 발급 기업. (화면: ./company/)",
                                "【제도 매칭】 지원제도 찾기. (화면: ./policy-match/)"),
                      refs=(1, 3), expect_sectors=["portals", "company"])
        shaped, info = citation.apply(base)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertEqual(len(shaped["refs"]), 3)           # 2 → 3(기대 센터 company 가 채워짐)
        self.assertIn("중견기업정보마당", cited)
        self.assertEqual(len(info["coverage"]), 1)

    def test_coverage_does_not_fill_a_sector_that_is_not_in_the_evidence(self):
        """기대 센터의 근거가 근거 목록에 없으면 인용을 지어내지 않는다(학습 490건 다수)."""
        base = record("G-26B", q="상담 자료 어디를 보면 되나요?", style="자료 안내", qtype="guide",
                      answer="상담 화면을 보세요.",
                      evidence=("【상담 대화 가이드】 대화 예시. (화면: ./talk/)",), refs=(1,),
                      expect_sectors=["talk", "manual"])
        shaped, info = citation.apply(base)
        self.assertEqual(info["coverage"], [])
        self.assertEqual(len(shaped["refs"]), 1)

    def test_rate_question_gets_a_different_insurance_page(self):
        """«앞 화면 = 다른 보험, 질문 = 고용보험» 표본 — CTX-011 모양(§23-4)."""
        base = record("R-26", q="고용보험은 몇 퍼센트예요?", qtype="calc", style="계산",
                      answer="고용보험(실업급여분) 근로자 부담은 0.9%입니다.", expect_sectors=["pay-calc"])
        peers = [{"id": "P-1", "q": "국민연금은 근로자 부담이 몇 퍼센트인가요?", "want": {"pay-calc"}},
                 {"id": "P-2", "q": "고용보험 실업급여분은 근로자가 얼마를 내나요?", "want": {"pay-calc"}},
                 {"id": "R-26", "q": "고용보험은 몇 퍼센트예요?", "want": {"pay-calc"}}]
        page = prepare_sft.page_for(base, peers)
        self.assertEqual(page, "국민연금은 근로자 부담이 몇 퍼센트인가요?")   # 같은 보험 질문은 앞 화면이 아니다
        shaped = prepare_sft.attach_page(base, page)
        user = sft_format.build_messages(shaped)[1]["content"]
        self.assertIn("[앞 화면] 국민연금은", user)
        self.assertTrue(user.rstrip().endswith("질문: 고용보험은 몇 퍼센트예요?"))

    def test_non_rate_question_does_not_always_get_a_page(self):
        """일반 문답은 `PAGE_RATE` 비율로만 — 모든 문답에 앞 화면을 달지 않는다."""
        pages = 0
        for n in range(200):
            base = record(f"Q-{n}", q="최저임금 시급이 얼마예요?", qtype="calc")
            peers = [{"id": "P-9", "q": "주휴수당은 어떻게 계산하나요?", "want": {"pay-calc"}}]
            base["expect_sectors"] = ["pay-calc"]
            if prepare_sft.page_for(base, peers):
                pages += 1
        self.assertGreater(pages, 10)
        self.assertLess(pages, 60)

    def test_assembled_pages_are_attached_at_a_small_rate(self):
        rows, report = prepare_sft.prepare(check_leak=False)
        pages = report.get("pages") or {}
        self.assertTrue(pages.get("enabled"))
        self.assertGreaterEqual(pages.get("attached", 0), 30)
        self.assertLessEqual(pages.get("attached", 0), 120)
        with_page = [r for r in rows if "[앞 화면]" in r["messages"][1]["content"]]
        self.assertEqual(len(with_page), pages.get("attached"))

    def test_notebook_budget_is_300_minutes(self):
        """v25 가 82/84 스텝에서 260.5분에 걸렸다 — 84스텝이 들어가는 예산인지 노트북에서 확인한다."""
        path = os.path.join(HERE, "ftn3_qlora.ipynb")
        with open(path, encoding="utf-8") as fh:
            nb = json.load(fh)
        code = "\n".join("".join(c["source"]) for c in nb["cells"] if c["cell_type"] == "code")
        self.assertIn('"time_budget_min": 300', code)
        self.assertIn('"max_seq_len": 3072', code)

    def test_eval_notebook_widens_off_scope_open(self):
        """v25 의 `off_scope_open` 은 «자료실 범위 밖» 시작만 세어 6문을 0 으로 남겼다(§23-6)."""
        path = os.path.join(ROOT, "ops", "ftn", "eval", "build_ftn4_notebook.py")
        with open(path, encoding="utf-8") as fh:
            source = fh.read()
        for phrase in ("자료실 범위 밑", "자료실 자료에서는 확인되지 않았", "자료실 자료에서는 확인하지 못했"):
            self.assertIn(phrase, source)
        self.assertIn("off_scope_ids", source)
        self.assertIn('a["id"] not in REFUSE_IDS', source)


class GuideV27Test(unittest.TestCase):
    """v27 — v26 이 한꺼번에 바꾼 두 축을 갈라 «함정 수» 만 되돌리고, 계산형 «자료 없음» 표본을 뺐다.

    FTN4_COMPARISON.md §25-6 의 다섯 자리를 겨냥했다 — ① 안내 «다른 도구» 함정 74 → v25 수준
    ② 계산형 «자료 없음» 답 제외(`NUM-010`·`FW-001` 모양) ③ 배경 금지 강화(상담 배경 50%)와 theory
    정답 표본 보강 ④ 상담 회귀(배경 주입 되돌리기) ⑤ `off_scope_open` 문구 두 개(«범위 박스»·
    «직접적으로 언급되지 않았»). 지침 문구는 0자(2,475자 그대로)이고 검사기 3파일·평가 248문은 그대로다.
    """

    def test_trap_rate_goes_back_to_v25(self):
        """안내 «다른 도구» 함정 50% → 35%(v25 값). v26 은 함정과 인용 규칙을 함께 바꿔 갈라 볼 수 없었다.

        v28 — 합계(94건)에는 «정답이 배경인 문답» 에 새로 물린 도구 함정(`BG_TOOL_RATE` 32건)이
        포함되므로, 여기서는 **기대 센터에 배경이 없는 문답**의 함정 수만 세어 v27 과 같은 자를 쓴다
        (FTN4 §28-1 ③).
        """
        self.assertEqual(distractors.TOOL_RATE["guide"], 0.35)
        self.assertEqual(distractors.TOOL_RATE["counsel"], 0.15)     # 상담 함정도 v25 그대로
        _rows, report = prepare_sft.prepare(check_leak=False)
        tool = (report.get("distractors") or {}).get("tool") or {}
        plain = tool.get("injected", 999) - tool.get("on_background_answer", 0)
        self.assertLessEqual(plain, 70)          # v26 74 → v25 63 수준(배경 정답 몫 제외)
        self.assertGreaterEqual(plain, 40)

    def test_counsel_background_rate_goes_back_to_v24(self):
        """상담 배경 주입 35% → 50%(v24 값) — 상담 80.0 → 72.0 회귀의 자리(§25-6 ④)."""
        self.assertEqual(distractors.RATE["counsel"], 0.50)
        self.assertEqual(distractors.RATE["guide"], 0.30)
        _rows, report = prepare_sft.prepare(check_leak=False)
        by_qtype = (report.get("distractors") or {}).get("by_qtype") or {}
        self.assertGreaterEqual(int(by_qtype.get("counsel", 0)), 35)   # v26 28건 → 40건대

    def test_calc_closure_answers_are_dropped(self):
        """계산형 «자료 없음» 답 네 건은 학습에서 빠진다 — `NUM-010`·`FW-001` 모양의 원인."""
        rows, report = prepare_sft.prepare(check_leak=False)
        ids = {r["id"] for r in rows}
        for ident in prepare_sft.CALC_CLOSURE_IDS:
            self.assertNotIn(ident, ids)
        self.assertEqual(report["kept"], 500)          # v29 — 486 + «사본» 표본 14
        self.assertEqual(report["split"], {"train": 448, "valid": 52})
        self.assertEqual(report["why_dropped"].get("계산형 «자료 없음» 답"), 4)

    def test_calc_closure_keeps_baseline_value_and_calculator_guidance(self):
        """«다만 최저임금 기준(10,320원)으로는…»(`0047`)과 «계산기 화면에서 직접»(`0104`·`0107`)은 남긴다."""
        for ident in ("FTN1-CS-0047", "FTN1-CS-0104", "FTN1-CS-0107", "FTN1-CS-0108", "FTN1-CS-0089"):
            self.assertNotIn(ident, prepare_sft.CALC_CLOSURE_IDS)
        answer = next(r["answer"] for r in prepare_sft.load_jsonl(os.path.join(ROOT, "mlc", "qa", "train.jsonl"))
                      if r["id"] == "FTN1-CS-0047")
        self.assertIn("10,320", answer)          # 기준 값을 답에 쓴다 — FW-001 모양의 좋은 표본
        self.assertIn("찾지 못했", answer)

    def test_long_records_skip_noise_so_84_steps_hold(self):
        """잡음 상한이 살아 있어야 3,072 토큰을 넘는 문답이 늘지 않는다(84스텝 = train 433 이상).

        상한은 `prepare()` 가 «잡음을 넣기 전 프롬프트 글자 수» 로 건다(`inject()` 자체는 길이를 보지 않는다).
        긴 근거 하나만 든 가짜 문답을 임시 입력에 넣어, 긴 문답은 잡음 자리(`eligible`)에서 빠지는지 본다.
        """
        self.assertLessEqual(prepare_sft.INJECT_PROMPT_LIMIT, 3800)
        self.assertGreaterEqual(prepare_sft.INJECT_PROMPT_LIMIT, 3600)
        _rows, report = prepare_sft.prepare(check_leak=False)
        self.assertEqual(report["split"]["train"], 448)   # 3,072 초과 1건이 빠져 447 → 28묶음/에폭 → 84스텝
        long_body = "가" * 1400          # 지침(2,475자)과 합쳐 상한 3,720자를 넘되 4,600자 상한 안
        short = record("L-27S", q="고용24에서 채용 신청은 어디서 하나요?", qtype="guide", refs=(1,),
                       expect_sectors=["portals"])
        long = record("L-27L", q="중견기업 확인서는 어디서 보나요?", qtype="guide", refs=(1,),
                      evidence=(f"【중견기업정보마당】 {long_body} (화면: ./company/)",),
                      expect_sectors=["company"])
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "in")
            os.makedirs(src)
            for name, rows in (("train.jsonl", [short, long]), ("valid.jsonl", [])):
                with open(os.path.join(src, name), "w", encoding="utf-8") as fh:
                    for row in rows:
                        fh.write(json.dumps(row, ensure_ascii=False) + "\n")
            kept, rep = prepare_sft.prepare([src], check_leak=False)
            self.assertEqual(len(kept), 2)
            self.assertEqual(rep["distractors"]["eligible"], 1)   # 긴 문답은 잡음 자리에서 빠진다

    def test_off_scope_phrases_cover_the_two_missing_shapes(self):
        """`off_scope_open` 이 «자료실 범위 박스»·«직접적으로 언급되지 않았» 까지 센다(§25-4 ④)."""
        path = os.path.join(ROOT, "ops", "ftn", "eval", "build_ftn4_notebook.py")
        with open(path, encoding="utf-8") as fh:
            source = fh.read()
        for phrase in ("범위 박스", "직접적으로 언급되지 않았", "범위 밃"):
            self.assertIn(phrase, source)
        with open(os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_infer.ipynb"), encoding="utf-8") as fh:
            notebook = fh.read()
        self.assertRegex(notebook, r'ftn3b-v\d+')

    def test_guide_text_is_unchanged(self):
        """지침은 2,475자 그대로 — v27 은 문구를 한 자도 더하지 않는다."""
        self.assertEqual(len(sft_format.guide_text()), 2475)


class GuideV28Test(unittest.TestCase):
    """v28 — v27 이 남긴 두 칸(«빼야 할 자료 1문» `INT-CR-003` · 「답 모양 1.45」)과 제도 78.9 를 겨냥한다.

    FTN4_COMPARISON.md §28 의 다섯 축 — ① 상담 «정답 센터가 근거에 없으면 인용 비우기» 표본
    (`INT-CR-003` 모양 · 학습에 0건이었던 자리) ② 제도 답의 «기대 센터 인용 채우기»(`coverage` 확장)
    ③ 정답이 배경인 문답에 «실제 다른 도구» 함정(`FW-040` 모양) ④ `off_scope_open` «범위 밃» 지표
    ⑤ `merge_after_train` 끄기(7.49GB 병합본 회피). 지침 문구는 0자(2,475자 그대로)이고 검사기 3파일·
    평가 248문은 그대로다.
    """

    def test_counsel_answer_without_its_center_cites_nothing(self):
        """v28 ① — 기대 센터(`talk`) 조각을 빼면 이웃 도구·배경만 남고 인용은 비워진다(`INT-CR-003` 모양)."""
        base = record("A-28", q="내담자가 힘들다고 할 때 뭐라고 해야 하나요?", style="상담 진행", qtype="counsel",
                      answer="먼저 감정을 반영하고, 그다음 구체적인 질문으로 이어가세요.", refs=(1,),
                      evidence=("【상담 대화 연습장】 반영과 질문. (화면: ./talk/)",
                                "【내담자 언어 번역기】 현장 용어. (화면: ./translator/)",
                                "【직업상담 이론 위키】 이론. (화면: ./theory/)"),
                      expect_sectors=["talk"])
        shaped, info = prepare_sft.center_absent(base, rate=1.0)
        self.assertTrue(info["applied"], info)
        self.assertEqual(shaped["refs"], [])
        self.assertEqual(info["removed"], 1)
        self.assertEqual(info["kept"], 2)
        bodies = [body for _n, body in citation.evidence_blocks(shaped["input"])]
        self.assertEqual([citation.sector_of(b) for b in bodies], ["translator", "theory"])   # e1·e2 로 다시 매긴다
        self.assertIn("<evidence id=\"e2\">", shaped["input"])
        self.assertNotIn("<evidence id=\"e3\">", shaped["input"])
        self.assertEqual(shaped["answer"], base["answer"])          # 답 글자는 그대로

    def test_center_absent_skips_answer_that_names_the_block(self):
        """답이 뺄 조각의 이름을 부르면 건너뛴다 — 근거와 답이 어긋나는 표본을 만들지 않는다."""
        base = record("A-28B", q="상담 대화는 어디서 연습해요?", style="상담 진행", qtype="counsel",
                      answer="상담 대화 연습장에서 반영과 질문을 연습하세요.", refs=(1,),
                      evidence=("【상담 대화 연습장】 반영. (화면: ./talk/)",
                                "【직업상담 이론 위키】 이론. (화면: ./theory/)"),
                      expect_sectors=["talk"])
        shaped, info = prepare_sft.center_absent(base, rate=1.0)
        self.assertFalse(info["applied"], info)
        self.assertEqual(shaped["input"], base["input"])
        self.assertEqual(shaped["refs"], [1])

    def test_center_absent_leaves_other_types_alone(self):
        """상담만 쓴다 — 제도·계산은 이 변형을 받지 않는다(레버를 한 유형에만)."""
        base = record("A-28C", qtype="policy", style="제도 해설", expect_sectors=["hud"])
        _shaped, info = prepare_sft.center_absent(base, rate=1.0)
        self.assertFalse(info["applied"])

    def test_assembled_data_has_the_absent_center_shape(self):
        """이 모양은 v27 까지 0건이었다 — v28 은 기대 센터를 빼고 인용을 비운 상담 문답을 만든다.

        v29 — 이 축(①)은 **기본 꺼짐**이다(§30-1 ①). 되살릴 때만 `absent_centers=True` 로 부르며,
        그때 v28 과 같은 13건이 나오는지가 이 시험의 몫이다.
        """
        rows, report = prepare_sft.prepare(check_leak=False, absent_centers=True)
        absent = report.get("absent_centers") or {}
        self.assertTrue(absent.get("enabled"))
        self.assertEqual(absent.get("applied"), 13)          # 결정론적 — 적음/많음을 함께 막는다
        self.assertGreaterEqual(absent.get("removed", 0), 30)
        counsel = [r for r in rows if r["meta"]["qtype"] == "counsel"]
        emptied = [r for r in counsel if not r["meta"]["refs"]]
        self.assertGreaterEqual(len(emptied), 13)

    def test_policy_answer_gets_its_second_expected_center(self):
        """v28 ② — 제도 답도 기대 센터를 2개까지 단다(`FW-025`·`INT-MID-017` 모양)."""
        base = record("P-28", q="국취 1유형으로 학원을 다니면 훈련비 자부담이 없어지나요?",
                      style="제도 해설", qtype="policy", answer="훈련비 지원과 구직촉진수당을 함께 보세요.",
                      evidence=("【국취 실무 상담 HUD】 수당 계산. (화면: ./hud/)",
                                "【지원제도 매칭】 중복·우선순위. (화면: ./policy-match/)",
                                "【국비지원 자부담 계산기】 자부담. (화면: ./kdt-calc/)"),
                      refs=(1,), expect_sectors=["hud", "policy-match"])
        shaped, info = citation.apply(base)
        self.assertEqual(len(info["coverage"]), 1)
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertIn("지원제도 매칭", cited)
        self.assertNotIn("국비지원 자부담 계산기", cited)   # 기대 센터가 아니면 안 붙는다

    def test_counsel_is_not_coverage_filled(self):
        """상담은 채우지 않는다 — ①(비우기)과 반대 방향이라 한 유형에서 두 레버를 섮지 않는다."""
        self.assertEqual(citation.COVERAGE_QTYPES, ("guide", "policy"))
        base = record("C-28", q="초기상담은 어떻게 시작하나요?", style="상담 진행", qtype="counsel",
                      answer="먼저 목표를 확인하세요.", refs=(1,),
                      evidence=("【초기상담 접수 시트】 15분 구조화. (화면: ./intake/)",
                                "【실무 상담 HUD】 상담일지. (화면: ./hud/)"),
                      expect_sectors=["intake", "hud"])
        _shaped, info = citation.apply(base)
        self.assertEqual(info["coverage"], [])

    def test_background_answer_records_get_a_real_tool_trap(self):
        """v28 ③ — 정답이 theory 인 문답에 «실제 다른 도구»(transit·casecon) 함정이 처음 들어간다(`FW-040`)."""
        self.assertEqual(distractors.BG_TOOL_RATE, 0.75)
        for sector in ("theory", "library", "dacum", "grad", "parsons"):
            self.assertIn(sector, distractors.CONFUSABLE)
        self.assertIn("transit", distractors.CONFUSABLE["theory"])
        rows, report = prepare_sft.prepare(check_leak=False)
        tool = report["distractors"]["tool"]
        self.assertGreaterEqual(tool.get("on_background_answer", 0), 25)   # v27 은 0건
        base = record("T-28", q="홀랜드 육각형에서 옆 유형끼리 잘 맞나요?", style="제도 해설", qtype="policy",
                      answer="홀랜드 육각형은 이웃한 유형의 성격이 비슷하다고 봅니다.",
                      evidence=("【직업상담 이론 위키】 홀랜드 육각형. (화면: ./theory/)",),
                      refs=(1,), expect_sectors=["theory"])
        shaped, info = distractors.inject(base, rate=0.0, tool_rate=None)
        self.assertEqual(info["tool"]["rate"], distractors.BG_TOOL_RATE)   # 기본값이 배경 정답용이다
        shaped, info = distractors.inject(base, rate=0.0, tool_rate=1.0)
        self.assertTrue(info["tool_injected"], info)
        self.assertNotEqual(info["tool_piece"]["sector"], "theory")
        bodies = {n: b for n, b in citation.evidence_blocks(shaped["input"])}
        cited = " ".join(bodies[n] for n in shaped["refs"])
        self.assertIn("직업상담 이론 위키", cited)                    # 인용은 정답 theory 를 그대로 가리킨다
        self.assertNotIn(info["tool_piece"]["title"], cited)

    def test_off_scope_phrases_count_the_broken_glyph(self):
        """v28 ④ — «자료실 범위 밃»(깨진 글자)도 `off_scope_open` 으로 센다 — 답은 고치지 않는다."""
        path = os.path.join(ROOT, "ops", "ftn", "eval", "build_ftn4_notebook.py")
        with open(path, encoding="utf-8") as fh:
            source = fh.read()
        self.assertIn("범위 밃", source)

    def test_training_notebook_skips_the_merge_cell(self):
        """v28 ⑤ — 병합본(7.49GB)을 만들지 않는다. 학습 루프(300분·3,072·84스텝)는 그대로."""
        path = os.path.join(HERE, "ftn3_qlora.ipynb")
        with open(path, encoding="utf-8") as fh:
            nb = json.load(fh)
        code = "\n".join("".join(c["source"]) for c in nb["cells"] if c["cell_type"] == "code")
        self.assertIn('"merge_after_train": False', code)
        self.assertIn('"time_budget_min": 300', code)
        self.assertIn('"max_seq_len": 3072', code)
        self.assertIn('CONFIG["merge_after_train"]', code)      # 병합 셀은 남아 있다(끄기만 한다)

    def test_guide_text_is_still_unchanged(self):
        """v28 도 지침 문구를 한 자도 더하지 않는다 — 평가 입력이 v27 과 바이트까지 같다."""
        self.assertEqual(len(sft_format.guide_text()), 2475)
        rows, report = prepare_sft.prepare(check_leak=False)
        self.assertEqual(report["kept"], 500)          # v29 — 486 + «사본» 표본 14
        self.assertEqual(report["split"], {"train": 448, "valid": 52})
        self.assertEqual(report["why_dropped"].get("계산형 «자료 없음» 답"), 4)


class GuideV29Test(unittest.TestCase):
    """v29 — v28 이 남긴 불합격 3항을 «가르는» 판(FTN4_COMPARISON.md §30).

    §29 의 정리는 «②(제도 채우기)와 ③(배경 정답 옆 도구)는 먹혔고, ①(상담 인용 비우기)은 안 먹혔으며,
    ②의 부작용이 빼야 할 자료를 1 → 3문으로 밀었다» 였습니다. 그래서 v29 는
    ①을 **끄고**(기본값 False), ②③은 그대로 두고, 새 레버 셋을 더합니다 —
    ⓐ 인용이 같은 센터를 두 번 가리키면 뒤엣것을 뺀다(`collapse_same_sector` — `INT-MID-017` 모양)
    ⓑ 지침·답의 산수를 다시 계산해 틀린 답을 싣지 않는다(`arithcheck.verify` — `CTX-001` 모양)
    ⓒ 법정 수치가 첫 문장과 근거에 같은 글자로 있는 계산 문답의 비중을 2배로(«사본+결론 먼저» 표본).
    지침 2,475자·검사기 3파일·평가 248문은 그대로입니다.
    """

    def test_absent_center_axis_is_off_by_default(self):
        """① 상담 «인용 비우기» 는 기본 꺼짐 — ②의 부작용을 가르기 위한 판(§30-1 ①)."""
        _rows, report = prepare_sft.prepare(check_leak=False)
        absent = report.get("absent_centers") or {}
        self.assertFalse(absent.get("enabled"))
        self.assertEqual(absent.get("applied"), 0)
        # ①을 꺼도 ②(제도 기대 센터 채우기)는 그대로 산다 — 한 축만 끈다.
        self.assertEqual(citation.COVERAGE_QTYPES, ("guide", "policy"))
        self.assertGreaterEqual((report.get("citation") or {}).get("coverage", 0), 80)

    def test_same_sector_citation_is_dropped(self):
        """같은 센터를 두 번 인용하지 않는다 — `law`+`law` → `law` 하나(§30-1 ②)."""
        base = record("S-29", q="수습 감액 요건과 해고예고를 함께 알려 주세요.",
                      style="제도 해설", qtype="policy",
                      answer="수습 3개월 이내·1년 이상 계약이면 10% 감액이 가능합니다.",
                      evidence=("【직업상담 법전】 근로기준법 제26조. (화면: ./law/#law=labor-standards)",
                                "【최저임금】 시간급 10,320원. (화면: ./pay-calc/)",
                                "【직업상담 법전】 최저임금법 제5조. (화면: ./law/#law=minimum-wage)"),
                      refs=(1, 2, 3), expect_sectors=["law"])
        shaped, info = citation.apply(base)
        self.assertEqual(len(info["collapse"]), 1)
        sectors = [citation.sector_of(body) for _n, body in citation.evidence_blocks(shaped["input"])]
        cited = [sectors[n - 1] for n in shaped["refs"]]
        self.assertEqual(len(cited), len(set(cited)), cited)
        self.assertIn("law", cited)
        self.assertIn("pay-calc", cited)

    def test_same_sector_kept_when_the_answer_names_it(self):
        """답이 그 자료의 이름을 부르면 남긴다 — 근거와 답이 어긋나면 더 나쁘다."""
        base = record("S-29B", q="최저임금법과 근로기준법을 함께 봐야 하나요?",
                      style="제도 해설", qtype="policy",
                      answer="직업상담 법전에서 최저임금법과 근로기준법을 함께 보세요.",
                      evidence=("【직업상담 법전】 근로기준법 제26조. (화면: ./law/#law=labor-standards)",
                                "【직업상담 법전】 최저임금법 제5조. (화면: ./law/#law=minimum-wage)"),
                      refs=(1, 2), expect_sectors=["law"])
        _shaped, info = citation.apply(base)
        self.assertEqual(info["collapse"], [])

    def test_assembled_data_has_no_same_sector_pair(self):
        """«같은 센터 두 번» 은 **제도 답에서 0건** — v30 이 범위를 좁혔다(§32-2 ①).

        v29 는 이 규칙을 안내·계산·상담까지 걸어, 표본의 «두 번째 인용» 이 167 → 82건으로 줄었고
        서빙에서도 두 번째 인용 일반이 줄었다(인용 88.3 → 81.5 · 안내 96.3 → 86.4). v30 은 제도 답에만 건다.
        """
        rows, report = prepare_sft.prepare(check_leak=False)
        self.assertEqual(citation.COLLAPSE_QTYPES, ("policy",))
        collapsed = (report.get("citation") or {}).get("collapsed", 0)
        self.assertGreaterEqual(collapsed, 40, collapsed)       # 제도 답에서 뺀 인용(v29 는 전 유행 108)
        self.assertLessEqual(collapsed, 60, collapsed)
        offenders = []
        for row in rows:
            if row["id"].endswith("-R2") or row["meta"]["qtype"] != "policy":
                continue
            blocks = sft_format.parse_input(row["messages"][1]["content"])[2]
            refs = row["meta"]["refs"]
            sectors = []
            for num in refs:
                if 1 <= num <= len(blocks):
                    sector = citation.sector_of(blocks[num - 1])
                    if sector:
                        sectors.append(sector)
            if len(sectors) != len(set(sectors)):
                offenders.append(row["id"])
        # 화면 주소(`(화면: ./섹터/)`)가 없는 조각은 여기서 셀 수 없다 — 화면 주소가 있는 짝만 본다.
        self.assertEqual(offenders, [], offenders[:10])

    def test_arithmetic_is_checked_and_bad_answers_are_dropped(self):
        """산수를 다시 계산해 틀린 답은 싣지 않는다 — v27 답의 `1,958,400원(9,288원 × 209시간)` 모양."""
        good = arithcheck.verify("시급 9,288 원 × 209 시간 = 1,941,192 원입니다.", "9,288 원/시간 209 시간/월")
        self.assertEqual((good["claims"], good["ok"], good["wrong"]), (1, 1, []))
        bad = arithcheck.verify("시급 9,288 원 × 209 시간 = 1,958,400 원입니다.", "9,288 원/시간 209 시간/월")
        self.assertEqual(len(bad["wrong"]), 1)
        self.assertEqual(bad["wrong"][0]["expected"], 1941192)
        pct = arithcheck.verify("10,320 원 × 90 % = 9,288 원입니다.", "10,320 원/시간 9,288 원/시간")
        self.assertEqual((pct["claims"], pct["ok"]), (1, 1))
        sub = arithcheck.verify("10,320원에서 10%를 빼면 9,288원입니다.", "10,320 원/시간 9,288 원/시간")
        self.assertEqual((sub["claims"], sub["ok"]), (1, 1))
        miss = arithcheck.verify("20,320원에서 10%를 빼면 18,288원입니다.", "10,320 원/시간 9,288 원/시간")
        self.assertEqual(miss["wrong"], [])                            # 계산 자체는 맞다(20,320의 10%는 2,032)
        self.assertEqual(miss["missing_base"][0]["base"], "20,320")    # 기준 값이 근거에 없다 — CTX-001 모양
        # 조립된 표본에서는 틀린 산수가 0건이어야 한다(전수 11개 산수).
        _rows, report = prepare_sft.prepare(check_leak=False)
        arith = report.get("arith") or {}
        self.assertTrue(arith.get("enabled"))
        self.assertEqual(arith.get("wrong_count"), 0)
        self.assertEqual(arith.get("dropped"), 0)
        self.assertGreaterEqual(arith.get("claims", 0), 11)

    def test_bad_arithmetic_record_is_not_trained(self):
        """산수가 틀린 문답은 학습에서 뺀다 — 가르치면 `CTX-001` 이 그대로 재현된다."""
        with tempfile.TemporaryDirectory() as tmp:
            folder = os.path.join(tmp, "in")
            os.makedirs(folder)
            wrong = record("AR-29", q="수습 기간 월급은 얼마인가요?",
                           answer="수습 기간에는 시급 9,288 원 × 209 시간 = 1,958,400 원입니다.",
                           evidence=("【최저임금】 수습 10% 감액 9,288 원/시간 · 209 시간/월.",))
            right = record("AR-29B", q="수습 기간 월급은 얼마인가요?",
                           answer="수습 기간에는 시급 9,288 원 × 209 시간 = 1,941,192 원입니다.",
                           evidence=("【최저임금】 수습 10% 감액 9,288 원/시간 · 209 시간/월.",))
            for name, rows in (("train.jsonl", [wrong, right]), ("valid.jsonl", [])):
                with open(os.path.join(folder, name), "w", encoding="utf-8") as fh:
                    for row in rows:
                        fh.write(json.dumps(row, ensure_ascii=False) + "\n")
            kept, report = prepare_sft.prepare([folder], check_leak=False)
            ids = [r["id"] for r in kept if not r["id"].endswith("-R2")]
            self.assertEqual(ids, ["AR-29B"])
            self.assertEqual(report["why_dropped"].get("산수 틀린 답"), 1)

    def test_legal_constant_drill_samples_are_doubled(self):
        """법정 수치가 첫 문장·근거에 함께 있는 계산 문답은 비중 2배(새 답·새 글자 0 — §30-1 ④-2)."""
        rows, report = prepare_sft.prepare(check_leak=False)
        drills = report.get("drills") or {}
        self.assertTrue(drills.get("enabled"))
        self.assertEqual(drills.get("count"), 14)
        self.assertLessEqual(drills.get("count"), arithcheck.DRILL_MAX)
        self.assertIn("FTN1-CS-0044", drills["ids"])          # 수습 9,288 사본 표본(CTX-001 모양)
        self.assertIn("FTN1-CS-0041", drills["ids"])          # 2026년 최저임금 10,320 사본 표본
        copies = {r["id"]: r for r in rows if r["id"].endswith("-R2")}
        self.assertEqual(len(copies), drills["count"])
        for ident, copy in copies.items():
            original = next(r for r in rows if r["id"] == ident[:-3])
            self.assertEqual(copy["messages"], original["messages"])   # 글자까지 같은 사본
            self.assertEqual(copy["split"], "train")
            self.assertTrue(copy["meta"].get("drill"))

    def test_drills_keep_84_steps(self):
        """train 448 − 3,072 초과 1 = 447 → 28묶음(×16) × 3에폭 = 84스텝."""
        rows, report = prepare_sft.prepare(check_leak=False)
        self.assertEqual(report["split"], {"train": 448, "valid": 52})
        packed = len([r for r in rows if r["split"] == "train"])
        self.assertEqual(packed - 1, 447)
        self.assertEqual(-(-447 // 16) * 3, 84)

    def test_drill_rule_rejects_answers_without_the_value_in_the_first_sentence(self):
        """첫 문장에 값이 없으면 사본 표본이 아니다 — «결론 먼저» 를 함께 가르치는 자리."""
        messages = [
            {"role": "system", "content": "지침"},
            {"role": "user", "content": "근거:\n[e1] 【최저임금】 수습 10% 감액 9,288 원/시간"},
            {"role": "assistant", "content": "수습 기간에도 최저임금이 적용됩니다. 다만 10% 감액이 가능합니다.\n[[REFS:e1]]"},
        ]
        self.assertFalse(arithcheck.drill_ok(messages, "calc"))
        messages[2]["content"] = "수습 기간 시급은 9,288원입니다. 10% 감액이 적용됩니다.\n[[REFS:e1]]"
        self.assertTrue(arithcheck.drill_ok(messages, "calc"))
        self.assertFalse(arithcheck.drill_ok(messages, "policy"))      # 계산 문답만

    def test_legal_constants_match_the_repository(self):
        """법정 수치 사본이 `data/legal-constants.json` 과 어긋나지 않는지(한 벌 원칙)."""
        with open(os.path.join(ROOT, "data", "legal-constants.json"), encoding="utf-8") as fh:
            legal = json.load(fh)
        scan = {}
        for name, group in legal["groups"].items():
            for key, value in (group.get("values") or {}).items():
                if value.get("scan") and isinstance(value.get("value"), int) and "원" in (value.get("unit") or ""):
                    scan[f"{name}.{key}"] = value["value"]
        self.assertEqual(scan, arithcheck.SCAN_WON)
        self.assertEqual(arithcheck.SCAN_WON["minimumWage.hourly"], 10320)
        self.assertEqual(arithcheck.SCAN_WON["minimumWage.probationHourly"], 9288)

    def test_training_notebook_tests_the_adapter_when_merge_is_off(self):
        """v29 — 병합을 끈 판에서도 마지막 표본 셀이 산다(v28 의 `OSError` 재발 방지)."""
        path = os.path.join(HERE, "ftn3_qlora.ipynb")
        with open(path, encoding="utf-8") as fh:
            nb = json.load(fh)
        code = "\n".join("".join(c["source"]) for c in nb["cells"] if c["cell_type"] == "code")
        self.assertIn('"merge_after_train": False', code)
        self.assertIn("use_merged", code)                                   # 두 길(병합본/어댑터)
        self.assertIn('ft_model = model', code)                             # 어댑터 길이 실제로 있다
        self.assertIn("ft_model.eval()", code)
        self.assertNotIn('ft_model = load_model_dtype(\n    os.path.join(CONFIG["out_dir"], "merged")', code)
        self.assertIn('"time_budget_min": 300', code)
        self.assertIn('"max_seq_len": 3072', code)

    def test_inference_inputs_are_byte_identical_to_v28(self):
        """평가 입력은 v29 도 v28 과 바이트까지 같다 — 지침 2,475자 그대로(§30-3)."""
        import hashlib
        with open(os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_inputs_v28.jsonl"), "rb") as fh:
            old = fh.read()
        with open(os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_inputs_v29.jsonl"), "rb") as fh:
            new = fh.read()
        self.assertEqual(hashlib.sha256(new).hexdigest()[:16], "281f1c8ad2f8579e")
        self.assertEqual(old, new)
        self.assertEqual(new.count(b"\n"), 248)

    def test_guide_text_is_unchanged_again(self):
        """v29 도 지침 문구 0자 — 평가 입력이 같은 까닭."""
        self.assertEqual(len(sft_format.guide_text()), 2475)


class GuideV30Test(unittest.TestCase):
    """v30 — v29 가 «두 번째 인용» 을 함께 끊은 자리를 좁힌 판(FTN4_COMPARISON.md §32).

    §31 의 정리는 «③④(법정 수치)는 먹혔고 ①(상담 인용 비우기 끄기)도 절반 먹혔지만, ②(같은 센터 두 번 끊기)가
    서빙에서 «두 번째 인용» 일반을 끊어 인용 88.3 → 81.5 · 안내 96.3 → 86.4 로 끌어내렸다» 였습니다.
    그래서 v30 은
    ⓐ `collapse_same_sector` 의 범위를 **제도 답으로 좁히고**(`COLLAPSE_QTYPES` — 겨눌 실패도
       학습에서 문제였던 자리도 제도였습니다. 안내 답의 두 번째 추천은 «다른 자료» 이고,
       같은 센터의 다른 조각이 정답인 자리가 많습니다)
    ⓑ 기준 값이 근거에 없는 감액 산수는 «산수가 맞는 근거 값» 으로 되돌리고(`numcopy.align_base` — `CTX-001`),
    ⓒ 근거에 없는 인코딩 주소는 근거의 기본 경로로 줄입니다(`numcopy.align_addresses` — `INT-MID-023`).
    지침 2,475자·검사기 3파일·평가 248문은 그대로입니다.
    """

    def test_same_sector_collapse_is_scoped_to_policy(self):
        """같은 센터 두 번은 **제도 답에서만** 끊는다(§32-2 ①)."""
        evidence = ("【고용 사이트 안내판】 고용24 화면. (화면: ./portals/#p=work24)",
                    "【고용 사이트 안내판】 새일센터 화면. (화면: ./portals/#p=saeil)")
        answer = "고용24와 새일센터 화면을 보시면 됩니다."
        guide = record("G-30", q="어디서 확인해요?", style="자료 안내", qtype="guide",
                       answer=answer, evidence=evidence, refs=(1, 2), expect_sectors=["portals"])
        _shaped, info = citation.apply(guide)
        self.assertEqual(info["collapse"], [])              # 안내 답의 두 번째 추천은 그대로 둔다
        policy = record("P-30", q="어디서 확인해요?", style="제도 해설", qtype="policy",
                        answer=answer, evidence=evidence, refs=(1, 2), expect_sectors=["portals"])
        _shaped, info = citation.apply(policy)
        self.assertEqual(len(info["collapse"]), 1)           # 제도 답은 같은 센터 두 번을 끊는다

    def test_assembled_data_restores_second_citations(self):
        """두 번째 인용 밀도를 되돌렸는지 — v29 82건보다 많고 v28 167건과 같은 결(§32-3)."""
        rows, report = prepare_sft.prepare(check_leak=False)
        self.assertEqual(report["split"], {"train": 448, "valid": 52})
        self.assertGreaterEqual(report["refs"]["two_or_more"], 120, report["refs"])
        by_qtype = {}
        for row in rows:
            if len(row["meta"]["refs"]) > 1:
                by_qtype[row["meta"]["qtype"]] = by_qtype.get(row["meta"]["qtype"], 0) + 1
        self.assertGreaterEqual(by_qtype.get("guide", 0), 60, by_qtype)   # v29 는 28건
        self.assertGreaterEqual(by_qtype.get("policy", 0), 30, by_qtype)

    def test_base_value_is_copied_from_the_source(self):
        """산수가 맞는 근거 값이 하나뿐일 때만 기준 값을 되돌린다 — `CTX-001` 모양(§32-2 ②)."""
        source = "시간급 최저임금 10,320 원/시간; 수습 하한(10% 감액) 9,288 원/시간."
        fixed, info = numcopy.align("2026년 최고 시간급 최저임금 20,320원에서 10%를 빼면 9,288원/시간입니다.", source)
        self.assertEqual(info["base"], 1)
        self.assertIn("10,320원에서 10%를 빼면 9,288원", fixed)
        self.assertNotIn("20,320", fixed)
        # 근거에 그 값이 있으면 건드리지 않는다.
        _fixed, info = numcopy.align("10,320원에서 10%를 빼면 9,288원입니다.", source)
        self.assertEqual(info["base"], 0)
        # 결과가 근거 값이 아니면(계산값) 건드리지 않는다.
        _fixed, info = numcopy.align("20,000원에서 10%를 빼면 18,000원입니다.", source)
        self.assertEqual(info["base"], 0)

    def test_encoded_address_falls_back_to_the_source_base(self):
        """근거에 없는 인코딩 주소는 근거의 기본 경로로 — `INT-MID-023` 의 900토큰 퇴화(§32-2 ③)."""
        source = "[e1] 【국회 미래고용 디지털 서재】 (화면: ./library/?q=%EC%A4%91%EC%9E%A5%EB%85%84)"
        looped = '가장 가까운 자료는 “국회 미래고용 디지를털 서재”이고 주소는 “./library/?q=%EC%A4%%EC%9E%A5%20%EA%B3%20%EB%85%8C 입니다.'
        fixed, info = numcopy.align(looped, source)
        self.assertEqual(info["address"], 1)
        self.assertIn("./library/", fixed)
        self.assertNotIn("%EC%A4%%", fixed)
        self.assertLess(len(fixed), 80)
        # 근거에 그대로 있는 주소는 건드리지 않는다.
        clean = "주소는 ./library/?q=%EC%A4%91%EC%9E%A5%EB%85%84 입니다."
        _fixed, info = numcopy.align(clean, source)
        self.assertEqual(info["address"], 0)
        # 기본 경로가 근거에 없으면 건드리지 않는다(주소를 만들지 않는다).
        stray = "주소는 ./nowhere/?q=%EC%A4%%EC%9E%A5 입니다."
        _fixed, info = numcopy.align(stray, source)
        self.assertEqual(info["address"], 0)

    def test_inference_notebook_label_is_v30(self):
        """추론 노트북 라벨과 입력 지문 — 답 파일의 `model` 칸과 «같은 자» 확인(§32-3)."""
        with open(os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_infer.ipynb"), encoding="utf-8") as fh:
            nb = json.load(fh)
        code = "\n".join("".join(c["source"]) for c in nb["cells"] if c["cell_type"] == "code")
        self.assertIn('"label": "ftn3b-v30"', code)
        self.assertIn("def align_base", code)               # v30 기준 값 사본이 함께 실려 있다
        self.assertIn("def align_addresses", code)          # v30 주소 사본


class TextNormTest(unittest.TestCase):
    """FTN-4 v22 — 답의 비표준 공백 정리(추론·서빙 후처리).

    v21 «법정 수치» 4문 중 3문은 값은 맞고 표기가 깨져 졌다(`2,156,[U+202F]880원`).
    검사기 규칙은 그대로 두고, 답을 만든 쪽에서 공백만 걷어낸다.
    """

    def test_non_standard_space_becomes_plain(self):
        out, info = textnorm.normalize("최저임금은 10,320\u202f원입니다.")
        self.assertEqual(out, "최저임금은 10,320 원입니다.")
        self.assertEqual(info["spaces"], 1)
        self.assertTrue(info["changed"])
        self.assertNotIn("\u202f", out)
        self.assertNotIn("\u00a0", textnorm.normalize("가\u00a0나")[0])

    def test_space_between_digits_is_closed(self):
        cases = [("월급은 2,156,\u202f880원입니다.", "월급은 2,156,880원입니다."),
                 ("시간급은 10\u202f320원입니다.", "시간급은 10320원입니다."),
                 ("상한은 68 100원입니다.", "상한은 68100원입니다.")]
        for before, after in cases:
            out, info = textnorm.normalize(before)
            self.assertEqual(out, after, before)
            self.assertGreater(info["gaps"], 0)

    def test_units_and_operators_are_not_touched(self):
        text = "209시간 × 10,320원 = 2,156,880원 · 수습 3개월 이내 10% 감액"
        out, info = textnorm.normalize(text)
        self.assertEqual(out, text)
        self.assertFalse(info["changed"])

    def test_plain_text_is_unchanged(self):
        for text in ("", None, "자료실 자료에서는 확인하지 못했어요."):
            out, info = textnorm.normalize(text)
            self.assertEqual(out, text if text is not None else "")
            self.assertFalse(info["changed"], text)

    def test_training_answers_are_cleaned(self):
        messages = sft_format.build_messages(record(answer="월급은 2,156,\u202f880원입니다. 계산기에서 확인하세요."))
        answer = messages[2]["content"]
        self.assertNotIn("\u202f", answer)
        self.assertIn("2,156,880원", answer)

    def test_serving_space_uses_the_same_function(self):
        """서빙 스페이스(`ops/serve/zerogpu/space/app.py`)의 정규화가 같은 글자를 낸다.

        스페이스는 저장소 모듈을 못 싣는 별도 배포라 함수를 한 벌 더 갖는다 — ast 로 그 함수만
        꺼내 실행해, 두 벌이 «같은 답» 을 내는지 본다(글자가 갈라지면 여기서 멈춘다).
        """
        import ast
        path = os.path.join(ROOT, "ops", "serve", "zerogpu", "space", "app.py")
        source = open(path, encoding="utf-8").read()
        tree = ast.parse(source)
        wanted = {"NON_STANDARD", "SPACE_CLASS", "GAP_AFTER_COMMA", "GAP_BETWEEN_DIGITS", "normalize_answer"}
        nodes = []
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and node.name == "normalize_answer":
                nodes.append(node)
            elif isinstance(node, ast.Assign) and any(getattr(t, "id", "") in wanted for t in node.targets):
                nodes.append(node)
        namespace = {"re": re}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), path, "exec"), namespace)
        self.assertIn("normalize_answer", namespace)
        for text in ("월급은 2,156,\u202f880원입니다.", "최저임금 \u202f10,320\u202f원", "그대로"):
            self.assertEqual(namespace["normalize_answer"](text), textnorm.normalize(text)[0], text)


class NumCopyTest(unittest.TestCase):
    """FTN-4 v23 — 답의 숫자를 «근거에 적힌 값» 으로 맞춘다(추론·서빙 후처리).

    v22 답 248문에 `2,156,880` 이 한 번도 없고 여덟 가지로 흩어졌다(§17-4). 값은 근거에 또렷이
    적혀 있었으므로, 새 수를 만드는 것이 아니라 «근거 값을 고르는» 일로 그 자리를 막는다.
    """

    SOURCE = "시간급 10,320 원/시간; 209시간 환산 2,156,880 원/월; 수습 하한 9,288 원/시간; 요율 4.75%"

    def test_misread_digit_is_snapped_to_the_evidence_value(self):
        for wrong in ("2,156,080", "2,156,480", "2,156,500", "2,156,000", "2,156,900"):
            out, info = numcopy.align(f"월 환산은 {wrong}원입니다.", self.SOURCE)
            self.assertIn("2,156,880원", out, wrong)
            self.assertTrue(info["changed"])
            self.assertEqual(info["items"][0]["from"], wrong)

    def test_computed_values_are_left_alone(self):
        out, info = numcopy.align("부담액은 291,517원입니다.", self.SOURCE)
        self.assertEqual(out, "부담액은 291,517원입니다.")
        self.assertFalse(info["changed"])

    def test_number_from_the_question_is_a_source_too(self):
        source = self.SOURCE + "\n[앞 화면] 월급이 2,156,880원보다 10만원 적으면요?"
        out, info = numcopy.align("월 2,056,880원입니다.", source)
        self.assertEqual(out, "월 2,056,880원입니다.")
        self.assertFalse(info["changed"])

    def test_ambiguous_candidates_are_not_touched(self):
        out, info = numcopy.align("값은 2,156,880원입니다.", "2,156,880 원 · 2,156,880 원 · 2,156,081 원")
        self.assertEqual(out, "값은 2,156,880원입니다.")       # 이미 근거에 있다
        out2, info2 = numcopy.align("값은 2,156,881원입니다.", "2,156,880 원 · 2,156,882 원")
        self.assertEqual(out2, "값은 2,156,881원입니다.")     # 두 값 사이 — 가릴 수 없다
        self.assertEqual(info2["ambiguous"], 1)

    def test_same_number_twice_is_fixed_everywhere(self):
        out, info = numcopy.align("2,156,080원이며 2,156,080원입니다.", self.SOURCE)
        self.assertEqual(out, "2,156,880원이며 2,156,880원입니다.")
        self.assertEqual(info["snapped"], 2)

    def test_percent_and_unit_are_needed(self):
        out, _info = numcopy.align("요율은 4.74%입니다.", self.SOURCE)
        self.assertEqual(out, "요율은 4.74%입니다.")            # 소수는 대상이 아니다
        out2, _info2 = numcopy.align("10321원입니다.", self.SOURCE)
        self.assertEqual(out2, "10,320원입니다.")              # 쉼표 없는 표기도 근거 표기로 맞춘다

    def test_two_digit_misread_with_same_prefix_is_snapped(self):
        """v25 — `CTX-001` 모양: 앞 두 자리는 같고 뒤가 어긋난 사본(0.3% 안)·스스로 계산한 결과값."""
        out, info = numcopy.align("2026년 최고임금 10,300원/시간 × 90% = 9,270원/시간입니다.", self.SOURCE)
        self.assertIn("10,320원", out)
        self.assertIn("9,288원", out)
        self.assertEqual(info["snapped"], 2)
        self.assertGreaterEqual(info["loose"], 1)

    def test_loose_rule_leaves_other_computed_values_alone(self):
        """앞자리가 다른 계산값(보험료·수당)은 그대로 — v25 규칙은 «사본» 만 본다."""
        for answer in ("부담액은 291,517원입니다.", "수당은 210,000원입니다.", "합계 1,265,000원입니다."):
            out, info = numcopy.align(answer, self.SOURCE)
            self.assertEqual(out, answer)
            self.assertFalse(info["changed"], answer)

    def test_training_answers_already_copy_the_evidence(self):
        """학습 답 490건에는 근거 값을 베낀 자리가 없다 — 규칙은 «앞으로 들어올 답» 의 안전망이다."""
        changed = 0
        for path in ("mlc/qa/train.jsonl", "mlc/qa/valid.jsonl"):
            for line in open(os.path.join(ROOT, path), encoding="utf-8"):
                rec = json.loads(line)
                if rec.get("status") not in ("train", "valid"):
                    continue
                inputs = sft_format.to_serve_inputs(rec)
                _out, info = numcopy.align(rec.get("answer") or "",
                                           " ".join([inputs["evidence"], inputs["question"]]))
                changed += 1 if info["changed"] else 0
        self.assertEqual(changed, 0)

    def test_serving_space_uses_the_same_function(self):
        """서빙 스페이스의 `align_numbers` 가 `numcopy.align` 과 같은 글자를 낸다(두 벌 갈라짐 방지).

        v31-prep — 스페이스 `app.py` 는 저장소 모듈을 못 실어 `numcopy` 본문을 그대로 옮겨 둔다(v23 → v25 →
        v30 `align_base`·`align_addresses` → v31-prep 감액 문형). 감액 문형(`CTX-001` v30 모양)과 주소 사본까지
        같은 글자를 내는지 여기서 대조한다.
        """
        import ast
        path = os.path.join(ROOT, "ops", "serve", "zerogpu", "space", "app.py")
        tree = ast.parse(open(path, encoding="utf-8").read())
        wanted_funcs = {"_numbers", "_int", "source_values", "align_base", "align_addresses",
                        "align", "align_numbers"}
        wanted_names = {"NUMBER_UNIT", "REL_TOL", "LOOSE_TOL", "LOOSE_PREFIX", "MIN_VALUE", "NUM",
                        "SUB_VERBS", "SUB_CLAIM", "DEDUCT_VERBS", "DEDUCT_TAIL", "MULT_CLAIM", "MULT_NO_D",
                        "ADDRESS", "ADDRESS_TAIL"}
        nodes = []
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and node.name in wanted_funcs:
                nodes.append(node)
            elif isinstance(node, ast.Assign) and any(getattr(t, "id", "") in wanted_names for t in node.targets):
                nodes.append(node)
        namespace = {"re": re}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), path, "exec"), namespace)
        ctx_source = "시간급 최저임금 10,320 원/시간; 수습 하한(10% 감액) 9,288 원/시간."
        cases = [("월 환산은 2,156,080원입니다.", self.SOURCE),
                 ("부담액은 291,517원입니다.", self.SOURCE),
                 ("값은 2,156,881원입니다.", "2,156,880 원 · 2,156,882 원"),
                 ("10321원입니다.", self.SOURCE),
                 ("최고임금 10,300원 × 90% = 9,270원입니다.", self.SOURCE),
                 ("2026년 최고 시간급 최저임금 20,320원에서 10%를 빼면 9,288원/시간입니다.", ctx_source),
                 ("2026년 시간급 최저임금 20,320원 × 10% = 2,032원을 차감해 9,288원/시간입니다.", ctx_source),
                 ("주소는 “./library/?q=%EC%A4%%EC%9E%A5”입니다.",
                  "[e1] 【국회 미래고용 디지털 서재】 (화면: ./library/?q=%EC%A4%91%EC%9E%A5%EB%85%84)")]
        for answer, source in cases:
            self.assertEqual(namespace["align_numbers"](answer, source),
                             numcopy.align(answer, source)[0], answer)
        self.assertIn("def align_base", open(path, encoding="utf-8").read())

    def test_inference_notebook_carries_the_module(self):
        nb = json.load(open(os.path.join(ROOT, "ops", "ftn", "eval", "ftn4_infer.ipynb"), encoding="utf-8"))
        text = "".join("".join(cell["source"]) for cell in nb["cells"])
        self.assertIn("def align(", text)
        self.assertIn("numcopy_stats = stats", text)
        self.assertIn('answer, copy_info = align(answer, row["user"])', text)
        self.assertIn('"numcopy": numcopy_stats(COPY_INFOS)', text)
        # v25 — 반복 붕괴 지표를 낱말 단위까지 넓혔다(`INT-WG-004` — 한 낱말 96번·900토큰 잘림).
        self.assertIn("def word_loop(", text)
        self.assertIn('"degenerate_ids"', text)
        self.assertIn('"train_max_seq_len": 3072', text)


class V31PrepTest(unittest.TestCase):
    """v31 준비 — v30 채점(FTN4 §33)이 드러낸 서빙 후처리 미발화 지점과 새 실패 두 곳의 분석.

    ① `numcopy.align_base()` 를 감액 문형으로 넓힌다 — v30 `CTX-001` 은 «20,320원 × 10% = 2,032원을
       차감해 9,288원» 모양이라 v30 의 «A원에서 B%를 빼면 C원» 한 문형을 비켜 갔다(`base` 0).
       v29·v30 답 248문 전수에서 `align_base` 가 바뀌는 답은 `CTX-001` 뿐이고 다른 문항 오탐은 0건이다.
    ② `FW-001` — 답이 «시급 만 원» 이라고만 하고 근거의 법정 수치 `10,320원` 을 빼고 답했다.
       근거에 없는 수는 후처리로 만들 수 없으므로(`numcopy` 가 그대로 둔다) v31 에서는 프롬프트·표본 몫.
    ③ `INT-YTH-016`·`INT-YTH-025`·`INT-CR-003` — 인용에 배경 센터(theory·dacum)가 붙어 `exclude` 위반.
       학습 표본(`citation.apply`)은 배경을 더하지 않지만 서빙 답이 두 번째 인용으로 붙였다.
    """

    SOURCE = "시간급 최저임금 10,320 원/시간; 수습 하한(10% 감액) 9,288 원/시간."

    @staticmethod
    def _rows(version):
        def load(name):
            path = os.path.join(ROOT, "ops", "ftn", "eval", name)
            with open(path, encoding="utf-8") as fh:
                return [json.loads(line) for line in fh if line.strip()]
        answers = {row["id"]: row for row in load(f"ftn4_answers_{version}.jsonl")}
        inputs = {row["id"]: row for row in load(f"ftn4_inputs_{version}.jsonl")}
        return answers, inputs

    @staticmethod
    def _exclude_offenders(version):
        answers, inputs = V31PrepTest._rows(version)
        out = {}
        for ident in sorted(answers):
            _body, nums = sft_format.strip_refs(answers[ident]["answer"])
            row = inputs[ident]
            banned = set(row.get("exclude") or [])
            chunks = dict(re.findall(r"\[e(\d+)\]\s*(.*?)(?=\n\[e\d+\]|\n\n|\Z)", row["user"], re.S))
            sectors = [citation.sector_of(chunks.get(str(n), "")) for n in nums]
            hit = [s for s in sectors if s in banned]
            if hit:
                out[ident] = hit
        return out

    def test_mult_form_fixes_base_and_deduction(self):
        """v30 `CTX-001` 문형 — 기준 값 20,320 → 10,320 과 차감액 2,032 → 1,032 를 함께 맞춘다."""
        fixed, info = numcopy.align(
            "즉, 2026년 시간급 최저임금 20,320원 × 10% = 2,032원을 차감해 9,288원/시간이 적용됩니다.", self.SOURCE)
        self.assertIn("10,320원 × 10% = 1,032원을 차감해 9,288원/시간", fixed)
        self.assertNotIn("20,320", fixed)
        self.assertNotIn("2,032", fixed)
        self.assertEqual(info["base"], 1)
        self.assertEqual(info["snapped"], 2)
        self.assertEqual([item["rule"] for item in info["items"]], ["base", "base_deduct"])

    def test_sub_form_and_natural_variants(self):
        """자연스러운 감액 문형 — «빼면» 말고도 차감·감액·공제 철과 «A × B%» 모양을 읽는다."""
        cases = [
            "20,320원에서 10%를 빼면 9,288원입니다.",
            "20,320원에서 10%를 차감하면 9,288원입니다.",
            "20,320원에서 10%를 공제하면 9,288원입니다.",
            "20,320원 × 10% = 2,032원을 감액해 9,288원입니다.",
            "20,320원 × 10% = 2,032원을 공제한 금액은 9,288원입니다.",
            "20,320원 × 10% = 2,032원을 빼면 9,288원입니다.",
            "20,320원의 10% = 2,032원을 차감해 9,288원입니다.",
            "20,320원 × 10%를 차감해 9,288원입니다.",
        ]
        for answer in cases:
            fixed, info = numcopy.align(answer, self.SOURCE)
            self.assertIn("10,320원", fixed, answer)
            self.assertIn("9,288원", fixed, answer)
            self.assertNotIn("20,320", fixed, answer)
            self.assertEqual(info["base"], 1, answer)

    def test_safety_conditions_still_hold_for_the_new_forms(self):
        """안전 원칙 셋 — 기준 값이 근거에 있을 때 · 결과가 근거 밖일 때 · 산수가 맞는 값이 둘일 때는 손대지 않는다."""
        same = "10,320원 × 10% = 9,999원을 차감해 9,288원입니다."
        out, info = numcopy.align(same, self.SOURCE)
        self.assertEqual(out, same)                        # 기준 값이 이미 근거 값 — 차감액이 틀려도 그대로
        self.assertEqual(info["base"], 0)
        other = "20,320원 × 10% = 2,032원을 차감해 18,288원입니다."
        out, info = numcopy.align(other, self.SOURCE)
        self.assertEqual(out, other)                       # 결과가 근거 값이 아니다
        self.assertEqual(info["base"], 0)
        out, info = numcopy.align("100원 × 50% = 50원을 차감해 5원입니다.", "10 원 · 11 원 · 5 원")
        self.assertEqual(out, "100원 × 50% = 50원을 차감해 5원입니다.")   # 10·11 둘 다 산수가 맞다 — 가릴 수 없다
        self.assertEqual(info["base"], 0)
        num = "감액된 금액은 시간당 10,320원 × 10% = 1,032원이며, 실제 지급액은 9,288원입니다."
        out, info = numcopy.align(num, self.SOURCE)
        self.assertEqual(out, num)                         # 감액 문형이 아니다(NUM-004 모양)
        self.assertEqual(info["base"], 0)

    def test_v29_and_v30_answer_files_only_touch_ctx001(self):
        """v29·v30 답 248문 전수 — `align_base` 가 발화하는 답은 `CTX-001` 하나뿐(오탐 0건)."""
        expected = {
            "v29": {"changed": {"CTX-001", "INT-YTH-009", "INT-MID-023"},
                    "snippet": "10,320원에서 10%를 빼면 9,288원"},
            "v30": {"changed": {"CTX-001"},
                    "snippet": "10,320원 × 10% = 1,032원을 차감해 9,288원"},
        }
        for version, want in expected.items():
            answers, inputs = self._rows(version)
            self.assertEqual(len(answers), 248, version)
            changed, base_ids, fixed_ctx = [], [], ""
            for ident in sorted(answers):
                out, info = numcopy.align(answers[ident]["answer"], inputs[ident]["user"])
                if info["changed"]:
                    changed.append(ident)
                if info["base"]:
                    base_ids.append(ident)
                if ident == "CTX-001":
                    fixed_ctx = out
            self.assertEqual(set(changed), want["changed"], version)
            self.assertEqual(base_ids, ["CTX-001"], version)
            self.assertIn(want["snippet"], fixed_ctx, version)
            self.assertNotIn("20,320", fixed_ctx, version)
            if version == "v30":
                self.assertNotIn("2,032", fixed_ctx)

    def test_fw001_answer_has_no_legal_figure_to_copy(self):
        """FW-001 분석 — 답은 «시급 만 원» 만 말하고 근거의 10,320원을 빼먹었다(후처리로 만들 수 없다)."""
        answers, inputs = self._rows("v30")
        answer = answers["FW-001"]["answer"]
        self.assertNotIn("10,320", answer)
        self.assertIn("만 원", answer)
        self.assertIn("10,320 원/시간", inputs["FW-001"]["user"])      # 근거 e1 에는 있다
        out, info = numcopy.align(answer, inputs["FW-001"]["user"])
        self.assertEqual(out, answer)                                 # 새 수를 지어 넣지 않는다
        self.assertFalse(info["changed"])
        self.assertEqual(arithcheck.stated(answer), [])
        self.assertEqual(inputs["FW-001"]["must"], ["minimumWage.hourly"])
        answers29, _inputs29 = self._rows("v29")
        self.assertIn("10,320원", answers29["FW-001"]["answer"])     # v29 에는 «최저임금(10,320원)» 이 있었다
        # «사본 표본» 은 계산 답만 고른다 — 제도 답 FW-001 은 표본 대상이 아니었다.
        self.assertEqual(arithcheck.DRILL_QTYPES, ("calc",))

    def test_exclusion_violations_are_background_second_citations(self):
        """v30 «빼야 할 자료» 3문 — 첫 인용은 정상 섹터, 배경 센터(theory·dacum)가 뒤 인용으로 붙었다."""
        self.assertEqual(self._exclude_offenders("v29"), {"INT-YTH-016": ["theory"]})
        self.assertEqual(self._exclude_offenders("v30"),
                         {"INT-YTH-016": ["theory"], "INT-YTH-025": ["dacum"], "INT-CR-003": ["theory"]})
        answers, inputs = self._rows("v30")
        for ident in ("INT-YTH-016", "INT-YTH-025", "INT-CR-003"):
            _body, nums = sft_format.strip_refs(answers[ident]["answer"])
            row = inputs[ident]
            banned = set(row["exclude"])
            chunks = dict(re.findall(r"\[e(\d+)\]\s*(.*?)(?=\n\[e\d+\]|\n\n|\Z)", row["user"], re.S))
            sectors = [citation.sector_of(chunks.get(str(n), "")) for n in nums]
            self.assertNotIn(sectors[0], banned, ident)      # 첫 인용은 정상 섹터
            self.assertIn(sectors[-1], banned, ident)        # 배경 센터는 뒤 인용
        # 학습 표본은 배경 센터를 인용으로 더하지 않는다 — 서빙과 갈린 자리.
        self.assertEqual(set(citation.EXCLUDE_SECTORS), {"dacum", "grad", "library", "parsons", "theory"})
        self.assertEqual(citation.COLLAPSE_QTYPES, ("policy",))   # 안내·상담의 두 번째 인용은 v30 에서 살아났다


class MeasureTest(unittest.TestCase):
    def test_prompt_copy_matches_source(self):
        """후보 실측 프롬프트 사본(p1~p6)이 공용 원천과 글자까지 같아야 한다 — 비교가 성립하려면."""
        path = os.path.join(ROOT, "ops", "serve", "zerogpu", "prompts", "measure_prompts.json")
        with open(path, encoding="utf-8") as fh:
            source = {p["id"]: p for p in json.load(fh)["prompts"]}
        local = {p["id"]: p for p in measure_base.PROMPTS}
        self.assertEqual(set(source), set(local))
        for ident, prompt in source.items():
            self.assertEqual(prompt["question"], local[ident]["question"], ident)
            self.assertEqual(prompt.get("evidence", ""), local[ident].get("evidence", ""), ident)

    def test_numeric_pointer_values(self):
        for item in measure_base.NUMERIC:
            value = measure_base.legal_value(item["pointer"])
            self.assertEqual(value, item["expect"], item["pointer"])

    def test_answer_stats(self):
        prompt = {"pointer_value": 10320, "unit": "원"}
        good = measure_base.answer_stats("2026년 최저임금은 시간급 10,320원입니다.", prompt)
        self.assertTrue(good["number_hit"])
        self.assertGreater(good["hangul_ratio"], 0.5)
        bad = measure_base.answer_stats("以下은 brief한 方法입니다. ポートフォリオ", prompt)
        self.assertFalse(bad["number_hit"])
        self.assertGreater(bad["foreign_script"], 0)
        # 데바나가리도 «다른 문자권» 으로 센다 — Llama-3.2-3B 실측에서 실제로 섞여 나왔다.
        deva = measure_base.answer_stats("먼저, अपने 현재의 경력을 정리해 보세요. 等", {})
        self.assertGreaterEqual(deva["foreign_script"], 5)
        # 한글은 세지 않는다(한국어이므로).
        self.assertEqual(measure_base.answer_stats("안녕하세요. 반갑습니다.", {})["foreign_script"], 0)
        rate = measure_base.answer_stats("근로자 부담은 4.75%입니다.", {"pointer_value": 0.0475, "unit": "비율"})
        self.assertTrue(rate["number_hit"])

    def test_model_table(self):
        for key, spec in measure_base.MODELS.items():
            self.assertTrue(spec["id"].count("/") == 1, key)
            self.assertIn("license", spec)
            self.assertIn("params", spec)
        self.assertIn("qwen3-4b-instruct", measure_base.MODELS)

    def test_dry_run_needs_no_torch(self):
        out = subprocess.run([sys.executable, os.path.join(HERE, "measure_base.py"), "--dry-run"],
                             capture_output=True, text=True, timeout=120)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertIn("p1-cf-1", out.stdout)

    def test_measured_result_is_committed_and_readable(self):
        """FTN-2 실측 원자료가 저장소에 있고 요약기가 읽는다 — 문서 §3 의 숫자 근거가 사라지지 않게."""
        path = os.path.join(HERE, "ftn2_measure.json")
        self.assertTrue(os.path.exists(path), "ftn2_measure.json 이 없다(Kaggle 커널 출력)")
        data = summarize_measure.load(path)
        self.assertEqual(data.get("schema"), measure_base.SCHEMA)
        keys = [m.get("key") for m in data["models"]]
        for key in ("qwen3-4b-instruct", "kanana-1.5-8b"):
            self.assertIn(key, keys)
        for model in data["models"]:
            folded = summarize_measure.fold(model)
            self.assertGreater(folded["rows"], 0)
            self.assertIsNotNone(folded["groups"]["전체"])
        out = subprocess.run([sys.executable, os.path.join(HERE, "summarize_measure.py"), path],
                             capture_output=True, text=True, timeout=120)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertIn("qwen3-4b-instruct", out.stdout)


class CompletionOnlyTest(unittest.TestCase):
    """FTN-3b: 프롬프트 토큰은 -100, 답 토큰에만 라벨 — v14 는 프롬프트까지 손실을 걸었다.

    표본 3번(수습 1·3개월)이 사실을 뒤집고 같은 문장을 되풀이한 뒤, ① 프롬프트 마스킹 ② 반복 억제를 넣었다.
    이 시험이 «프롬프트는 -100 · 답은 >=0 · 끝 토큰 포함» 을 글자 단위로 지킨다(토크나이저·GPU 없이).
    """

    class CharTokenizer:
        """글자 하나 = 토큰 하나. 템플릿은 Qwen 모양(`<|im_start|>…<|im_end|>`)을 흉내 낸다."""

        def __init__(self):
            self.vocab, self.inverse = {}, {}

        def _id(self, char):
            if char not in self.vocab:
                self.vocab[char] = 100 + len(self.vocab)
                self.inverse[self.vocab[char]] = char
            return self.vocab[char]

        def apply_chat_template(self, messages, tokenize=False, add_generation_prompt=False):
            parts = [f"<|im_start|>{m['role']}\n{m['content']}<|im_end|>\n" for m in messages]
            if add_generation_prompt:
                parts.append("<|im_start|>assistant\n")
            return "".join(parts)

        def __call__(self, text, **kwargs):
            return {"input_ids": [self._id(char) for char in text]}

        def decode(self, ids):
            return "".join(self.inverse[i] for i in ids)

    def setUp(self):
        self.tok = self.CharTokenizer()
        self.messages = sft_format.build_messages(record())

    def test_prompt_is_masked(self):
        ids, labels = sft_format.encode_supervised(self.tok, self.messages)
        prompt_text = self.tok.apply_chat_template(self.messages[:2], add_generation_prompt=True)
        n_prompt = len(prompt_text)
        self.assertGreater(n_prompt, 0)
        self.assertEqual(labels[:n_prompt], [sft_format.IGNORE_INDEX] * n_prompt)
        self.assertTrue(all(label != sft_format.IGNORE_INDEX for label in labels[n_prompt:]))
        self.assertEqual(len(ids), len(labels))

    def test_answer_and_end_token_are_labeled(self):
        _ids, labels = sft_format.encode_supervised(self.tok, self.messages)
        answer = self.tok.decode([label for label in labels if label != sft_format.IGNORE_INDEX])
        # `assistant` 머리말까지는 프롬프트(가려진 자리)이고, 라벨은 답 본문 + 끝 토큰이다.
        self.assertTrue(answer.startswith(self.messages[2]["content"]), answer[:40])
        self.assertTrue(answer.endswith("<|im_end|>\n"), answer[-40:])   # 끝 토큰까지 배운다
        self.assertIn("10,320원", answer)                              # 답 본문이 라벨에 있다
        self.assertNotIn(GUIDE[:30], answer)                          # 지침은 라벨에 없다

    def test_counts(self):
        ids, labels = sft_format.encode_supervised(self.tok, self.messages)
        counts = sft_format.label_counts(ids, labels)
        self.assertEqual(counts["tokens"], len(ids))
        self.assertGreater(counts["prompt"], counts["answer"])          # 근거·질문이 답보다 길다
        self.assertGreater(counts["answer"], 0)

    def test_missing_answer_is_refused(self):
        with self.assertRaises(ValueError):
            sft_format.encode_supervised(self.tok, self.messages[:2])

    def test_real_tokenizer_fits_committed_records(self):
        """실제 Qwen3 토크나이저로 커밋된 문답 30건을 재어 본다 — 정답 토큰이 3,200(v24 상한) 안에 다 들어가는가.

        토크나이저를 못 얻으면(오프라인·캐시 없음) 건너뛴다. 전체 490건 실측은 README §1 에 있다.
        """
        try:
            from transformers import AutoTokenizer
            tok = AutoTokenizer.from_pretrained("Qwen/Qwen3-4B-Instruct-2507")
        except Exception as exc:                      # noqa: BLE001 — 없는 환경은 건너뛴다
            self.skipTest(f"토크나이저를 못 얻었다 — {type(exc).__name__}")
        rows = []
        with open(os.path.join(ROOT, "mlc", "qa", "train.jsonl"), encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    rows.append(json.loads(line))
                if len(rows) >= 30:
                    break
        self.assertEqual(len(rows), 30)
        for row in rows:
            ids, labels = sft_format.encode_supervised(tok, sft_format.build_messages(row))
            counts = sft_format.label_counts(ids, labels)
            self.assertLessEqual(counts["tokens"], 3200, row.get("id"))
            self.assertGreater(counts["answer"], 0, row.get("id"))
            self.assertEqual(labels.count(sft_format.IGNORE_INDEX), counts["prompt"])


class TrainLoopTest(unittest.TestCase):
    """7절 순수 루프의 «스텝 셈»과 «스케줄» — GPU 없이 함수만 싣어 확인한다.

    2026-11-29 v13 이 `Trainer` → `accelerate` → `GradScaler` 를 지나다 첫 스텝에서 멈춘 뒤,
    그 세 겹을 드러내고 직접 쓴 루프의 셈이 문서의 숫자(84스텝·warmup 3스텝·에폭 끝 6)와 어긋나지 않는지 지킨다.
    """

    LR = 2e-4

    def setUp(self):
        with open(os.path.join(HERE, "ftn3_qlora.ipynb"), encoding="utf-8") as fh:
            self.nb = json.load(fh)

    def _ns(self, warmup=3, total=84):
        """노트북의 «7. 학습» 함수 셀을 그대로 싣는다(판·GPU 없이 도는 부분만)."""
        for cell in self.nb["cells"]:
            if cell["cell_type"] != "code":
                continue
            src = "".join(cell["source"])
            if "def plan_chunks" in src:
                ns = {"math": math, "CONFIG": {"lr": self.LR}, "WARMUP_STEPS": warmup, "TOTAL_STEPS": total}
                exec(src, ns)
                return ns
        self.fail("노트북에서 «def plan_chunks» 가 있는 셀을 못 찾았다")

    def test_warmup_ratio_becomes_steps(self):
        ns = self._ns()
        steps, total = ns["plan_warmup"](438, 1, 16, 3, 0.03)
        self.assertEqual(total, 84)        # ceil(438/16)=28 스텝/에폭 × 3에폭
        self.assertEqual(steps, 3)         # 84 × 0.03 = 2.52 → 3스텝

    def test_steps_match_chunks(self):
        ns = self._ns()
        chunks = ns["plan_chunks"](438, 1, 16)
        self.assertEqual(len(chunks), 28)          # 에폭당 스텝 — plan_warmup 과 같은 셈
        self.assertEqual(sum(chunks), 438)         # 마이크로배치를 하나도 빠뜨리지 않는다
        self.assertEqual(max(chunks), 16)          # 누적 16 을 넘지 않는다

    def test_short_tail_chunk(self):
        """에폭 끝의 모자란 묶음은 그 수로 나눠 «평균» 을 지킨다(438 = 27×16 + 6)."""
        ns = self._ns()
        self.assertEqual(ns["plan_chunks"](22, 1, 16), [16, 6])
        self.assertEqual(ns["plan_chunks"](438, 1, 16)[-1], 6)

    def test_lr_warmup_then_cosine(self):
        ns = self._ns()
        lr_at = ns["lr_at"]
        self.assertAlmostEqual(lr_at(1), self.LR / 3, places=12)     # 선형 warmup 첫 스텝
        self.assertAlmostEqual(lr_at(3), self.LR, places=12)         # warmup 끝 = lr
        self.assertLess(lr_at(84), lr_at(42))                        # 그 뒤로는 줄기만 한다
        self.assertAlmostEqual(lr_at(84), 0.0, places=12)            # cosine 은 0 으로 끝난다


class NotebookTest(unittest.TestCase):
    def setUp(self):
        self.path = os.path.join(HERE, "ftn3_qlora.ipynb")
        with open(self.path, encoding="utf-8") as fh:
            self.nb = json.load(fh)

    def test_valid_notebook(self):
        self.assertEqual(self.nb.get("nbformat"), 4)
        self.assertGreaterEqual(len(self.nb["cells"]), 8)
        for cell in self.nb["cells"]:
            self.assertIn(cell["cell_type"], ("markdown", "code"))
            if cell["cell_type"] == "code":
                self.assertIsInstance(cell.get("source"), list)

    def test_has_the_steps(self):
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        for needle in ("BitsAndBytesConfig", "load_in_4bit", "LoraConfig", "model.train()",
                       ".backward()", "clip_grad_norm_", "optimizer.step()", "merge_and_unload",
                       "prepare_sft", "apply_chat_template"):
            self.assertIn(needle, code, needle)
    def test_no_trainer_wrapper(self):
        """2026-11-29 v13 이 첫 스텝에서 멈춘 세 겹(`Trainer`·`accelerate`·`GradScaler`)을 다시 들이지 않는다.

        파라미터가 bf16 0개여도 grad 에 bf16 이 섞여 `_amp_foreach_non_finite_check_and_unscale_cuda` 가
        멈췄다. 루프를 직접 쓰면 그 커널을 부를 자리가 없다 — 이 시험이 그 자리를 다시 만들지 막는다.
        """
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        for needle in ("from trl", "SFTTrainer", "import accelerate", "from accelerate",
                       "GradScaler(", "TrainingArguments"):
            self.assertNotIn(needle, code, needle)
        self.assertIn("LOSS_SCALE", code)            # 고정 배율로 fp16 언더플로만 막는다
        self.assertIn("grad_dtypes", code)           # 나오는 grad 의 dtype 을 원장으로 남긴다
        self.assertIn("optimizer.step()", code)      # 우리가 직접 밟는다

    def test_no_warmup_ratio_argument(self):
        """transformers 5.x 에서 사라진 `warmup_ratio` 를 설정 클래스에 직접 넘기지 않는다(2026-11-29 In[8] 오류).

        이제 `warmup_ratio` 는 CONFIG 칸으로만 남고 `plan_warmup` 이 스텝 수로 바꾼다.
        """
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        self.assertNotIn("warmup_ratio=", code)
        self.assertIn("warmup_steps", code)

    def test_no_secret_literals(self):
        code = "".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        # 값처럼 보이는 것(토큰·키)이 본문에 박혀 있으면 실패. 이름(hf_token)은 괜찮다.
        for pattern in (r"hf_[A-Za-z0-9]{20,}", r"sk-[A-Za-z0-9]{20,}", r"KGAT_[A-Za-z0-9]{10,}",
                        r"github_pat_[A-Za-z0-9_]{20,}"):
            self.assertIsNone(re.search(pattern, code), pattern)
        self.assertIn("kaggle_secrets", code)
        self.assertIn("get_secret", code)

    def test_completion_only_masking(self):
        """FTN-3b: 노트북이 «답 토큰에만 손실» 로 돌아야 한다 — 프롬프트는 -100.

        v14 는 프롬프트까지 손실을 걸어(run.json «전체 토큰에 손실») 표본에서 사실을 뒤집고 문장을 되풀이했다.
        """
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        self.assertIn("sft_format.encode_supervised", code)     # 마스킹은 공용 함수 한 곳
        self.assertIn("sft_format.IGNORE_INDEX", code)          # 패딩도 -100
        self.assertIn("label_counts", code)                    # 프롬프트·답 토큰을 나눠 센다
        self.assertIn("float(loss.detach())", code)             # v14 의 float(loss) 경고 정리
        self.assertNotIn("float(loss)", code.replace("float(loss.detach())", ""))
        self.assertNotIn('labels.append(list(ids)', code)        # 전체 토큰에 라벨을 달던 자리

    def test_repetition_guards(self):
        """같은 문장 반복 퇴화를 누르는 생성 파라미터와, 되풀이를 세는 자리.

        v21 — INT-WG-002 가 900토큰까지 같은 줄을 되풀이했다. 재학습 없이 `no_repeat_ngram_size` 8 로
        긴 되풀이를 막는다(짧은 정상 반복은 8-gram 이라 걸리지 않는다).
        """
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        self.assertIn("repetition_penalty", code)
        self.assertIn('"no_repeat_ngram_size": 8', code)
        self.assertIn('"gen"', code)
        self.assertIn("repetition_stats", code)
        self.assertIn('"rep"', code)

    def test_merged_is_sharded(self):
        """병합본은 400MB 조각으로 나눠 저장 — v14 의 단일 7.6GB 파일은 내려받기가 «File too large» 로 막혔다.

        다만 safetensors 는 «텐서 하나» 를 쪼개지 못해 임베딩 조각(0.72GB)만은 400MB 를 넘는다.
        그것을 실패로 보면 학습을 다 끝낸 뒤 멈춘다(2026-11-29 v15 가 그렇게 ERROR) — 크기를 기록만 한다.
        """
        code = "\n".join("".join(c["source"]) for c in self.nb["cells"] if c["cell_type"] == "code")
        self.assertIn('max_shard_size=CONFIG["merge_shard_size"]', code)
        self.assertIn('"merge_shard_size": "400MB"', code)
        self.assertIn("shard_gb", code)                          # 조각별 크기를 run.json 에 남긴다
        self.assertIn("shards_over_limit", code)                 # 400MB 를 넘는 조각(임베딩)을 기록
        self.assertNotIn("assert biggest", code)                 # 조각 크기로 런을 죽이지 않는다


if __name__ == "__main__":
    unittest.main(verbosity=2)
