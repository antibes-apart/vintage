"""Public synthetic receipts only. No private storage adapter or live data input."""
import argparse
import contextlib
import hashlib
import os
from pathlib import Path
import sqlite3
import subprocess
import tempfile

import gsc_research as g
import priority
from handoff_rehearsal import MAX_ARTIFACT, packed
from observe_handoff import HEX64, exact_id

WORKFLOW = ".github/workflows/cook-gsc-research.yml"


def context(env):
    mode = env["RESEARCH_MODE"]
    event = env["GITHUB_EVENT_NAME"]
    cycle = env["CYCLE_ID"]
    if event == "workflow_dispatch":
        g.check(env["GITHUB_REF"] == "refs/heads/main" and
                env["GITHUB_WORKFLOW_REF"] == f"{g.REPO}/{WORKFLOW}@refs/heads/main" and
                env["GITHUB_RUN_ATTEMPT"] == "1" and mode in ("roundtrip", "dot-fixture"))
    else:
        g.check(event == "pull_request" and mode == "ci-fixture" and
                cycle == "cook-gsc-2026-12-21")
    exact_id(env["GITHUB_RUN_ID"])
    return dict(g.identity(cycle, env), mode=mode, event=event, workflow=WORKFLOW)


def summary(binding, report):
    # Rebuild from approved scalar fields. Never copy dimensions, rows or text.
    expected = g.cycle_date(binding["cycle"]) - 4*g.DAY
    g.check(report["final_through"] == expected.isoformat())
    windows = g.windows(expected)
    for name, (start, end) in windows.items():
        period = report["periods"][name]
        g.check((period["start"], period["end"]) == (start, end) and len(period["rows"]) == 1)
    result = dict(binding=binding, schema=1, source="synthetic_fixture",
                  final_through=expected.isoformat(), windows=windows,
                  rows_per_period=1, paid_requests=0, publish_enabled=False)
    if binding["mode"] == "ci-fixture":
        result.update(schema=2, priority_sha256=priority.inputs_digest())
    return packed(result)


def produce(db, binding, target):
    with tempfile.TemporaryDirectory() as tmp:
        report = g.rehearse(db, binding, Path(tmp))
    data = summary(binding, report)
    digest = hashlib.sha256(data).hexdigest()
    if binding["mode"] != "roundtrip":
        with target.open("xb") as output:
            output.write(data)
    return digest


def consume(db, binding, target, digest, artifact_id):
    exact_id(artifact_id)
    g.check(binding["mode"] in ("dot-fixture", "ci-fixture") and HEX64.fullmatch(digest))
    g.check(target.is_file() and not target.is_symlink() and target.name == "synthetic.json")
    with target.open("rb") as stream:
        data = stream.read(MAX_ARTIFACT + 1)
    g.check(len(data) <= MAX_ARTIFACT and hashlib.sha256(data).hexdigest() == digest)
    # Independently reproduce the exact bounded synthetic payload. Even a rehashed
    # document with extra fields, a different run or another attempt is rejected.
    fake = {"GSC_OAUTH_" + k: "fixture" for k in ("CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN")}
    g.check(data == summary(binding, g.collect(binding["cycle"], fake, g.synthetic)))
    g.claim(db, binding)
    receipt = dict(binding=binding, artifact_id=artifact_id, sha256=digest,
                   source="synthetic_fixture", status="VERIFIED", periods=4, paid_requests=0)
    if binding["mode"] == "ci-fixture":
        # Trusted binding comes from the runner, never from the downloaded document.
        g.check(binding["event"] == "pull_request" and binding["cycle"] == "cook-gsc-2026-12-21")
        backlog = priority.checked_backlog(binding["cycle"])
        receipt["priority"] = dict(actions=[r["action"] for r in backlog["backlog"]],
                                   sha256=hashlib.sha256(packed(backlog)).hexdigest(),
                                   dispatch_enabled=False, publish_enabled=False)
    return receipt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("produce", "consume"))
    args = parser.parse_args()
    binding = context(os.environ)
    g.check(subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip() == binding["commit"])
    folder = Path(os.environ["RUNNER_TEMP"])
    target = folder / "synthetic.json"
    with contextlib.closing(sqlite3.connect(folder / (args.action + ".sqlite"))) as db:
        if args.action == "produce":
            digest = produce(db, binding, target)
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf8") as output:
                print("digest=" + digest, file=output)
                print("cycle=" + binding["cycle"], file=output)
            receipt = dict(binding=binding, source="synthetic_fixture",
                           status="ROUNDTRIP", sha256=digest)
        else:
            receipt = consume(db, binding, target, os.environ["EXPECTED_DIGEST"],
                              os.environ["ARTIFACT_ID"])
        print(packed(receipt).decode())


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Fixture handoff blocked") from None
