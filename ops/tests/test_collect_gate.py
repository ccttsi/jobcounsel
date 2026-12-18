#!/usr/bin/env python3
"""수집 게이트 단위 검사 — `ops/scripts/collect_gate.py`

    python3 -m unittest discover -s ops/tests -p "test_*.py" -v

정상 자료가 통과하는지, 그리고 **일부러 만든 불량 샘플**이 실제로 막히는지를 함께 본다.
게이트는 「통과시키는 것」보다 「막아야 할 것을 막는 것」이 일이므로, 불량 샘플 없이
통과만 확인하는 시험은 의미가 없다. 마지막에는 저장소의 실제 자료를 그대로 통과시켜
오탐(정상 자료를 막는 일)이 없는지도 확인한다.
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SCRIPTS = os.path.join(REPO, "ops", "scripts")
sys.path.insert(0, SCRIPTS)

from collect_gate import (  # noqa: E402
    GateRejected,
    canonical_license,
    check_document,
    check_items,
    parse_effective,
    require,
)

TODAY = date(2026, 11, 22)


def envelope(items, **source):
    meta = {
        "name": "테스트 수집원",
        "official_url": "https://www.data.go.kr/data/15125273/openapi.do",
        "license": "이용허락범위 제한 없음",
    }
    meta.update(source)
    return {
        "schema": "jobcounsel.openapi.v1",
        "source": meta,
        "fetched_at": "2026-11-22T06:00:00+09:00",
        "count": len(items),
        "items": items,
    }


def briefing_card(**overrides):
    card = {
        "id": "c01",
        "order": 1,
        "track": "A",
        "title": "제목",
        "three_step": {"what": "무슨 일", "evidence": "수치 2개 2026년 10월", "implication": "할 일 하나"},
        "source": {
            "source_id": "src_x",
            "source_name": "국가데이터처",
            "source_url": "https://www.korea.kr/briefing/x",
            "published_at": "2026-11-20",
            "license": {"type": "KOGL-1", "name": "공공누리 제1유형(출처표시)", "verified": True},
            "usage": "수치만 재구성",
        },
    }
    card.update(overrides)
    return card


def briefing(cards, **root):
    doc = {
        "schema_version": "1.4.0",
        "updated_at": "2026-11-22T07:05:00+09:00",
        "edition": {"date": "2026-11-22"},
        "cards": cards,
        "sources": [card["source"] | {"id": card["source"]["source_id"]} for card in cards],
    }
    doc.update(root)
    return doc


class LicenseTest(unittest.TestCase):
    def test_allowed_licenses_are_recognized(self):
        for text in (
            "공공누리 제1유형(출처표시)",
            "KOGL-1",
            "공공누리 0유형(자유이용)",
            "퍼블릭 도메인",
            "CC BY 4.0",
            "CC-BY-4.0",
            "이용허락범위 제한 없음",
            "OpenDART 공식 OpenAPI(이용약관)",
            "법령 원문(저작권법 제7조)",
        ):
            self.assertIn(canonical_license(text), {
                "KOGL-0", "KOGL-1", "PUBLIC-DOMAIN", "CC-BY-4.0",
                "이용허락범위 제한 없음", "OPENDART", "LAW",
            }, text)

    def test_restricted_licenses_are_recognized(self):
        for text, expect in (
            ("공공누리 제2유형(출처표시+상업적 이용금지)", "KOGL-2"),
            ("공공누리 제3유형", "KOGL-3"),
            ("공공누리 제4유형(출처표시+상업적 이용금지+변경금지)", "KOGL-4"),
            ("공공누리 미부착(사전 협의 필요)", "KOGL-NONE"),
            ("언론사 기사", "PRESS"),
            ("CC BY-NC 4.0", "CC-BY-NC"),
            ("CC BY-ND 4.0", "CC-BY-ND"),
            ("사실·수치만 인용", "FACTS-ONLY"),
            ("All rights reserved", "ALL-RIGHTS-RESERVED"),
            ("무단 복제 금지", "ALL-RIGHTS-RESERVED"),
        ):
            self.assertEqual(canonical_license(text), expect, text)

    def test_normal_envelope_passes(self):
        result = check_document(envelope([{"id": "1"}]), today=TODAY)
        self.assertTrue(result.ok, result.blocked)
        self.assertEqual(result.counts["track_a"], 1)

    def test_missing_license_is_blocked(self):
        doc = envelope([{"id": "1"}], license="")
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("판정할 수 없다" in line or "표기가 없다" in line for line in result.blocked),
                        result.blocked)

    def test_unknown_license_is_blocked(self):
        result = check_document(envelope([{"id": "1"}], license="담당자 문의"), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("판정할 수 없다" in line for line in result.blocked), result.blocked)

    def test_kogl4_as_track_a_is_blocked(self):
        doc = briefing([briefing_card(source=briefing_card()["source"] | {
            "license": {"type": "KOGL-4", "name": "공공누리 제4유형"}
        })])
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("Track A" in line for line in result.blocked), result.blocked)

    def test_kogl4_as_track_b_with_facts_only_passes(self):
        card = briefing_card(track="B", source=briefing_card()["source"] | {
            "license": {"type": "KOGL-4", "name": "공공누리 제4유형"},
            "usage": "원문을 옮기지 않고 사실·수치만 새로 썼다",
        })
        result = check_document(briefing([card]), today=TODAY)
        self.assertTrue(result.ok, result.blocked)
        self.assertEqual(result.counts["track_b"], 2)  # 카드 + sources[] 레코드

    def test_all_rights_reserved_is_blocked_even_as_track_b(self):
        card = briefing_card(track="B", source=briefing_card()["source"] | {
            "license": {"type": "ALL-RIGHTS-RESERVED", "name": "All rights reserved"},
            "usage": "사실만 인용",
        })
        result = check_document(briefing([card]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("재사용이 허락되지 않는다" in line for line in result.blocked), result.blocked)

    def test_track_b_with_copied_body_is_blocked(self):
        doc = {
            "schema_version": "1.1.0",
            "updated_at": "2026-11-22T23:02:00+09:00",
            "date": "2026-11-22",
            "items": [{
                "id": "n1",
                "track": "B",
                "body_original": "원문 문장을 그대로 옮긴 본문",
                "rights": {"full_text_allowed": True},
                "source": {"source_name": "언론사", "source_url": "https://example.com/a",
                           "license": {"type": "PRESS", "name": "언론사 기사"}},
            }],
        }
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("원문 몸통" in line for line in result.blocked), result.blocked)


class EffectiveDateTest(unittest.TestCase):
    def test_future_date_20280101_is_blocked(self):
        doc = envelope([{"id": "1", "efYd": "20280101"}])
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("2028-01-01" in line and "아직 시행되지 않은" in line for line in result.blocked),
                        result.blocked)

    def test_future_date_in_korean_field_is_blocked(self):
        doc = envelope([{"법령명한글": "고용보험법", "시행일자": "2028-01-01"}])
        self.assertFalse(check_document(doc, today=TODAY).ok)

    def test_broken_date_shape_is_blocked(self):
        for value in ("2026-13-01", "2026. 2. 30.", "2026/01/01"):
            result = check_document(envelope([{"id": "1", "effective": value}]), today=TODAY)
            self.assertFalse(result.ok, value)
            self.assertTrue(any("날짜 모양" in line for line in result.blocked), result.blocked)

    def test_past_and_today_dates_pass(self):
        self.assertTrue(check_document(envelope([{"id": "1", "efYd": "20261008"}]), today=TODAY).ok)
        self.assertTrue(check_document(envelope([{"id": "1", "effective": "2026. 11. 22."}]), today=TODAY).ok)
        self.assertTrue(check_document(envelope([{"id": "1", "effective_date": "2026-11-22"}]), today=TODAY).ok)

    def test_parse_effective_accepts_three_shapes(self):
        self.assertEqual(parse_effective("20261008"), date(2026, 10, 8))
        self.assertEqual(parse_effective("2026-10-08"), date(2026, 10, 8))
        self.assertEqual(parse_effective("2026. 10. 8."), date(2026, 10, 8))


class MetadataTest(unittest.TestCase):
    def test_missing_source_url_is_blocked(self):
        result = check_document(envelope([{"id": "1"}], official_url=""), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("공식 URL" in line for line in result.blocked), result.blocked)

    def test_missing_as_of_date_is_blocked(self):
        doc = envelope([{"id": "1"}])
        doc.pop("fetched_at")
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("기준일" in line for line in result.blocked), result.blocked)

    def test_count_mismatch_is_blocked(self):
        doc = envelope([{"id": "1"}, {"id": "2"}])
        doc["count"] = 1
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("count" in line for line in result.blocked), result.blocked)

    def test_briefing_requires_three_step(self):
        card = briefing_card(three_step={"what": "", "evidence": "", "implication": ""})
        result = check_document(briefing([card]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("three_step" in line for line in result.blocked), result.blocked)

    def test_briefing_requires_track(self):
        card = briefing_card()
        card.pop("track")
        # sources[]는 라이선스가 허용이므로 통과하지만, 카드의 track 누락은 막힌다.
        result = check_document(briefing([card]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("track" in line for line in result.blocked), result.blocked)

    def test_news_requires_track_a_and_body(self):
        doc = {
            "schema_version": "1.1.0",
            "updated_at": "2026-11-22T07:05:00+09:00",
            "date": "2026-11-22",
            "items": [{
                "id": "n1",
                "track": "A",
                "rights": {"full_text_allowed": True},
                "source": {"source_name": "중소벤처기업부", "source_url": "https://example.com/b",
                           "country": "KR",
                           "license": {"type": "KOGL-1", "name": "공공누리 제1유형"}},
            }],
        }
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("body_original" in line for line in result.blocked), result.blocked)

    def test_law_requires_url_effective_and_paras(self):
        doc = {
            "version": "1.0.0",
            "updated": "2026-11-22",
            "kind": "index",
            "notice": {"rights": "저작권법 제7조", "source": "국가법령정보센터", "limit": "자문 아님"},
            "situations": [{"id": "s1", "label": "수습", "terms": ["수습"],
                            "laws": [{"id": "labor-standards", "articles": ["제23조"]}]}],
            "laws": [{
                "id": "labor-standards",
                "name": "근로기준법",
                "kind": "법률",
                "law_url": "https://www.law.go.kr/LSW/lsInfoR.do?lsiSeq=1&efYd=20261008",
                "effective": "2026. 10. 8.",
                "articles": [{"no": "제23조", "title": "해고 등의 제한", "paras": ["① 사용자는 …"]}],
            }],
        }
        self.assertTrue(check_document(doc, today=TODAY).ok)
        doc["laws"][0]["articles"][0]["paras"] = []
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("paras" in line for line in result.blocked), result.blocked)

    def test_law_future_effective_is_blocked(self):
        doc = {
            "updated": "2026-11-22",
            "notice": {"rights": "r", "source": "s", "limit": "l"},
            "situations": [],
            "laws": [{
                "id": "x", "name": "고용보험법", "kind": "법률",
                "law_url": "https://www.law.go.kr/x",
                "effective": "2028. 1. 1.",
                "articles": [{"no": "제40조", "paras": ["① …"]}],
            }],
        }
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("2028-01-01" in line for line in result.blocked), result.blocked)


class BriefingCarryoverTest(unittest.TestCase):
    """브리핑 회차·이월 가드(2026-12-19 시행) — SCHEMA §10-4.

    07:00 실행은 전날 23:00 해외판 카드를 보존하므로 아침 상태의 해외판 카드는 하루 전
    회차가 정상이다. 이틀 이상 전이거나 한 호에 회차가 섞이면 막고, 시행일 전 보관본은
    참고만 남겨 기존 아카이브를 깨지 않는지 함께 본다.
    """
    ISSUE = "2026-12-20"
    KR = "br-20261220-0712"
    GLOBAL_TODAY = "br-20261220-2310"
    GLOBAL_YESTERDAY = "br-20261219-2305"
    GLOBAL_OLD = "br-20261218-2308"

    def _card(self, card_id, order, edition, run_id, **overrides):
        day = f"{run_id[3:7]}-{run_id[7:9]}-{run_id[9:11]}"
        stamp = f"{day}T{run_id[12:14]}:{run_id[14:16]}:00+09:00"
        card = briefing_card(
            id=card_id,
            order=order,
            edition=edition,
            run_id=run_id,
            updated_at=stamp,
            title=f"기사 {card_id}",
            source=briefing_card()["source"] | {
                "source_id": f"src_{card_id}",
                "source_url": f"https://www.korea.kr/briefing/{card_id}",
            },
        )
        card.update(overrides)
        return card

    def _doc(self, cards, runs=None, issue=None):
        issue = issue or self.ISSUE
        doc = briefing(cards, updated_at=f"{issue}T23:30:00+09:00", edition={"date": issue})
        if runs is not None:
            doc["runs"] = runs
        return doc

    def _runs(self, global_status="ok", global_last_ok="2026-12-20"):
        return {
            "kr-0700": {"status": "ok", "last_ok": self.ISSUE, "run_id": self.KR},
            "global-2300": {
                "status": global_status,
                "last_ok": global_last_ok,
                "run_id": self.GLOBAL_TODAY if global_last_ok == self.ISSUE else "br-20261219-2305",
            },
        }

    def test_morning_state_with_yesterdays_global_passes(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_YESTERDAY)]
        result = check_document(self._doc(cards, self._runs(global_last_ok="2026-12-19")))
        self.assertTrue(result.ok, result.blocked)

    def test_evening_state_with_todays_global_passes(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_TODAY)]
        result = check_document(self._doc(cards, self._runs()))
        self.assertTrue(result.ok, result.blocked)

    def test_carried_over_global_two_days_old_is_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_OLD)]
        result = check_document(self._doc(cards, self._runs(global_last_ok="2026-12-19")))
        self.assertFalse(result.ok)
        self.assertTrue(any("이월된 옛 global-2300 카드" in line for line in result.blocked), result.blocked)

    def test_mixed_global_run_ids_are_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_YESTERDAY),
                 self._card("c03", 3, "global-2300", self.GLOBAL_TODAY)]
        result = check_document(self._doc(cards, self._runs()))
        self.assertFalse(result.ok)
        self.assertTrue(any("이전 회차가 섞여" in line or "이전 회차 잔존" in line for line in result.blocked),
                        result.blocked)

    def test_yesterdays_global_left_after_todays_success_is_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_YESTERDAY)]
        result = check_document(self._doc(cards, self._runs()))
        self.assertFalse(result.ok)
        self.assertTrue(any("이전 회차 잔존" in line for line in result.blocked), result.blocked)

    def test_runs_ok_with_stale_last_ok_is_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_YESTERDAY)]
        result = check_document(self._doc(cards, self._runs(global_last_ok="2026-12-18")))
        self.assertFalse(result.ok)
        self.assertTrue(any("status는 ok인데 last_ok" in line for line in result.blocked), result.blocked)

    def test_failed_global_run_with_old_global_is_noted_not_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", self.KR),
                 self._card("c02", 2, "global-2300", self.GLOBAL_OLD)]
        result = check_document(self._doc(cards, self._runs(global_status="failed", global_last_ok="2026-12-18")))
        self.assertTrue(result.ok, result.blocked)
        self.assertTrue(any("failed" in line for line in result.noted), result.noted)

    def test_kr_card_from_another_day_is_blocked(self):
        cards = [self._card("c01", 1, "kr-0700", "br-20261219-0711"),
                 self._card("c02", 2, "global-2300", self.GLOBAL_YESTERDAY)]
        result = check_document(self._doc(cards, self._runs()))
        self.assertFalse(result.ok)
        self.assertTrue(any("kr-0700 카드" in line for line in result.blocked), result.blocked)

    def test_duplicate_article_card_is_blocked(self):
        first = self._card("c01", 1, "kr-0700", self.KR)
        second = self._card("c02", 2, "kr-0700", self.KR, title=first["title"],
                            source=dict(first["source"]) | {"source_id": "src_c02"})
        result = check_document(self._doc([first, second]))
        self.assertFalse(result.ok)
        self.assertTrue(any("같은 기사" in line for line in result.blocked), result.blocked)

    def test_unknown_edition_value_is_blocked(self):
        cards = [self._card("c01", 1, "eu-1200", self.KR)]
        result = check_document(self._doc(cards))
        self.assertFalse(result.ok)
        self.assertTrue(any("알 수 없는 권역" in line for line in result.blocked), result.blocked)

    def test_run_id_updated_at_mismatch_is_blocked(self):
        card = self._card("c01", 1, "kr-0700", self.KR, updated_at="2026-12-19T07:12:00+09:00")
        result = check_document(self._doc([card]))
        self.assertFalse(result.ok)
        self.assertTrue(any("updated_at" in line for line in result.blocked), result.blocked)

    def test_historical_archive_before_cutoff_is_noted_only(self):
        """2026-12-19 전 보관본(11-24·12-12형)은 기존 자료라 차단하지 않는다."""
        cards = [self._card("c04", 4, "global-2300", "br-20261122-2309"),
                 self._card("c01", 1, "kr-0700", "br-20261124-0705")]
        result = check_document(self._doc(cards, issue="2026-11-24"))
        self.assertTrue(result.ok, result.blocked)
        self.assertTrue(any("과거 보관본" in line and "이월된 옛 global-2300 카드" in line
                            for line in result.noted), result.noted)


class CollectorHookTest(unittest.TestCase):
    def test_check_items_passes_with_clean_items(self):
        result = check_items(
            [{"id": "1", "시행일자": "20260918"}],
            license="공공누리 제1유형",
            source_url="https://www.data.go.kr/data/15000115/openapi.do",
            fetched_at="2026-11-22T04:00:00+09:00",
            today=TODAY,
        )
        self.assertTrue(result.ok, result.blocked)

    def test_check_items_blocks_future_revision(self):
        with self.assertRaises(GateRejected) as caught:
            require(
                [{"법령명한글": "고용보험법", "시행일자": "20280101"}],
                license="공공누리 제1유형",
                source_url="https://www.data.go.kr/data/15000115/openapi.do",
                fetched_at="2026-11-22T04:00:00+09:00",
                today=TODAY,
            )
        self.assertTrue(any("2028-01-01" in line for line in caught.exception.problems))


def outlook_edition(items, sources=None):
    """일자리 전망(outlook) 모양 — 항목마다 `source_ids` 배열이 출처를 가리킨다(SCHEMA.md 3·4)."""
    if sources is None:
        sources = [
            {"id": "src_a", "name": "국가데이터처", "title": "고용동향", "url": "https://www.kostat.go.kr/a",
             "published": "2026-11-11", "track": "A",
             "license": {"type": "KOGL-1", "name": "공공누리 제1유형(출처표시)", "verified": True}},
            {"id": "src_b", "name": "고용노동부", "title": "보도자료", "url": "https://www.moel.go.kr/b",
             "published": "2026-11-20", "track": "A",
             "license": {"type": "KOGL-1", "name": "공공누리 제1유형(출처표시)", "verified": True}},
        ]
    return {
        "schema_version": "1.0.0",
        "updated_at": "2026-11-22T12:00:00+09:00",
        "edition": {"no": 1, "date": "2026-11-22", "weekday": "일", "data_status": "ok", "empty_drivers": []},
        "items": items,
        "sources": sources,
        "copyright_policy": {"track_a": "다시 썼다", "track_b": "사실만 요약했다"},
    }


def outlook_item(**overrides):
    item = {"id": "ol-20261122-1", "date": "2026-11-22", "order": 1, "driver": "d1",
            "title": "제목", "subtitle": "부제", "source_ids": ["src_a"]}
    item.update(overrides)
    return item


def emerging_doc(items, sources=None):
    """신산업(emerging) 모양 — 항목마다 `source_id` 하나를 가리킨다."""
    doc = outlook_edition(items, sources)
    doc["items"] = [
        {"id": f"ei-20261122-{index}", "date": "2026-11-22", "source_id": item.get("source_id")}
        for index, item in enumerate(items, 1)
    ]
    return doc


class SourceReferenceTest(unittest.TestCase):
    """출처 참조 — 섹터마다 계약이 다르다(아웃룩 `source_ids` 배열 · 신산업 `source_id` 단수).

    게이트가 단수만 보면 아웃룩의 정상 지면이 전부 「없는 출처 id 「None」」으로 막힌다.
    """

    def test_outlook_source_ids_array_passes(self):
        doc = outlook_edition([outlook_item(source_ids=["src_a", "src_b"])])
        result = check_document(doc, today=TODAY)
        self.assertTrue(result.ok, result.blocked)

    def test_outlook_dangling_id_in_array_is_blocked(self):
        doc = outlook_edition([outlook_item(source_ids=["src_a", "src_nope"])])
        result = check_document(doc, today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("src_nope" in line and "source_ids" in line for line in result.blocked),
                        result.blocked)

    def test_outlook_without_source_refs_is_blocked(self):
        item = outlook_item()
        item.pop("source_ids")
        result = check_document(outlook_edition([item]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("source_ids" in line and "없다" in line for line in result.blocked),
                        result.blocked)

    def test_outlook_empty_source_ids_is_blocked(self):
        result = check_document(outlook_edition([outlook_item(source_ids=[])]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("없다" in line for line in result.blocked), result.blocked)

    def test_outlook_source_ids_must_be_array(self):
        result = check_document(outlook_edition([outlook_item(source_ids="src_a")]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("배열이 아니다" in line for line in result.blocked), result.blocked)

    def test_emerging_singular_source_id_still_passes(self):
        result = check_document(emerging_doc([{"source_id": "src_b"}]), today=TODAY)
        self.assertTrue(result.ok, result.blocked)

    def test_emerging_dangling_singular_source_id_is_blocked(self):
        result = check_document(emerging_doc([{"source_id": "src_nope"}]), today=TODAY)
        self.assertFalse(result.ok)
        self.assertTrue(any("src_nope" in line for line in result.blocked), result.blocked)


class CliTest(unittest.TestCase):
    def _run(self, path, *args):
        return subprocess.run(
            [sys.executable, os.path.join(SCRIPTS, "collect_gate.py"), path, *args],
            capture_output=True, text=True,
        )

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as folder:
            good = os.path.join(folder, "good.json")
            bad = os.path.join(folder, "bad.json")
            with open(good, "w", encoding="utf-8") as handle:
                json.dump(envelope([{"id": "1"}]), handle, ensure_ascii=False)
            with open(bad, "w", encoding="utf-8") as handle:
                json.dump(envelope([{"id": "1", "efYd": "20280101"}]), handle, ensure_ascii=False)
            self.assertEqual(self._run(good).returncode, 0)
            blocked = self._run(bad)
            self.assertEqual(blocked.returncode, 1)
            self.assertIn("2028-01-01", blocked.stdout)
            machine = self._run(bad, "--json")
            payload = json.loads(machine.stdout)
            self.assertFalse(payload["reports"][0]["ok"])
            self.assertTrue(payload["reports"][0]["blocked"])
            self.assertEqual(self._run(os.path.join(folder, "missing.json")).returncode, 2)


class RealDataTest(unittest.TestCase):
    """저장소의 실제 자료가 오탐 없이 통과하는지 — 규칙이 정상 자료를 막으면 게이트를 끄게 된다."""

    def _check(self, relative):
        path = os.path.join(REPO, relative)
        with open(path, encoding="utf-8") as handle:
            result = check_document(json.load(handle))
        self.assertTrue(result.ok, f"{relative}: {result.blocked[:3]}")

    def test_repository_data_passes(self):
        for relative in (
            "briefing/data/briefing.json",
            "briefing/data/news.json",
            "briefing/data/chain.json",
            "briefing/data/labor-walk.json",
            "emerging/data/emerging.json",
            "outlook/data/outlook.json",
            "law/data/laws.json",
        ):
            if os.path.exists(os.path.join(REPO, relative)):
                self._check(relative)
        for path in sorted(glob.glob(os.path.join(REPO, "data", "openapi", "*", "*.json"))):
            relative = os.path.relpath(path, REPO)
            self._check(relative)

    def test_briefing_archives_pass(self):
        paths = sorted(glob.glob(os.path.join(REPO, "briefing", "data", "archive", "*.json")))
        self.assertTrue(paths, "브리핑 보관본이 없다")
        for path in paths[-20:]:   # 최근 20호만(전수는 CLI로 돌린다)
            with open(path, encoding="utf-8") as handle:
                result = check_document(json.load(handle))
            self.assertTrue(result.ok, f"{os.path.basename(path)}: {result.blocked[:2]}")

    def test_outlook_archives_pass(self):
        """아웃룩 지난 지면도 `source_ids` 배열을 쓴다 — 한 호라도 어긋나면 매일 올리는 지면이 막힌다."""
        paths = sorted(glob.glob(os.path.join(REPO, "outlook", "data", "archive", "*.json")))
        self.assertTrue(paths, "아웃룩 보관본이 없다")
        for path in paths[-20:]:   # 최근 20호만(전수는 CLI로 돌린다)
            with open(path, encoding="utf-8") as handle:
                result = check_document(json.load(handle))
            self.assertTrue(result.ok, f"{os.path.basename(path)}: {result.blocked[:2]}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
