"""Cook’s independently dispatched per-cycle private research."""
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from subprocess import check_output
import sys
from tempfile import NamedTemporaryFile

from cook_dec21_single_keyword_pilot import available, download_zip
from cook_dot_origin_evidence import DEPLOY_PATH, MAX_AGE, current_deployment
from cook_keyword_ideas_offline import ESTIMATE_PER_SEED, compile_reviewed_keyword_ideas
from cook_keyword_ideas_paid_adapter import parse_result, provider_post, validate_quote
from cook_pages_content_index import named_artifact
from cook_private_report import Storage, directory, valid
from cook_repository_evidence import author_checks, validate_snapshot_index
from cook_research_cycle import auth
from cook_research_cycles import cycle_id_for
from cook_reviewed_paid_runtime import PARIS
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, ReviewReadOnly, github_json, prepare_review, private_json, verify_source_for, strict_json
from cook_operator_command import command, REPO_ID

from cook_research_rounds import CAP_MICRO_USD, folder, claim_path, history
WORKFLOW="antibes-apart/vintage/.github/workflows/cook-regular-reviewed-research.yml@refs/heads/main"

def slot(now,cycle):
    valid(isinstance(now,datetime) and now.utcoffset() is not None,"invalid cycle time")
    local=now.astimezone(PARIS)
    valid(cycle and cycle==cycle_id_for(local.date()),"not the approved Paris cycle")
    return now.astimezone(timezone.utc)

def plan(store,env,here,source,now,cycle,root,number=None):
    doc=private_json(store,root+"/plan.json",env["PLAN_COMMIT"],env["PLAN_SHA256"])
    fields={"schema","cycle","runtime_commit","source_identity","proposal_commit","proposal_sha256",
            "review_commit","review_sha256","website_commit","deployment_run","quote_commit","quote_sha256",
            "reviewed_at_utc","expires_utc","max_cost_micro_usd"}
    if number:
        fields |= {"round","prior","questions"}
        valid(type(doc["round"]) is int and doc["round"]==number,"wrong plan round")
    version=2 if number else 1
    valid(set(doc)==fields and doc["schema"]==f"cook-regular-reviewed-plan/{version}" and doc["cycle"]==cycle
          and doc["runtime_commit"]==here["workflow_commit"] and SHA(doc["website_commit"]) and doc["source_identity"]==source
          and all(doc[k]==env[k.upper()] for k in ("proposal_commit","proposal_sha256","review_commit","review_sha256"))
          and RUN(doc["deployment_run"]) and SHA(doc["quote_commit"]) and DIGEST(doc["quote_sha256"])
          and type(doc["max_cost_micro_usd"]) is int and ESTIMATE_PER_SEED<=doc["max_cost_micro_usd"]<=CAP_MICRO_USD,
          "invalid private research plan")
    start=datetime.fromisoformat(doc["reviewed_at_utc"])
    end=datetime.fromisoformat(doc["expires_utc"])
    valid(start.utcoffset()==end.utcoffset()==timedelta(0) and start<=now<end
          and timedelta(0)<end-start<=timedelta(minutes=30),"stale research plan")
    slot(start,cycle)
    return doc,end

def verify_deployed_content(token, runtime, commit, runid, *, api=github_json):
    """Reuse an earlier successful Pages run only when no site inputs changed."""
    if runtime==commit:
        return current_deployment(token,commit,runid,api=api)
    head=api(token,"/git/ref/heads/main")
    valid(head.get("object",{}).get("sha")==runtime,"main advanced after explicit operator request")
    compared=api(token,"/compare/"+commit+"..."+runtime+"?per_page=100")
    changed=compared.get("files",[])
    safe=(".github/workflows/","scripts/seo-opportunity/","docs/project-brain/features/")
    valid(compared.get("status")=="ahead" and compared.get("merge_base_commit",{}).get("sha")==commit
          and type(compared.get("total_commits")) is int and 0<compared["total_commits"]<100
          and 0<len(changed)<100 and all(row.get("filename","").startswith(safe)
          and not row.get("previous_filename") for row in changed),"site content has changed since that deployment")
    row=api(token,"/actions/runs/"+runid)
    valid(str(row.get("id"))==runid and row.get("head_sha")==commit and row.get("head_branch")=="main"
          and row.get("event")=="push" and row.get("path") in (DEPLOY_PATH,DEPLOY_PATH+"@main",DEPLOY_PATH+"@refs/heads/main")
          and row.get("repository",{}).get("id")==REPO_ID and row.get("status")=="completed"
          and row.get("conclusion")=="success","previous deployment not verified")
    attempt=row.get("run_attempt")
    valid(type(attempt) is int and RUN(str(attempt)),"unverified deployment attempt")
    jobs=api(token,"/actions/runs/"+runid+f"/attempts/{attempt}/jobs?per_page=30")
    rows=jobs["jobs"]
    by_name={j["name"]:j["conclusion"] for j in rows}
    valid(jobs["total_count"]==len(rows)==len(by_name)<=30 and
          all(by_name.get(j)=="success" for j in ("tests / test","build","deploy")),"previous Pages attempt not deployed")
    return attempt

