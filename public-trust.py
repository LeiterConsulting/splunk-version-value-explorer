"""One-shot readback of public trust material. This job cannot request a timestamp."""

from datetime import UTC, datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

REPO = "LeiterConsulting/splunk-version-value-explorer"
REPO_ID = 1366223729
REF = "refs/heads/shadow/versioncompass-freetsa-trust-v1"
WORKFLOW = ".github/workflows/versioncompass-freetsa-trust.yml"
URLS = {
    "leaf": "https://freetsa.org/files/tsa.crt",
    "root": "https://freetsa.org/files/cacert.pem",
    "crl": "https://www.freetsa.org/crl/root_ca.crl",
}
LIMITS = {"leaf": 8192, "root": 8192, "crl": 64 * 1024}
PINS = {
    "leaf": ("8bfb0305bb64e2571ca507552ef3245cb1c2fee8728e0ff8689225081ea13467",
             "32e841a95cc1164101ffde41298ef2fc75c1c4372ef095e88a6bbd47dfb191fc", "C2E986160DA8E9CD"),
    "root": ("2151b61137ffa86bf664691ba67e7da0b19f98c758e3d228d5d8ebf27e044438",
             "a6379e7cecc05faa3cbf076013d745e327bbbaa38c0b9af22469d4701d18aabc", "C1E986160DA8E980"),
}
CHILD_ENV = {"PATH": os.defpath, "LC_ALL": "C"}


class Hold(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise Hold(reason)


def run(*args, timeout=5):
    return subprocess.run(args, env=CHILD_ENV, stdin=subprocess.DEVNULL, capture_output=True, timeout=timeout, check=False)


def checked(*args, reason):
    result = run(*args)
    require(result.returncode == 0, reason)
    return result.stdout


def hex_digest(data):
    return sha256(data).hexdigest()


def record_time(value):
    return value.isoformat(timespec="microseconds").replace("+00:00", "Z")


def match_fields(value, expected):
    return all(type(value.get(key)) is type(wanted) and value[key] == wanted for key, wanted in expected.items())


def verify_shadow():
    env = os.environ
    sha = env["GITHUB_SHA"]
    require(re.fullmatch(r"[a-f0-9]{40}", sha) and match_fields(env, {
        "GITHUB_REPOSITORY": REPO, "GITHUB_REPOSITORY_ID": str(REPO_ID), "GITHUB_REF": REF,
        "GITHUB_EVENT_NAME": "push", "GITHUB_RUN_ATTEMPT": "1", "GITHUB_JOB": "public-trust",
        "GITHUB_WORKFLOW_SHA": sha, "GITHUB_WORKFLOW_REF": f"{REPO}/{WORKFLOW}@{REF}",
    }), "unexpected-shadow-environment")
    event = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_bytes())
    require(match_fields(event["repository"], {"id": REPO_ID, "full_name": REPO, "private": False, "default_branch": "main"})
            and match_fields(event, {"ref": REF, "after": sha, "before": "0" * 40, "created": True,
                                     "forced": False, "deleted": False}), "unexpected-shadow-event")
    head = checked("git", "rev-parse", "HEAD", reason="missing-checkout").decode().strip()
    headers = checked("git", "cat-file", "commit", sha, reason="missing-root").split(b"\n\n", 1)[0].splitlines()
    paths = checked("git", "ls-tree", "-r", "--name-only", sha, reason="missing-tree").decode().splitlines()
    require(head == sha and not any(line.startswith(b"parent ") for line in headers)
            and paths == [WORKFLOW, "public-trust.py"], "unexpected-shadow-tree")


def fetch(label, path):
    url = URLS[label]
    size = LIMITS[label]
    result = run("curl", "-q", "--noproxy", "*", "--proto", "=https", "--tlsv1.2", "--request", "GET",
                 "--max-redirs", "0", "--connect-timeout", "5", "--max-time", "12", "--max-filesize", str(size),
                 "--fail", "--silent", "--output", str(path),
                 "--write-out", "%{http_code}\n%{url_effective}\n%{num_redirects}\n%{ssl_verify_result}\n", url,
                 timeout=14)
    require(result.returncode == 0, f"{label}-https-get-failed")
    require(result.stdout.decode("ascii").splitlines() == ["200", url, "0", "0"], f"{label}-unexpected-http-or-identity")
    with path.open("rb") as material:
        data = material.read(size + 1)
    require(0 < len(data) <= size, f"{label}-response-outside-size-limit")
    return data


def openssl_time(value):
    return datetime.strptime(value.strip(), "%b %d %H:%M:%S %Y GMT").replace(tzinfo=UTC)


def parse_fields(raw, names):
    fields = dict(line.split("=", 1) for line in raw.decode("ascii").splitlines())
    require(set(fields) == set(names), "unexpected-openssl-fields")
    return fields


