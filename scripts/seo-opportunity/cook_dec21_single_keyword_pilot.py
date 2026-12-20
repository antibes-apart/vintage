"""Two owner-approved dated slots; no recurring or account-wide budget authority."""
from datetime import datetime, timedelta, timezone
import os
import sys

from cook_keyword_ideas_offline import ESTIMATE_PER_SEED, compile_reviewed_keyword_ideas
from cook_keyword_ideas_paid_adapter import parse_result, provider_post, validate_quote
from cook_private_report import Storage, directory, valid
from cook_repository_evidence import repository_evidence
from cook_research_cycle import auth, provider_status, preflight_balance_micro_usd
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, ReviewReadOnly, prepare_review, private_json, source_context, strict_json
from cook_reviewed_paid_runtime import PARIS

CYCLE="cook-monday-2026-12-21"
DAY="2026-12-21"
START=datetime(2026,12,21,2,30,tzinfo=timezone.utc)
END=datetime(2026,12,21,3,30,tzinfo=timezone.utc)
MAX_COST=20_000
ROOT="paid-pilot/cook/2026-12-21"
PATH=ROOT+"/plan.json"
TRIAL_DAY="2026-12-20"
TRIAL_START=datetime(2026,12,20,20,55,tzinfo=timezone.utc)
TRIAL_END=datetime(2026,12,21,1,0,tzinfo=timezone.utc)
NORMAL_MAX_COST=500_000
NORMAL_MAX_SEEDS=4
WORKFLOW_REF="antibes-apart/vintage/.github/workflows/cook-dec21-single-keyword-pilot.yml@refs/heads/main"

def slot(now,start=START,end=END):
    valid(isinstance(now,datetime) and now.utcoffset() is not None and start<=now<end,"closed pilot window")
    return now.astimezone(timezone.utc)

def plan(store,env,here,source,now,root=ROOT,maximum=MAX_COST,slot_end=END):
    body=private_json(store,root+"/plan.json",env["PILOT_PLAN_COMMIT"],env["PILOT_PLAN_SHA256"])
    fields={"schema","mode","cycle","runtime_commit","source_identity","proposal_commit","proposal_sha256",
            "review_commit","review_sha256","site_evidence_commit","site_evidence_sha256","website_commit",
            "deployment_run","quote_commit","quote_sha256","reviewed_at_utc","expires_utc","max_cost_micro_usd"}
    valid(set(body)==fields and body["schema"]=="cook-dec21-one-shot-plan/1"
          and body["mode"]=="owner_authorized_single_request" and body["cycle"]==CYCLE
          and body["runtime_commit"]==here["workflow_commit"] and body["source_identity"]==source
          and all(body[k]==env[k.upper()] for k in ("proposal_commit","proposal_sha256","review_commit","review_sha256"))
          and all(SHA(body[k]) for k in ("site_evidence_commit","website_commit","quote_commit"))
          and all(DIGEST(body[k]) for k in ("site_evidence_sha256","quote_sha256"))
          and RUN(body["deployment_run"]) and type(body["max_cost_micro_usd"]) is int
          and ESTIMATE_PER_SEED<=body["max_cost_micro_usd"]<=maximum,"wrong private one-shot plan")
    start=datetime.fromisoformat(body["reviewed_at_utc"])
    end=datetime.fromisoformat(body["expires_utc"])
    valid(start.utcoffset()==timedelta(0) and end.utcoffset()==timedelta(0) and start<=now<end
          and end<=slot_end and timedelta(0)<end-start<=timedelta(minutes=30),"stale pilot plan")
    return body,end

def available(authorization):
    money=provider_status(authorization,decode=lambda raw: strict_json(raw,decimal=True))
    return preflight_balance_micro_usd(money["balance"])[0]

