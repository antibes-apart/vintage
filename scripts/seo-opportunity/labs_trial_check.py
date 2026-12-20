"""Disabled manual historical check. No generic URL, query or output interface."""
import base64
import http.client
import json
import os
from pathlib import Path
import re
import signal
import sys
from datetime import datetime, timedelta

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from labs_reconciliation import FORMAT, LABS, PATH, UTC, micros, parse_tasks, require, task_rows, timestamp

ENABLED = False
REPO = "antibes-apart/vintage"
WORKFLOW = f"{REPO}/.github/workflows/cook-labs-trial-check.yml@refs/heads/main"
# Floors of request-step start and safe-summary timestamps, inclusive, in UTC.
WINDOWS = (("12:02:06", "12:02:07"), ("12:34:19", "12:34:20"))
ID = re.compile(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}")
MAX_BYTES = 256_000
HOLD = ("HOLD", 0)


def instant(clock):
    return timestamp("2026-12-20 " + clock + " +00:00")


def queries():
    # One-second padding on each side for filtering only. Matches remain unpadded.
    return [dict(datetime_from=(instant(start)-timedelta(seconds=1)).strftime(FORMAT),
                 datetime_to=(instant(end)+timedelta(seconds=2)).strftime(FORMAT),
                 limit=2, sort="asc", include_metadata=True) for start,end in WINDOWS]


def post(login, password):
    require(ENABLED)
    auth = base64.b64encode((login + ":" + password).encode("utf8")).decode("ascii")
    conn = http.client.HTTPSConnection("api.dataforseo.com", timeout=10)
    try:
        conn.request("POST", "/v3/dataforseo_labs/id_list", json.dumps(queries()).encode(),
                     {"Content-Type":"application/json", "Authorization":"Basic " + auth,
                      "Connection":"close", "Accept-Encoding":"identity"})
        response = conn.getresponse()
        require(response.status == 200 and response.getheader("Content-Encoding","identity") == "identity")
        require(response.getheader("Content-Type","").split(";")[0].strip() == "application/json")
        length = response.getheader("Content-Length")
        framing = response.getheader("Transfer-Encoding")
        require((framing == "chunked" and length is None) or
                (framing is None and length is not None and length.isdecimal()
                 and 0 < int(length) <= MAX_BYTES))
        raw = response.read(MAX_BYTES + 1)
        require(len(raw) <= MAX_BYTES and (length is None or len(raw) == int(length)))
        return raw
    finally:
        conn.close()


def compare(raw, expected):
    tasks = parse_tasks(raw, 2)
    seen = set()
    for index, (task, query, window) in enumerate(zip(tasks, queries(), WINDOWS, strict=True)):
        rows = task_rows(task, dict(query, api=LABS, function="id_list"))
        require(len(rows) == 1)
        row = rows[0]
        require(set(row) == {"id","url","datetime_posted","datetime_done","status","cost","metadata"})
        ident = row["id"]
        require(ID.fullmatch(ident) and ident not in seen)
        seen.add(ident)
        require(not expected or ident == expected[index])
        require(row["url"] == PATH and row["status"] == "20000" and micros(row["cost"]) == 14400)
        meta = row["metadata"]
        require(meta["api"] == LABS and meta["function"] == "keyword_ideas" and meta["se_type"] == "google")
        require(instant(window[0]) <= timestamp(row["datetime_posted"]) <=
                timestamp(row["datetime_done"]) <= instant(window[1]))
    return ("ID_MATCH" if expected else "CORROBORATED", 2)


def check(env):
    # Validate trusted execution context before looking up any credential.
    try:
        require(ENABLED and env["GITHUB_EVENT_NAME"] == "workflow_dispatch" and
                env["GITHUB_REPOSITORY"] == REPO and env["GITHUB_REF"] == "refs/heads/main" and
                env["GITHUB_RUN_ATTEMPT"] == "1" and env["GITHUB_WORKFLOW_REF"] == WORKFLOW and
                env["ACK"] == "CHECK_TWO_TRIALS" and re.fullmatch("[a-f0-9]{40}", env["GITHUB_SHA"])
                and env["APPROVED_SHA"] == env["GITHUB_SHA"])
        require(instant("12:34:20") < datetime.now(UTC) < instant("12:02:06")+timedelta(days=28))
        ids = (env.get("TRIAL_A",""), env.get("TRIAL_B",""))
        if any(ids):
            require(all(ID.fullmatch(i) for i in ids) and ids[0] != ids[1])
        login, password = env["DATAFORSEO_LOGIN"], env["DATAFORSEO_PASSWORD"]
        require(login and password and ":" not in login)
        return compare(post(login, password), ids if any(ids) else ())
    except Exception:
        return HOLD


def main():
    code, count = check(os.environ)
    if (code,count) not in {("ID_MATCH",2), ("CORROBORATED",2)}:
        code,count = HOLD
    print(json.dumps(dict(outcome=code, matched=count)))
    return int(code == "HOLD")


if __name__ == "__main__":
    def expired(*_):
        raise TimeoutError
    signal.signal(signal.SIGALRM, expired)
    signal.alarm(25)
    raise SystemExit(main())
