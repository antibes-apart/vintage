"""Manual Cook-only report storage. Provider bodies never reach the Actions log."""
import base64
import datetime as dt
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from decimal import Decimal
from zoneinfo import ZoneInfo

from gsc_research import collect_for_anchor
from providers import PROPERTY
from smoke import REPO, NoRedirect, request

STORAGE = "antibes-apart/seo-ops-private"
ROOT = "https://api.github.com/repos/" + STORAGE
MAX_REPORT = 900_000
FILES = ("search-console.json", "dataforseo.json")
LIVE_ENDPOINT = "https://api.dataforseo.com/v3/dataforseo_labs/google/keywords_for_site/live"
TARGET = "cookandcollect.eu"
LIMIT = 20
CAP = 20_000
ESTIMATE = 12_000 + 120 * LIMIT  # official per-task + maximum returned rows
APPROVAL = "ONE_COMBINED_LIVE_MAX_002_USD"
LOCK = "budget/one-shots/cook-combined-live-20261220.json"

def valid(ok, stage):
    if not ok:
        raise ValueError(stage)

def receipt(name, commit, body):
    valid(re.fullmatch(r"[a-f0-9]{40}", commit), "invalid private commit")
    return {"file": name, "storage_commit": commit, "bytes": len(body),
            "sha256": hashlib.sha256(body).hexdigest()}

def encode(obj):
    body = (json.dumps(obj, ensure_ascii=False, sort_keys=True, allow_nan=False) + "\n").encode()
    valid(len(body) <= MAX_REPORT, "report too large")
    return body

class Storage:
    def __init__(self, token):
        valid(bool(token), "missing storage secret")
        self.requester = urllib.request.build_opener(NoRedirect())
        self.headers = {"Authorization": "Bearer " + token,
                        "Accept": "application/vnd.github+json",
                        "X-GitHub-Api-Version": "2022-11-28",
                        "Content-Type": "application/json"}
        meta = self.api("")
        valid(meta.get("full_name") == STORAGE and meta.get("private") is True
              and meta.get("visibility") == "private" and meta.get("default_branch") == "main"
              and meta.get("archived") is False, "verify private storage destination")

    def api(self, path, body=None, expected=200):
        req = urllib.request.Request(ROOT + path, headers=self.headers,
                                    data=None if body is None else json.dumps(body, allow_nan=False).encode(),
                                    method="GET" if body is None else "PUT")
        # A GitHub request body base64-expands the file; it has a separate bound.
        with self.requester.open(req, timeout=20) as res:
            valid(res.status == expected, "GitHub status")
            raw = res.read(2_000_001)
        valid(len(raw) <= 2_000_000, "GitHub response size")
        return json.loads(raw)

    def put(self, path, obj):
        # Create-only: no supplied old SHA and no retries after ambiguous failure.
        body = encode(obj)
        result = self.api("/contents/" + path,
                          {"message": "Store Cook SEO report",
                           "content": base64.b64encode(body).decode(), "branch": "main"}, 201)
        commit = result["commit"]["sha"]
        result_receipt = receipt(path.rsplit("/", 1)[-1], commit, body)
        valid(self.read(path, commit) == body, "GitHub stored bytes mismatch")
        return result_receipt

    def read(self, path, commit):
        valid(re.fullmatch(r"[a-f0-9]{40}", commit), "invalid private ref")
        saved = self.api("/contents/" + path + "?ref=" + commit)
        valid(saved.get("path") == path and saved.get("type") == "file"
              and saved.get("encoding") == "base64", "GitHub read-back metadata")
        body = base64.b64decode("".join(saved["content"].split()), validate=True)
        valid(len(body) == saved.get("size") and len(body) <= MAX_REPORT, "GitHub read-back size")
        return body

