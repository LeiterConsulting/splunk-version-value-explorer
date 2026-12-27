"""Fail closed on a different push, base, trial surface or checkpoint."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

REPO = "LeiterConsulting/splunk-version-value-explorer"
REF = "refs/heads/engineering/vc2-window-20261227"
BASE = "2445d7b26a4af5d5c4fc8d62f6dc41997854eca3"
TREE = "54d8ddcbd8d9346e3581f73468801acd7642b8ec"
CHANGES = {
    ".github/workflows/vc2-window-trial.yml": "A",
    "scripts/maintenance-cycle.py": "M",
    "scripts/maintenance_window.py": "A",
    "tools/vc2-window/window-document.mjs": "A",
    "tools/vc2-window/preflight.py": "A",
    "tools/vc2-window/trial.py": "A",
}


def require(condition, message):
    if not condition:
        raise SystemExit("Trial refused: " + message)


def git(*args):
    return subprocess.check_output(
        ["git", "--no-optional-locks", "--no-replace-objects", *args],
        stderr=subprocess.DEVNULL, text=True,
    )


def identity(env):
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_bytes())
    head = env["GITHUB_SHA"]
    require(env["GITHUB_ACTIONS"] == "true" and env["GITHUB_EVENT_NAME"] == "push"
            and env["GITHUB_JOB"] in ("checkpoint", "resume")
            and env["GITHUB_RUN_ATTEMPT"] == "1"
            and re.fullmatch("[1-9][0-9]*", env["GITHUB_RUN_ID"])
            and env["GITHUB_ACTOR"] == event["sender"]["login"]
            and env["GITHUB_REPOSITORY"] == REPO == event["repository"]["full_name"]
            and event["repository"]["fork"] is False and event["repository"]["private"] is False
            and env["GITHUB_REF"] == REF == event["ref"]
            and event["created"] is True and event["deleted"] is False and event["forced"] is False
            and event["before"] == "0" * 40 and event["after"] == head
            and re.fullmatch("[a-f0-9]{40}", head), "push identity")
    if env["GITHUB_JOB"] == "resume":
        require(re.fullmatch("[1-9][0-9]*", env["CHECKPOINT_ID"])
                and re.fullmatch("(?:sha256:)?[a-f0-9]{64}", env["CHECKPOINT_DIGEST"])
                and re.fullmatch("[a-f0-9]{64}", env["CHECKPOINT_SHA256"]), "artifact outputs")
    return head


def verify_tree(head, clean):
    require(git("rev-parse", "HEAD").strip() == head, "checkout SHA")
    headers = git("cat-file", "commit", head).split("\n\n", 1)[0].splitlines()
    require([s for s in headers if s.startswith("parent ")] == ["parent " + BASE]
            and git("rev-parse", BASE + "^{tree}").strip() == TREE, "single production parent")
    changes = git("diff", "--name-status", "--no-renames", BASE, head, "--").splitlines()
    require(sorted(changes) == sorted(v + "\t" + k for k, v in CHANGES.items()), "trial paths")
    for line in git("ls-tree", head, "--", *CHANGES).splitlines():
        require(line.startswith("100644 blob "), "trial file modes")
    require(not git("status", "--porcelain=v1", "--untracked-files=" + ("all" if clean else "no")),
            "modified working tree")
    if clean:
        require(not os.path.lexists("public"), "pre-existing receipt directory")


def receipt(kind, env):
    folder = Path("public")
    file = folder / (kind + ".json")
    require(not folder.is_symlink() and not file.is_symlink() and file.is_file()
            and file.stat().st_nlink == 1 and file.stat().st_size <= 8 * 1024 * 1024,
            "receipt path or size")
    raw = file.read_bytes()
    require(isinstance(json.loads(raw), dict), "receipt type")
    if kind == "checkpoint":
        require(set(folder.iterdir()) == {file}
                and hashlib.sha256(raw).hexdigest() == env["CHECKPOINT_SHA256"], "checkpoint seal")


def main(args, env):
    require(args in ([], ["checkpoint"], ["result"]), "arguments")
    verify_tree(identity(env), not args)
    if args:
        receipt(args[0], env)


if __name__ == "__main__":
    try:
        main(sys.argv[1:], os.environ)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        raise SystemExit("Trial refused: invalid event, checkout or receipt") from None
