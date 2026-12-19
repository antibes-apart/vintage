"""Bounded manual provider connectivity checks. Never print raw provider data or errors."""
import argparse
import base64
import datetime as dt
import json
import os
import urllib.parse
import urllib.request

from providers import gsc_request, suggestion_request

MAX_BYTES = 2_000_000
READONLY_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
SANDBOX_PATH = "https://sandbox.dataforseo.com/v3/dataforseo_labs/google/keyword_suggestions/live"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REPO = "antibes-apart/vintage"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def request(url, data, headers):
    client = urllib.request.build_opener(NoRedirect())
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with client.open(req, timeout=20) as resp:
        body = resp.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise ValueError("Provider response exceeded size limit")
    return json.loads(body)

def sandbox(env, transport=request):
    _, payload = suggestion_request("plat vintage", "France", "French")
    creds = env["DATAFORSEO_LOGIN"] + ":" + env["DATAFORSEO_PASSWORD"]
    auth = "Basic " + base64.b64encode(creds.encode()).decode()
    response = transport(SANDBOX_PATH, json.dumps(payload).encode(),
                         {"Authorization":auth,"Content-Type":"application/json"})
    tasks = response.get("tasks", [])
    if response.get("status_code") != 20000 or response.get("cost") != 0 or len(tasks) != 1:
        raise ValueError("Sandbox status, task count or cost not as expected")
    task = tasks[0]
    if task.get("status_code") != 20000 or task.get("cost") != 0:
        raise ValueError("Sandbox task status or cost not as expected")
    results = task.get("result")
    if not isinstance(results, list):
        raise ValueError("Sandbox result schema mismatch")
    return {"provider":"dataforseo_sandbox", "status":"PASS", "tasks":1,
            "result_sets":len(results), "cost_usd":0, "data":"dummy"}

def gsc(env, today, transport=request):
    form = urllib.parse.urlencode({"grant_type":"refresh_token",
                                  "client_id":env["GSC_OAUTH_CLIENT_ID"],
                                  "client_secret":env["GSC_OAUTH_CLIENT_SECRET"],
                                  "refresh_token":env["GSC_OAUTH_REFRESH_TOKEN"],
                                  "scope":READONLY_SCOPE})
    token = transport(TOKEN_URL, form.encode(), {"Content-Type":"application/x-www-form-urlencoded"})
    if token.get("scope","").split() != [READONLY_SCOPE] or token.get("token_type","").lower() != "bearer":
        raise ValueError("Token did not explicitly confirm exact read-only Search Console scope")
    bearer = token.get("access_token")
    if not isinstance(bearer,str) or not bearer or "\r" in bearer or "\n" in bearer:
        raise ValueError("Missing or unusable access token")
    target = today - dt.timedelta(days=7)
    url, payload = gsc_request(target.isoformat(), target.isoformat())
    payload.update(dimensions=[], rowLimit=1)
    result = transport(url,json.dumps(payload).encode(),
                       {"Authorization":"Bearer "+bearer,"Content-Type":"application/json"})
    rows = result.get("rows",[])
    if not isinstance(rows,list) or len(rows) > 1:
        raise ValueError("Unexpected Search Console result schema")
    return {"provider":"search_console", "status":"PASS","scope":"read_only",
            "rows_returned":len(rows),"window_date":target.isoformat()}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("provider", choices=("dataforseo-sandbox", "gsc-readonly"))
    args = parser.parse_args()
    # Gate manual-only privileged execution even outside the workflow job condition.
    if (os.getenv("GITHUB_REPOSITORY") != REPO or os.getenv("GITHUB_REF") != "refs/heads/main"
            or os.getenv("GITHUB_EVENT_NAME") != "workflow_dispatch"
            or os.getenv("SEO_OPPORTUNITY_TEST_ACK") != "ZERO_SPEND_SMOKE"):
        parser.exit(2, "Protected explicit default-branch dispatch required.\n")
    try:
        result = (sandbox(os.environ) if args.provider == "dataforseo-sandbox"
                  else gsc(os.environ, dt.datetime.now(dt.timezone.utc).date()))
    except Exception:
        parser.exit(1, "Connectivity check failed; provider payload and credentials withheld.\n")
    print(json.dumps(result,sort_keys=True))

if __name__ == "__main__":
    main()
