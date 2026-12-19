"""Read-only observer of an explicitly selected hosted synthetic fixture."""
import argparse
import hashlib
import json
import os
import pathlib
import re
import urllib.request

from handoff_rehearsal import artifact, MAX_ARTIFACT

REPO = "antibes-apart/vintage"
API = f"https://api.github.com/repos/{REPO}/actions"
PATH = ".github/workflows/seo-opportunity-pilot.yml"
NAME = "cook-handoff-fixture"
REPO_ID = 1173898307
MAX_DOWNLOAD = 128 * 1024
MAX_META = 128 * 1024
HEX40 = re.compile(r"[a-f0-9]{40}", re.ASCII)
HEX64 = re.compile(r"[a-f0-9]{64}", re.ASCII)
ID = re.compile(r"[1-9][0-9]{0,15}", re.ASCII)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def exact_id(value):
    if not isinstance(value,str) or not ID.fullmatch(value):
        raise ValueError("An explicit numeric GitHub ID is required")
    return int(value)

def safe_json(request,token):
    opener=urllib.request.build_opener(NoRedirect())
    headers={"Authorization":"Bearer "+token, "Accept":"application/vnd.github+json"}
    with opener.open(urllib.request.Request(request,headers=headers),timeout=15) as result:
        raw=result.read(MAX_META+1)
    if len(raw)>MAX_META:
        raise ValueError("GitHub metadata exceeded limit")
    return json.loads(raw)

def select(run_id,artifact_id,head,run,listing):
    rn=exact_id(run_id)
    an=exact_id(artifact_id)
    if not isinstance(head,str) or not HEX40.fullmatch(head):
        raise ValueError("Exact head SHA required")
    if (run.get("id")!=rn or run.get("head_sha")!=head or run.get("path")!=PATH
            or run.get("status")!="completed" or run.get("conclusion")!="success"
            or run.get("repository",{}).get("full_name")!=REPO
            or run.get("event") not in {"pull_request","workflow_dispatch"}):
        raise ValueError("Run is not an exact completed successful Cook fixture")
    attempt=run.get("run_attempt")
    if type(attempt) is not int or not 1<=attempt<=1000:
        raise ValueError("Unusable workflow attempt")
    rows=listing.get("artifacts")
    if not isinstance(rows,list) or len(rows)>10:
        raise ValueError("Artifact metadata response exceeded selection limit")
    matches=[row for row in rows if row.get("id")==an]
    if len(matches)!=1:
        raise ValueError("No exact artifact in this run")
    row=matches[0]
    digest=row.get("digest","")
    size=row.get("size_in_bytes")
    if (row.get("name")!=NAME or row.get("expired") is not False
            or not isinstance(digest,str) or not digest.startswith("sha256:")
            or not HEX64.fullmatch(digest[7:]) or type(size) is not int
            or not 0<size<=MAX_DOWNLOAD
            or row.get("workflow_run",{}).get("repository_id")!=REPO_ID
            or row.get("workflow_run",{}).get("head_repository_id")!=REPO_ID
            or row.get("workflow_run",{}).get("id")!=rn
            or row.get("workflow_run",{}).get("head_sha")!=head):
        raise ValueError("Artifact is not a bounded exact synthetic fixture")
    return {"run_id":run_id,"artifact_id":artifact_id,"head_sha":head,
            "fixture_id":f"handoff-{rn}-{attempt}","archive_sha256":digest[7:]}

def inspect(selected,receipt,path):
    if not isinstance(receipt,str) or not HEX64.fullmatch(receipt):
        raise ValueError("Independent READY receipt digest required")
    if not path.is_file() or path.is_symlink() or path.name!="ready.json":
        raise ValueError("Only the expected ordinary READY file can be read")
    with path.open("rb") as stream:
        raw=stream.read(MAX_ARTIFACT+1)
    if len(raw)>MAX_ARTIFACT or hashlib.sha256(raw).hexdigest()!=receipt:
        raise ValueError("READY failed byte limit or exact receipt digest")
    document=artifact(json.loads(raw))
    if document["run_id"]!=selected["fixture_id"]:
        raise ValueError("READY belongs to a different run or attempt")
    return {"status":"PASS","kind":"synthetic_read_only","run_id":selected["run_id"],
            "artifact_id":selected["artifact_id"],"candidate_count":len(document["candidate_ids"]),
            "receipt_sha256":receipt,"publish_enabled":False,"dispatch_enabled":False,"paid_requests":0}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-id",required=True)
    parser.add_argument("--artifact-id",required=True)
    parser.add_argument("--head",required=True)
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--lookup",action="store_true")
    group.add_argument("--ready-file",type=pathlib.Path)
    parser.add_argument("--metadata",required=True,type=pathlib.Path)
    parser.add_argument("--receipt-sha256")
    args=parser.parse_args()
    try:
        if args.lookup:
            if (os.getenv("GITHUB_REPOSITORY")!=REPO or os.getenv("GITHUB_REF")!="refs/heads/main"
                    or os.getenv("GITHUB_EVENT_NAME")!="workflow_dispatch"
                    or os.getenv("SEO_HANDOFF_OBSERVE_ACK")!="FIXTURE_READ_ONLY"):
                raise ValueError("Protected manual main dispatch required")
            rn=exact_id(args.run_id)
            exact_id(args.artifact_id)
            token=os.environ["GH_TOKEN"]
            run=safe_json(f"{API}/runs/{rn}",token)
            files=safe_json(f"{API}/runs/{rn}/artifacts?name={NAME}&per_page=10",token)
            out=select(args.run_id,args.artifact_id,args.head,run,files)
            args.metadata.write_text(json.dumps(out),encoding="utf-8")
        else:
            if args.metadata.stat().st_size>MAX_META:
                raise ValueError("Selection metadata exceeded limit")
            verified=json.loads(args.metadata.read_text(encoding="utf-8"))
            if (verified["run_id"],verified["artifact_id"],verified["head_sha"])!=(args.run_id,args.artifact_id,args.head):
                raise ValueError("Exact selection changed")
            print(json.dumps(inspect(verified,args.receipt_sha256,args.ready_file),sort_keys=True))
    except Exception:
        parser.exit(1,"Observer rejected the selection or receipt; all raw data withheld.\n")

if __name__=="__main__":
    main()
