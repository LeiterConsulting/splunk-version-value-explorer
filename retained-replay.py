"""Replay one retained public ZIP. No writes or fresh evidence admission."""

from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import zipfile

REPOSITORY = "LeiterConsulting/splunk-version-value-explorer"
REPOSITORY_ID = 1366223729
BRANCH = "shadow/versioncompass-retained-replay-v1"
REF = f"refs/heads/{BRANCH}"
WORKFLOW = ".github/workflows/versioncompass-retained-replay.yml"
SOURCE_ID = 50511790204
SOURCE_BRANCH = "shadow/versioncompass-integrated-advisor97-dec19"
SOURCE_SHA = "ca4f22885ca31671bd7df64d5d560883cd9b128c"
SOURCE_WORKFLOW = ".github/workflows/vc-integrated-advisor97-dec19.yml"
SOURCE_WORKFLOW_ID = 460554061
COLLECTOR = 155857489200
UPLOAD_STEP = "Run actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02"
ARTIFACT_ID = 17319546438
ARTIFACT_NAME = "immutable-claim-and-first-checkpoint"
ARTIFACT_SHA = "de29a77d7c9aa92111b3380de0717a528258761ab5aeb14598ef7540b0b7e221"
ARTIFACT_SIZE = 2841733
HISTORICAL_CUTOFF = "2026-12-19T16:35:59.522Z"
EXPECTED_CHECKPOINT = "5392a202bddcbf0a863354c57d03fe40ee53b9fcb367c932ce984360d3b12ce9"


class Hold(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise Hold(reason)


def matches(value, fields):
    return all(type(value.get(key)) is type(expected) and value[key] == expected
               for key, expected in fields.items())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def clock(value):
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z", value),
            "unexpected-utc-timestamp")
    return datetime.fromisoformat(value)


def replay_identity(env, event, local):
    sha = env["GITHUB_SHA"]
    run_id = env["GITHUB_RUN_ID"]
    require(re.fullmatch(r"[0-9a-f]{40}", sha) and re.fullmatch(r"[1-9][0-9]*", run_id),
            "unexpected-replay-sha-or-run")
    require(matches(env, {
        "GITHUB_REPOSITORY": REPOSITORY, "GITHUB_REPOSITORY_ID": str(REPOSITORY_ID),
        "GITHUB_EVENT_NAME": "push", "GITHUB_REF": REF, "GITHUB_RUN_ATTEMPT": "1",
        "GITHUB_WORKFLOW_SHA": sha, "GITHUB_WORKFLOW_REF": f"{REPOSITORY}/{WORKFLOW}@{REF}",
    }), "unexpected-run-environment")
    require(matches(event["repository"], {"id": REPOSITORY_ID, "full_name": REPOSITORY,
                                           "private": False, "default_branch": "main"}),
            "unexpected-repository")
    require(matches(event, {"ref": REF, "before": "0" * 40, "after": sha,
                            "created": True, "deleted": False, "forced": False})
            and event["head_commit"]["id"] == sha and local == [sha],
            "expected-first-push-of-reviewed-root")
    return int(run_id), sha


def verify_run(run, run_id, sha, branch, workflow):
    require(matches(run, {"id": run_id, "event": "push", "run_attempt": 1,
                          "head_sha": sha, "head_branch": branch, "path": workflow})
            and matches(run["repository"], {"id": REPOSITORY_ID, "full_name": REPOSITORY})
            and run["head_repository"]["id"] == REPOSITORY_ID, "api-run-identity")


def verify_original(original, attempt, artifact, jobs, now):
    for run in (original, attempt):
        verify_run(run, SOURCE_ID, SOURCE_SHA, SOURCE_BRANCH, SOURCE_WORKFLOW)
        require(matches(run, {"workflow_id": SOURCE_WORKFLOW_ID, "status": "completed",
                              "conclusion": "success"}), "source-attempt-not-successful")
    require(matches(artifact, {"id": ARTIFACT_ID, "name": ARTIFACT_NAME,
                               "digest": f"sha256:{ARTIFACT_SHA}", "size_in_bytes": ARTIFACT_SIZE,
                               "expired": False, "updated_at": artifact["created_at"]})
            and matches(artifact["workflow_run"], {
                "id": SOURCE_ID, "repository_id": REPOSITORY_ID, "head_repository_id": REPOSITORY_ID,
                "head_branch": SOURCE_BRANCH, "head_sha": SOURCE_SHA,
            }), "artifact-id-digest-or-origin")
    require(now < clock(artifact["expires_at"]), "retained-artifact-expired")
    require(jobs["total_count"] == len(jobs["jobs"]) <= 100, "incomplete-producer-jobs")
    captures = [job for job in jobs["jobs"] if job["id"] == COLLECTOR or job["name"] == "capture"]
    require(len(captures) == 1, "ambiguous-producer-job")
    job = captures[0]
    require(matches(job, {"id": COLLECTOR, "name": "capture", "run_id": SOURCE_ID, "run_attempt": 1,
                          "head_sha": SOURCE_SHA, "status": "completed", "conclusion": "success",
                          "runner_group_name": "GitHub Actions", "labels": ["ubuntu-24.04"]}),
            "wrong-producer-job")
    steps = [step for step in job["steps"] if step["number"] == 5]
    require(len(steps) == 1 and matches(steps[0], {"number": 5, "name": UPLOAD_STEP,
                                                 "status": "completed", "conclusion": "success"}),
            "expected-successful-upload-step")
    step = steps[0]
    require(clock(job["started_at"]) <= clock(step["started_at"]) <= clock(artifact["created_at"])
            <= clock(step["completed_at"]) <= clock(job["completed_at"])
            <= clock(original["updated_at"]) <= now, "inconsistent-provider-timeline")
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", job["completed_at"]),
            "unexpected-job-precision")
    # One second covers display precision. It is not a provider clock guarantee.
    bound = clock(job["completed_at"]) + timedelta(seconds=1)
    require(bound < clock(HISTORICAL_CUTOFF), "historical-cutoff-held")
    return clock(job["started_at"]), clock(step["completed_at"]), bound


