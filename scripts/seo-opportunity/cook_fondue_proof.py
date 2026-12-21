"""One authorised December 21 Cook proof. Not a scheduler or reusable spending trigger."""
import base64
from datetime import datetime, timezone
import os
from pathlib import Path
import sys

from cook_dot_origin_evidence import DEPLOY_PATH
from cook_regular_reviewed_research import execute, verify_content
from cook_reviewed_seed_handoff import DIGEST, PARIS, REPO, RUN, SHA, github_json, strict_json, verify_source_for
from cook_private_report import valid

DAY="2026-12-21"
CYCLE="cook-monday-"+DAY
BRANCH="dot/cook-fondue-proof-dec21"
OWNER="antibes-apart"
OWNER_ID=214817199
REPO_ID=1173898307
REQUEST=".github/workflows/cook-fondue-proof-request.yml"
WORKFLOW=REPO+"/.github/workflows/cook-fondue-proof.yml@refs/heads/main"
MARKER="ops/cook-proof-dec21.json"
KNOWN_SOURCE="50706073909"
KNOWN_SITE="1364ff1938f938a2e508e34f44218fbc4497db43"
KNOWN_DEPLOY="50685249904"
KEYS={"PROPOSAL_COMMIT","PROPOSAL_SHA256","REVIEW_COMMIT","REVIEW_SHA256","PLAN_COMMIT","PLAN_SHA256"}
# Only these non-site paths may differ from the verified live Pages release.
SAFE_PREFIXES=(".github/workflows/","scripts/seo-opportunity/","docs/project-brain/features/")

def calendar(now,cycle):
    local=now.astimezone(PARIS)
    valid(cycle==CYCLE and local.date().isoformat()==DAY and 7<=local.hour<18,
          "one-time proof authorization expired or not yet open")
    return now.astimezone(timezone.utc)

def actor(obj):
    return isinstance(obj,dict) and obj.get("id")==OWNER_ID and obj.get("login")==OWNER

def request_run(evt,sha,token,*,api=github_json):
    run_id=str(evt["workflow_run"]["id"])
    valid(evt["action"]=="completed" and RUN(run_id) and evt["repository"]["id"]==REPO_ID,"not a proof request")
    row=api(token,"/actions/runs/"+run_id)
    valid(str(row.get("id"))==run_id and row.get("head_branch")==BRANCH
          and row.get("event")=="push" and row.get("run_attempt")==1
          and row.get("status")=="completed" and row.get("conclusion")=="success"
          and row.get("repository",{}).get("id")==REPO_ID
          and row.get("head_repository",{}).get("id")==REPO_ID
          and row.get("path") in (REQUEST,REQUEST+"@"+BRANCH,REQUEST+"@refs/heads/"+BRANCH)
          and actor(row.get("actor")) and actor(row.get("triggering_actor"))
          and SHA(row.get("head_sha")),"untrusted proof event")
    head=row["head_sha"]
    commit=api(token,"/commits/"+head)
    files=commit["files"]
    valid(commit.get("sha")==head and [x["sha"] for x in commit["parents"]]==[sha]
          and len(files)==1 and files[0].get("filename")==MARKER
          and files[0].get("status")=="added","proof request changed more than its marker")
    entry=api(token,"/contents/"+MARKER+"?ref="+head)
    valid(entry.get("type")=="file" and entry.get("size",10000)<4096
          and entry.get("encoding")=="base64" and entry.get("sha")==files[0].get("sha"),"invalid proof marker")
    pins=strict_json(base64.b64decode(entry["content"]))
    valid(set(pins)==KEYS and all((SHA if k.endswith("_COMMIT") else DIGEST)(v) for k,v in pins.items()),
          "invalid proof marker pins")
    return pins

def deployed(token,current,commit,runid,*,api=github_json):
    valid(commit==KNOWN_SITE and runid==KNOWN_DEPLOY,"only the pinned last live deployment may be reused")
    head=api(token,"/git/ref/heads/main")
    valid(head.get("object",{}).get("sha")==current,"main changed before proof")
    comparison=api(token,"/compare/"+commit+"..."+current+"?per_page=100")
    changed=comparison.get("files",[])
    valid(comparison.get("status")=="ahead" and comparison.get("merge_base_commit",{}).get("sha")==commit
          and type(comparison.get("total_commits")) is int and 0<comparison["total_commits"]<100
          and 0<len(changed)<100 and all(row.get("filename","").startswith(SAFE_PREFIXES)
          and not row.get("previous_filename") for row in changed),"site content changed since the last live deployment")
    row=api(token,"/actions/runs/"+runid)
    valid(str(row.get("id"))==runid and row.get("head_sha")==commit and row.get("head_branch")=="main"
          and row.get("event")=="push" and row.get("path") in (DEPLOY_PATH,DEPLOY_PATH+"@main",DEPLOY_PATH+"@refs/heads/main")
          and row.get("repository",{}).get("id")==REPO_ID and row.get("status")=="completed"
          and row.get("conclusion")=="success","last live deployment not verified")
    attempt=row.get("run_attempt")
    valid(type(attempt) is int and RUN(str(attempt)),"unverified deployment attempt")
    jobs=api(token,"/actions/runs/"+runid+f"/attempts/{attempt}/jobs?per_page=30")
    rows=jobs["jobs"]
    by_name={j["name"]:j["conclusion"] for j in rows}
    valid(jobs["total_count"]==len(rows)==len(by_name)<=30 and
          all(by_name.get(j)=="success" for j in ("tests / test","build","deploy")),"last Pages attempt did not deploy")
    return attempt

def main(env):
    now=calendar(datetime.now(timezone.utc),CYCLE)
    sha=env["GITHUB_SHA"]
    r=env["GITHUB_RUN_ID"]
    valid(env["GITHUB_REPOSITORY"]==REPO and env["GITHUB_REF"]=="refs/heads/main"
          and env["GITHUB_EVENT_NAME"]=="workflow_run" and env["GITHUB_RUN_ATTEMPT"]=="1"
          and env["GITHUB_WORKFLOW_REF"]==WORKFLOW and env["GITHUB_WORKFLOW_SHA"]==sha
          and SHA(sha) and RUN(r),"invalid trusted proof execution")
    with Path(env["GITHUB_EVENT_PATH"]).open("rb") as f:
        event=strict_json(f.read(500001))
    pins=request_run(event,sha,env["GITHUB_TOKEN"])
    here={"schema_version":1,"project":"cook-and-collect","date_paris":DAY,
          "source_repo":REPO,"run_id":r,"attempt":1,"workflow_commit":sha}
    e={**env,**pins,"SOURCE_RUN":KNOWN_SOURCE,"SOURCE_SHA":KNOWN_SITE,"SOURCE_DAY":DAY,"TARGET_CYCLE":CYCLE}
    ctx=verify_source_for(e,now.astimezone(PARIS).date(),here)

    def verify_selected(doc,selection,token):
        valid(selection.locales==(("BE","fr"),("FR","fr"))
              and all(url and "fondue" in url for url in selection.private_owner_urls),
              "one-time proof only permits the two reviewed fondue markets")
        return verify_content(doc,selection,token,deploy=lambda token,commit,run:deployed(token,sha,commit,run))

    return execute(e,known_context=ctx,workflow=WORKFLOW,calendar=calendar,site_commit=KNOWN_SITE,
                   request_cap=2,verify=verify_selected)

if __name__=="__main__":
    try:
        result=main(os.environ)
        print(f"PASS: paid_requests={result['paid_requests']} private settlement recorded")
    except Exception:
        sys.exit("Cook one-time proof did not complete. Check private settlement before further action.")
