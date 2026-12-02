#!/usr/bin/env python3
"""Open API 동기화 단위 검사 — `ops/scripts/sync_openapi_common.py`

    python3 -m unittest ops/tests/test_openapi_sync.py -v

2026-12-01·12-02 실장애를 잡는 시험이다.

  ① **부분 성공** — 소스 하나가 실패해도 나머지가 받은 자료의 커밋이 사라지지 않는다.
     (금융위 2종 429 → 국세청 7,452·OpenDART 9,232·법제처 7건까지 커밋 취소)
  ② **매니페스트 층돌 자동 해소** — 일일·주간·월간이 같은 `MANIFEST.json`을 다시 만들다
     `git pull --rebase`가 층돌해도, 매니페스트만 디스크의 자료로 다시 만들어 두 주기의
     자료가 모두 남은 채로 푸시된다. data/openapi 밖이 층돌하면 손대지 않고 멈춘다.
  ③ **오류 봉투** — `OpenAPI_ServiceResponse.cmmMsgHeader`(returnReasonCode 04·22·30 …)를
     «코드도 메시지도 없는 정상 응답»으로 읽어 0건 성공으로 둔갑하지 않는다.
     (12-02 국가자격 시험일정 160건 → 0건)
  ④ **빈 응답 가드** — 응답 0건이 와도 기존 JSON을 빈 파일로 덮어쓰지 않는다.
     `--allow-empty`를 준 실행에서만 지운다(첫 수집은 예외).

네트워크·인증키는 쓰지 않는다(임시 폴더의 가짜 저장소로만 돈다).
"""
from __future__ import annotations

import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SCRIPTS = os.path.join(REPO, "ops", "scripts")
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)

import sync_openapi_common as common  # noqa: E402
from sync_openapi_common import (  # noqa: E402
    AuthPending,
    GitError,
    QuotaExceeded,
    SourceError,
    body_items,
    commit_data,
    ensure_ok,
    gateway_code,
    make_parser,
    manifest_document,
    parse_xml,
    quota_exhausted,
    run_sources,
    set_allow_empty,
    update_manifest,
    write_source,
)


def run_quiet(func, *args, **kwargs):
    """표준출력을 삼킨다 — 시험 통과 줄에 소스 요약이 섞이지 않게."""
    with redirect_stdout(io.StringIO()):
        return func(*args, **kwargs)


class QuotaTest(unittest.TestCase):
    """429 본문이 «일일 한도»인지 «초당 제한»인지 가른다 — 일일 한도는 재시도하지 않는다."""

    QUOTA = (
        b'{\n  "OpenAPI_ServiceResponse": {\n    "cmmMsgHeader": {\n'
        b'      "errMsg": "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR",\n'
        b'      "returnAuthMsg": "\xec\x9d\xbc\xec\x9d\xbc \xec\x84\x9c\xeb\xb9\x84\xec\x8a\xa4 '
        b'\xec\x9a\x94\xec\xb2\xad\xed\x95\x9c\xeb\x8f\x84 \xed\x9a\x9f\xec\x88\x98 \xec\xb4\x88\xea\xb3\xbc",\n'
        b'      "returnReasonCode": "22"\n    }\n  }\n}'
    )

    def test_daily_quota_is_recognized(self):
        self.assertTrue(quota_exhausted(self.QUOTA))
        self.assertTrue(quota_exhausted(b'{"returnReasonCode": "22"}'))

    def test_plain_rate_limit_is_not_quota(self):
        self.assertFalse(quota_exhausted(b'{"message": "too many requests"}'))
        self.assertFalse(quota_exhausted(b''))


