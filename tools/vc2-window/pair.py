"""Two bounded invocations. Source responses stay on the runner, never in the transfer."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "scripts")]
import gate
import maintenance_window as w

ZERO = "0" * 64
FIRST = (55, 56, 57, 58, 63, 64)
SECOND = (28, 101, 51, 43, 60, 71)
LOST, OTHER, ALERT = 6, 23, 3
need = gate.require
MISS = ({"status": 404}, b"")
TIMEOUT = ({"error": "timeout"}, b"")
VERSION = 1


def fixture_seed(urls, epoch, failure_at):
    seed = w.empty_seed(urls, epoch)
    u = urls[ALERT]
    seed[u] = (dict(url=u, at=failure_at, error="timeout", size=0, body=w.H(b"")), b"")
    return seed


def subject(g, urls):
    claim, = w.C["plan"](g)[urls[ALERT]]
    return claim[0]


def fixture_alert(work):
    """Produce a real alert record from a synthetic single-claim change."""
    g, urls = w.registry()
    epoch = w.stamp()
    until = w.later(epoch, 3600)
    root = work / "outbox"
    w.store(root)
    baseline, first = w.execute(root, "base", ZERO, "fixture", [ALERT],
                                w.empty_seed(urls, epoch), until, fixture=lambda _: MISS)
    need(not baseline["events"])
    initial = w.carry(root, "base", baseline, urls)
    current, last = w.execute(root, "failure", first, "fixture", [ALERT], initial,
                              until, fixture=lambda _: TIMEOUT)
    claim = subject(g, urls)
    event, = current["events"]
    need(current["routing"][event][0] == claim and last != first)
    at = w.carry(root, "failure", current, urls)[urls[ALERT]][0]["at"]
    ticket = w.read(root / "failure" / "ticket")
    return dict(epoch=epoch, failureAt=at, pending=event, ticket=w.digest(ticket),
                before=baseline["signals"][claim], after=current["signals"][claim])


def interrupt(work):
    """Exit between durable intent and settlement. This child can only call a fixture."""
    alert = w.read(work / "alert.json")
    g, urls = w.registry()
    seed = fixture_seed(urls, alert["epoch"], alert["failureAt"])
    root = work / "break"
    w.store(root)

    def stop(index):
        need(index == LOST)
        os._exit(75)

    w.execute(root, "drill", ZERO, "fixture", [LOST, OTHER], seed,
              w.later(w.stamp(), 3600), fixture=stop)
    raise ValueError("missing interruption")


def make_drill(work):
    alert = fixture_alert(work)
    w.save(work / "alert.json", alert)
    p = subprocess.run([sys.executable, "-I", "-B", str(Path(__file__).resolve()),
                        "interrupt", str(work)], timeout=50, capture_output=True)
    need(p.returncode == 75)
    _, urls = w.registry()
    root = work / "break"
    with w.locked(root) as db:
        latest, chain = w.history(db, root)
        t, v, h = chain["drill"]
        rows, tail = w.journal(db, t, urls)
        need(latest is v is h is tail is None and rows == {LOST: None})
        start, seal = db.execute("select start,seal from calls").fetchone()
        return dict(synthetic=True, alert=alert, opened=t["opened"], until=t["until"],
                    reserved=start, contract=w.digest(t), intent=seal)


def restore_drill(work, drill, deadline):
    """Only fixed synthetic values and validated scalar receipts can be imported."""
    g, urls = w.registry()
    claim = subject(g, urls)
    a = drill["alert"]
    epoch = w.C["validate_time"](a["epoch"])
    failure = w.C["validate_time"](a["failureAt"])
    opened = w.C["validate_time"](drill["opened"])
    start = w.C["validate_time"](drill["reserved"])
    until = drill["until"]
    need(epoch <= failure <= opened <= start <= deadline and opened <= until <= w.later(opened, 3600))
    for key in ("before", "after", "ticket", "pending"):
        need(re.fullmatch("[0-9a-f]{64}", a[key]))
    need(a["before"] != a["after"])
    original = w.digest([a["ticket"], claim, a["before"], a["after"]])
    need(original == a["pending"])
    seed = fixture_seed(urls, epoch, failure)
    t = dict(name="drill", parent=ZERO, mode="fixture", order=[LOST, OTHER],
             seed=w.put_seed(urls, seed), graph=w.GRAPH, documents=w.ORDER, files=w.files(),
             until=until, opened=opened)
    contract = w.digest(t)
    intent = w.digest([contract, 0, LOST, start])
    need(drill["synthetic"] is True and contract == drill["contract"] and intent == drill["intent"])
    root = work / "restored"
    w.store(root)
    (root / "drill").mkdir()
    w.save(root / "drill/ticket", t)
    w.save(root / "drill/intent-0", intent)
    with w.locked(root) as db, db:
        db.execute("insert into tickets(name,contract,seal) values(?,?,?)",
                   ("drill", w.encode(t), contract))
        db.execute("insert into calls(name,n,i,start,seal) values(?,?,?,?,?)",
                   ("drill", 0, LOST, start, intent))
    calls = []

    def answer(index):
        calls.append(index)
        return MISS

    args = root, "drill", ZERO, "fixture", [LOST, OTHER], seed, until
    current, head = w.execute(*args, fixture=answer)
    need((current, head) == w.execute(*args, fixture=answer))
    need(calls == [OTHER] and current["summary"]["indeterminate"] == 1)
    page = w.read(root / "drill/analysis/tables.json")["documents"][urls[LOST]]
    need(page["state"] == "indeterminate" and page["at"] is None)
    need(current["signals"][claim] == a["after"] and not current["events"])
    # Import the pending event before a genuinely new window with unchanged evidence.
    with w.locked(root) as db, db:
        db.execute("create table pending(id text primary key)")
        db.execute("insert into pending values(?)", (original,))
    seed = w.carry(root, "drill", current, urls)
    same, head = w.execute(root, "same", head, "fixture", [ALERT], seed,
                           w.later(w.stamp(), 300), fixture=lambda _: TIMEOUT)
    need(not same["events"] and same["signals"][claim] == a["after"])
    with w.locked(root) as db:
        need(db.execute("select id from pending").fetchall() == [(original,)])
    seed = w.carry(root, "same", same, urls)
    args = root, "change", head, "fixture", [ALERT], seed, w.later(w.stamp(), 300)
    changed, next_head = w.execute(*args, fixture=answer)
    need((changed, next_head) == w.execute(*args, fixture=answer))
    new, = changed["events"]
    need(changed["routing"][new][0] == claim and new != original and calls == [OTHER, ALERT])
    need(changed["signals"][claim] == a["before"])
    # An imported alert and the one new event are stable keys. Never send them.
    with w.locked(root) as db, db:
        for event in changed["events"] * 2:
            db.execute("insert or ignore into pending values(?)", (event,))
        keys = [k for k, in db.execute("select id from pending order by rowid")]
        need(keys == [original, new])
    return dict(synthetic=True, withheld=1, resumed=1, repeated=0, original=original,
                unchangedEvents=len(same["events"]), changed=new, queued=len(keys), delivered=0)


def due(previous, clock):
    """Test-clock planner. Receipt times themselves never advance on a skipped window."""
    completed = {r["index"] for r in previous["rows"]}
    need(len(completed) == len(previous["rows"]) and completed <= set(FIRST + SECOND))
    return tuple(i for i in FIRST + SECOND if i not in completed and
                 (i in FIRST or previous["due"] <= clock))


def healthy(index, row):
    if index == 28:
        return row["status"] in (301, 302, 307, 308) and row["state"] == ["redirect"] and row["bound"]
    if index in (60, 71):
        return row["status"] == 200 and row["state"] == ["incomplete"] and row["bound"]
    return row["status"] == 200 and row["state"] == ["received"] * (3 if index == 43 else 1) and row["bound"]


def known_hold(index, observation):
    # Detect the exact reviewed limitations. A generic incomplete page is insufficient.
    expected = {60: ("partial-issue-rows", "es-fixed", False, True, 1, 7, 3),
                71: ("release-conflict", "soar-fixed", True, False, 0, 1, 0)}
    p = observation.get("proof", {})
    shape = (observation.get("reason"), p.get("record"), p.get("conflict"),
             p.get("itemized"), p.get("tables"), p.get("widgets"), len(p.get("items", [])))
    return (p.get("kind") == "issue template" and p.get("release") == "8.8.0" and
            p.get("complete") is False and p.get("accepted") is False and p.get("credit") == 0
            and shape == expected[index])


def sample(work, order, fixture):
    """Only two six-document sets. Neither the event nor the artifact supplies URLs."""
    need(order in (FIRST, SECOND))
    g, urls = w.registry()
    root = work / "sample"
    w.store(root)
    now = w.stamp()
    args = (root, "sources", ZERO, "local" if fixture is None else "fixture",
            order, w.empty_seed(urls, now), w.later(now, 320))
    result, head = w.execute(*args, fixture=fixture)
    need(w.execute(*args, fixture=fixture) == (result, head))
    with w.locked(root) as db:
        t, _, _ = w.history(db, root)[1]["sources"]
        records, seal = w.journal(db, t, urls)
        need(result["witness"] == seal and tuple(records) == order)
    stats = result["summary"]
    need(stats["reserved"] == 6 and stats["attempted"] <= 6 and
         not stats["reviewCredit"] and not stats["publicationAllowed"])
    obs = w.read(root / "sources/analysis/observations.json")
    rows = []
    for index in order:
        url = urls[index]
        record, raw = records[index]
        entries = [x for x in obs if x["url"].partition("#")[0] == url]
        outcomes = [x["outcome"] for x in entries]
        allowed = {"received", "redirect", "denied", "unverified", "incomplete", "invalid",
                   "rate-limited", "unreachable", "timeout"}
        need(set(outcomes) <= allowed)
        bound = bool(raw)
        if index == 28:
            bound = record.get("verifiedTarget") == urls[101]
        if index == 51:
            packages = entries[0].get("packages", []) if entries else []
            bound = len(packages) == 2 and all(x["matched"] == 6 and not x["conflictingBuild"]
                                             and not x["accepted"] for x in packages)
        if index == 43:
            locations = {ref["url"] for claim in g["claims"] for ref in claim["sources"]
                         if ref["url"].partition("#")[0] == url}
            bound = bound and len(locations) == 3 and {x["url"] for x in entries} == locations
            for item in entries:
                if "#" in item["url"]:
                    bound = bound and item.get("proof", {}).get("kind") == "named heading"
        if index in (60, 71):
            bound = bound and len(entries) == 1 and known_hold(index, entries[0])
        rows.append(dict(index=index, status=record.get("status", 0), state=outcomes,
                         at=record["at"] if record.get("error") != "provider-deferred" else None,
                         evidence=record["body"] if raw else None, bound=bound))
    return dict(rows=rows, at=result["asOf"], head=head, attempts=stats["attempted"],
                paused=bool(result["limits"]))


def transfer_id(head, first_run, mode):
    return w.digest([VERSION, gate.REPO_ID, head, first_run, mode, w.files(), FIRST, SECOND])


def accept(raw, expected, prior, sha, mode):
    """Validate the independent service digest, generation, clock and exact first cohort."""
    need(w.H(raw) == expected)
    gate.receipt(raw, "a", prior, sha, True)
    p = json.loads(raw)
    need(raw == w.encode(p))
    gate.public_shape(p)
    need(set(p) == {"role", "run", "sha", "mode", "generation", "version", "attempts", "rows",
                    "at", "head", "due", "drill", "ok", "reviewCredit", "publicationAllowed", "paused"})
    need(p["generation"] == transfer_id(sha, prior, mode) and p["mode"] == mode)
    need(p["version"] == VERSION and p["paused"] is False and not p["reviewCredit"] and p["publicationAllowed"] is False)
    need(re.fullmatch("[a-f0-9]{64}", p["head"]) and p["attempts"] == 6)
    at = w.C["validate_time"](p["at"])
    need(w.stamp() <= w.later(at, 1800) and p["due"] == w.later(at, 3600))
    need(tuple(r["index"] for r in p["rows"]) == FIRST)
    last = p["drill"]["reserved"]
    for r in p["rows"]:
        need(set(r) == {"index", "status", "state", "at", "evidence", "bound"})
        need(healthy(r["index"], r) and r["bound"] is True and re.fullmatch("[a-f0-9]{64}", r["evidence"]))
        need(last <= w.C["validate_time"](r["at"]) <= at)
        last = r["at"]
    need(not due(p, at))
    return p


def execute(work, role, run, sha, *, prior="", expected="", raw=b"", fixture=None):
    mode = "public-source" if fixture is None else "offline"
    need(role in ("a", "b") and re.fullmatch("[1-9][0-9]*", run) and re.fullmatch("[0-9a-f]{40}", sha))
    work.mkdir(mode=0o700, exist_ok=False)
    report = dict(role=role, run=run, sha=sha, mode=mode, version=VERSION,
                  generation=transfer_id(sha, prior or run, mode), reviewCredit=0,
                  publicationAllowed=False)
    if role == "a":
        need(not (prior or raw or expected))
        report["drill"] = make_drill(work)
        data = sample(work, FIRST, fixture)
        report["due"] = w.later(data["at"], 3600)
    else:
        need(re.fullmatch("[1-9][0-9]*", prior) and int(prior) < int(run))
        p = accept(raw, expected, prior, sha, mode)
        need(p["drill"]["until"] >= w.stamp())
        recovery = restore_drill(work, p["drill"], p["at"])
        # Skip one scheduled test tick. Never feed this clock to the evidence engine.
        clock = w.later(p["due"], 3600)
        order = due(p, clock)
        need(order == SECOND and not set(order).intersection(FIRST))
        data = sample(work, order, fixture)
        combined = dict(rows=p["rows"] + data["rows"], due=p["due"])
        need(not due(combined, clock))
        need(w.encode(combined["rows"][:6]) == w.encode(p["rows"]))
        report.update(prior=prior, transfer=expected, recovery=recovery, original=p["rows"],
                      simulation=dict(due=p["due"], wake=clock, missed=1, remaining=0),
                      totalAttempts=p["attempts"] + data["attempts"])
        need(report["totalAttempts"] <= 12)
    report.update(data)
    report["ok"] = not data["paused"] and data["attempts"] == 6 and all(
        healthy(r["index"], r) for r in data["rows"])
    gate.public_shape(report)
    return report


def main(env):
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_bytes())
    role = gate.identity(env, event)
    run, sha = env["GITHUB_RUN_ID"], env["GITHUB_SHA"]
    gate.verify_tree(sha, False)
    need(role == env["PAIR_ROLE"] and not env.get("GH_TOKEN"))
    temp = Path(env["RUNNER_TEMP"])
    raw = (temp / "previous.json").read_bytes() if role == "b" else b""
    report = execute(temp / ("pair-" + run), role, run, sha, prior=env["PRIOR_RUN_ID"],
                     expected=env["EXPECTED_SHA256"], raw=raw)
    public = Path("public")
    public.mkdir(mode=0o700)
    w.save(public / "receipt.json", report)
    need(report["ok"])


if __name__ == "__main__":
    os.umask(0o077)
    try:
        if len(sys.argv) == 3 and sys.argv[1] == "interrupt":
            interrupt(Path(sys.argv[2]))
        else:
            need(len(sys.argv) == 1)
            with open(os.devnull, "w") as null:
                os.dup2(null.fileno(), 2)
                main(os.environ)
    except BaseException:
        print("Pair incomplete. Inspect any validated receipt. No retry.")
        sys.exit(1)