def run(env,*,clock=lambda: datetime.now(timezone.utc), storage=Storage, transport=provider_post,
        read_balance=available, authorize=auth):
    source_day=env.get("SOURCE_DAY")
    valid(source_day in (TRIAL_DAY,DAY),"wrong protected one-shot dispatch")
    trial=source_day==TRIAL_DAY
    begin,slot_end,maximum,max_seeds=(TRIAL_START,TRIAL_END,MAX_COST,1) if trial else (START,END,NORMAL_MAX_COST,NORMAL_MAX_SEEDS)
    root="paid-pilot/cook/"+source_day
    now=slot(clock(),begin,slot_end)
    valid(env.get("GITHUB_REPOSITORY")=="antibes-apart/vintage" and env.get("GITHUB_REF")=="refs/heads/main"
          and env.get("GITHUB_ACTOR")=="antibes-apart" and env.get("GITHUB_EVENT_NAME")=="workflow_dispatch"
          and env.get("GITHUB_RUN_ATTEMPT")=="1" and env.get("TARGET_CYCLE")==CYCLE
          and env.get("GITHUB_WORKFLOW_REF")==WORKFLOW_REF
          and env.get("GITHUB_WORKFLOW_SHA")==env.get("GITHUB_SHA"),"wrong protected one-shot dispatch")
    today=now.astimezone(PARIS).date()
    here,source=source_context(env,today)
    valid(source["date_paris"]==source_day and here["date_paris"]==today.isoformat(),
          "verified dated Search Console producer required")
    store=storage(env.get("SEO_OPS_STORAGE_TOKEN"))
    readonly=ReviewReadOnly(store)
    control,expires=plan(readonly,env,here,source,now,root,maximum,slot_end)
    selection=prepare_review(readonly,source,CYCLE,(env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),
        (env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today)
    bodies=selection.offline.request_bodies
    count=len(bodies)
    total_quote=count*ESTIMATE_PER_SEED
    valid(len(selection.private_owner_urls)==count and 1<=count<=max_seeds
          and selection.offline.estimated_max_micro_usd==total_quote<=control["max_cost_micro_usd"],
          "independently reviewed seed count or total quote rejected")
    keywords=tuple(strict_json(body)[0]["keywords"][0] for body in bodies)
    valid(compile_reviewed_keyword_ideas(keywords)==selection.offline,"fixed request envelope required")
    validate_quote(readonly,(control["quote_commit"],control["quote_sha256"]),now)
    verified,evidence_deadline=repository_evidence(readonly,control,selection,source,now,env["GITHUB_TOKEN"])
    valid(all(url in verified for url in selection.private_owner_urls),"current exact repository content proof required")

    def fresh():
        observed=slot(clock(),begin,slot_end)
        valid(observed<min(expires,evidence_deadline),"review or evidence expired")
        return observed

    authorization=authorize()
    valid(isinstance(authorization,str) and authorization.startswith("Basic ") and "\n" not in authorization
          and "\r" not in authorization,"provider authorization unavailable")
    fresh()
    balance=read_balance(authorization)
    valid(type(balance) is int and balance>=total_quote,"insufficient verified available balance")
    # Unique and immutable for the Paris cycle regardless of workflow ID: a race,
    # duplicate dispatch, or ambiguous storage result cannot get two read-backs.
    claim_time=fresh()
    claim=store.put(root+"/claim.json",{"schema":"cook-dec21-one-shot-claim/1","cycle":CYCLE,"identity":here,
        "source_identity":source,"plan_sha256":env["PILOT_PLAN_SHA256"],"quote_micro_usd":total_quote,"planned_requests":count,
        "reserved_at_utc":claim_time.isoformat(),"status":"RESERVED","account_wide_cap_verified":False})
    valid(SHA(claim.get("storage_commit")) and DIGEST(claim.get("sha256")),"claim not confirmed")
    outcome={"schema":"cook-dec21-one-shot-outcome/1","identity":here,"cycle":CYCLE,"claim":claim,
             "status":"UNCERTAIN","actual_cost_micro_usd":None,"account_wide_cap_verified":False}
    try:
        results=[]
        amount=0
        for payload,owner in zip(bodies,selection.private_owner_urls):
            fresh()
            result=parse_result(transport(payload,authorization),payload)
            result["purpose"]=("new_intent_research_only" if owner is None else "attached_to_existing_reviewed_target")
            amount+=result["cost_micro_usd"]
            results.append(result)
            if result["cost_micro_usd"]>ESTIMATE_PER_SEED:
                break # audited over quote; any remaining calls are forbidden
        outcome["actual_cost_micro_usd"]=amount
        outcome["completed_requests"]=len(results)
        outcome["report"]=store.put(directory(here)+"/reviewed-keyword-ideas.json",{
            "identity":here,"cycle_id":CYCLE,"request_id":CYCLE+":run-"+here["run_id"],"source_run":source["run_id"],
            "review_commit":selection.review_commit,"review_sha256":selection.review_sha256,
            "currency":"USD","cost_micro_usd":amount,"research":results,"content_evidence_scope":"repository_content",
            "publication_authorized":False})
        outcome["status"]="SETTLED" if len(results)==count and all(x["cost_micro_usd"]<=ESTIMATE_PER_SEED for x in results) else "OVER_QUOTE"
    finally:
        # Even if this fails after the POST, the durable original claim still
        # consumes the only slot. Reporting never makes further provider calls.
        store.put(ROOT+"/outcome.json",outcome)
    valid(outcome["status"]=="SETTLED","provider quote mismatch; no retry")
    print(f"PASS: paid_requests={count}; settled in private storage; no publication.")

if __name__=="__main__":
    try:
        run(os.environ)
    except Exception:
        sys.exit("Cook one-shot did not complete. Inspect the private claim/outcome; never retry.")
