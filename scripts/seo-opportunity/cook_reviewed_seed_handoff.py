"""Rehearse the Cook private two-run boundary; no provider transport exists here."""
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
import hashlib
import json
import os
import re
import sys
import urllib.request
from zoneinfo import ZoneInfo

from cook_private_report import Storage, directory, identity, valid
from cook_dynamic_discovery import landing
from cook_research_cycles import cycle_day
from cook_keyword_ideas_offline import OfflineKeywordIdeaPlan, compile_reviewed_keyword_ideas
from smoke import NoRedirect, REPO

PARIS=ZoneInfo("Europe/Paris")
SHA=lambda s: isinstance(s,str) and re.fullmatch(r"[a-f0-9]{40}",s)
DIGEST=lambda s: isinstance(s,str) and re.fullmatch(r"[a-f0-9]{64}",s)
RUN=lambda s: isinstance(s,str) and re.fullmatch(r"[1-9][0-9]{0,19}",s)
WORKFLOW=".github/workflows/cook-monday-research.yml"

def strict_json(data, *, decimal=False):
    """Reject ambiguous objects and unsupported JSON values before binding."""
    def object_pairs(pairs):
        out={}
        for key,value in pairs:
            valid(key not in out,"ambiguous duplicate JSON key")
            out[key]=value
        return out
    def reject_constant(_):
        raise ValueError("invalid nonfinite JSON token")
    return json.loads(data,object_pairs_hook=object_pairs,parse_constant=reject_constant,
                      parse_float=Decimal if decimal else float)

class ReviewReadOnly:
    """The observer's private storage capability exposes only immutable reads."""
    def __init__(self, storage):
        self._storage=storage
    def read(self,path,commit):
        return self._storage.read(path,commit)

def private_json(store,path,commit,digest):
    valid(SHA(commit) and DIGEST(digest),"invalid immutable report pin")
    body=store.read(path,commit)
    valid(hashlib.sha256(body).hexdigest()==digest,"private artifact digest mismatch")
    result=strict_json(body)
    valid(isinstance(result,dict),"private artifact must be an object")
    return result

def source_event(run, jobs, source):
    valid(str(run.get("id"))==source["run_id"] and run.get("run_attempt")==1
          and run.get("event")=="workflow_dispatch" and run.get("head_branch")=="main"
          and run.get("head_sha")==source["workflow_commit"] and run.get("path") in (WORKFLOW,WORKFLOW+"@main",WORKFLOW+"@refs/heads/main")
          and run.get("repository",{}).get("full_name")==REPO
          and run.get("actor",{}).get("login")=="antibes-apart"
          and run.get("status")=="completed" and run.get("conclusion")=="success","bad source run")
    states={}
    for job in jobs:
        valid(isinstance(job,dict) and job.get("name") not in states,"bad source jobs")
        states[job.get("name")]=job.get("conclusion")
    valid(all(states.get(k)=="success" for k in ("test","gsc","select"))
          and states.get("research")=="skipped","source not proposals-only")

@dataclass(frozen=True)
class VerifiedReviewedKeywordInputs:
    source_run: str
    source_workflow_commit: str
    cycle: str
    review_commit: str
    review_sha256: str
    private_owner_urls: tuple[str|None,...]=field(repr=False)
    offline: OfflineKeywordIdeaPlan=field(repr=False)