def check_cert(label, path, data, pins):
    file_pin, der_pin, serial = pins[label]
    require(hex_digest(data) == file_pin, f"{label}-pem-pin-mismatch")
    der = checked("openssl", "x509", "-in", str(path), "-outform", "DER", reason=f"{label}-certificate-invalid")
    require(hex_digest(der) == der_pin, f"{label}-der-pin-mismatch")
    fields = parse_fields(checked("openssl", "x509", "-in", str(path), "-noout", "-serial", "-dates",
                                  reason=f"{label}-details-invalid"), ("serial", "notBefore", "notAfter"))
    require(fields["serial"] == serial, f"{label}-serial-mismatch")
    if label == "leaf":
        usage = checked("openssl", "x509", "-in", str(path), "-noout", "-ext", "extendedKeyUsage",
                        reason="leaf-eku-unavailable")
        require([line.strip() for line in usage.decode("ascii").splitlines()]
                == ["X509v3 Extended Key Usage: critical", "Time Stamping"], "leaf-timestamp-only-eku-required")
    return {"pem_sha256": file_pin, "der_sha256": der_pin, "serial": serial,
            "not_before": record_time(openssl_time(fields["notBefore"])), "not_after": record_time(openssl_time(fields["notAfter"]))}


def check_crl(source, data, root, leaf, observed, details_output):
    inform = "PEM" if data.startswith(b"-----BEGIN X509 CRL-----") else "DER"
    normalized = source.with_name("verified-format.crl.pem")
    checked("openssl", "crl", "-inform", inform, "-in", str(source), "-out", str(normalized), reason="crl-decode-failed")
    signature = run("openssl", "crl", "-in", str(normalized), "-noout", "-CAfile", str(root),
                    "-no-CApath", "-no-CAstore", "-verify")
    require(signature.returncode == 0 and (signature.stdout + signature.stderr).strip() == b"verify OK",
            "crl-pinned-root-signature-invalid")
    fields = parse_fields(checked("openssl", "crl", "-in", str(normalized), "-noout", "-lastupdate", "-nextupdate",
                                  reason="crl-dates-missing"), ("lastUpdate", "nextUpdate"))
    first, last = openssl_time(fields["lastUpdate"]), openssl_time(fields["nextUpdate"])
    details_output.update({"this_update": record_time(first), "next_update": record_time(last), "status": "signature-verified"})
    require(first <= observed < last, "crl-outside-signed-window")
    details = checked("openssl", "crl", "-in", str(normalized), "-noout", "-text", reason="crl-scope-unavailable")
    require(not any(extension in details for extension in (b"X509v3 Delta CRL Indicator:", b"X509v3 Issuing Distribution Point:")),
            "crl-not-direct-unpartitioned-base")
    verification = run("openssl", "verify", "-CAfile", str(root), "-no-CApath", "-no-CAstore", "-check_ss_sig",
                       "-purpose", "timestampsign", "-attime", str(int(observed.timestamp())),
                       "-crl_check", "-CRLfile", str(normalized), str(leaf))
    if verification.returncode:
        if b"error 23 at 0 depth lookup:" in verification.stderr:
            details_output["status"] = "leaf-revoked"
            raise Hold("leaf-revoked")
        raise Hold("crl-signature-issuer-or-certificate-chain-invalid")
    details_output["status"] = "verified-base-crl-leaf-not-listed"


def read_material(directory, output, pins=PINS):
    for label in ("root", "leaf"):
        path = directory / f"{label}.pem"
        data = fetch(label, path)
        output[label] = {"pem_sha256": hex_digest(data), "status": "unverified"}
        output[label].update(check_cert(label, path, data, pins), status="identity-pins-verified")
    crl_path = directory / "root.crl"
    crl = fetch("crl", crl_path)
    observed = datetime.now(UTC)
    output["observed_utc"] = record_time(observed)
    output["crl"] = {"raw_sha256": hex_digest(crl), "status": "unverified"}
    check_crl(crl_path, crl, directory / "root.pem", directory / "leaf.pem", observed, output["crl"])
    output["status"] = "public-trust-material-observed"


def main():
    output = {"status": "held"}
    try:
        verify_shadow()
        with tempfile.TemporaryDirectory(prefix="public-trust-") as directory:
            read_material(Path(directory), output)
    except Hold as error:
        output["reason"] = str(error)
    except (OSError, KeyError, ValueError, TypeError, subprocess.SubprocessError):
        output["reason"] = "unavailable-or-malformed-input"
    output.setdefault("observed_utc", record_time(datetime.now(UTC)))
    print(json.dumps(output, separators=(",", ":"), sort_keys=True))
    return int(output["status"] == "held")


if __name__ == "__main__":
    sys.exit(main())
