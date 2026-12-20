"""Cook-only handoff. This revision has no enabled hosted transport."""
import base64
import datetime as dt
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request

import gsc_research as g
from smoke import NoRedirect

WORKFLOW = ".github/workflows/cook-gsc-private.yml"
HOSTED = False
ORIGIN = ""  # Pin reviewed HTTPS origin before enabling.
CERT_SHA256 = ""  # SHA-256 of DER, provision the public cert separately.
QUERY = "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Acookandcollect.eu/searchAnalytics/query"
HEX = re.compile("[a-f0-9]{64}")


def request(url, data, headers):
    # Do not forward credentials via redirects, environment proxies or alternate hosts.
    g.check(HOSTED)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    req = urllib.request.Request(url, data, headers, method="POST")
    with opener.open(req, timeout=12) as response:
        g.check(response.status == 200 and response.geturl() == url)
        raw = response.read(3_000_001)
        g.check(len(raw) <= 3_000_000)
        return raw, response.headers.get("X-Signature", "")


def google(url, data, headers):
    g.check(url in (g.TOKEN_URL, QUERY))
    if url == QUERY:
        payload = json.loads(data)
        g.check(payload["dataState"] == "final" and 1 <= payload["rowLimit"] <= g.LIMIT)
    else:
        g.check(urllib.parse.parse_qs(data.decode())["scope"] == [g.READONLY_SCOPE])
    raw, _ = request(url, data, headers)
    obj = json.loads(raw)
    g.check(isinstance(obj, dict) and "error" not in obj)
    return obj


def binding(env, today):
    b = g.identity(env["CYCLE_ID"], env)
    g.check(env["GITHUB_EVENT_NAME"] == "workflow_dispatch" and
            env["GITHUB_REF"] == "refs/heads/main" and b["attempt"] == "1" and
            env["GITHUB_WORKFLOW_REF"] == f"{g.REPO}/{WORKFLOW}@refs/heads/main" and
            g.cycle_date(b["cycle"]) == today and len(b["run"]) <= 16)
    return dict(b, ref=env["GITHUB_REF"], workflow=WORKFLOW)


def packed(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


class Store:
    def __init__(self, secret, post):
        g.check(HEX.fullmatch(secret))
        self.secret = secret.encode()
        self.post = post

    def call(self, path, b, **fields):
        raw = packed(dict(binding=b, **fields))
        stamp = str(time.time_ns() // 1_000_000)
        def mac(data):
            return hmac.digest(self.secret, data, "sha256").hex()
        sig = mac(f"request\n{path}\n{stamp}\n".encode() + raw)
        output, proof = self.post(path, raw, {"Content-Type":"application/json",
                                              "X-Signature":sig, "X-Time":stamp})
        g.check(hmac.compare_digest(mac(f"response\n{sig}\n".encode() + output), proof))
        receipt = json.loads(output)
        g.check(receipt["binding"] == b and receipt["status"] ==
                {"/claim":"held", "/put":"ready", "/take":"consumed"}[path])
        return receipt


def produce(store, b, cert, fingerprint, credentials, transport):
    g.openssl("x509", "-in", str(cert), "-noout", "-checkend", "21600")
    # checkend emits text, so hash only a separate canonical DER export.
    der = g.openssl("x509", "-in", str(cert), "-outform", "DER")
    g.check(hashlib.sha256(der).hexdigest() == fingerprint)
    store.call("/claim", b)
    report = g.collect(b["cycle"], credentials, transport)
    envelope = packed(dict(binding=b, schema=1, report=report))
    g.check(len(envelope) < 1_990_000)
    encrypted = g.openssl("cms", "-encrypt", "-binary", "-aes-256-gcm", "-outform", "DER",
                          str(cert), data=envelope)
    digest = hashlib.sha256(encrypted).hexdigest()
    receipt = store.call("/put", b, ciphertext=base64.b64encode(encrypted).decode())
    g.check(receipt["digest"] == digest)
    return digest


def consume(store, b, key, digest):
    g.check(HEX.fullmatch(digest))
    receipt = store.call("/take", b, digest=digest)
    encrypted = base64.b64decode(receipt["ciphertext"], validate=True)
    g.check(receipt["digest"] == digest == hashlib.sha256(encrypted).hexdigest())
    raw = g.openssl("cms", "-decrypt", "-binary", "-inform", "DER", "-inkey", str(key),
                    data=encrypted)
    obj = json.loads(raw)
    g.check(obj["binding"] == b and obj["schema"] == 1)
    return obj["report"]


def hosted(secret):
    g.check(HOSTED and re.fullmatch(r"https://[a-z0-9.-]+", ORIGIN))
    return Store(secret, lambda path, raw, headers: request(ORIGIN + path, raw, headers))


def read_verified_run(receipt, run, key, reader_secret):
    """Private Dot-side API. Supply exact successful run metadata from GitHub."""
    g.check(not os.getenv("GITHUB_ACTIONS"))
    b = receipt["binding"]
    g.check(receipt["status"] == "ready" and run["repository"]["full_name"] == g.REPO and
            run["head_branch"] == "main" and run["event"] == "workflow_dispatch" and
            run["path"] == WORKFLOW and run["status"] == "completed" and
            run["conclusion"] == "success" and run["run_attempt"] == 1)
    expected = binding(dict(GITHUB_REPOSITORY=g.REPO, GITHUB_SHA=run["head_sha"],
                            GITHUB_RUN_ID=str(run["id"]), GITHUB_RUN_ATTEMPT="1",
                            GITHUB_EVENT_NAME=run["event"], GITHUB_REF="refs/heads/main",
                            GITHUB_WORKFLOW_REF=f"{g.REPO}/{WORKFLOW}@refs/heads/main",
                            CYCLE_ID=b["cycle"]), g.cycle_date(b["cycle"]))
    g.check(expected == b and key.is_file() and not key.is_symlink() and
            key.stat().st_mode & 0o077 == 0)
    return consume(hosted(reader_secret), expected, key, receipt["ciphertext_sha256"])


def main():
    signal.alarm(150)
    g.check(HOSTED)
    env = os.environ
    b = binding(env, dt.datetime.now(g.PARIS).date())
    g.check(subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() == b["commit"])
    with tempfile.TemporaryDirectory() as tmp:
        cert = Path(tmp) / "recipient.pem"
        cert.write_text(env["COOK_PUBLIC_CERT"])
        digest = produce(hosted(env["COOK_STORE_WRITER"]), b, cert, CERT_SHA256, env, google)
    print(json.dumps(dict(binding=b, ciphertext_sha256=digest, status="ready")))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Private collection blocked") from None
