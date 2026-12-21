"""Cook's recurring per-run, private reviewed workflow; activation is locked."""
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from subprocess import check_output
import sys
from tempfile import NamedTemporaryFile

from cook_dec21_single_keyword_pilot import available, download_zip
from cook_dot_origin_evidence import MAX_AGE, current_deployment
from cook_keyword_ideas_offline import ESTIMATE_PER_SEED, compile_reviewed_keyword_ideas
from cook_keyword_ideas_paid_adapter import parse_result, provider_post, validate_quote
from cook_pages_content_index import named_artifact
from cook_private_report import Storage, directory, valid
from cook_repository_evidence import author_checks, validate_snapshot_index
from cook_research_cycle import auth
from cook_research_cycles import cycle_id_for
from cook_reviewed_paid_runtime import PARIS
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, ReviewReadOnly, prepare_review, private_json, source_context, strict_json

ENABLED=False
CAP_MICRO_USD=500_000
WORKFLOW="antibes-apart/vintage/.github/workflows/cook-regular-reviewed-research.yml@refs/heads/main"

def slot(now,cycle):
    valid(isinstance(now,datetime) and now.utcoffset() is not None,"invalid cycle time")
    local=now.astimezone(PARIS)
    valid(cycle and cycle==cycle_id_for(local.date()),"not the approved Paris cycle")
    valid(210<=local.hour*60+local.minute<270,"closed regular research slot")
    return now.astimezone(timezone.utc)

def plan(store,env,here,source,now,cycle,root,*,calendar=slot,allowed_site_commit=None):
    doc=private_json(store,root+"/plan.json",env["PLAN_COMMIT"],env["PLAN_SHA256"])
    fields={"schema","cycle","runtime_commit","source_identity","proposal_commit","proposal_sha256",
            "review_commit","review_sha256","website_commit","deployment_run","quote_commit","quote_sha256",
            "reviewed_at_utc","expires_utc","max_cost_micro_usd"}
    valid(set(doc)==fields and doc["schema"]=="cook-regular-reviewed-plan/1" and doc["cycle"]==cycle
          and doc["runtime_commit"]==here["workflow_commit"] and doc["website_commit"]==(allowed_site_commit or here["workflow_commit"]) and doc["source_identity"]==source
          and all(doc[k]==env[k.upper()] for k in ("proposal_commit","proposal_sha256","review_commit","review_sha256"))
          and RUN(doc["deployment_run"]) and SHA(doc["quote_commit"]) and DIGEST(doc["quote_sha256"])
          and type(doc["max_cost_micro_usd"]) is int and ESTIMATE_PER_SEED<=doc["max_cost_micro_usd"]<=CAP_MICRO_USD,
          "invalid private research plan")
    start=datetime.fromisoformat(doc["reviewed_at_utc"])
    end=datetime.fromisoformat(doc["expires_utc"])
    valid(start.utcoffset()==end.utcoffset()==timedelta(0) and start<=now<end
          and timedelta(0)<end-start<=timedelta(minutes=30),"stale research plan")
    calendar(start,cycle)
    return doc,end

def verify_content(doc,selection,token,*,deploy=current_deployment,artifact=named_artifact,download=download_zip):
    commit,run=doc["website_commit"],doc["deployment_run"]
    attempt=deploy(token,commit,run)
    compact=artifact(token,run,commit,f"cook-pages-content-{run}-{attempt}")
    full=artifact(token,run,commit,f"github-pages-{run}-{attempt}")
    with NamedTemporaryFile() as tmp:
        tmp.write(download(token,compact["id"],compact["size_in_bytes"]))
        tmp.flush()
        index,digest=validate_snapshot_index(tmp.name,compact,commit,run,attempt)
    valid(index["pages_artifact"]==full,"mismatched deployment packages")
    checks=author_checks(index,selection.private_owner_urls,locales=selection.locales)
    return {"deployment_attempt":attempt,"deployment_run":run,"website_commit":commit,
            "compact":compact,"pages":full,"index_content_sha256":digest,"checks":checks,
            "public_host_verified":False,"publication_authorized":False}

def run(env,*,clock=lambda:datetime.now(timezone.utc),storage=Storage,transport=provider_post,
        read_balance=available,authorize=auth,verify=verify_content,checkout_sha=None):
    valid(ENABLED is True,"regular paid research not active")
    return execute(env,clock=clock,storage=storage,transport=transport,read_balance=read_balance,authorize=authorize,verify=verify,checkout_sha=checkout_sha)

