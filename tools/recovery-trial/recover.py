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

import ssl
from hashlib import sha256


def digest(value):
    if not isinstance(value, bytes):
        value = json.dumps(value, sort_keys=True, separators=(",", ":")).encode()
    return sha256(value).hexdigest()


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


BASE = "beb90c15415d241de90db8fbf12cbfd6a0364e6b"
REPO = "LeiterConsulting/splunk-version-value-explorer"
REF = "refs/heads/engineering/vc-claim-recovery-20261222"
PLAN = "e00c6c4fd11c1382c551687731f9c70c8cee512c506dcb3b59795de3c4749ad9"
ROOT = Path(__file__).resolve().parent
LIMIT = 4 * 1024 * 1024
SPLIT = 4
AGE = 900
CHECKPOINT = Path("receipts/checkpoint.json")
FINAL = Path("receipts/final.json")
NO_CREDIT = {"editorialCredit": 0, "publicationAllowed": False, "schedulingAllowed": False}


def plan():
    raw = (ROOT / "plan.json").read_bytes()
    require(digest(raw) == PLAN, "unreviewed plan")
    entries = json.loads(raw)
    require(len(entries) == len({r["i"] for r in entries}) == len({r["url"] for r in entries}) == 12, "inventory")
    for item in entries:
        u = urlsplit(item["url"])
        require(u.scheme == "https" and u.netloc in ("help.splunk.com", "www.splunk.com", "lantern.splunk.com", "splunk.github.io")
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
        "tools/recovery-trial/" + name for name in ("source-health.cjs", "route.cjs", "plan.json", "recover.py")}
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
            if r.status in (401, 403):
                return "denied", None
            if r.status in (404, 410):
                return "unconfirmed-missing", None
            if r.status == 429:
                return "rate-limited", None
            if 300 <= r.status < 400:
                return "redirect", None
            if r.status != 200:
                return "upstream", None
            if r.headers.get_content_type() != "text/html" or r.getheader("Content-Encoding", "identity") != "identity":
                return "wrong-type", None
            raw = r.read(LIMIT + 1)
            if len(raw) > LIMIT:
                return "oversize", None
            if len(raw) < 1024 or int(r.getheader("Content-Length", len(raw))) != len(raw) or b"</html>" not in raw.lower():
                return "incomplete", None
            if re.search(rb"<title[^>]*>[^<]*(access denied|just a moment|captcha|request blocked|page not found)", raw, re.I):
                return "challenge", None
            return "received", raw
    finally:
        signal.alarm(0)
        conn.close()


STATES = {"denied", "unconfirmed-missing", "rate-limited", "redirect", "upstream", "wrong-type",
          "incomplete", "oversize", "challenge", "timeout", "tls", "transport", "received"}


def markers(i, raw):
    # Narrow filename observations, never a verification or an availability signal.
    if i == 97:
        result = []
        for version, build in [(b"10.6.2.5", b"b07ce3b48d58"), (b"10.6.1.1", b"b2ae2962645c")]:
            base = b"https://download.splunk.com/products/splunk/releases/" + version + b"/"
            stem = b"/splunk-" + version + b"-" + build
            result.append(all(re.search(re.escape(base + osname + stem) + rb"[-.][a-z0-9_.-]+\.(?:msi|dmg|tgz|rpm|deb)[\"'&<\s]", raw)
                              for osname in (b"linux", b"windows", b"osx")))
        return result
    if i == 10:
        return [b"SAIA-10157" in raw]
    if i == 86:
        return [b"3.3.0" in raw]
    return []


def observe(item):
    try:
        status, raw = read_once(item)
    except TimeoutError:
        status, raw = "timeout", None
    except ssl.SSLError:
        status, raw = "tls", None
    except http.client.IncompleteRead:
        status, raw = "incomplete", None
    except (OSError, http.client.HTTPException, ValueError):
        status, raw = "transport", None
    row = {"i": item["i"], "status": status, "at": int(time.time())}
    if raw is not None:
        row.update(body=digest(raw), markers=markers(item["i"], raw))
    return row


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
        require(status in STATES, "category")
        keys = {"i","at","status"}
        if status == "received":
            keys.update(("body","markers"))
            require(re.fullmatch("[a-f0-9]{64}", row["body"]), "body digest")
            bits = row["markers"]
            require(type(bits) is list and len(bits) == {97:2, 10:1, 86:1}.get(item["i"], 0)
                    and all(type(bit) is bool for bit in bits), "marker shape")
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
    proc = subprocess.run(["node", str(ROOT / "route.cjs")], input=json.dumps(receipt), text=True,
                          capture_output=True, timeout=15, check=True)
    report = json.loads(proc.stdout)
    require(report["held"] == len(items) and report["prepared"] == 0 and report["fixture"] == "pass", "routing")
    count = sum(r["status"] == "received" for r in receipt["rows"])
    observed = "none" if not count else "partial" if count != len(items) else "all"
    missing = [r["i"] for r in receipt["rows"] if False in r.get("markers", [])]
    result = dict(report, checkpoint=pin, receipt=end, mechanical="pass", access=observed,
                  received=count, missingMarkers=missing, **NO_CREDIT)
    proof = durable(Path("receipts/routing.json"), result)
    summary = (f"Recovery passed. 4 retained, 8 resumed, duplicate refused. HTML received {count}/12 "
               f"({observed}). Marker gaps {missing}. All 12 probe records held. "
               "Fixture results are synthetic. Editorial credit 0. Release held.")
    print(summary, "Routing SHA256", proof)
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
        print(summary, file=f)
    return 0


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
