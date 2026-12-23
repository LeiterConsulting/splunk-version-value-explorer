"""One-shot documentary recovery exercise, with no editorial or delivery authority."""
import http.client
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import time
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
from datetime import datetime

from inspect_source import digest, inspect, require

BASE = "beb90c15415d241de90db8fbf12cbfd6a0364e6b"
REPO = "LeiterConsulting/splunk-version-value-explorer"
REF = "refs/heads/engineering/vc-recovery-trial-20261222"
PLAN = "2724550ce5f80a00afc2e8fb59de3dcba67f7b544757dd5147398ada9edff707"
ROOT = Path(__file__).resolve().parent
LIMIT = 4 * 1024 * 1024
SPLIT = 17
AGE = 1200
CHECKPOINT = Path("receipts/checkpoint.json")
FINAL = Path("receipts/final.json")
NO_CREDIT = {"editorialCredit": 0, "publicationAllowed": False, "schedulingAllowed": False}


def plan():
    raw = (ROOT / "plan.json").read_bytes()
    require(digest(raw) == PLAN, "unreviewed plan")
    entries = json.loads(raw)
    require(len(entries) == len({r["i"] for r in entries}) == len({r["url"] for r in entries}) == 42, "inventory")
    for item in entries:
        u = urlsplit(item["url"])
        require(u.scheme == "https" and u.netloc in ("help.splunk.com", "www.splunk.com", "www.fedramp.gov")
                and u.query in ("", "locale=en_us") and not u.fragment, "public documents only")
    return entries


def identity():
    def git(*args):
        return subprocess.check_output(["git", *args], text=True).strip()
    env = os.environ
    require(env["GITHUB_REPOSITORY"] == REPO and env["GITHUB_REF"] == REF
            and env["GITHUB_EVENT_NAME"] == "push" and env["GITHUB_RUN_ATTEMPT"] == "1"
            and env["GITHUB_RUN_ID"].isdigit(), "unexpected run")
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_text())
    head = git("rev-parse", "HEAD")
    require(event["created"] is True and event["before"] == "0"*40
            and event["after"] == env["GITHUB_SHA"] == head
            and git("show", "-s", "--format=%P", "HEAD") == BASE, "unexpected ancestry")
    allowed = {".github/workflows/recovery-trial.yml"} | {
        "tools/recovery-trial/" + name for name in ("inspect_source.py", "plan.json", "recover.py")}
    require(set(git("diff", "--name-only", BASE, head).splitlines()) == allowed
            and set(git("diff", "--name-only", "--diff-filter=A", BASE, head).splitlines()) == allowed
            and not git("status", "--porcelain", "--untracked-files=no"), "scope")
    return {"repo": REPO, "ref": REF, "base": BASE, "head": head, "plan": PLAN,
            "run": env["GITHUB_RUN_ID"], "attempt": 1, **NO_CREDIT}


def expire(*_):
    raise TimeoutError()


def read_once(item):
    u = urlsplit(item["url"])
    conn = http.client.HTTPSConnection(u.netloc, timeout=7)
    signal.alarm(9)
    try:
        conn.request("GET", u.path + ("?" + u.query if u.query else ""),
                     headers={"User-Agent": "VersionCompass public documentation review",
                              "Accept-Encoding": "identity", "Accept": "text/html"})
        with conn.getresponse() as r:
            require(r.status == 200 and r.headers.get_content_type() == "text/html"
                    and r.getheader("Content-Encoding", "identity") == "identity", "transport")
            raw = r.read(LIMIT + 1)
            require(1024 <= len(raw) <= LIMIT and int(r.getheader("Content-Length", len(raw))) == len(raw)
                    and b"</html>" in raw.lower(), "body")
            return raw
    finally:
        signal.alarm(0)
        conn.close()


def observe(item):
    try:
        raw = read_once(item)
    except Exception:
        return {"i": item["i"], "status": "access-hold", "at": int(time.time())}
    result = {"i": item["i"], "body": digest(raw), "status": "read-only", "at": int(time.time())}
    if "focus" in item:
        result["status"] = "evidence-hold"
        try:
            fields = inspect(item["i"], raw)
            if fields["focus"] == item["focus"]:
                result.update(fields, status="match")
                for k in ("incomplete", "conflict"):
                    if k in item: result[k] = item[k]
        except Exception:
            pass
    return result


