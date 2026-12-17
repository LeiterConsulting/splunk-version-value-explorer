"""Shadow proof only: original bytes and repeatable acknowledgment, never admission."""
import hashlib
import json
import os
from pathlib import Path
from zipfile import ZipFile

digest = "3a8400a35ee8fe6dcabdc579c3330e22ec260a9a51995d429d290b1ceb21bdac"
original = Path("original/source.zip")
ack_path = Path("state/ack.json")
identity = {
    "artifactId": 17106101825, "originatingRunId": 50033497745,
    "originatingAttempt": 1, "receiptZipSha256": digest, "stage": "processor",
}
run_id = os.environ["GITHUB_RUN_ID"]
attempt = int(os.environ["GITHUB_RUN_ATTEMPT"])
assert attempt in (1, 2), "this test allows only one bounded recovery attempt"
assert hashlib.sha256(original.read_bytes()).hexdigest() == digest
with ZipFile(original) as z:
    assert z.testzip() is None
    items = [p for p in z.namelist() if p.endswith(".json")]
    assert len(items) == 1, "expected one original JSON receipt"
    content = z.read(items[0])
    assert isinstance(json.loads(content), dict)
key = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
ack = {
    "schemaVersion": 1, "acknowledgmentKey": key, "identity": identity,
    "firstConsumerRunId": run_id, "firstConsumerAttempt": 1,
    "originalJsonSha256": hashlib.sha256(content).hexdigest(),
    "newReviewCredit": 0, "publicationAllowed": False,
}
if attempt == 1:
    assert not ack_path.exists(), "unexpected preexisting acknowledgment"
    ack_path.parent.mkdir()
    with ack_path.open("x") as fd:
        json.dump(ack, fd, sort_keys=True)
    print("DURABLE_ACK_READY", key, flush=True)
else:
    old_bytes = ack_path.read_bytes()
    assert json.loads(old_bytes) == ack, "stale or altered handoff"
    ledger = {ack["acknowledgmentKey"]: ack}
    assert ledger.setdefault(key, ack) == ack and len(ledger) == 1
    assert ack_path.read_bytes() == old_bytes, "original acknowledgment changed"
    proof = {
        "identity": identity, "consumingRunId": run_id, "consumingAttempt": attempt,
        "firstConsumerAttempt": ack["firstConsumerAttempt"], "acknowledgments": len(ledger),
        "originalAcknowledgmentSha256": hashlib.sha256(old_bytes).hexdigest(),
        "originalJsonSha256": ack["originalJsonSha256"],
        "newReviewCredit": 0, "publicationAllowed": False,
    }
    Path("recovery-proof.json").write_text(json.dumps(proof, sort_keys=True)+"\n")
    print("RECOVERY_PROOF", json.dumps(proof, sort_keys=True), flush=True)
