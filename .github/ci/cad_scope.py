"""Select CAD checks for a PR merge. Releases always use the complete catalog."""

import os
import subprocess
from pathlib import PurePosixPath


def viewer_only(path):
    # Allow known UI code and tests. CAD inputs also live in web/ (including
    # plan-preview-metadata.json and generate-plan-svg.py), so avoid web/**.
    p = PurePosixPath(path)
    return (
        (p.is_relative_to("web/src") and p.suffix in {".css", ".ts", ".tsx"})
        or (p.is_relative_to("web/e2e") and p.suffix in {".ts", ".png"})
        or (p.is_relative_to("web/tests") and p.suffix == ".mjs")
    )


def needs_cad(event, base):
    if event != "pull_request" or not base:
        return True
    # Checkout fetches the merge commit and its parents. Treat renames as a
    # delete and an add, so moving a CAD input under web/ still triggers CAD.
    try:
        parent = subprocess.check_output(["git", "rev-parse", "HEAD^1"]).decode().strip()
        if parent != base:
            return True
        changes = subprocess.check_output(
            ["git", "diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--"]
        ).split(b"\0")
    except subprocess.CalledProcessError:
        return True
    paths = [os.fsdecode(path) for path in changes if path]
    return not paths or not all(map(viewer_only, paths))


if __name__ == "__main__":
    full = needs_cad(os.getenv("GITHUB_EVENT_NAME"), os.getenv("PR_BASE"))
    print(f"run-cad={str(full).lower()}")