def day(t):
    return datetime.fromtimestamp(t, ZoneInfo("America/New_York")).date()


def checked(path, pin, run, items, n):
    require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= 32768, "receipt")
    raw = path.read_bytes()
    require(digest(raw) == pin, "digest")
    obj = json.loads(raw)
    now = int(time.time())
    t = obj["start"]
    require(type(t) is int and 0 <= now-t <= AGE and day(t) == day(now), "expired or future")
    require(set(obj) == {"identity", "start", "rows"} and digest(obj["identity"]) == digest(run), "context")
    require(type(obj["rows"]) is list and len(obj["rows"]) == n, "count")
    for item, row in zip(items, obj["rows"]):
        at = row["at"]
        require(type(at) is int and t <= at <= now and type(row["i"]) is int and row["i"] == item["i"], "order")
        t = at
        status = row["status"]
        require(status in (("access-hold","evidence-hold","match") if "focus" in item
                           else ("access-hold","read-only")), "category")
        keys = {"i","at","status"}
        if status != "access-hold":
            keys.add("body")
            require(re.fullmatch("[a-f0-9]{64}", row["body"]), "body digest")
        if status == "match":
            keys.add("focus")
            require(row["focus"] == item["focus"], "focus")
            for k in ("incomplete", "conflict"):
                if k in item:
                    keys.add(k)
                    require(row[k] == item[k], "known gaps")
            if item["i"] == 49:
                keys.add("oldExactRowAbsent")
                require(row["oldExactRowAbsent"] is True, "obsolete row")
            elif item["i"] in (92,93):
                keys.add("cards")
                require(re.fullmatch("[a-f0-9]{64}", row["cards"]), "cards")
        require(set(row) == keys, "schema")
    return obj


def durable(path, state):
    tmp = path.with_suffix(".part")
    with tmp.open("xb") as f:
        f.write((json.dumps(state, sort_keys=True) + "\n").encode())
        f.flush()
        os.fsync(f.fileno())
    os.link(tmp, path)  # An existing receipt can never be replaced.
    tmp.unlink()
    folder = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(folder)
    finally:
        os.close(folder)
    return digest(path.read_bytes())


def interrupt(run, items):
    CHECKPOINT.parent.mkdir(exist_ok=False)
    record = {"identity": run, "start": int(time.time()), "rows": []}
    for item in items[:SPLIT]:
        record["rows"].append(observe(item))
    pin = durable(CHECKPOINT, record)
    checked(CHECKPOINT, pin, run, items, SPLIT)
    os._exit(75)  # Deliberately lose the child, including all in-memory state.


def resume(run, items, pin):
    record = checked(CHECKPOINT, pin, run, items, SPLIT)
    if FINAL.exists():
        raise FileExistsError("duplicate wake refused")
    for item in items[SPLIT:]:
        record["rows"].append(observe(item))
    end = durable(FINAL, record)
    receipt = checked(FINAL, end, run, items, len(items))
    require(receipt["rows"][:SPLIT] == checked(CHECKPOINT, pin, run, items, SPLIT)["rows"], "changed prefix")
    try:
        resume(run, items, pin)
    except FileExistsError as e:
        require(str(e) == "duplicate wake refused", "unexpected duplicate")
    else:
        raise ValueError("duplicate not refused")
    holds = [r["i"] for r in receipt["rows"] if r["status"].endswith("-hold")]
    print("17 retained, 25 resumed, duplicate refused. Receipt SHA256", end)
    print("New access or comparison exceptions", holds)
    print("Issue rows unverified at 29, 53, 55, 77 and 78. SOAR conflict at 77.")
    print("Transport only at 89, 90, 91, 94. Editorial credit 0. Release held.")
    return 1 if holds else 0


def main():
    signal.signal(signal.SIGALRM, expire)
    run, items = identity(), plan()
    mode = sys.argv[1:]
    if mode == ["interrupt"]:
        interrupt(run, items)
    if mode == ["check"]:
        pin = digest(CHECKPOINT.read_bytes())
        checked(CHECKPOINT, pin, run, items, SPLIT)
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            print("checkpoint=" + pin, file=f)
        return 0
    require(mode == ["resume"], "mode")
    return resume(run, items, os.environ["EXPECTED_CHECKPOINT"])


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print("Recovery stopped.", type(e).__name__)
        sys.exit(2)
