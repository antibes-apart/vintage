"""Protected Cook reviewed-seed runtime. Deployment activation is off."""
from datetime import datetime, timedelta, timezone
import os
import re
import sys
from zoneinfo import ZoneInfo

from cook_budget_guard import load_proof
from cook_keyword_ideas_paid_adapter import execute_reviewed_keyword_ideas
from cook_private_report import Storage, identity, valid
from cook_research_cycle import auth, is_canonical
from cook_reviewed_seed_handoff import DIGEST, SHA, prepare_review, private_json, source_context

PARIS=ZoneInfo("Europe/Paris")
RUNTIME_ENABLED=False
ACK="COOK_REVIEWED_PAID"
APPROVAL_AGE=timedelta(minutes=30)

def approved(store, env, here, source, now):
    cycle=env["TARGET_CYCLE"]
    valid(re.fullmatch(r"cook-monday-\d{4}-\d{2}-\d{2}",cycle)
          and cycle=="cook-monday-"+now.astimezone(PARIS).date().isoformat()
          and now.astimezone(PARIS).weekday()==0,"unexpected Paris cycle")
    body=private_json(store,"budget/approvals/"+cycle+".json",env["APPROVAL_COMMIT"],env["APPROVAL_SHA256"])
    fields={"schema","mode","cycle","runtime_commit","source_identity","proposal_commit","proposal_sha256",
            "review_commit","review_sha256","guard_commit","guard_sha256","quote_commit","quote_sha256",
            "not_before_utc","expires_utc","max_cost_micro_usd"}
    valid(set(body)==fields and body["schema"]=="cook-reviewed-paid-approval/1"
          and body["mode"]=="owner_protected_exclusive_issuer" and body["cycle"]==cycle
          and body["runtime_commit"]==here["workflow_commit"] and body["source_identity"]==source
          and body["proposal_commit"]==env["PROPOSAL_COMMIT"] and body["proposal_sha256"]==env["PROPOSAL_SHA256"]
          and body["review_commit"]==env["REVIEW_COMMIT"] and body["review_sha256"]==env["REVIEW_SHA256"]
          and SHA(body["guard_commit"]) and DIGEST(body["guard_sha256"])
          and SHA(body["quote_commit"]) and DIGEST(body["quote_sha256"])
          and type(body["max_cost_micro_usd"]) is int and 0<body["max_cost_micro_usd"]<=60_000,
          "invalid protected paid approval binding")
    start=datetime.fromisoformat(body["not_before_utc"])
    end=datetime.fromisoformat(body["expires_utc"])
    now=now.astimezone(timezone.utc)
    valid(start.utcoffset()==timedelta(0) and end.utcoffset()==timedelta(0) and start<=now<=end
          and timedelta(0)<end-start<=APPROVAL_AGE,"paid approval expired or invalid")
    return body,end

def run(env, *, clock=lambda:datetime.now(timezone.utc), execute=execute_reviewed_keyword_ideas):
    # This independent compile-time lock makes an accidentally configured
    # workflow/environment unable to spend. A later exact PR must unlock it.
    valid(RUNTIME_ENABLED is True,"reviewed paid runtime disabled")
    valid(env.get("RUNTIME_APPROVAL")==ACK,"protected environment approval unavailable")
    now=clock()
    today=now.astimezone(PARIS).date()
    here=identity(env,today)
    valid(env.get("GITHUB_WORKFLOW_REF")=="antibes-apart/vintage/.github/workflows/cook-reviewed-paid-runtime.yml@refs/heads/main"
          and env.get("GITHUB_WORKFLOW_SHA")==here["workflow_commit"],"runtime workflow identity mismatch")
    _,source=source_context(env,today)
    review=Storage(env.get("SEO_OPS_REVIEW_READ_TOKEN"))
    control,end=approved(review,env,here,source,now)
    prepared=prepare_review(review,source,env["TARGET_CYCLE"],
         (env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),(env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today)
    valid(prepared.offline.estimated_max_micro_usd<=control["max_cost_micro_usd"],"approved batch too small")
    writer=Storage(env.get("SEO_OPS_EXCLUSIVE_CAS_WRITE_TOKEN"))
    proof=load_proof(writer,now,control["guard_commit"],control["guard_sha256"])
    valid(proof.mode=="exclusive_cas" and proof.account_fingerprint,"exclusive issuer proof required")
    def bounded_clock():
        t=clock()
        valid(t.astimezone(timezone.utc)<=end,"protected approval expired before execution")
        return t
    summary=execute(prepared,here,writer,bounded_clock,
         {"guard_commit":control["guard_commit"],"guard_sha256":control["guard_sha256"]},
         (control["quote_commit"],control["quote_sha256"]),auth,is_canonical,runtime_authorized=True)
    # No selected phrases, provider response, private paths or balance figures.
    print(f"PASS: execution completed; paid_requests={summary['paid_requests']}.")

if __name__=="__main__":
    try:
        run(os.environ)
    except Exception:
        sys.exit("Cook reviewed paid runtime did not complete; no private data logged. Never repeat an uncertain run.")
