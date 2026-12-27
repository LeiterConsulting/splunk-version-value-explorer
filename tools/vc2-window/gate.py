"""Verify one of two isolated branch-creation runs. No workflow dispatch or writes to GitHub."""
import datetime as dt
import hashlib
import io
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import zipfile

REPO = "LeiterConsulting/splunk-version-value-explorer"
REPO_ID = 1366223729
BASE = "2445d7b26a4af5d5c4fc8d62f6dc41997854eca3"
TREE = "54d8ddcbd8d9346e3581f73468801acd7642b8ec"
BRANCH = {role: "engineering/vc2-pair-20261227-" + role for role in ("a", "b")}
WORKFLOW = ".github/workflows/vc2-pair.yml"
CHANGES = {
    WORKFLOW: "A",
    "scripts/maintenance-cycle.py": "M",
    "scripts/maintenance_window.py": "A",
    "tools/vc2-window/window-document.mjs": "A",
    "tools/vc2-window/gate.py": "A",
    "tools/vc2-window/pair.py": "A",
}
MAX_RECEIPT = 1024 * 1024


def require(ok):
    if not ok:
        raise ValueError("pair check failed")


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def timestamp(value):
    return dt.datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


def git(*args):
    return subprocess.check_output(
        ["git", "--no-optional-locks", "--no-replace-objects", *args],
        env={k: v for k, v in os.environ.items() if k != "GH_TOKEN"},
        stderr=subprocess.DEVNULL, text=True, timeout=15,
    )


def verify_tree(head, clean=True):
    require(git("rev-parse", "HEAD").strip() == head)
    headers = git("cat-file", "commit", head).split("\n\n", 1)[0].splitlines()
    require([s for s in headers if s.startswith("parent ")] == ["parent " + BASE])
    require(git("rev-parse", BASE + "^{tree}").strip() == TREE)
    changes = git("diff", "--name-status", "--no-renames", BASE, head, "--").splitlines()
    require(sorted(changes) == sorted(v + "\t" + k for k, v in CHANGES.items()))
    entries = git("ls-tree", head, "--", *CHANGES).splitlines()
    require(len(entries) == len(CHANGES) and all(s.startswith("100644 blob ") for s in entries))
    require(not git("status", "--porcelain=v1", "--untracked-files=" + ("all" if clean else "no")))
    if clean:
        require(not os.path.lexists("public"))


def identity(env, event):
    repo = event["repository"]
    require(env["GITHUB_ACTIONS"] == "true" and env["GITHUB_EVENT_NAME"] == "push"
            and env["GITHUB_JOB"] == "pair" and env["GITHUB_RUN_ATTEMPT"] == "1"
            and re.fullmatch("[1-9][0-9]*", env["GITHUB_RUN_ID"])
            and env["GITHUB_ACTOR"] == event["sender"]["login"]
            and env["GITHUB_REPOSITORY"] == REPO == repo["full_name"]
            and repo["id"] == REPO_ID and repo["default_branch"] == "main"
            and repo["fork"] is False and repo["private"] is False
            and env["GITHUB_REF"] == event["ref"]
            and event["created"] is True and event["deleted"] is False and event["forced"] is False
            and event["before"] == "0" * 40 and event["after"] == env["GITHUB_SHA"]
            and re.fullmatch("[a-f0-9]{40}", env["GITHUB_SHA"]))
    for role, branch in BRANCH.items():
        if event["ref"] == "refs/heads/" + branch:
            return role
    raise ValueError("wrong branch")


def unique_pairs(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs))
    return obj


def receipt(raw, role, run_id, head, success):
    require(0 < len(raw) <= MAX_RECEIPT)
    obj = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_pairs, parse_constant=lambda _: require(False))
    require(isinstance(obj, dict) and obj["role"] == role and obj["run"] == str(run_id)
            and obj["sha"] == head and obj["ok"] is success)


