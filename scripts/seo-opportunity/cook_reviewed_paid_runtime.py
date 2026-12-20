"""Protected Cook reviewed-seed runtime, limited to the Dec 21 one-shot."""
from datetime import datetime, timedelta, timezone
import os
import sys
from zoneinfo import ZoneInfo

from cook_budget_guard import load_proof
from cook_keyword_ideas_paid_adapter import execute_reviewed_keyword_ideas
from cook_private_report import Storage, identity, valid
from cook_research_cycle import auth
from cook_dot_origin_evidence import editorial_evidence
from cook_repository_evidence import repository_evidence
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, ReviewReadOnly, prepare_review, private_json, source_context
from cook_research_cycles import cycle_id_for

PARIS=ZoneInfo("Europe/Paris")
RUNTIME_ENABLED=True
ONE_SHOT_CYCLE="cook-monday-2026-12-21"
ONE_SHOT_START=datetime(2026,12,21,2,30,tzinfo=timezone.utc)
ONE_SHOT_END=datetime(2026,12,21,3,30,tzinfo=timezone.utc)
ONE_SHOT_MAX_MICRO_USD=20_000
ACK="COOK_REVIEWED_PAID"
APPROVAL_AGE=timedelta(minutes=30)

def one_shot_clock(now):
    valid(isinstance(now,datetime) and now.utcoffset() is not None
          and ONE_SHOT_START<=now<ONE_SHOT_END,"one-shot slot is closed")
    return now

def approved(store, env, here, source, now):
    cycle=env["TARGET_CYCLE"]
    valid(cycle==ONE_SHOT_CYCLE and cycle==cycle_id_for(now.astimezone(PARIS).date()),"unexpected Paris cycle")
    body=private_json(store,"budget/approvals/"+cycle+".json",env["APPROVAL_COMMIT"],env["APPROVAL_SHA256"])
    fields={"schema","mode","cycle","runtime_commit","source_identity","proposal_commit","proposal_sha256",
            "review_commit","review_sha256","guard_commit","guard_sha256","quote_commit","quote_sha256",
            "not_before_utc","expires_utc","max_cost_micro_usd","site_evidence_commit","site_evidence_sha256",
            "website_commit","deployment_run","evidence_scope"}
    valid(set(body)==fields and body["schema"]=="cook-reviewed-paid-approval/1"
          and body["mode"]=="owner_protected_exclusive_issuer" and body["cycle"]==cycle
          and body["runtime_commit"]==here["workflow_commit"] and body["source_identity"]==source
          and body["proposal_commit"]==env["PROPOSAL_COMMIT"] and body["proposal_sha256"]==env["PROPOSAL_SHA256"]
          and body["review_commit"]==env["REVIEW_COMMIT"] and body["review_sha256"]==env["REVIEW_SHA256"]
          and SHA(body["guard_commit"]) and DIGEST(body["guard_sha256"])
          and SHA(body["quote_commit"]) and DIGEST(body["quote_sha256"])
          and SHA(body["site_evidence_commit"]) and DIGEST(body["site_evidence_sha256"])
          and SHA(body["website_commit"]) and RUN(body["deployment_run"])
          and body["evidence_scope"] in ("live_origin","repository_content")
          and type(body["max_cost_micro_usd"]) is int and 0<body["max_cost_micro_usd"]<=ONE_SHOT_MAX_MICRO_USD,
          "invalid protected paid approval binding")
    start=datetime.fromisoformat(body["not_before_utc"])
    end=datetime.fromisoformat(body["expires_utc"])
    now=now.astimezone(timezone.utc)
    valid(start.utcoffset()==timedelta(0) and end.utcoffset()==timedelta(0) and start<=now<=end
          and timedelta(0)<end-start<=APPROVAL_AGE,"paid approval expired or invalid")
    return body,end

def run(env, *, clock=lambda:datetime.now(timezone.utc), execute=execute_reviewed_keyword_ideas):
    # This independent compile-time switch does not open a recurring path.
    valid(RUNTIME_ENABLED is True,"reviewed paid runtime disabled")
    valid(env.get("RUNTIME_APPROVAL")==ACK,"protected environment approval unavailable")
    now=one_shot_clock(clock())
    valid(env.get("TARGET_CYCLE")==ONE_SHOT_CYCLE,"wrong one-shot cycle")
    today=now.astimezone(PARIS).date()
    here=identity(env,today)
    valid(env.get("GITHUB_WORKFLOW_REF")=="antibes-apart/vintage/.github/workflows/cook-reviewed-paid-runtime.yml@refs/heads/main"
          and env.get("GITHUB_WORKFLOW_SHA")==here["workflow_commit"],"runtime workflow identity mismatch")
    _,source=source_context(env,today)
    writer=Storage(env.get("SEO_OPS_STORAGE_TOKEN"))
    review=ReviewReadOnly(writer)
    control,end=approved(review,env,here,source,now)
    prepared=prepare_review(review,source,env["TARGET_CYCLE"],
         (env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),(env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today)
    valid(len(prepared.offline.request_bodies)==1 and len(prepared.private_owner_urls)==1
          and 0<prepared.offline.estimated_max_micro_usd<=control["max_cost_micro_usd"]<=ONE_SHOT_MAX_MICRO_USD,
          "one reviewed keyword request within the exact approval cap required")
    proof=load_proof(writer,now,control["guard_commit"],control["guard_sha256"])
    valid(proof.mode=="exclusive_cas" and proof.account_fingerprint,"exclusive issuer proof required")
    verifier=repository_evidence if control["evidence_scope"]=="repository_content" else editorial_evidence
    verified,origin_expiry=verifier(review,control,prepared,source,now,env["GITHUB_TOKEN"])
    def bounded_clock():
        t=one_shot_clock(clock())
        valid(t.astimezone(timezone.utc)<=min(end,origin_expiry),"protected approval or origin evidence expired before execution")
        return t
    summary=execute(prepared,here,writer,bounded_clock,
         {"guard_commit":control["guard_commit"],"guard_sha256":control["guard_sha256"]},
         (control["quote_commit"],control["quote_sha256"]),auth,lambda url:url in verified,runtime_authorized=True,evidence_mode=control["evidence_scope"])
    # No selected phrases, provider response, private paths or balance figures.
    print(f"PASS: execution completed; paid_requests={summary['paid_requests']}.")

if __name__=="__main__":
    try:
        run(os.environ)
    except Exception:
        sys.exit("Cook reviewed paid runtime did not complete; no private data logged. Never repeat an uncertain run.")
