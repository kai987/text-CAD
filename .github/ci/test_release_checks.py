"""Check the main runner's join and failure behavior without installing CAD."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
BACKGROUND = "web/ci/background.sh"
CAD = ".github/ci/validate-cad.sh"


class ReleaseChecksTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.env = {**os.environ, "RUNNER_TEMP": temp.name, "PATH": temp.name + os.pathsep + os.environ["PATH"]}

    def stub(self, name, script):
        path = self.work / name
        path.write_text('#!/bin/bash\necho "$*"\n' + script + '\n')
        path.chmod(0o755)

    def shell(self, *args, expected=0):
        proc = subprocess.run(["bash", *args], cwd=ROOT, env=self.env, timeout=10,
                              text=True, capture_output=True)
        self.assertEqual(proc.returncode, expected, proc.stdout + proc.stderr)
        return proc.stdout + proc.stderr

    def test_work_overlaps_and_join_keeps_each_exit_status(self):
        # The first command cannot finish before the second one starts.
        self.shell(BACKGROUND, "start", "cad", "bash", "-c",
                   'for i in {1..100}; do [[ -f "$RUNNER_TEMP/ready" ]] && exit 17; sleep 0.05; done; exit 18')
        self.shell(BACKGROUND, "start", "browser", "touch", str(self.work / "ready"))
        self.shell(BACKGROUND, "wait", "browser")
        self.shell(BACKGROUND, "wait", "cad", expected=17)

    def test_a_dead_process_is_not_a_successful_validation(self):
        state = self.work / "viewer-cad"
        state.mkdir()
        (state / "pid").write_text("99999999")
        (state / "task.log").write_text("interrupted\n")
        result = self.shell(BACKGROUND, "wait", "cad", expected=1)
        self.assertIn("interrupted", result)
        self.assertIn("stopped before reporting", result)

    def test_both_groups_run_with_one_install_even_if_one_fails(self):
        for bad in ("tokyo-r10", "analysis"):
            with self.subTest(fail=bad), tempfile.TemporaryDirectory() as temp:
                self.env["RUNNER_TEMP"] = temp
                self.stub("python", f'if [[ "${{!#}}" == "{bad}" ]]; then exit 7; fi')
                self.shell(BACKGROUND, "start", "cad", "bash", CAD, "tokyo-r10", "analysis")
                result = self.shell(BACKGROUND, "wait", "cad", expected=1)
                self.assertEqual(result.count("pip install"), 1)
                for group in ("tokyo-r10", "analysis"):
                    self.assertEqual(result.count("--validate --validation-group " + group), 1)
                    self.assertRegex(result, rf"CAD interval {group} start=\d+ end=\d+")

    def test_portable_baseline_temple_check_and_install_fail_closed(self):
        for group, stage in (("core", "-S"), ("tower-artifacts", "models/temple_of_heaven/cad.py"),
                             ("analysis", "-m")):
            with self.subTest(group=group):
                self.stub("python", f'if [[ "$1" == "{stage}" ]]; then exit 1; fi')
                result = self.shell(CAD, group, expected=1)
                if group == "core":
                    self.assertEqual(result.count("checks.test_"), 8)
                if group == "analysis":
                    self.assertIn("shapely==", result)

    def test_both_section_filters_run_and_either_failure_blocks_release(self):
        self.env["SECTION_PARITY_TEST"] = "parity.test.mjs"
        for bad in ("--test-name-pattern", "--test-skip-pattern"):
            with self.subTest(filter=bad):
                self.stub("node", f'if [[ "$2" == "{bad}" ]]; then exit 1; fi')
                output = self.shell("web/ci/check-sections.sh", expected=1)
                for flag in ("--test-name-pattern", "--test-skip-pattern"):
                    self.assertIn(f"{flag} ^apartment  parity.test.mjs", output)