def identity(env, today, *, operator=None):
    if env.get("GITHUB_EVENT_NAME")=="issue_comment":
        from cook_operator_command import command
        verified=command(env,operator)
        valid(verified["date"]==today.isoformat() and env.get("REPORT_DATE",verified["date"])==verified["date"],
              "Cook operator date mismatch")
    else:
        valid(env["GITHUB_REPOSITORY"] == REPO and env["GITHUB_REF"] == "refs/heads/main"
              and env["GITHUB_ACTOR"] == "antibes-apart" and env["GITHUB_EVENT_NAME"] == "workflow_dispatch"
              and env["GITHUB_RUN_ATTEMPT"] == "1", "protected first manual dispatch required")
    run, sha = env["GITHUB_RUN_ID"], env["GITHUB_SHA"]
    valid(re.fullmatch(r"[1-9][0-9]{0,19}", run) and re.fullmatch(r"[a-f0-9]{40}", sha),
          "workflow identity")
    day = env.get("REPORT_DATE") or today.isoformat()
    valid(re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) and dt.date.fromisoformat(day) <= today,
          "report date")
    return {"schema_version": 1, "project": "cook-and-collect", "date_paris": day,
            "source_repo": REPO, "run_id": run, "attempt": 1, "workflow_commit": sha}

def directory(meta):
    day = meta["date_paris"]
    return f"reports/cook/{day[:4]}/{day[5:7]}/{day[8:10]}/run-{meta['run_id']}"

def output(**values):
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        for key, value in values.items():
            f.write(f"{key}={value}\n")

def money(value):
    valid(type(value) in (int, float), "invalid charge type")
    scaled = Decimal(str(value)) * 1_000_000
    valid(scaled.is_finite() and 0 <= scaled <= CAP and scaled == scaled.to_integral_value(),
          "invalid or above-cap charge")
    return int(scaled)

def volume(value):
    valid(value is None or (type(value) is int and value >= 0), "invalid volume")
    return value

def live_dataforseo(meta, store, env, now, transport=request):
    valid(env.get("REPORT_APPROVAL") == APPROVAL
          and now.astimezone(ZoneInfo("Europe/Paris")).date() == dt.date(2026, 12, 20)
          and meta["date_paris"] == "2026-12-20"
          and 0 < ESTIMATE <= CAP, "no active one-shot authorization")
    login, password = env.get("DATAFORSEO_LOGIN", ""), env.get("DATAFORSEO_PASSWORD", "")
    valid(login and password and ":" not in login and not any(c in login + password for c in "\r\n"),
          "missing provider credential")
    query = {"target": TARGET, "location_code": 2250, "language_code": "fr",
             "limit": LIMIT, "include_clickstream_data": False, "include_serp_info": False}
    auth = "Basic " + base64.b64encode(f"{login}:{password}".encode()).decode()
    # Reserve once across all dispatches. If either the reservation or POST is ambiguous,
    # leave the reservation in place and never retry the paid POST.
    store.put(LOCK, {"identity": meta, "reserved_at_utc": now.isoformat(),
                    "reserved_micro_usd": CAP, "estimated_max_micro_usd": ESTIMATE})
    raw = transport(LIVE_ENDPOINT, json.dumps([query]).encode(),
                    {"Authorization": auth, "Content-Type": "application/json"})
    tasks = raw.get("tasks")
    valid(raw.get("status_code") == 20000 and isinstance(tasks, list) and len(tasks) == 1,
          "invalid provider task envelope")
    task = tasks[0]
    charge = money(raw["cost"])
    valid(task["status_code"] == 20000 and money(task["cost"]) == charge and charge <= ESTIMATE,
          "provider charge or task mismatch")
    results = task["result"]
    valid(isinstance(results, list) and len(results) == 1, "invalid result envelope")
    result = results[0]
    items = result["items"]
    valid(result["target"] == TARGET and result["location_code"] == 2250 and result["language_code"] == "fr"
          and isinstance(items, list) and 0 < len(items) <= LIMIT
          and result["items_count"] == len(items), "invalid results")
    rows = []
    for item in items:
        keyword = item["keyword"]
        valid(isinstance(keyword, str) and 0 < len(keyword.strip()) <= 255, "invalid keyword")
        info = item.get("keyword_info") or {}
        series = info.get("monthly_searches") or []
        valid(isinstance(series, list) and len(series) <= 24, "invalid monthly series")
        months = []
        for point in series:
            year, month = point["year"], point["month"]
            valid(type(year) is int and 2000 <= year <= now.year and type(month) is int
                  and 1 <= month <= 12, "invalid month")
            months.append({"month": f"{year:04d}-{month:02d}", "search_volume": volume(point["search_volume"])})
        rows.append({"keyword": keyword, "estimated_monthly_search_volume": volume(info.get("search_volume")),
                     "monthly_searches": months})
    return {"endpoint": "keywords_for_site/live", "request": query, "country": "FR",
            "language": "fr", "currency": "USD", "cost_micro_usd": charge,
            "cap_micro_usd": CAP, "returned_row_count": len(rows), "rows": rows}

