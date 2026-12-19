"""Repository-scoped GitHub Contents CAS; no requests unless a caller invokes it."""
import base64
import json
import re
import urllib.error
import urllib.request
from urllib.parse import urlencode

REPOSITORY = "antibes-apart/vintage"
BRANCH = "seo-opportunity-state"
URL = f"https://api.github.com/repos/{REPOSITORY}/contents/cook-opportunity-state.json"
IDENTIFIER = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,62}", re.ASCII)
SHA = re.compile(r"[0-9a-f]{40}", re.ASCII)
ALLOWED = {None:{"READY"}, "READY":{"PROCESSING"}, "PROCESSING":{"COMPLETED","FAILED"},
           "FAILED":{"READY"}, "COMPLETED":set()}
MAX_BYTES = 100_000

class Conflict(Exception):
    pass

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def identifier(value):
    if not isinstance(value,str) or not IDENTIFIER.fullmatch(value):
        raise ValueError("Invalid control identifier")
    return value

def clean(state):
    if not isinstance(state,dict) or set(state) != {"schema","project","runs"}:
        raise ValueError("Unrecognized state shape")
    if type(state["schema"]) is not int or state["schema"] != 1 or state["project"] != "cook-and-collect":
        raise ValueError("Wrong project or version")
    if not isinstance(state["runs"],dict):
        raise ValueError("Invalid runs")
    safe = {"schema":1,"project":"cook-and-collect","runs":{}}
    for ref, row in state["runs"].items():
        identifier(ref)
        if not isinstance(row,dict) or set(row) != {"status","operation_id","attempt"}:
            raise ValueError("Unrecognized run shape")
        if row["status"] is None or row["status"] not in ALLOWED:
            raise ValueError("Invalid run state")
        identifier(row["operation_id"])
        if type(row["attempt"]) is not int or row["attempt"] < 1:
            raise ValueError("Invalid attempt")
        safe["runs"][ref] = dict(row)
    if len(json.dumps(safe,sort_keys=True).encode()) > MAX_BYTES // 2:
        raise ValueError("State exceeds safe maximum; archive completed rows explicitly")
    return safe

def http_transport(token):
    if not token or "\r" in token or "\n" in token:
        raise ValueError("Invalid GitHub credential")
    opener = urllib.request.build_opener(NoRedirect())
    def send(method, url, payload=None):
        data = None if payload is None else json.dumps(payload).encode()
        headers = {"Authorization":"Bearer "+token,
                   "Accept":"application/vnd.github+json","Content-Type":"application/json"}
        req = urllib.request.Request(url,method=method,headers=headers,data=data)
        try:
            with opener.open(req,timeout=20) as res:
                raw = res.read(MAX_BYTES+1)
        except urllib.error.HTTPError as error:
            if method == "PUT" and error.code == 409:
                raise Conflict("Repository state moved") from None
            raise RuntimeError(f"GitHub state request failed: HTTP {error.code}") from None
        if len(raw) > MAX_BYTES:
            raise ValueError("GitHub state response too large")
        return json.loads(raw)
    return send

class Store:
    def __init__(self, send):
        self.send = send

    def snapshot(self):
        raw = self.send("GET",URL+"?"+urlencode({"ref":BRANCH}))
        if not SHA.fullmatch(raw.get("sha","")) or raw.get("encoding") != "base64":
            raise ValueError("Unexpected GitHub Contents response")
        payload = base64.b64decode("".join(raw["content"].split()),validate=True)
        return raw["sha"],clean(json.loads(payload))

    def put(self, sha, state):
        content = base64.b64encode((json.dumps(clean(state),sort_keys=True)+"\n").encode()).decode()
        self.send("PUT",URL,{"branch":BRANCH,"message":"Update SEO opportunity control state",
                             "sha":sha,"content":content})

    def transition(self, run_id, old_status, new_status, operation_id, attempts=4):
        identifier(run_id)
        identifier(operation_id)
        if new_status not in ALLOWED.get(old_status,set()):
            raise ValueError("Blocked state transition")
        for _ in range(attempts):
            sha, state = self.snapshot()
            current = state["runs"].get(run_id)
            if current and current["operation_id"] == operation_id:
                if current["status"] != new_status:
                    raise ValueError("Operation replay changed meaning")
                return "IDEMPOTENT"
            if (current and current["status"]) != old_status:
                return "STATE_MOVED"
            attempt = (current["attempt"] if current else 0) + (new_status == "READY")
            state["runs"][run_id] = {"status":new_status,"operation_id":operation_id,"attempt":attempt}
            try:
                self.put(sha,state)
                return "APPLIED"
            except Conflict:
                continue
        raise Conflict("GitHub CAS retry bound reached")
