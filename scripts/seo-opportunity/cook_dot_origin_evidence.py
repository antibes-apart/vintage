"""Private, protected-approval-bound editorial origin evidence. No CI origin GET."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from html.parser import HTMLParser
import re
import urllib.request

from cook_dynamic_discovery import landing
from cook_private_report import valid
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, github_json, private_json
from smoke import NoRedirect, REPO

DEPLOY_PATH=".github/workflows/deploy.yml"
MAX_AGE=timedelta(minutes=15)
MAX_BODY=1_000_000

def current_deployment(token, commit, run_id, *, api=github_json):
    """Check deployment metadata only; never use Pages/artifact as origin proof."""
    valid(SHA(commit) and RUN(run_id),"invalid Pages deployment pin")
    head=api(token,"/git/ref/heads/main")
    valid(head.get("ref")=="refs/heads/main" and head.get("object",{}).get("type")=="commit"
          and head["object"].get("sha")==commit,"current main Pages revision changed or unverified")
    latest=api(token,"/actions/workflows/deploy.yml/runs?branch=main&event=push&per_page=1")["workflow_runs"]
    valid(len(latest)==1,"latest main Pages push unknown")
    run=latest[0]
    attempt=run.get("run_attempt")
    valid(type(attempt) is int and RUN(str(attempt)),"invalid Pages deployment attempt")
    valid(str(run.get("id"))==run_id and run.get("head_sha")==commit
          and run.get("event")=="push" and run.get("head_branch")=="main"
          and run.get("path") in (DEPLOY_PATH,DEPLOY_PATH+"@main",DEPLOY_PATH+"@refs/heads/main")
          and run.get("repository",{}).get("full_name")==REPO
          and run.get("status")=="completed" and run.get("conclusion")=="success","current Pages deployment changed or unverified")
    jobs=api(token,"/actions/runs/"+run_id+f"/attempts/{attempt}/jobs?per_page=30")
    rows=jobs["jobs"]
    valid(jobs["total_count"]==len(rows)<=30,"incomplete Pages deployment jobs")
    statuses={}
    for job in rows:
        valid(job["name"] not in statuses,"ambiguous Pages deployment jobs")
        statuses[job["name"]]=job["conclusion"]
    valid(all(statuses.get(k)=="success" for k in ("tests / test","build","deploy")),"Pages deployment not verified")
    return attempt

def editorial_evidence(store, control, prepared, source, now, token, *, deployment=current_deployment):
    path="budget/site-evidence/"+prepared.cycle+".json"
    doc=private_json(store,path,control["site_evidence_commit"],control["site_evidence_sha256"])
    fields={"schema","verifier","purpose","source_identity","cycle","review_commit","review_sha256",
            "website_commit","deployment_run","verified_at_utc","checks","publication_authorized"}
    valid(set(doc)==fields and doc["schema"]=="cook-dot-origin-attestation/1"
          and doc["verifier"]=="dot_private_editorial_review" and doc["purpose"]=="keyword_research_only"
          and doc["source_identity"]==source and doc["cycle"]==prepared.cycle
          and doc["review_commit"]==prepared.review_commit and doc["review_sha256"]==prepared.review_sha256
          and doc["website_commit"]==control["website_commit"] and doc["deployment_run"]==control["deployment_run"]
          and doc["publication_authorized"] is False,"site evidence does not bind this exact protected review")
    checked=datetime.fromisoformat(doc["verified_at_utc"])
    valid(checked.utcoffset()==timedelta(0) and timedelta(0)<=now.astimezone(timezone.utc)-checked<=MAX_AGE,
          "site evidence expired")
    rows=doc["checks"]
    valid(isinstance(rows,list) and len(rows)==len(prepared.private_owner_urls),"incomplete reviewed origin checklist")
    verified=set()
    for wanted,row in zip(prepared.private_owner_urls,rows):
        if wanted is None:
            valid(row=={"purpose":"new_intent_research_only","url":None,"publication_authorized":False},
                  "new intent has no production target")
            verified.add(None)
            continue
        required={"purpose","url","final_url","canonical","http_status","content_type","indexable",
                  "origin_sha256","deployment_sha256","direct_https","unredirected"}
        valid(isinstance(row,dict) and set(row)==required and landing(wanted)
              and row["purpose"]=="existing_target" and row["url"]==wanted and row["final_url"]==wanted
              and row["canonical"]==wanted and type(row["http_status"]) is int and row["http_status"]==200
              and row["content_type"]=="text/html" and row["indexable"] is True
              and row["direct_https"] is True and row["unredirected"] is True
              and DIGEST(row["deployment_sha256"]) and row["origin_sha256"]==row["deployment_sha256"],
              "missing exact live canonical confirm or deployment body mismatch")
        verified.add(wanted)
    if any(v is not None for v in verified):
        deployment(token,doc["website_commit"],doc["deployment_run"])
    return frozenset(verified), checked+MAX_AGE

class HeadSignals(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head=False
        self.head_count=0
        self.canonicals=[]
        self.noindex=False
    def handle_starttag(self, tag, attrs):
        if tag=="head":
            self.head_count+=1
            self.in_head=True
        v=dict(attrs)
        if tag=="link" and "canonical" in (v.get("rel") or "").lower().split():
            self.canonicals.append(v.get("href") if self.in_head else None)
        if tag=="meta" and (v.get("name") or "").lower() in ("robots","googlebot"):
            self.noindex |= bool(re.search(r"\b(?:noindex|none)\b",(v.get("content") or ""),re.I))
    def handle_endtag(self,tag):
        if tag=="head":
            self.in_head=False

def dot_direct_observation(url,expected_deploy_body_sha):
    """Authoring helper for Dot on an authorized network, not called in Actions."""
    valid(landing(url) and DIGEST(expected_deploy_body_sha),"invalid public evidence scope")
    client=urllib.request.build_opener(NoRedirect())
    req=urllib.request.Request(url,headers={"Accept":"text/html"},method="GET")
    with client.open(req,timeout=10) as res:
        valid(res.status==200 and res.geturl()==url and res.headers.get_content_type()=="text/html"
              and not res.headers.get("CF-Mitigated")
              and not any(re.search(r"\b(?:noindex|none)\b",h,re.I) for h in res.headers.get_all("X-Robots-Tag",[])),
              "origin did not independently verify")
        raw=res.read(MAX_BODY+1)
    valid(len(raw)<=MAX_BODY and sha256(raw).hexdigest()==expected_deploy_body_sha,"origin does not match exact deployment body")
    page=HeadSignals()
    page.feed(raw.decode("utf-8"))
    valid(page.head_count==1 and not page.noindex and page.canonicals==[url],"origin canonical absent or noindex")
    return {"purpose":"existing_target","url":url,"final_url":url,"canonical":url,"http_status":200,
            "content_type":"text/html","indexable":True,"origin_sha256":expected_deploy_body_sha,
            "deployment_sha256":expected_deploy_body_sha,"direct_https":True,"unredirected":True}
