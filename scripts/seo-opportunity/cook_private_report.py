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
from zoneinfo import ZoneInfo

from gsc_research import collect_for_anchor
from providers import PROPERTY
from smoke import REPO, NoRedirect, request, sandbox

STORAGE = "antibes-apart/seo-ops-private"
ROOT = "https://api.github.com/repos/" + STORAGE
MAX_REPORT = 900_000
FILES = ("search-console.json", "dataforseo.json")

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

def identity(env, today):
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

def main(mode):
    now = dt.datetime.now(dt.timezone.utc)
    meta = identity(os.environ, now.astimezone(ZoneInfo("Europe/Paris")).date())
    dest = directory(meta)
    store = Storage(os.environ.get("SEO_OPS_STORAGE_TOKEN"))
    captured = now.isoformat()
    if mode == "gsc":
        report = {"identity": meta, "captured_at_utc": captured, "provider": "search-console",
                  "data_kind": "live-finalized", "property": PROPERTY,
                  "data": collect_for_anchor(now.astimezone(ZoneInfo("America/Los_Angeles")).date(),
                                              os.environ, request)}
        result = store.put(dest + "/" + FILES[0], report)
        output(date=meta["date_paris"], commit=result["storage_commit"])
    elif mode == "sandbox":
        status = sandbox(os.environ)
        report = {"identity": meta, "captured_at_utc": captured, "provider": "dataforseo",
                  "data_kind": "sandbox-dummy", "seed": "plat vintage", "country": "FR",
                  "language": "fr", "data": status}
        result = store.put(dest + "/" + FILES[1], report)
        output(commit=result["storage_commit"])
    elif mode == "manifest":
        entries = []
        for name, commit, provider, kind in zip(
                FILES, (os.environ["GSC_COMMIT"], os.environ["DATAFORSEO_COMMIT"]),
                ("search-console", "dataforseo"), ("live-finalized", "sandbox-dummy")):
            body = store.read(dest + "/" + name, commit)
            data = json.loads(body)
            valid(data.get("identity") == meta and data.get("provider") == provider
                  and data.get("data_kind") == kind, "report provenance")
            entries.append({**receipt(name, commit, body), "provider": provider, "data_kind": kind})
        store.put(dest + "/manifest.json", {"identity": meta, "captured_at_utc": captured,
                   "status": "complete", "reports": entries, "dataforseo_paid_requests": 0})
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
