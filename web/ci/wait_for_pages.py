"""Wait for this run's verified Pages upload without waiting on the build's browser tests."""

import json
import os
import subprocess
import time


def api(path):
    result = subprocess.run(["gh", "api", path], check=True, capture_output=True,
                            text=True, timeout=20)
    return json.loads(result.stdout)


def find_upload(run, sha):
    path = f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{run}"
    records = api(f"{path}/artifacts?name=github-pages")["artifacts"]
    if records:
        if len(records) != 1:
            raise ValueError("Ambiguous Pages artifact for this workflow run")
        artifact = records[0]
        source = artifact["workflow_run"]
        if (artifact["name"] != "github-pages" or artifact["expired"]
                or source["id"] != run or source["head_sha"] != sha
                or not isinstance(artifact["id"], int) or artifact["id"] <= 0):
            raise ValueError("Pages artifact is expired or belongs to another run or commit")
        return artifact["id"]

    # The build runner also tests the viewer. Waiting for the whole job would
    # serialize the suites, but a failed producer must not leave runners idle.
    jobs = api(f"{path}/jobs?per_page=100")["jobs"]
    for job in jobs:
        if job["name"] == "build" and job["conclusion"] not in (None, "success"):
            raise RuntimeError(f"Pages build ended with {job['conclusion']} before upload")
    return None


def wait_for_pages(run, sha, timeout=900):
    start = time.monotonic()
    while time.monotonic() - start < timeout:
        try:
            artifact_id = find_upload(run, sha)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
            print(f"::warning::Could not check Pages upload ({type(error).__name__}), retrying")
        else:
            if artifact_id:
                print(f"Pages artifact {artifact_id} ready after {time.monotonic() - start:.1f}s")
                return artifact_id
        time.sleep(10)
    raise TimeoutError(f"No verified Pages artifact for run {run} within {timeout}s")


if __name__ == "__main__":
    result = wait_for_pages(int(os.environ["GITHUB_RUN_ID"]), os.environ["GITHUB_SHA"])
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        print(f"id={result}", file=output)
