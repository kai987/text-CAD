import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "web/ci"))
import browser_fonts as fonts


class BrowserFontTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name) / "archives"
        self.payload = b"downloaded font archive"
        self.digest = hashlib.sha256(self.payload).hexdigest()
        self.packages = {"fonts-unifont": ("1:16.0.04-1build1", self.digest)}

    def test_key_uses_the_local_apt_index_and_only_named_font_packages(self):
        record = (f"Package: fonts-unifont\nVersion: 1:16.0.04-1build1\n"
                  f"Architecture: all\nSHA256: {self.digest}\n")
        records = [record, record.replace("fonts-unifont", "other"),
                   record.replace("1:16.0.04", "../other"), record.replace(self.digest, "bad")]
        with patch.object(subprocess, "check_output", return_value="\n".join(records)):
            self.assertEqual(fonts.candidates(), self.packages)
        self.assertEqual(fonts.cache_key({}), "")
        self.assertNotEqual(fonts.cache_key(self.packages),
                            fonts.cache_key({"fonts-unifont": ("2", self.digest)}))
        self.assertNotEqual(fonts.cache_key(self.packages),
                            fonts.cache_key({"fonts-unifont": ("1:16.0.04-1build1", "0" * 64)}))

    def test_cold_download_and_verified_restore(self):
        def download(args, *, cwd, check):
            self.assertEqual(args, ["apt-get", "download", "fonts-unifont=1:16.0.04-1build1"])
            (Path(cwd) / "file.deb").write_bytes(self.payload)

        with patch.object(subprocess, "run", side_effect=download):
            fonts.fetch(self.directory, self.packages)

        def offline_install(args, *, check):
            self.assertEqual(args[:3], ["sudo", "-n", "apt-get"])
            self.assertIn("--no-download", args)
            self.assertIn("--no-remove", args)
            self.assertEqual(args[-2:], ["install", "fonts-unifont"])
            archives = Path(args[args.index("-o") + 1].split("=", 1)[1])
            (archives / "partial").mkdir(mode=0)
            self.assertEqual((archives / "fonts-unifont_1%3a16.0.04-1build1_all.deb").read_bytes(),
                             self.payload)

        with patch.object(subprocess, "run", side_effect=offline_install) as install:
            fonts.restore(self.directory, self.packages)
        install.assert_called_once()
        self.assertEqual(list(self.directory.parent.iterdir()), [self.directory])

    def test_partially_damaged_cache_only_installs_verified_fonts(self):
        self.directory.mkdir()
        (self.directory / self.digest).write_bytes(self.payload)
        (self.directory / ("0" * 64)).write_bytes(b"corrupt")
        packages = {**self.packages, "fonts-freefont-ttf": ("2", "0" * 64)}
        with patch.object(subprocess, "run") as install:
            fonts.restore(self.directory, packages)
        args = install.call_args.args[0]
        self.assertEqual(args[args.index("install") + 1:], ["fonts-unifont"])

    def test_missing_corrupt_and_symlinked_files_are_never_copied(self):
        self.directory.mkdir()
        file = self.directory / self.digest
        with patch.object(subprocess, "run") as copy:
            fonts.restore(self.directory, self.packages)
            file.write_bytes(b"damaged")
            fonts.restore(self.directory, self.packages)
            file.unlink()
            target = self.directory.parent / "unrelated"
            target.write_bytes(self.payload)
            file.symlink_to(target)
            fonts.restore(self.directory, self.packages)
            copy.assert_not_called()

    def test_incomplete_download_is_never_saved(self):
        with patch.object(subprocess, "run"), self.assertRaises(ValueError):
            fonts.fetch(self.directory, self.packages)
        self.assertFalse(self.directory.exists())
