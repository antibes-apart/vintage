"""Loopback-only process harness. Never import real runner credentials."""
import datetime as dt
import hashlib
import json
from pathlib import Path
import sys
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import private_gsc as p


def main():
    role, port, folder, scenario, clock = sys.argv[1:]
    p.time.time_ns = lambda: int(clock) * 1_000_000
    assert port.isdecimal()
    b = p.binding(dict(GITHUB_REPOSITORY=p.g.REPO, GITHUB_SHA="a"*40, GITHUB_RUN_ID="1234",
                       GITHUB_RUN_ATTEMPT="1", GITHUB_EVENT_NAME="workflow_dispatch",
                       GITHUB_REF="refs/heads/main", CYCLE_ID="cook-gsc-2099-12-21",
                       GITHUB_WORKFLOW_REF=f"{p.g.REPO}/{p.WORKFLOW}@refs/heads/main"),
                  dt.date(2099,12,21))
    if scenario == "wrong-run":
        b["run"] = "1244"
    if scenario == "wrong-commit":
        b["commit"] = "b"*40
    if scenario == "wrong-project":
        b["project"] = "apart"

    def post(path, raw, headers):
        assert b"synthetic-private-term" not in raw and b"example.invalid" not in raw
        req = urllib.request.Request("http://127.0.0.1:" + port + path, raw, headers)
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}), p.NoRedirect())
        with client.open(req, timeout=5) as response:
            data = response.read()
            if (scenario, path) in (("lost", "/take"), ("lost-ack", "/ack")):
                raise TimeoutError
            return data, response.headers["X-Signature"]

    folder = Path(folder)
    if role == "write":
        cert = folder / "public.pem"
        fingerprint = hashlib.sha256(p.g.openssl("x509","-in",str(cert),"-outform","DER")).hexdigest()
        credentials = {"GSC_OAUTH_" + k:"fixture" for k in ("CLIENT_ID","CLIENT_SECRET","REFRESH_TOKEN")}
        def fake(*args):
            response = p.g.synthetic(*args)
            response["untrusted_echo"] = "do-not-retain"
            return response
        digest = p.produce(p.Store("1"*64, post), b, cert, fingerprint, credentials, fake)
        print(digest)
    else:
        secret = ("1" if scenario == "writer" else "2") * 64
        digest = "0"*64 if scenario == "wrong-digest" else (folder / "receipt").read_text()
        if scenario == "recover-ack":
            saved = (folder / (digest+".p7m")).read_bytes()
            assert hashlib.sha256(saved).hexdigest() == digest
            ack = p.Store(secret, post).call("/ack", b, digest=digest, delivery="3"*64)
            assert ack["digest"] == digest and ack["delivery"] == "3"*64
            print("acknowledged")
            return
        from unittest.mock import patch
        run = dict(repository={"full_name":p.g.REPO}, head_branch="main", event="workflow_dispatch",
                   path=p.WORKFLOW, status="completed", conclusion="success", run_attempt=1,
                   head_sha="a"*40, id=1234)
        receipt = dict(binding=b, status="ready", ciphertext_sha256=digest)
        with patch.object(p, "hosted", return_value=p.Store(secret, post)):
            job = dict(id=5678, name="collect", run_id=1234, status="completed", conclusion="success",
                       steps=[dict(name="Collect and seal for private retrieval",
                                   status="completed", conclusion="success")])
            report = p.read_verified_run(receipt, run, folder / "key.pem", secret,
                expected_cycle="cook-gsc-2099-12-21", approved_sha="a"*40, expected_run=1234,
                collector_id=5678, jobs=[job], delivery=("4" if scenario == "other" else "3")*64,
                folder=folder / "missing" if scenario == "disk-error" else folder)
        assert hashlib.sha256((folder / (digest+".p7m")).read_bytes()).hexdigest() == digest
        assert len(report["periods"]) == 4 and "do-not-retain" not in json.dumps(report)
        assert report["periods"]["current"]["rows"][0]["keys"][0] == "synthetic-private-term"
        print("verified")


try:
    main()
except Exception:
    raise SystemExit("blocked") from None