def public_shape(obj):
    """Allow only fixed categories and typed scalar metadata, including failed samples."""
    def fields(value, names):
        require(type(value) is dict and set(value) == set(names.split()))

    def digest(s):
        require(re.fullmatch("[0-9a-f]{64}", s))

    def count(n):
        require(type(n) is int and 0 <= n <= 12)

    def documents(rows, first):
        order = (55, 56, 57, 58, 63, 64) if first else (28, 101, 51, 43, 60, 71)
        require(tuple(r["index"] for r in rows) == order)
        states = {"received", "redirect", "denied", "unverified", "incomplete", "invalid",
                  "rate-limited", "unreachable", "timeout"}
        for r in rows:
            fields(r, "index status state at evidence bound")
            require(type(r["index"]) is int and type(r["status"]) is int and
                    0 <= r["status"] <= 599 and type(r["bound"]) is bool)
            require(type(r["state"]) is list and len(r["state"]) <= 3 and set(r["state"]) <= states)
            if r["at"] is not None:
                timestamp(r["at"])
            if r["evidence"] is not None:
                digest(r["evidence"])

    first = obj["role"] == "a"
    common = "role run sha mode generation version reviewCredit publicationAllowed rows at head attempts paused ok "
    fields(obj, common + ("drill due" if first else "prior transfer recovery original simulation totalAttempts"))
    require(obj["mode"] in ("public-source", "offline") and obj["role"] in ("a", "b"))
    require(type(obj["version"]) is int and obj["version"] == 1 and
            type(obj["reviewCredit"]) is int and obj["reviewCredit"] == 0 and
            obj["publicationAllowed"] is False and type(obj["paused"]) is bool)
    require(re.fullmatch("[1-9][0-9]*", obj["run"]) and re.fullmatch("[0-9a-f]{40}", obj["sha"]))
    require(type(obj["ok"]) is bool)
    digest(obj["generation"])
    digest(obj["head"])
    timestamp(obj["at"])
    count(obj["attempts"])
    require(obj["attempts"] <= 6)
    documents(obj["rows"], first)
    if first:
        timestamp(obj["due"])
        d = obj["drill"]
        fields(d, "synthetic alert opened until reserved contract intent")
        require(d["synthetic"] is True)
        for k in ("opened", "until", "reserved"):
            timestamp(d[k])
        digest(d["contract"])
        digest(d["intent"])
        a = d["alert"]
        fields(a, "epoch failureAt pending ticket before after")
        timestamp(a["epoch"])
        timestamp(a["failureAt"])
        for k in ("pending", "ticket", "before", "after"):
            digest(a[k])
    else:
        require(re.fullmatch("[1-9][0-9]*", obj["prior"]))
        digest(obj["transfer"])
        count(obj["totalAttempts"])
        documents(obj["original"], True)
        rec = obj["recovery"]
        fields(rec, "synthetic withheld resumed repeated original unchangedEvents changed queued delivered")
        require(rec["synthetic"] is True)
        digest(rec["original"])
        digest(rec["changed"])
        for k in ("withheld", "resumed", "repeated", "unchangedEvents", "queued", "delivered"):
            count(rec[k])
        require([rec[k] for k in ("withheld", "resumed", "repeated", "unchangedEvents", "queued", "delivered")]
                == [1, 1, 0, 0, 2, 0])
        simulation = obj["simulation"]
        fields(simulation, "due wake missed remaining")
        timestamp(simulation["due"])
        timestamp(simulation["wake"])
        require(simulation["missed"] == 1 and simulation["remaining"] == 0)


def previous(get, prior_id, head, now):
    listing = get(f"actions/runs/{prior_id}/artifacts?per_page=100")
    require(listing["total_count"] == len(listing["artifacts"]) == 1)
    item = listing["artifacts"][0]
    origin = item["workflow_run"]
    require(origin["id"] == prior_id and origin["head_sha"] == head
            and origin["head_branch"] == BRANCH["a"]
            and origin["repository_id"] == origin["head_repository_id"] == REPO_ID
            and type(item["id"]) is int and item["id"] > 0
            and item["name"] == f"vc2-pair-{prior_id}"
            and item["expired"] is False and timestamp(item["expires_at"]) > now
            and 0 < item["size_in_bytes"] <= MAX_RECEIPT + 65536
            and re.fullmatch("sha256:[0-9a-f]{64}", item["digest"]))
    data = get(f"actions/artifacts/{item['id']}/zip")
    require(len(data) == item["size_in_bytes"] and item["digest"] == "sha256:" + sha(data))
    # No extraction, paths or imports from the artifact. Read one bounded JSON member.
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        info, = archive.infolist()
        require(info.orig_filename == info.filename == "receipt.json"
                and stat.S_IFMT(info.external_attr >> 16) in (0, stat.S_IFREG)
                and not (info.flag_bits & 1) and 0 < info.file_size <= MAX_RECEIPT
                and info.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED))
        raw = archive.read(info)
        require(len(raw) == info.file_size)
    receipt(raw, "a", prior_id, head, True)
    return raw