def execute(env,*,clock=lambda:datetime.now(timezone.utc),storage=Storage,transport=provider_post,
        read_balance=available,authorize=auth,verify=verify_content,checkout_sha=None,
        calendar=slot,known_context=None,workflow=WORKFLOW,site_commit=None,request_cap=None):
    cycle=env["TARGET_CYCLE"]
    now=calendar(clock(),cycle)
    today=now.astimezone(PARIS).date()
    here,source=known_context or source_context(env,today)
    valid(source["date_paris"]==here["date_paris"]==today.isoformat()
          and env.get("GITHUB_WORKFLOW_REF")==workflow and env.get("GITHUB_WORKFLOW_SHA")==here["workflow_commit"],
          "wrong regular workflow or source")
    root="paid-research/cook/"+cycle
    store=storage(env.get("SEO_OPS_STORAGE_TOKEN"))
    readonly=ReviewReadOnly(store)
    doc,expires=plan(readonly,env,here,source,now,cycle,root,calendar=calendar,allowed_site_commit=site_commit)
    checkout=Path(__file__).resolve().parents[2]
    if checkout_sha is None:
        checkout_sha=check_output(["git","-C",str(checkout),"rev-parse","HEAD"],text=True).strip()
    valid(checkout_sha==here["workflow_commit"],"current checkout revision required")
    inputs=prepare_review(readonly,source,cycle,(env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),
        (env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today,evidence_root=checkout,website_commit=doc["website_commit"])
    bodies=inputs.offline.request_bodies
    seeds=tuple(strict_json(body)[0]["keywords"][0] for body in bodies)
    valid(compile_reviewed_keyword_ideas(seeds,locales=inputs.locales)==inputs.offline
          and len(inputs.private_owner_urls)==len(inputs.locales)==len(bodies)
          and inputs.offline.estimated_max_micro_usd<=doc["max_cost_micro_usd"],"unverified reviewed batch")
    validate_quote(readonly,(doc["quote_commit"],doc["quote_sha256"]),now)
    evidence=verify(doc,inputs,env["GITHUB_TOKEN"])

    def fresh():
        observed=calendar(clock(),cycle)
        valid(observed<min(expires,now+MAX_AGE),"research evidence expired")
        return observed

    fresh()
    authorization=authorize()
    valid(isinstance(authorization,str) and authorization.startswith("Basic ") and "\n" not in authorization
          and "\r" not in authorization,"provider authorization unavailable")
    balance=read_balance(authorization)
    valid(type(balance) is int and balance>=ESTIMATE_PER_SEED,"insufficient available provider balance")
    count=min(len(bodies),balance//ESTIMATE_PER_SEED)
    if request_cap is not None:
        valid(type(request_cap) is int and 1<=request_cap<=2,"bad proof request cap")
        count=min(count,request_cap)
    recorded_at=fresh()
    claim=store.put(root+"/claim.json",{"schema":"cook-regular-research-claim/1","cycle":cycle,"identity":here,
        "source_identity":source,"plan_sha256":env["PLAN_SHA256"],"quote_micro_usd":count*ESTIMATE_PER_SEED,
        "planned_requests":count,"reviewed_requests":len(bodies),"reserved_at_utc":recorded_at.isoformat(),
        "status":"RESERVED","account_wide_cap_verified":False,"content_evidence":evidence})
    valid(SHA(claim.get("storage_commit")) and DIGEST(claim.get("sha256")),"unconfirmed no-duplicate claim")
    outcome={"schema":"cook-regular-research-outcome/1","identity":here,"cycle":cycle,"claim":claim,
             "status":"UNCERTAIN","actual_cost_micro_usd":None,"account_wide_cap_verified":False}
    results=[]
    try:
        for i in range(count):
            fresh()
            b=bodies[i]
            row=parse_result(transport(b,authorization),b)
            market,language=inputs.locales[i]
            row.update(market=market,language=language,location_code=strict_json(b)[0]["location_code"],
                       canonical=inputs.private_owner_urls[i])
            results.append(row)
            if row["cost_micro_usd"]>ESTIMATE_PER_SEED:
                break
        total=sum(row["cost_micro_usd"] for row in results)
        outcome.update(actual_cost_micro_usd=total,completed_requests=len(results))
        outcome["report"]=store.put(directory(here)+"/reviewed-keyword-ideas.json",{
            "identity":here,"cycle_id":cycle,"request_id":cycle+":run-"+here["run_id"],"source_run":source["run_id"],
            "review_commit":inputs.review_commit,"review_sha256":inputs.review_sha256,
            "currency":"USD","cost_micro_usd":total,"research":results,
            "content_evidence_scope":"repository_content","publication_authorized":False})
        outcome["status"]="SETTLED" if len(results)==count and all(x["cost_micro_usd"]<=ESTIMATE_PER_SEED for x in results) else "OVER_QUOTE"
    finally:
        store.put(root+"/outcome.json",outcome)
    valid(outcome["status"]=="SETTLED","provider quote mismatch; no retry")
    return {"paid_requests":count,"actual_cost_micro_usd":total}

if __name__=="__main__":
    try:
        result=run(os.environ)
        print(f"PASS: paid_requests={result['paid_requests']}; private settlement recorded.")
    except Exception:
        sys.exit("Cook regular research did not complete. Inspect the private claim/outcome; never retry.")
