"""Credential-free hosted rehearsal. Real GSC requires a separately reviewed caller."""
import argparse
import contextlib
import datetime as dt
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import tempfile
from zoneinfo import ZoneInfo

from providers import gsc_request, PROPERTY
from smoke import READONLY_SCOPE, TOKEN_URL, REPO
from urllib.parse import urlencode

DAY = dt.timedelta(days=1)
PT = ZoneInfo("America/Los_Angeles")
PARIS = ZoneInfo("Europe/Paris")
DIMENSIONS = ["query", "page", "country", "device"]
LIMIT = 1000


def check(condition):
    if not condition:
        raise ValueError("Research validation failed")


def cycle_date(cycle):
    day = dt.date.fromisoformat(cycle.removeprefix("cook-gsc-"))
    check(cycle == "cook-gsc-" + day.isoformat() and day.weekday() in (0, 3))
    return day


def identity(cycle, env):
    cycle_date(cycle)
    check(env["GITHUB_REPOSITORY"] == REPO)
    run, attempt, sha = (env["GITHUB_" + k] for k in ("RUN_ID", "RUN_ATTEMPT", "SHA"))
    check(all(re.fullmatch(r"[1-9][0-9]{0,19}", n) for n in (run, attempt)))
    check(re.fullmatch("[a-f0-9]{40}", sha))
    return dict(project="cook-and-collect", repository=REPO, property=PROPERTY,
                cycle=cycle, run=run, attempt=attempt, commit=sha)


def windows(end):
    return {name: ((end - (offset + length - 1)*DAY).isoformat(),
                   (end - offset*DAY).isoformat())
            for name, length, offset in (("week", 7, 0), ("current", 28, 0),
                                         ("previous", 28, 28), ("quarter", 90, 0))}


def collect(cycle, credentials, transport):
    # No default network transport. The CLI supplies only the synthetic implementation.
    day = cycle_date(cycle)
    anchor = dt.datetime.combine(day, dt.time(2, 15), PARIS).astimezone(PT).date()
    return collect_for_anchor(anchor, credentials, transport)


def clean_rows(rows, width):
    clean = []
    seen = set()
    for row in rows:
        keys = row["keys"]
        check(isinstance(keys, list) and len(keys) == width and
              all(isinstance(v, str) and 0 < len(v) <= 4096 for v in keys))
        check(tuple(keys) not in seen)
        seen.add(tuple(keys))
        metrics = {k: row[k] for k in ("impressions", "clicks", "ctr", "position")}
        check(all(type(v) in (int, float) and math.isfinite(v) and v >= 0
                  for v in metrics.values()) and metrics["clicks"] <= metrics["impressions"]
              and metrics["ctr"] <= 1)
        clean.append(dict(keys=keys, **metrics))
    return clean


def collect_for_anchor(anchor, credentials, transport):
    form = urlencode(dict(grant_type="refresh_token", scope=READONLY_SCOPE,
                          client_id=credentials["GSC_OAUTH_CLIENT_ID"],
                          client_secret=credentials["GSC_OAUTH_CLIENT_SECRET"],
                          refresh_token=credentials["GSC_OAUTH_REFRESH_TOKEN"]))
    token = transport(TOKEN_URL, form.encode(), {"Content-Type": "application/x-www-form-urlencoded"})
    bearer = token.get("access_token")
    check(token.get("scope", "").split() == [READONLY_SCOPE] and
          token.get("token_type", "").lower() == "bearer" and
          isinstance(bearer, str) and re.fullmatch(r"[!-~]+", bearer))

    def query(start, end, dimensions, limit):
        url, payload = gsc_request(start, end)
        payload.update(dimensions=dimensions, rowLimit=limit, startRow=0)
        response = transport(url, json.dumps(payload).encode(),
                             {"Authorization": "Bearer " + bearer, "Content-Type": "application/json"})
        check(isinstance(response, dict) and "error" not in response)
        rows = response.get("rows", [])
        check(isinstance(rows, list) and len(rows) <= limit)
        return rows

    dates = query((anchor - 7*DAY).isoformat(), (anchor - DAY).isoformat(), ["date"], 7)
    check(dates and all(len(r["keys"]) == 1 for r in dates))
    available = [dt.date.fromisoformat(r["keys"][0]) for r in dates]
    check(all(anchor - 7*DAY <= d < anchor for d in available))
    end = max(available)
    periods = {}
    for name, (start, stop) in windows(end).items():
        rows = query(start, stop, DIMENSIONS, LIMIT)
        clean = clean_rows(rows, 4)
        periods[name] = dict(start=start, end=stop, at_limit=len(rows) == LIMIT, rows=clean)
    # Page totals are separately aggregated, not sums of query rows.
    # A missing optional window must not prevent use of the primary 4D report.
    page_periods = {}
    for name in ("current", "previous"):
        start, stop = windows(end)[name]
        try:
            rows = query(start, stop, ["page"], LIMIT)
            clean = clean_rows(rows, 1)
            page_periods[name] = dict(start=start, end=stop, status="available",
                                      at_limit=len(rows) == LIMIT, rows=clean)
        except (OSError, ValueError, KeyError, TypeError, AttributeError, OverflowError):
            page_periods[name] = dict(start=start, end=stop, status="unavailable",
                                      at_limit=None, rows=[])
    page_report = dict(schema="cook-gsc-page-periods/1", dimensions=["page"],
                       final_through=end.isoformat(), row_limit=LIMIT, page_periods=page_periods)
    return dict(final_through=end.isoformat(), dimensions=DIMENSIONS, periods=periods,
                page_report=page_report)