def prepare_review(store, source, cycle, proposal_pin, review_pin, today):
    day=source["date_paris"]
    valid(RUN(source["run_id"]) and SHA(source["workflow_commit"]) and source["attempt"]==1
          and source["source_repo"]==REPO and source["project"]=="cook-and-collect"
          and re.fullmatch(r"\d{4}-\d{2}-\d{2}",day) and 0<=(today-date.fromisoformat(day)).days<=7,
          "bad source or cycle")
    service_day=cycle_day(cycle)
    valid(0<=(service_day-today).days<=7
          and 0<=(service_day-date.fromisoformat(day)).days<=7,"cycle outside review window")
    root=directory(source)
    proposal=private_json(store,root+"/proposal-receipt.json",*proposal_pin)
    valid(proposal.get("schema")=="cook-private-proposal-receipt/1" and proposal.get("identity")==source
          and proposal.get("paid_requests")==0 and SHA(proposal.get("gsc_commit")),"bad proposal receipt")
    disc=private_json(store,root+"/discovery.json",proposal["discovery_commit"],proposal["discovery_sha256"])
    valid(disc.get("identity")==source and disc["selection"].get("paid_requests")==0,"bad proposal report")
    plan=disc["selection"]["primary_seed_plan"]
    valid(plan.get("schema")=="cook-private-seed-plan/1" and plan.get("paid_dispatch_enabled") is False
          and plan.get("mode")=="review_only_no_spend" and plan.get("endpoint")=="keyword_ideas/live"
          and (plan.get("market"),plan.get("language"),plan.get("location_code"))==("FR","fr",2250),"bad seed plan")
    allowed={}
    for item in plan["ranked_seeds"]:
        phrase=item["phrase"]
        valid(isinstance(phrase,str) and 2<=len(phrase)<=100 and phrase not in allowed
              and item.get("market")=="FR" and item.get("language")=="fr"
              and isinstance(item.get("evidence"),list) and item["evidence"],"bad proposal seed")
        allowed[phrase]=item
    valid(len(allowed)<=4,"proposal seed bound")
    reviewed=private_json(store,root+"/reviews/"+cycle+".json",*review_pin)
    valid(reviewed.get("schema")=="cook-private-reviewed-seeds/1" and reviewed.get("purpose")=="dot_review_no_spend"
          and reviewed.get("source_identity")==source and reviewed.get("cycle")==cycle
          and reviewed.get("proposal_commit")==proposal_pin[0] and reviewed.get("proposal_sha256")==proposal_pin[1]
          and reviewed.get("market")=="FR" and reviewed.get("language")=="fr"
          and reviewed.get("paid_dispatch_authorized") is False,"bad review binding")
    chosen=reviewed["approved_seeds"]
    valid(isinstance(chosen,list) and 0<len(chosen)<=min(4,len(allowed)),"review seed count")
    seen=set()
    owners=[]
    for entry in chosen:
        fields={"phrase","review_reason"} | ({"disposition"} if "disposition" in entry else set())
        if entry.get("disposition")=="new_intent_research_only":
            fields|={"distinct_question","new_intent_evidence","overlap_review"}
        valid(set(entry)==fields and entry["phrase"] in allowed
              and entry["phrase"] not in seen and isinstance(entry["review_reason"],str)
              and 10<=len(entry["review_reason"].strip())<=500,"unreviewed or duplicate seed")
        seen.add(entry["phrase"])
        item=allowed[entry["phrase"]]
        disposition=entry.get("disposition","existing_target")
        valid(disposition in ("existing_target","new_intent_research_only"),"unreviewed target disposition")
        if disposition=="new_intent_research_only":
            refs=entry["new_intent_evidence"]
            seen_refs={ref.get("record") for ref in item["evidence"] if isinstance(ref,dict)}
            question=entry["distinct_question"]
            valid(item.get("intent_disposition")=="review_possible_distinct_intent_no_new_url_approved"
                  and entry["overlap_review"]=="distinct_question_no_existing_owner_not_an_access_fallback"
                  and isinstance(question,str) and 15<=len(question.strip())<=500
                  and isinstance(refs,list) and 1<=len(refs)<=4
                  and all(isinstance(ref,str) and ref in seen_refs for ref in refs)
                  and len(set(refs))==len(refs),"new intent lacks an independent distinct-owner review")
            owners.append(None)
        else:
            url=item.get("observed_landing_page")
            valid(landing(url),"review lacks an exact public canonical candidate")
            owners.append(url)
    offline=compile_reviewed_keyword_ideas(tuple(entry["phrase"] for entry in chosen))
    valid(offline.provider_dispatch_enabled is False and len(offline.request_bodies)==len(seen),"unexpected offline request count")
    return VerifiedReviewedKeywordInputs(source["run_id"],source["workflow_commit"],cycle,*review_pin,tuple(owners),offline)

def read_review(store, source, cycle, proposal_pin, review_pin, today):
    exact=prepare_review(store,source,cycle,proposal_pin,review_pin,today)
    return len(exact.offline.request_bodies) # no private bytes go to the observer

def github_json(token,path):
    valid(token and "\n" not in token and "\r" not in token,"missing source verifier")
    client=urllib.request.build_opener(NoRedirect())
    req=urllib.request.Request("https://api.github.com/repos/"+REPO+path,headers={
        "Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    with client.open(req,timeout=15) as result:
        valid(result.status==200,"GitHub source status")
        body=result.read(1000001)
    valid(len(body)<=1000000,"GitHub source response too large")
    return strict_json(body)

def source_context(env,today):
    here=identity(env,today)
    source={**here,"run_id":env["SOURCE_RUN"],"workflow_commit":env["SOURCE_SHA"],"date_paris":env["SOURCE_DAY"]}
    valid(RUN(source["run_id"]) and SHA(source["workflow_commit"]) and source["run_id"]!=here["run_id"],"bad separate run")
    token=env["GITHUB_TOKEN"]
    base="/actions/runs/"+source["run_id"]
    run=github_json(token,base)
    jobs=github_json(token,base+"/attempts/1/jobs?per_page=30")
    valid(type(jobs.get("total_count")) is int and jobs["total_count"]==len(jobs["jobs"])<=30,"source job count")
    source_event(run,jobs["jobs"],source)
    return here,source

def main(env):
    today=datetime.now(PARIS).date()
    valid(env["REVIEW_ACK"]=="COOK_REVIEW_ONLY","review-only acknowledgement required")
    _,source=source_context(env,today)
    count=read_review(ReviewReadOnly(Storage(env.get("SEO_OPS_STORAGE_TOKEN"))),source,env["TARGET_CYCLE"],
         (env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),(env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today)
    print(f"PASS: privately validated {count} reviewed seed(s), paid_requests=0.")

if __name__=="__main__":
    try:
        main(os.environ)
    except Exception:
        sys.exit("Cook reviewed seed handoff rejected an unverified receipt. No seed data or paid calls.")