def verify_content(doc,selection,token,*,deploy=current_deployment,artifact=named_artifact,download=download_zip):
    commit,run=doc["website_commit"],doc["deployment_run"]
    attempt=deploy(token,commit,run)
    compact=artifact(token,run,commit,f"cook-pages-content-{run}-{attempt}")
    # The compact index is produced by the pinned Pages build only after it
    # verifies the exact Pages artifact. GitHub may remove that deployment
    # artifact after a successful deployment. Validate the downloaded index
    # digest and its embedded Pages identity instead of requiring a second
    # download-time lookup of the transient artifact. This proves build
    # provenance, not continued availability or public-host content.
    with NamedTemporaryFile() as tmp:
        tmp.write(download(token,compact["id"],compact["size_in_bytes"]))
        tmp.flush()
        index,digest=validate_snapshot_index(tmp.name,compact,commit,run,attempt)
    full=index["pages_artifact"]
    checks=author_checks(index,selection.private_owner_urls,locales=selection.locales,
                         owner_languages=selection.owner_languages or None)
    return {"deployment_attempt":attempt,"deployment_run":run,"website_commit":commit,
            "compact":compact,"pages":full,"index_content_sha256":digest,"checks":checks,
            "public_host_verified":False,"publication_authorized":False}

def run(env,*,clock=lambda:datetime.now(timezone.utc),storage=Storage,transport=provider_post,
        read_balance=available,authorize=auth,verify=None,checkout_sha=None,event=None):
    op=command(env,"research",now=clock(),event=event)
    env={**env,"TARGET_CYCLE":op["cycle"],"PLAN_COMMIT":op["plan_commit"],"PLAN_SHA256":op["plan_sha256"]}
    cycle=env["TARGET_CYCLE"]
    now=slot(clock(),cycle)
    today=now.astimezone(PARIS).date()
    here={"schema_version":1,"project":"cook-and-collect","date_paris":op["date"],
          "source_repo":"antibes-apart/vintage","run_id":env["GITHUB_RUN_ID"],"attempt":1,
          "workflow_commit":env["GITHUB_SHA"]}
    number=op.get("round")
    base="paid-research/cook/"+cycle
    root=folder(base,number)
    store=storage(env.get("SEO_OPS_STORAGE_TOKEN"))
    readonly=ReviewReadOnly(store)
    sealed=private_json(readonly,root+"/plan.json",env["PLAN_COMMIT"],env["PLAN_SHA256"])
    source_spec=sealed["source_identity"]
    env.update(SOURCE_RUN=source_spec["run_id"],SOURCE_SHA=source_spec["workflow_commit"],SOURCE_DAY=source_spec["date_paris"])
    for key in ("proposal_commit","proposal_sha256","review_commit","review_sha256"):
        env[key.upper()]=sealed[key]
    here,source=verify_source_for(env,today,here)
    valid(source["date_paris"]==here["date_paris"]==today.isoformat()
          and env.get("GITHUB_WORKFLOW_REF")==WORKFLOW and env.get("GITHUB_WORKFLOW_SHA")==here["workflow_commit"],
          "wrong regular workflow or source")
    doc,expires=plan(readonly,env,here,source,now,cycle,root,number)
    checkout=Path(__file__).resolve().parents[2]
    if checkout_sha is None:
        checkout_sha=check_output(["git","-C",str(checkout),"rev-parse","HEAD"],text=True).strip()
    valid(checkout_sha==here["workflow_commit"],"current checkout revision required")
    inputs=prepare_review(readonly,source,cycle,(env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),
        (env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today,evidence_root=checkout,website_commit=doc["website_commit"],round_no=number)
    bodies=inputs.offline.request_bodies
    seeds=tuple(strict_json(body)[0]["keywords"][0] for body in bodies)
    valid(compile_reviewed_keyword_ideas(seeds,locales=inputs.locales)==inputs.offline
          and len(inputs.private_owner_urls)==len(inputs.locales)==len(bodies)
          and (not inputs.owner_languages or len(inputs.owner_languages)==len(bodies))
          and (not inputs.discovery_flags or (len(inputs.discovery_flags)==len(bodies) and
               all(type(flag) is bool for flag in inputs.discovery_flags)))
          and inputs.offline.estimated_max_micro_usd<=doc["max_cost_micro_usd"],"unverified reviewed batch")
    prior=history(readonly,base,doc,here,env["GITHUB_TOKEN"],github_json,seeds,inputs.locales,checkout,env["PLAN_COMMIT"]) if number else 0
    valid(prior+inputs.offline.estimated_max_micro_usd<=CAP_MICRO_USD,"cycle budget exhausted")
    validate_quote(readonly,(doc["quote_commit"],doc["quote_sha256"]),now)
    if verify is None:
        evidence=verify_content(doc,inputs,env["GITHUB_TOKEN"],deploy=lambda token,commit,run:
            verify_deployed_content(token,here["workflow_commit"],commit,run))
    else:
        evidence=verify(doc,inputs,env["GITHUB_TOKEN"])

    def fresh():
        observed=slot(clock(),cycle)
        valid(observed<min(expires,now+MAX_AGE),"research evidence expired")
        return observed

    fresh()
    authorization=authorize()
    valid(isinstance(authorization,str) and authorization.startswith("Basic ") and "\n" not in authorization
          and "\r" not in authorization,"provider authorization unavailable")
    balance=read_balance(authorization)
    valid(type(balance) is int and balance>=ESTIMATE_PER_SEED,"insufficient available provider balance")
    count=min(len(bodies),balance//ESTIMATE_PER_SEED)
    recorded_at=fresh()
    reservation={"schema":"cook-regular-research-claim/1","cycle":cycle,"identity":here,
        "source_identity":source,"plan_sha256":env["PLAN_SHA256"],"quote_micro_usd":count*ESTIMATE_PER_SEED,
        "planned_requests":count,"reviewed_requests":len(bodies),"reserved_at_utc":recorded_at.isoformat(),
        "status":"RESERVED","account_wide_cap_verified":False,"content_evidence":evidence}
    if number:
        reservation.update(schema="cook-regular-research-claim/2",round=number,prior_micro_usd=prior,
            plan_commit=env["PLAN_COMMIT"],seeds=seeds,locales=inputs.locales)
    claim=store.put(claim_path(base,number),reservation)
    valid(SHA(claim.get("storage_commit")) and DIGEST(claim.get("sha256")),"unconfirmed no-duplicate claim")
    outcome={"schema":"cook-regular-research-outcome/1","identity":here,"cycle":cycle,"claim":claim,
             "status":"UNCERTAIN","actual_cost_micro_usd":None,"account_wide_cap_verified":False}
    if number:
        outcome.update(schema="cook-regular-research-outcome/2",round=number)
    results=[]
    try:
        for i in range(count):
            fresh()
            b=bodies[i]
            row=parse_result(transport(b,authorization),b)
            market,language=inputs.locales[i]
            row.update(market=market,language=language,location_code=strict_json(b)[0]["location_code"],
                       canonical=inputs.private_owner_urls[i])
            if inputs.discovery_flags and inputs.discovery_flags[i]:
                row.update(canonical=None,evidence_owner=inputs.private_owner_urls[i],research_only=True)
            results.append(row)
            if row["cost_micro_usd"]>ESTIMATE_PER_SEED:
                break
        total=sum(row["cost_micro_usd"] for row in results)
        outcome.update(actual_cost_micro_usd=total,completed_requests=len(results))
        outcome["report"]=store.put(directory(here)+"/reviewed-keyword-ideas.json",{
            **({"round":number} if number else {}),
            "identity":here,"cycle_id":cycle,"request_id":cycle+":run-"+here["run_id"],"source_run":source["run_id"],
            "review_commit":inputs.review_commit,"review_sha256":inputs.review_sha256,
            "currency":"USD","cost_micro_usd":total,"research":results,
            "content_evidence_scope":"repository_content","publication_authorized":False})
        outcome["status"]="SETTLED" if len(results)==count and all(x["cost_micro_usd"]<=ESTIMATE_PER_SEED for x in results) else "OVER_QUOTE"
        if number and outcome["status"]=="SETTLED":
            outcome.update(cycle_micro_usd=prior+total,settled_at_utc=clock().isoformat())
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