class RunSourcesTest(unittest.TestCase):
    """부분 성공 — 실패한 소스만 보고하고, 받은 자료는 커밋으로 넘어간다."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.summary = Path(self.tmp.name) / "summary.md"
        self._saved = (common.LAST_RUN["ok"][:], common.LAST_RUN["failed"][:])
        os.environ.pop("GITHUB_ACTIONS", None)

    def tearDown(self):
        common.LAST_RUN.update({"ok": self._saved[0], "failed": self._saved[1], "waiting": [], "quota": []})
        self.tmp.cleanup()

    def _run(self, funcs, keys, strict=False):
        return run_quiet(
            run_sources, keys, funcs, "시험 동기화", str(self.summary), strict=strict
        )

    def test_all_ok_exits_zero(self):
        funcs = {"alio_recruitment": lambda: 3, "qual_exam_schedule": lambda: 5}
        self.assertEqual(self._run(funcs, list(funcs)), 0)
        self.assertEqual(common.last_run()["ok"], ["alio_recruitment", "qual_exam_schedule"])
        self.assertEqual(common.last_run()["failed"], [])

    def test_partial_failure_still_exits_zero_and_says_which(self):
        """12-01 사고: 한 소스 실패가 나머지 10개 커밋을 막지 않는다."""

        def boom():
            raise QuotaExceeded("HTTP 429 일일 한도 초과")

        funcs = {"alio_recruitment": lambda: 3, "qual_exam_schedule": boom}
        self.assertEqual(self._run(funcs, list(funcs)), 0)
        self.assertEqual(common.last_run()["failed"], ["qual_exam_schedule"])
        self.assertEqual(common.last_run()["quota"], ["qual_exam_schedule"])
        text = self.summary.read_text(encoding="utf-8")
        self.assertIn("한도 초과", text)
        self.assertIn("통과한 1개는 그대로 저장·커밋한다", text)
        self.assertIn("--only qual_exam_schedule", text)

    def test_all_failed_exits_one(self):
        def boom():
            raise SourceError("HTTP 504")

        funcs = {"alio_recruitment": boom, "qual_exam_schedule": boom}
        self.assertEqual(self._run(funcs, list(funcs)), 1)
        self.assertEqual(common.last_run()["ok"], [])

    def test_strict_keeps_old_behaviour(self):
        def boom():
            raise SourceError("HTTP 500")

        funcs = {"alio_recruitment": lambda: 1, "qual_exam_schedule": boom}
        self.assertEqual(self._run(funcs, list(funcs), strict=True), 1)

    def test_auth_pending_is_not_a_failure(self):
        def waiting():
            raise AuthPending("결과코드 20: 등록되지 않은 키")

        funcs = {"alio_recruitment": waiting, "qual_exam_schedule": lambda: 2}
        self.assertEqual(self._run(funcs, list(funcs)), 0)
        self.assertEqual(common.last_run()["failed"], [])
        self.assertEqual(common.last_run()["waiting"], ["alio_recruitment"])


class _FakeData(unittest.TestCase):
    """임시 data/openapi — 진짜 저장소 자료는 건드리지 않는다."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.data = self.root / "data" / "openapi"
        self.saved = (common.ROOT, common.DATA_DIR, common.MANIFEST_PATH)
        common.ROOT = self.root
        common.DATA_DIR = self.data
        common.MANIFEST_PATH = self.data / "MANIFEST.json"

    def tearDown(self):
        common.ROOT, common.DATA_DIR, common.MANIFEST_PATH = self.saved
        self.tmp.cleanup()

    def write(self, rel: str, items: list) -> None:
        path = self.data / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        doc = {"schema": common.SCHEMA, "count": len(items), "fetched_at": "2026-12-01T06:00:00+09:00", "items": items}
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