def verify_zip(raw, job_started, upload_complete):
    require(len(raw) == ARTIFACT_SIZE and digest(raw) == ARTIFACT_SHA, "original-zip-size-or-digest")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        control, checkpoint = (archive.getinfo(name) for name in ("control.json", "checkpoint.json"))
        require(control.file_size < 1024 and checkpoint.file_size < 64 * 1024, "oversize-checkpoint")
        info = json.loads(archive.read(control))
        data = archive.read(checkpoint)
    require(matches(info, {"publicationAllowed": False, "cutoff": HISTORICAL_CUTOFF,
                           "digest": EXPECTED_CHECKPOINT}) and digest(data) == EXPECTED_CHECKPOINT,
            "checkpoint-not-bound")
    attempt = info["attempt"]
    require(matches(attempt, {"runId": str(SOURCE_ID), "runAttempt": "1", "commit": SOURCE_SHA})
            and attempt == json.loads(data)["attempt"], "wrong-checkpoint-attempt")
    require(job_started <= clock(attempt["startedAt"]) <= clock(info["capturedAt"])
            < upload_complete, "checkpoint-outside-producer-window")


def receipt(run_id, sha, bound):
    public = ["retained-replay-v1", REPOSITORY_ID, REF, run_id, 1, sha,
              SOURCE_ID, 1, ARTIFACT_ID, ARTIFACT_SHA, bound.isoformat(), HISTORICAL_CUTOFF]
    return digest(json.dumps(public, separators=(",", ":")).encode())


def get(endpoint, maximum):
    # The only authenticated recipient is GitHub's built-in Actions API.
    # gh follows GitHub's signed download redirect for the fixed archive ID.
    # Reserve one byte so a provider response over the cap fails closed.
    with subprocess.Popen(["timeout", "--kill-after=3s", "22s", "gh", "api",
                           "--hostname", "github.com", endpoint],
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as process:
        data = process.stdout.read(maximum + 1)
        if len(data) > maximum:
            process.kill()
            raise Hold("api-response-over-limit")
        require(process.wait(timeout=15) == 0, "required-github-read-unavailable")
    return data


def main(role):
    require(role in ("read", "reread"), "unknown-replay-role")
    local_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True, timeout=5).strip()
    # Raw commit headers retain parent IDs even in a depth-one checkout.
    headers = subprocess.check_output(["git", "cat-file", "commit", local_sha], timeout=5).split(b"\n\n", 1)[0]
    parents = [line[7:].decode("ascii") for line in headers.splitlines() if line.startswith(b"parent ")]
    tree_paths = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", "HEAD"],
                                         text=True, timeout=5).splitlines()
    require(tree_paths == [WORKFLOW, "retained-replay.py"], "unexpected-shadow-tree-files")
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_bytes())
    run_id, sha = replay_identity(os.environ, event, [local_sha, *parents])
    root = f"repos/{REPOSITORY}/actions"

    def metadata(endpoint):
        return json.loads(get(endpoint, 512 * 1024))

    active = metadata(f"{root}/runs/{run_id}/attempts/1")
    verify_run(active, run_id, sha, BRANCH, WORKFLOW)
    require(matches(active, {"status": "in_progress", "conclusion": None}), "replay-not-active")
    origin = f"{root}/runs/{SOURCE_ID}"
    artifact_path = f"{root}/artifacts/{ARTIFACT_ID}"
    first = metadata(f"{origin}/attempts/1")
    asset = metadata(artifact_path)
    jobs = metadata(f"{origin}/attempts/1/jobs?per_page=100")
    raw = get(f"{artifact_path}/zip", ARTIFACT_SIZE)
    original = metadata(origin)
    require(asset == metadata(artifact_path), "artifact-changed-during-read")
    bounds = verify_original(original, first, asset, jobs, datetime.now(timezone.utc))
    verify_zip(raw, *bounds[:2])
    public_receipt = receipt(run_id, sha, bounds[2])
    if role == "read":
        with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="ascii") as output:
            print(f"receipt={public_receipt}", file=output)
    else:
        require(os.environ.get("FIRST_RECEIPT") == public_receipt, "first-worker-receipt-mismatch")
    print(f"retained-replay {role} {public_receipt} historical-only zero-credit")


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except Hold as exc:
        sys.exit(f"held: {exc}")
    except (OSError, ValueError, KeyError, TypeError, IndexError, RuntimeError,
            subprocess.SubprocessError, zipfile.BadZipFile):
        sys.exit("held: malformed-or-unavailable-replay-input")
