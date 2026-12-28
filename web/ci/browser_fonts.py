"""Share large Ubuntu font downloads. Playwright still installs all dependencies."""

from contextlib import suppress
from email.parser import Parser
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile


FONTS = ("fonts-ipafont-gothic", "fonts-freefont-ttf", "fonts-unifont",
         "fonts-wqy-zenhei", "fonts-tlwg-loma-otf")


def candidates():
    # Consult the current runner's APT index, never metadata from the cache.
    records = subprocess.check_output(
        ["apt-cache", "show", "--no-all-versions", *FONTS], text=True)
    result = {}
    for block in records.strip().split("\n\n"):
        item = Parser().parsestr(block)
        package, version, digest = item["Package"], item["Version"], item["SHA256"]
        if (package in FONTS and item["Architecture"] == "all"
                and re.fullmatch(r"[a-zA-Z0-9.+:~-]+", version or "")
                and re.fullmatch(r"[a-f0-9]{64}", digest or "")):
            result[package] = (version, digest)
    return result


def cache_key(packages):
    if not packages:
        return ""
    data = "\n".join(f"{name}={version} {digest}"
                     for name, (version, digest) in sorted(packages.items()))
    return "playwright-fonts-v1-" + hashlib.sha256(data.encode()).hexdigest()


def fetch(directory, packages):
    # Only expose the directory to the cache action after a complete download.
    with tempfile.TemporaryDirectory(dir=directory.parent) as tmp:
        specs = [f"{name}={version}" for name, (version, _) in packages.items()]
        subprocess.run(["apt-get", "download", *specs], cwd=tmp, check=True)
        files = {hashlib.sha256(f.read_bytes()).hexdigest(): f for f in Path(tmp).glob("*.deb")}
        if set(files) != {digest for _, digest in packages.values()}:
            raise ValueError("Unexpected font package bytes")
        verified = Path(tmp) / "verified"
        verified.mkdir()
        for digest, file in files.items():
            file.rename(verified / digest)
        verified.rename(directory)


def restore(directory, packages):
    # An apt-get update hook can empty the standard archive directory.
    # Use a private, offline archive before Playwright's normal update.
    with tempfile.TemporaryDirectory(dir=directory.parent) as tmp:
        ready = []
        for name, (version, digest) in packages.items():
            source = directory / digest
            if source.is_symlink() or not source.is_file():
                continue
            data = source.read_bytes()
            if hashlib.sha256(data).hexdigest() != digest:
                continue
            archive = Path(tmp) / f"{name}_{version.replace(':', '%3a')}_all.deb"
            archive.write_bytes(data)
            ready.append(name)
        if ready:
            try:
                subprocess.run(["sudo", "-n", "apt-get", "-y", "--no-download",
                                "--no-remove", "--no-upgrade", "--no-install-recommends",
                                "-o", f"Dir::Cache::archives={tmp}", "install", *ready], check=True)
            finally:
                # APT creates an empty _apt-only directory even offline.
                # Remove it without asking TemporaryDirectory to read it.
                with suppress(FileNotFoundError):
                    (Path(tmp) / "partial").rmdir()
        print(f"Restored {len(ready)} verified Ubuntu font archives.")


if __name__ == "__main__":
    directory = Path(os.environ["RUNNER_TEMP"]) / "playwright-fonts"
    packages = candidates()
    mode = sys.argv[1]
    if mode == "key":
        print("key=" + cache_key(packages))
    elif mode == "fetch" and packages:
        fetch(directory, packages)
    elif mode == "restore":
        restore(directory, packages)
    else:
        sys.exit("No font candidates or invalid command")
