import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class BrowserSetupTests(unittest.TestCase):
    def test_separate_steps_propagate_both_installer_failures(self):
        script = Path(__file__).resolve().parents[2] / "web/ci/browser-setup.sh"
        for hit, npm, chromium, expected in [
            ("", 0, 0, 0), ("false", 7, 0, 7), ("", 0, 9, 9),
            ("true", 0, 0, 0), ("true", 0, 9, 9), ("true", 7, 0, 7),
        ]:
            with self.subTest(hit=hit, npm=npm, chromium=chromium), tempfile.TemporaryDirectory() as temp:
                # A failed optional restore must never hide npm or Chromium errors.
                for name, status in [("npm", npm), ("npx", chromium), ("python3", 13)]:
                    tool = Path(temp) / name
                    tool.write_text(f'#!/bin/sh\necho "{name} $*"\nexit {status}\n')
                    tool.chmod(0o755)
                env = {**os.environ, "RUNNER_TEMP": temp, "FONTS_HIT": hit,
                       "PATH": temp + os.pathsep + os.environ["PATH"]}
                subprocess.run(["bash", script, "start"], env=env, check=True, timeout=10)
                result = subprocess.run(["bash", script, "wait"], env=env, timeout=10,
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, expected, result.stderr)
                self.assertIn("npm ci", result.stdout)
                self.assertEqual("python3 ci/browser_fonts.py restore" in result.stdout,
                                 hit == "true" and npm == 0)
                self.assertEqual("npx playwright install --with-deps --only-shell chromium"
                                 in result.stdout, npm == 0)