def verify(env, event, get, now):
    """All service reads are supplied by get. No filesystem or network access of its own."""
    role = identity(env, event)
    head = env["GITHUB_SHA"]
    roles = ("a",) if role == "a" else ("a", "b")
    for name in ["main"] + [BRANCH[k] for k in roles]:
        ref = get("git/ref/heads/" + name)
        require(ref["ref"] == "refs/heads/" + name and ref["object"]["type"] == "commit"
                and ref["object"]["sha"] == (BASE if name == "main" else head))
    listing = get(f"actions/runs?head_sha={head}&per_page=100")
    runs = sorted(listing["workflow_runs"], key=lambda r: r["id"])
    require(listing["total_count"] == len(runs) == len(roles))
    for key, run in zip(roles, runs):
        require(type(run["id"]) is int and run["id"] > 0 and run["path"] == WORKFLOW
                and run["head_sha"] == head and run["head_branch"] == BRANCH[key]
                and run["event"] == "push" and run["run_attempt"] == 1
                and run["actor"]["login"] == env["GITHUB_ACTOR"])
    current = runs[-1]
    require(str(current["id"]) == env["GITHUB_RUN_ID"]
            and current["status"] == "in_progress" and current["conclusion"] is None
            and timestamp(current["created_at"]) <= now)
    if role == "a":
        return role, "", b""
    prior = runs[0]
    require(prior["id"] < current["id"] and prior["status"] == "completed"
            and prior["conclusion"] == "success"
            and now - dt.timedelta(minutes=30) < timestamp(prior["created_at"])
            <= timestamp(prior["updated_at"]) <= timestamp(current["created_at"]))
    return role, str(prior["id"]), previous(get, prior["id"], head, now)


def api(suffix):
    raw = subprocess.check_output(
        ["gh", "api", "--hostname", "github.com", "--method", "GET", f"repos/{REPO}/{suffix}"],
        stderr=subprocess.DEVNULL, timeout=30,
    )
    return raw if suffix.endswith("/zip") else json.loads(raw)


def main(step, env):
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_bytes())
    role = identity(env, event)
    require(step in ("verify", "inspect"))
    verify_tree(env["GITHUB_SHA"], step == "verify")
    if step == "inspect":
        folder = Path("public")
        path = folder / "receipt.json"
        require(not folder.is_symlink() and set(folder.iterdir()) == {path}
                and path.is_file() and not path.is_symlink() and path.stat().st_nlink == 1
                and path.stat().st_size <= MAX_RECEIPT and env["PAIR_ROLE"] == role
                and env["SAMPLE_OUTCOME"] in ("success", "failure"))
        data = path.read_bytes()
        public_shape(json.loads(data))
        require(json.loads(data)["mode"] == "public-source")
        receipt(data, role, env["GITHUB_RUN_ID"], env["GITHUB_SHA"],
                env["SAMPLE_OUTCOME"] == "success")
        return
    require(env["GH_TOKEN"])
    target = Path(env["RUNNER_TEMP"]) / "previous.json"
    require(not os.path.lexists(target))
    role, prior_id, raw = verify(env, event, api, dt.datetime.now(dt.timezone.utc))
    digest = ""
    if role == "b":
        with target.open("xb") as out:
            out.write(raw)
        digest = sha(raw)
    with open(env["GITHUB_ENV"], "a", encoding="utf-8") as out:
        print("PAIR_ROLE=" + role, "PRIOR_RUN_ID=" + prior_id, "EXPECTED_SHA256=" + digest,
              sep="\n", file=out)


if __name__ == "__main__":
    os.umask(0o077)
    try:
        step, = sys.argv[1:]
        main(step, os.environ)
    except Exception:
        raise SystemExit("Pair verification failed. No receipt or API response logged.") from None
