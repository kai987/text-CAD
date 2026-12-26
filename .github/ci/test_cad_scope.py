import unittest
from unittest.mock import patch

from cad_scope import needs_cad


class ScopeTests(unittest.TestCase):
    def test_release_and_unknown_inputs_keep_full_validation(self):
        for event in ("push", "workflow_dispatch", None):
            self.assertTrue(needs_cad(event, "base"))
        self.assertTrue(needs_cad("pull_request", ""))
        with patch("cad_scope.subprocess.check_output", return_value=b"old-base"):
            self.assertTrue(needs_cad("pull_request", "base"))

    def test_only_ui_paths_can_skip_cad(self):
        ui = b"web/src/App.tsx\0web/src/a.css\0web/e2e/foo.spec.ts\0web/tests/test.mjs\0"
        for files, expected in (
            (ui, False), (b"", True),
            (ui + b"web/src/plan-preview-metadata.json\0", True),
            (b"web/scripts/generate-plan-svg.py\0", True),
            (b"web/e2e/a.ts\0src/lib/house_plan.py\0", True),
            (b"DXF/plan.dxf\0web/src/a.ts\0", True),
            (b".github/workflows/pages.yml\0", True),
            (b"models/temple_of_heaven/sheet.py\0", True),
        ):
            with self.subTest(files=files), patch(
                "cad_scope.subprocess.check_output", side_effect=[b"base\n", files]
            ):
                self.assertEqual(needs_cad("pull_request", "base"), expected)