class ManifestTest(_FakeData):
    """매니페스트는 «디스크의 자료 전체»를 다시 만든다 — 주기별 영역이 서로를 지우지 않는다."""

    def setUp(self):
        super().setUp()
        self.write("alio/recruitment.json", [{"id": 1}])
        self.write("qnet/exam-schedule.json", [{"id": 2}, {"id": 3}])
        self.write("ncs/training-courses.json", [{"id": 4}])
        self.write("nts/status.json", [{"id": 5}])
        self.write("careernet/jobs.json", [])

    def test_rebuild_keeps_every_tier(self):
        doc = manifest_document()
        keys = {row["key"] for row in doc["sources"]}
        self.assertEqual(
            keys,
            {"alio_recruitment", "qual_exam_schedule", "ncs_training", "nts_business_status", "careernet_jobs"},
        )
        self.assertEqual(doc["tiers"]["daily"], ["alio_recruitment", "qual_exam_schedule"])
        self.assertEqual(doc["tiers"]["weekly"], ["ncs_training"])
        self.assertEqual(doc["tiers"]["monthly"], ["careernet_jobs", "nts_business_status"])

    def test_monthly_run_does_not_drop_daily_rows(self):
        run_quiet(update_manifest)
        before = json.loads(common.MANIFEST_PATH.read_text(encoding="utf-8"))
        self.write("nts/status.json", [{"id": 5}, {"id": 6}])
        run_quiet(update_manifest)
        after = json.loads(common.MANIFEST_PATH.read_text(encoding="utf-8"))
        daily_before = {r["key"]: r for r in before["sources"] if r["tier"] == "daily"}
        daily_after = {r["key"]: r for r in after["sources"] if r["tier"] == "daily"}
        self.assertEqual(set(daily_before), set(daily_after))
        self.assertEqual(daily_before, daily_after)          # 일일 항목은 한 글자도 바뀌지 않는다
        nts = {r["key"]: r for r in after["sources"]}["careernet_jobs"]
        self.assertEqual(nts["count"], 0)
        self.assertNotEqual(
            {r["key"]: r for r in before["sources"]}["nts_business_status"]["sha256"],
            {r["key"]: r for r in after["sources"]}["nts_business_status"]["sha256"],
        )

    def test_time_only_change_is_not_written(self):
        self.assertTrue(run_quiet(update_manifest))
        self.assertFalse(run_quiet(update_manifest))

    def test_conflict_marked_manifest_is_rebuilt(self):
        self.data.mkdir(parents=True, exist_ok=True)
        common.MANIFEST_PATH.write_text(
            '{\n<<<<<<< HEAD\n "generated_at": "x"\n=======\n "generated_at": "y"\n>>>>>>> abc\n}\n',
            encoding="utf-8",
        )
        self.assertTrue(run_quiet(update_manifest, None, force=True))
        doc = json.loads(common.MANIFEST_PATH.read_text(encoding="utf-8"))
        self.assertEqual(doc["kind"], "manifest")
        self.assertNotIn("<<<<<<<", common.MANIFEST_PATH.read_text(encoding="utf-8"))

    def test_missing_file_row_is_preserved(self):
        run_quiet(update_manifest)
        (self.data / "careernet" / "jobs.json").unlink()
        doc = manifest_document()
        keys = {row["key"] for row in doc["sources"]}
        self.assertIn("careernet_jobs", keys)   # 파일이 잠시 없어도 이력이 지워지지 않는다


