import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class BrowserSetupTests(unittest.TestCase):
    def test_separate_steps_propagate_both_installer_failures(self):
        script = Path(__file__).resolve().parents[2] / "web/ci/browser-setup.sh"
        for npm, chromium, expected in [(0, 0, 0), (7, 0, 7), (0, 9, 9)]:
            with self.subTest(npm=npm, chromium=chromium), tempfile.TemporaryDirectory() as temp:
                for name, status in [("npm", npm), ("npx", chromium)]:
                    tool = Path(temp) / name
                    tool.write_text(f'#!/bin/sh\necho "{name} $*"\nexit {status}\n')
                    tool.chmod(0o755)
                env = {**os.environ, "RUNNER_TEMP": temp, "PATH": temp + os.pathsep + os.environ["PATH"]}
                subprocess.run(["bash", script, "start"], env=env, check=True, timeout=10)
                result = subprocess.run(["bash", script, "wait"], env=env, timeout=10,
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, expected, result.stderr)
                self.assertIn("npm ci", result.stdout)
                self.assertEqual("npx playwright install --with-deps --only-shell chromium"
                                 in result.stdout, npm == 0)
