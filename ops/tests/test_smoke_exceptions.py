#!/usr/bin/env python3
"""smoke_test.py 의 화면별 설계 예외 자체 시험 (2026-12-04).

일다리(/desk/)를 스모크 게이트에 넣으면서, Y2K 데스크톱 창의 «0px 밀착»과 «탭 아래 여백»을
예외로 뺐다. 예외가 넓어지면 같은 화면의 진짜 결함이 조용히 통과하므로, 경계를 여기서 못 박는다.

  python3 -m unittest ops/tests/test_smoke_exceptions.py -v
"""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "ops", "scripts"))

import smoke_test as st  # noqa: E402


def ui(overlap=(), size=()):
    return {"center": [], "size": list(size), "overlap": list(overlap), "overflow": []}


class DeskExceptionTest(unittest.TestCase):
    def test_desk_is_in_pages_and_has_own_probe(self):
        self.assertIn("/desk/", st.PAGES)
        self.assertIn("/desk/", st.PROBES)
        self.assertIn("piersC", st.PROBES["/desk/"])

    def test_intended_command_bar_join_is_waived(self):
        data = ui(overlap=[
            {"kind": "밀착", "parent": "composer", "a": "cmd-l", "b": "q", "gap": 0},
            {"kind": "밀착", "parent": "composer", "a": "q", "b": "send", "gap": 0},
        ])
        kept, waived = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(kept["overlap"], [])
        self.assertEqual(len(waived), 2)

    def test_new_zero_gap_pair_on_same_screen_is_still_caught(self):
        data = ui(overlap=[
            {"kind": "밀착", "parent": "composer", "a": "q", "b": "extra", "gap": 0},
            {"kind": "밀착", "parent": "toolbar", "a": "cmd-l", "b": "q", "gap": 0},
        ])
        kept, waived = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(len(kept["overlap"]), 2)       # 짝이 다르거나 부모가 다르면 그대로 결함
        self.assertEqual(waived, [])

    def test_overlap_that_is_not_zero_gap_is_still_caught(self):
        data = ui(overlap=[
            {"kind": "겹침", "parent": "composer", "a": "cmd-l", "b": "q", "ox": 4, "oy": 30},
        ])
        kept, _ = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(len(kept["overlap"]), 1)       # «겹침»은 설계가 아니다

    def test_selected_tab_padding_is_waived(self):
        data = ui(size=[{"parent": "modes", "heights": [44.0, 44.0], "pads": [0.0, 2.0],
                         "texts": ["도구", "대화"]}])
        kept, waived = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(kept["size"], [])
        self.assertEqual(len(waived), 1)

    def test_bigger_padding_mismatch_on_tabs_is_caught(self):
        data = ui(size=[{"parent": "modes", "heights": [44.0, 44.0], "pads": [2.0, 8.0],
                         "texts": ["도구", "대화"]}])
        kept, _ = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(len(kept["size"]), 1)          # 허용한 0/2 조합이 아니면 결함

    def test_unequal_heights_are_caught(self):
        data = ui(size=[{"parent": "modes", "heights": [44.0, 52.0], "pads": [0.0, 2.0],
                         "texts": ["도구", "대화"]}])
        kept, _ = st.apply_design_exceptions("/desk/", data)
        self.assertEqual(len(kept["size"]), 1)

    def test_other_screens_have_no_exceptions(self):
        data = ui(overlap=[{"kind": "밀착", "parent": "composer", "a": "cmd-l", "b": "q", "gap": 0}],
                  size=[{"parent": "modes", "heights": [44.0, 44.0], "pads": [0.0, 2.0], "texts": ["a", "b"]}])
        kept, waived = st.apply_design_exceptions("/", data)
        self.assertEqual(kept, data)
        self.assertEqual(waived, [])

    def test_exception_rules_name_what_they_excuse(self):
        for path, rules in st.DESIGN_EXCEPTIONS.items():
            self.assertIn(path, st.PAGES, "예외를 둔 화면은 게이트에 있어야 한다")
            self.assertTrue(rules.get("name"), "예외 묶음에 이름이 있어야 로그에서 읽힌다")
            for kind in ("overlap", "size"):
                for rule in rules.get(kind, []):
                    self.assertTrue(rule.get("why"), f"{path} {kind} 예외에 이유가 없다")
                    self.assertTrue(rule.get("parents"), f"{path} {kind} 예외에 부모 자리가 없다")


if __name__ == "__main__":
    unittest.main()