def store_gsc_reports(store, dest, meta, captured, collection):
    raw = {k: v for k, v in collection.items() if k != "page_report"}
    base = {"identity": meta, "captured_at_utc": captured, "provider": "search-console",
            "property": PROPERTY}
    report = {**base, "data_kind": "live-finalized", "data": raw}
    supplemental = collection.get("page_report")
    if supplemental is not None:
        try:
            valid(supplemental.get("final_through") == raw["final_through"], "page report date")
            saved = store.put(dest + "/search-console-pages.json",
                              {**base, "data_kind": "live-finalized-page-periods", "data": supplemental})
            report["page_report"] = {"status": "stored", **saved}
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            # No retry after an uncertain optional write. Never expose provider bodies or secrets.
            report["page_report"] = {"status": "unavailable"}
    return store.put(dest + "/" + FILES[0], report)


def main(mode):
    now = dt.datetime.now(dt.timezone.utc)
    meta = identity(os.environ, now.astimezone(ZoneInfo("Europe/Paris")).date(), operator="gsc" if mode=="gsc" else None)
    dest = directory(meta)
    store = Storage(os.environ.get("SEO_OPS_STORAGE_TOKEN"))
    captured = now.isoformat()
    if mode == "gsc":
        if os.environ.get("GITHUB_EVENT_NAME")=="issue_comment":
            # One fresh collection per cycle, never another after an uncertain dispatch.
            store.put("gsc-requests/cook/"+meta["date_paris"]+"/claim.json",{"identity":meta,"mode":"proposals"})
        collection = collect_for_anchor(now.astimezone(ZoneInfo("America/Los_Angeles")).date(),
                                        os.environ, request)
        result = store_gsc_reports(store, dest, meta, captured, collection)
        output(date=meta["date_paris"], commit=result["storage_commit"])
    elif mode == "live":
        saved_gsc = json.loads(store.read(dest + "/" + FILES[0], os.environ["GSC_COMMIT"]))
        valid(saved_gsc.get("identity") == meta and saved_gsc.get("provider") == "search-console"
              and saved_gsc.get("data_kind") == "live-finalized", "real GSC read-back required")
        data = live_dataforseo(meta, store, os.environ, now)
        report = {"identity": meta, "captured_at_utc": captured, "provider": "dataforseo",
                  "data_kind": "live-domain-keywords", "data": data}
        result = store.put(dest + "/" + FILES[1], report)
        store.put(LOCK.removesuffix(".json") + "-settled.json",
                  {"identity": meta, "cost_micro_usd": data["cost_micro_usd"],
                   "report": result})
        output(commit=result["storage_commit"])
    elif mode == "manifest":
        entries = []
        for name, commit, provider, kind in zip(
                FILES, (os.environ["GSC_COMMIT"], os.environ["DATAFORSEO_COMMIT"]),
                ("search-console", "dataforseo"), ("live-finalized", "live-domain-keywords")):
            body = store.read(dest + "/" + name, commit)
            data = json.loads(body)
            valid(data.get("identity") == meta and data.get("provider") == provider
                  and data.get("data_kind") == kind, "report provenance")
            entries.append({**receipt(name, commit, body), "provider": provider, "data_kind": kind})
        cost = data["data"]["cost_micro_usd"]
        valid(type(cost) is int and 0 <= cost <= ESTIMATE, "manifest cost mismatch")
        store.put(dest + "/manifest.json", {"identity": meta, "captured_at_utc": captured,
                   "status": "complete", "reports": entries, "dataforseo_paid_requests": 1,
                   "dataforseo_cost_micro_usd": cost})
    else:
        raise ValueError("unapproved mode")
    print("PASS: verified the private report storage for " + mode)

if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except urllib.error.HTTPError as error:
        sys.exit(f"Provider or storage returned HTTP {error.code}; no response body logged.")
    except Exception:
        sys.exit("Provider or private storage validation failed; no data or credentials logged.")
