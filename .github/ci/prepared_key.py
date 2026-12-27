"""Select a cache candidate from the checked-out index, including LFS pointers."""

import hashlib
import subprocess


def payload_key(root="."):
    # The release record is itself downloadable but must be refreshed even
    # when only validation code or its timestamp changed. The web build
    # separately verifies every source, the record and the restored bytes.
    entries = subprocess.check_output([
        "git", "ls-files", "--stage", "-z", "--",
        "DXF", "GLB", "STEP", "output", "models", "src", "analysis", "requirements.txt",
        "web/scripts", "web/package-lock.json", "web/src/plan-preview-metadata.json",
        "web/src/temple-model.ts", "web/src/cad-outlines.ts", "web/src/static-outline-cache.ts",
        ":!src/cad_pipeline.py", ":!src/cad_release.py", ":!output/review/cad_release.json",
    ], cwd=root)
    if not entries:
        raise ValueError("Missing CAD inputs in the Git index")
    return hashlib.sha256(entries).hexdigest()


if __name__ == "__main__":
    print("key=" + payload_key())
