"""Exercise the release artifact barrier without network access or real sleeps."""
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/ci'))
import wait_for_pages as pages


RUN = 123
SHA = "a" * 40
ARCHIVE = {"id": 456, "name": "github-pages", "expired": False,
           "workflow_run": {"id": RUN, "head_sha": SHA}}


@patch.dict(os.environ, GITHUB_REPOSITORY="example/repo")
class WaitForPagesTests(unittest.TestCase):
    @patch.object(pages, "api")
    def test_consumes_the_upload_before_the_producers_browser_suite_finishes(self, api):
        api.return_value = {"artifacts": [ARCHIVE]}
        self.assertEqual(pages.find_upload(RUN, SHA), 456)
        api.assert_called_once_with("repos/example/repo/actions/runs/123/artifacts?name=github-pages")

    @patch.object(pages, "api")
    def test_wrong_target_stale_ambiguous_and_invalid_ids_fail_closed(self, api):
        for change in ({"name": "other"}, {"expired": True}, {"id": 0}, {"id": "456"},
                       {"workflow_run": {"id": 124, "head_sha": SHA}},
                       {"workflow_run": {"id": RUN, "head_sha": "b" * 40}}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                api.return_value = {"artifacts": [ARCHIVE | change]}
                pages.find_upload(RUN, SHA)
        api.return_value = {"artifacts": [ARCHIVE, ARCHIVE]}
        with self.assertRaisesRegex(ValueError, "Ambiguous"):
            pages.find_upload(RUN, SHA)

    @patch.object(pages, "api")
    def test_missing_upload_after_producer_failure_does_not_wait(self, api):
        for status in ("failure", "cancelled", "skipped", "timed_out"):
            with self.subTest(status=status), self.assertRaisesRegex(RuntimeError, status):
                api.side_effect = [{"artifacts": []}, {"jobs": [{"name": "build", "conclusion": status}]}]
                pages.find_upload(RUN, SHA)

    @patch("builtins.print")
    @patch.object(pages.time, "sleep")
    @patch.object(pages, "api")
    def test_transient_lookup_and_a_slow_build_retry_the_same_run(self, api, sleep, output):
        api.side_effect = [subprocess.CalledProcessError(1, "gh"), subprocess.TimeoutExpired("gh", 20),
                           {"artifacts": []}, {"jobs": [{"name": "build", "conclusion": None}]},
                           {"artifacts": [ARCHIVE]}]
        self.assertEqual(pages.wait_for_pages(RUN, SHA), 456)
        self.assertEqual(sleep.call_count, 3)
        # Check retry warnings without emitting spurious GitHub annotations.
        self.assertEqual(sum(c.args[0].startswith("::warning::") for c in output.call_args_list), 2)

    @patch.object(pages.time, "monotonic", side_effect=[0, 1, 901])
    @patch.object(pages.time, "sleep")
    @patch.object(pages, "find_upload", return_value=None)
    def test_wait_is_bounded(self, find, sleep, clock):
        with self.assertRaisesRegex(TimeoutError, "No verified Pages artifact"):
            pages.wait_for_pages(RUN, SHA)
        find.assert_called_once_with(RUN, SHA)