class _GitRepo(_FakeData):
    """임시 원격(bare) + 작업 복제본 두 개 — 진짜 저장소로만 돈다."""

    def git(self, cwd: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
        proc = subprocess.run(
            ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
            cwd=str(cwd), text=True, capture_output=True,
        )
        if check and proc.returncode != 0:
            raise AssertionError(f"git {' '.join(args)} 실패: {proc.stderr or proc.stdout}")
        return proc

    def setUp(self):
        super().setUp()
        self.origin = self.root / "origin.git"
        self.work = self.root / "work"
        self.other = self.root / "other"
        self.origin.mkdir()
        self.git(self.origin, "init", "--bare", "--initial-branch=main")
        self.git(self.root, "clone", str(self.origin), str(self.work))
        common.ROOT = self.work
        common.DATA_DIR = self.work / "data" / "openapi"
        common.MANIFEST_PATH = common.DATA_DIR / "MANIFEST.json"
        (self.work / "README.md").write_text("hello\n", encoding="utf-8")
        self.seed("alio/recruitment.json", [{"id": 1}])
        self.seed("careernet/jobs.json", [{"id": 2}])
        run_quiet(update_manifest)
        self.git(self.work, "add", "-A")
        self.git(self.work, "commit", "-m", "seed")
        self.git(self.work, "push", "origin", "HEAD:main")
        self.git(self.root, "clone", str(self.origin), str(self.other))

    def seed(self, rel: str, items: list) -> None:
        path = self.work / "data" / "openapi" / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        doc = {"schema": common.SCHEMA, "count": len(items), "fetched_at": "2026-12-01T06:05:00+09:00", "items": items}
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    def push_other(self, rel: str, items: list) -> None:
        """다른 작업(원격) — 매니페스트를 다시 만들어 먼저 푸시해 둔다."""
        path = self.other / "data" / "openapi" / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        doc = {"schema": common.SCHEMA, "count": len(items), "fetched_at": "2026-12-01T06:10:00+09:00", "items": items}
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        saved_root, saved_data, saved_manifest = common.ROOT, common.DATA_DIR, common.MANIFEST_PATH
        try:
            common.ROOT = self.other
            common.DATA_DIR = self.other / "data" / "openapi"
            common.MANIFEST_PATH = common.DATA_DIR / "MANIFEST.json"
            run_quiet(update_manifest)
        finally:
            common.ROOT, common.DATA_DIR, common.MANIFEST_PATH = saved_root, saved_data, saved_manifest
        self.git(self.other, "add", "-A")
        self.git(self.other, "commit", "-m", "other")
        self.git(self.other, "push", "origin", "HEAD:main")


class CommitConflictTest(_GitRepo):
    """일일·주간·월간의 매니페스트 층돌을 스스로 풀고 푸시한다(12-01 attempt 2 재현)."""

    def test_manifest_conflict_is_repaired_and_both_sides_survive(self):
        self.seed("nts/status.json", [{"id": 7}])          # 우리(월간) 쪽 변경
        self.push_other("alio/recruitment.json", [{"id": 1}, {"id": 9}])  # 원격(일일) 쪽 변경 — 층돌 만든다
        with redirect_stdout(io.StringIO()) as buf:
            self.assertTrue(commit_data("🔄 시험 갱신", validate=False))
        self.assertIn("층돌 해소(매니페스트 재생성)", buf.getvalue())  # 정말 층돌을 지나 갔다

        # 원격 최신본에 두 주기의 자료와 «둘 다 들어 있는 매니페스트»가 있어야 한다.
        check = self.root / "check"
        self.git(self.root, "clone", str(self.origin), str(check))
        manifest = json.loads((check / "data/openapi/MANIFEST.json").read_text(encoding="utf-8"))
        keys = {row["key"] for row in manifest["sources"]}
        self.assertIn("nts_business_status", keys)      # 월간
        self.assertIn("alio_recruitment", keys)          # 일일
        self.assertEqual(
            {r["key"]: r["count"] for r in manifest["sources"]}["alio_recruitment"], 2
        )
        self.assertNotIn("<<<<<<<", (check / "data/openapi/MANIFEST.json").read_text(encoding="utf-8"))
        # 매니페스트의 값이 실제 파일과 맞는지(다시 만든 결과가 맞는지) 섀256까지 확인
        for row in manifest["sources"]:
            raw = (check / row["path"]).read_bytes()
            self.assertEqual(len(raw), row["bytes"])
            import hashlib

            self.assertEqual(hashlib.sha256(raw).hexdigest(), row["sha256"])

    def test_nothing_changed_is_not_a_commit(self):
        self.assertFalse(run_quiet(commit_data, "🔄 시험 갱신", validate=False))

    def test_merge_ref_is_not_used_as_push_target(self):
        """PR 검사의 GITHUB_REF_NAME은 `667/merge` 같은 브랜치가 아닌 참조다 — 그걸로 푸시하지 않는다."""
        self.git(self.work, "checkout", "--detach", "HEAD")
        os.environ["GITHUB_REF_NAME"] = "667/merge"
        try:
            self.assertEqual(common._current_ref(), "main")
        finally:
            os.environ.pop("GITHUB_REF_NAME", None)

    def test_conflict_outside_data_is_not_touched(self):
        """data/openapi 밖이 층돌하면 우리 일이 아니다 — 리베이스를 되돌리고 실패로 알린다."""
        (self.work / "README.md").write_text("hello\nmine\n", encoding="utf-8")
        self.git(self.work, "add", "-A")
        self.git(self.work, "commit", "-m", "touch readme")
        (self.other / "README.md").write_text("hello\ntheirs\n", encoding="utf-8")
        self.git(self.other, "add", "-A")
        self.git(self.other, "commit", "-m", "other readme")
        self.git(self.other, "push", "origin", "HEAD:main")
        pull = self.git(self.work, "pull", "--rebase", "origin", "main", check=False)
        self.assertNotEqual(pull.returncode, 0)          # 층돌이 실제로 났고
        self.assertFalse(run_quiet(common.repair_rebase))  # 자동으로 풀지 않는다
        self.assertFalse(common._rebase_in_progress())     # 리베이스는 되돌려 둔다
        self.assertEqual(
            self.git(self.work, "diff", "--name-only", "--diff-filter=U").stdout.strip(), ""
        )


class GatewayErrorTest(unittest.TestCase):
    """공공데이터포털 오류 봉투를 «0건 정상»으로 읽지 않는다(12-02 국가자격 시험일정 사고)."""

    @staticmethod
    def service_response(code: str, msg: str = "HTTP 에러") -> dict:
        return {
            "OpenAPI_ServiceResponse": {
                "cmmMsgHeader": {
                    "errMsg": msg,
                    "returnAuthMsg": msg,
                    "returnReasonCode": code,
                }
            }
        }

    def test_code_is_read_from_service_response_header(self):
        self.assertEqual(gateway_code(self.service_response("04")), ("04", "HTTP 에러"))

    def test_04_http_error_is_a_source_error_not_zero_rows(self):
        with self.assertRaises(SourceError) as ctx:
            ensure_ok(self.service_response("04"))
        self.assertIn("04", str(ctx.exception))

    def test_22_daily_quota_is_quota_not_failure(self):
        with self.assertRaises(QuotaExceeded):
            ensure_ok(self.service_response("22", "일일 서비스 요청한도 횟수 초과"))

    def test_30_unregistered_key_waits_for_approval(self):
        with self.assertRaises(AuthPending):
            ensure_ok(self.service_response("30", "등록되지 않은 서비스키"))

    def test_header_without_wrapper_is_read_too(self):
        """`cmmMsgHeader` 없이 `OpenAPI_ServiceResponse` 밑에 바로 온 경우."""
        payload = {"OpenAPI_ServiceResponse": {"returnReasonCode": "04", "returnAuthMsg": "HTTP 에러"}}
        self.assertEqual(gateway_code(payload), ("04", "HTTP 에러"))

    def test_xml_error_envelope_is_read_too(self):
        xml = (
            b"<OpenAPI_ServiceResponse><cmmMsgHeader>"
            b"<errMsg>HTTP \xec\x97\x90\xeb\x9f\xac</errMsg>"
            b"<returnAuthMsg>HTTP \xec\x97\x90\xeb\x9f\xac</returnAuthMsg>"
            b"<returnReasonCode>04</returnReasonCode>"
            b"</cmmMsgHeader></OpenAPI_ServiceResponse>"
        )
        with self.assertRaises(SourceError):
            ensure_ok(parse_xml(xml))

    def test_normal_envelope_still_passes(self):
        payload = {
            "response": {
                "header": {"resultCode": "00", "resultMsg": "NORMAL SERVICE"},
                "body": {"items": {"item": [{"qualgbNm": "국가기술자격"}]}, "totalCount": 1},
            }
        }
        ensure_ok(payload)  # 예외가 나지 않아야 한다
        self.assertEqual(len(body_items(payload["response"]["body"])), 1)

    def test_body_without_any_code_is_not_an_error_by_itself(self):
        """코드가 없는 평범한 본문은 여기서 막지 않는다 — 빈 응답 가드가 두 번째 그물이다."""
        payload = {"body": {"items": {"item": []}, "totalCount": 0}}
        ensure_ok(payload)
        self.assertEqual(gateway_code(payload), ("", ""))


class EmptyResponseTest(_FakeData):
    """응답 0건이 기존 자료를 지우지 않는다 — `--allow-empty`만 예외(12-02 재발 방지)."""

    def setUp(self):
        super().setUp()
        self.write("alio/recruitment.json", [{"id": 1}, {"id": 2}])
        common.set_allow_empty(False)

    def tearDown(self):
        common.set_allow_empty(False)
        super().tearDown()

    def _document(self, rel: str = "alio/recruitment.json") -> dict:
        return json.loads((self.data / rel).read_text(encoding="utf-8"))

    def test_empty_response_keeps_existing_file(self):
        with self.assertRaises(SourceError) as ctx:
            run_quiet(write_source, "alio_recruitment", [])
        self.assertIn("지우지 않았다", str(ctx.exception))
        self.assertIn("2건", str(ctx.exception))
        self.assertEqual(len(self._document()["items"]), 2)  # 파일은 그대로

    def test_allow_empty_lets_the_file_be_blanked(self):
        common.set_allow_empty(True)
        self.assertTrue(run_quiet(write_source, "alio_recruitment", []))
        document = self._document()
        self.assertEqual(document["count"], 0)
        self.assertEqual(document["items"], [])

    def test_first_collection_may_be_empty(self):
        """처음 받는 소스가 정말 0건일 수 있다 — 기존 파일이 없으면 그대로 쓴다."""
        (self.data / "alio/recruitment.json").unlink()
        self.assertTrue(run_quiet(write_source, "alio_recruitment", []))
        self.assertEqual(self._document()["items"], [])

    def test_empty_over_empty_is_no_change(self):
        self.write("alio/recruitment.json", [])
        self.assertFalse(run_quiet(write_source, "alio_recruitment", []))

    def test_guard_failure_marks_source_failed_and_keeps_data(self):
        summary = self.root / "summary.md"
        code = run_quiet(
            run_sources,
            ["alio_recruitment"],
            {"alio_recruitment": lambda: write_source("alio_recruitment", [])},
            "시험 동기화",
            str(summary),
        )
        self.assertEqual(code, 1)                      # 받은 것이 없으니 실행은 실패로
        self.assertEqual(common.last_run()["failed"], ["alio_recruitment"])
        self.assertIn("실패", summary.read_text(encoding="utf-8"))
        self.assertEqual(len(self._document()["items"]), 2)  # 그래도 기존 자료는 남는다


class AllowEmptyFlagTest(unittest.TestCase):
    """`--allow-empty`는 기본으로 꺼져 있고, 세 주기 모두 같은 스위치를 적용한다."""

    def test_flag_defaults_off(self):
        parser = make_parser("시험", "daily")
        self.assertFalse(parser.parse_args([]).allow_empty)
        self.assertTrue(parser.parse_args(["--allow-empty"]).allow_empty)

    def test_every_tier_applies_the_flag(self):
        for tier in ("daily", "weekly", "monthly"):
            source = (Path(SCRIPTS) / f"sync_openapi_{tier}.py").read_text(encoding="utf-8")
            self.assertIn("set_allow_empty(args.allow_empty)", source, tier)


if __name__ == "__main__":
    unittest.main()