def synthetic(url, data, headers):
    if url == TOKEN_URL:
        return dict(scope=READONLY_SCOPE, token_type="Bearer", access_token="fixture-only")
    payload = json.loads(data)
    if payload["dimensions"] == ["date"]:
        date = dt.date.fromisoformat(payload["endDate"]) - 2*DAY
        return {"rows": [{"keys": [date.isoformat()]}]}
    if payload["dimensions"] == ["page"]:
        return {"rows": [dict(keys=["https://example.invalid/private"], impressions=120,
                              clicks=3, ctr=.025, position=11)]}
    return {"rows": [dict(keys=["synthetic-private-term", "https://example.invalid/private",
                                "fra", "MOBILE"], impressions=100, clicks=2, ctr=.02, position=12)]}


def openssl(*args, data=None):
    return subprocess.run(["openssl", *args], input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL, timeout=30, check=True).stdout


def claim(db, binding):
    with db:
        db.execute("""CREATE TABLE IF NOT EXISTS reports(
            cycle TEXT PRIMARY KEY, identity TEXT UNIQUE, digest TEXT, consumed INTEGER DEFAULT 0)""")
        db.execute("INSERT INTO reports(cycle,identity) VALUES(?,?)",
                   (binding["cycle"], json.dumps(binding, sort_keys=True)))


def retrieve(db, expected, encrypted, key):
    # The receipt store is trusted independently of the ciphertext.
    identity_json = json.dumps(expected, sort_keys=True)
    digest = hashlib.sha256(encrypted).hexdigest()
    check(db.execute("SELECT 1 FROM reports WHERE identity=? AND digest=? AND consumed=0",
                     (identity_json, digest)).fetchone())
    plain = openssl("cms", "-decrypt", "-binary", "-inform", "DER", "-inkey", str(key),
                    data=encrypted)
    bundle = json.loads(plain)
    check(bundle["binding"] == expected and bundle["source"] == "synthetic_fixture")
    with db:
        check(db.execute("""UPDATE reports SET consumed=1 WHERE identity=? AND digest=?
                           AND consumed=0""", (identity_json, digest)).rowcount == 1)
    return bundle["report"]


def rehearse(db, binding, folder):
    claim(db, binding)
    key, cert = folder / "key.pem", folder / "recipient.pem"
    openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
            "-subj", "/CN=fixture", "-keyout", str(key), "-out", str(cert))
    fake = {"GSC_OAUTH_" + k: "fixture" for k in ("CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN")}
    report = collect(binding["cycle"], fake, synthetic)
    bundle = dict(binding=binding, source="synthetic_fixture", report=report)
    encrypted = openssl("cms", "-encrypt", "-binary", "-aes-256-gcm", "-outform", "DER",
                        str(cert), data=json.dumps(bundle).encode())
    path = folder / "report.p7m"
    path.write_bytes(encrypted)
    with db:
        db.execute("UPDATE reports SET digest=? WHERE cycle=?",
                   (hashlib.sha256(encrypted).hexdigest(), binding["cycle"]))
    return retrieve(db, binding, path.read_bytes(), key)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cycle", required=True)
    parser.add_argument("--state", required=True)
    args = parser.parse_args()
    binding = identity(args.cycle, os.environ)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    check(head == binding["commit"])
    with tempfile.TemporaryDirectory() as tmp, contextlib.closing(sqlite3.connect(args.state)) as db:
        recovered = rehearse(db, binding, Path(tmp))
        check(len(recovered["periods"]) == 4)
    print(json.dumps(dict(binding=binding, source="synthetic_fixture", retrieved=True)))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        raise SystemExit("Research rehearsal blocked") from None
