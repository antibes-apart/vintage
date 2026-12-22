"""Emit a compact content index from exactly the staged GitHub Pages tree."""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit

from cook_dot_origin_evidence import HeadSignals, MAX_BODY
from cook_reviewed_seed_handoff import DIGEST, github_json

REPO="antibes-apart/vintage"
MAX_ROWS=5000
MAX_INDEX=2_000_000
SAFE_REL=re.compile(r"(?:[a-zA-Z0-9][a-zA-Z0-9_-]*/)*[a-zA-Z0-9][a-zA-Z0-9_.-]*\.html",re.ASCII)
SHA=re.compile(r"[a-f0-9]{40}")
RUN=re.compile(r"[1-9][0-9]{0,19}")

class IndexFailure(ValueError):
    """Fixed diagnostic codes only; never interpolate external values."""
    pass

METADATA_DELAYS=(2,4,8)

def require(value, code="STAGED_INPUT_INVALID"):
    if not value:
        raise IndexFailure(code)

class ContentSignals(HeadSignals):
    def __init__(self):
        super().__init__()
        self.label=None
        self.text=[]
        self.title=""
        self.headings=[]
    def handle_starttag(self,tag,attrs):
        super().handle_starttag(tag,attrs)
        if self.label is None and (tag in ("h1","h2") or tag=="title" and self.in_head):
            self.label=tag
            self.text=[]
    def handle_data(self,data):
        if self.label:
            self.text.append(data)
    def handle_endtag(self,tag):
        if tag==self.label:
            text=" ".join(" ".join(self.text).split())[:120]
            if text and tag=="title":
                self.title=text
            elif text and len(self.headings)<12:
                self.headings.append(text)
            self.label=None
        super().handle_endtag(tag)

def tracked_sources():
    raw=subprocess.run(["git","ls-files","-z"],check=True,capture_output=True).stdout
    return set(raw.decode("utf-8").split("\x00"))

def pin_source(path,tracked):
    paths=[path]
    match=re.fullmatch(r"[a-z]{2}/archive/([a-z0-9-]+)\.html",path)
    if match:
        paths.append(f"archive/{match[1]}/info.json")
    return [p for p in paths if p in tracked]

def named_artifact(token, run, commit, name, *, api=github_json, sleep=time.sleep):
    require(RUN.fullmatch(run) and SHA.fullmatch(commit) and
            re.fullmatch(r"[a-z0-9-]+",name),"ARTIFACT_REQUEST_INVALID")
    endpoint=f"/actions/runs/{run}/artifacts?name={name}&per_page=2"
    for attempt in range(len(METADATA_DELAYS)+1):
        try:
            result=api(token,endpoint)
        except Exception:
            # A transport/auth/rate-limit error is not artifact readiness.
            # Do not log the URL, token, body or exception message; no retry.
            raise IndexFailure("ARTIFACT_METADATA_API") from None
        require(isinstance(result,dict) and type(result.get("total_count")) is int
                and isinstance(result.get("artifacts"),list)
                and result["total_count"]==len(result["artifacts"]),
                "ARTIFACT_METADATA_SHAPE")
        rows=result["artifacts"]
        if rows:
            require(len(rows)==1 and isinstance(rows[0],dict),
                    "ARTIFACT_METADATA_AMBIGUOUS")
            item=rows[0]; run_meta=item.get("workflow_run")
            # All identity checks remain mandatory before retrying incomplete
            # upload metadata. Positive contradictions never trigger retries.
            require(type(item.get("id")) is int and item["id"]>0
                    and item.get("name")==name and item.get("expired") is False
                    and isinstance(run_meta,dict)
                    and str(run_meta.get("id"))==run
                    and run_meta.get("head_sha")==commit
                    and run_meta.get("head_branch")=="main"
                    and run_meta.get("repository_id")==1173898307
                    and run_meta.get("head_repository_id")==1173898307,
                    "ARTIFACT_IDENTITY_MISMATCH")
            size=item.get("size_in_bytes")
            digest=item.get("digest")
            require(size is None or type(size) is int and size>=0,
                    "ARTIFACT_SIZE_INVALID")
            require(digest is None or digest=="" or
                    isinstance(digest,str) and digest.startswith("sha256:") and DIGEST(digest[7:]),
                    "ARTIFACT_DIGEST_INVALID")
            if size and digest:
                return {"id":item["id"],"name":name,"digest":digest,"size_in_bytes":size}
        # Only an absent exact named artifact, or an identity-verified artifact
        # with absent digest/zero size, is considered metadata not ready.
        if attempt==len(METADATA_DELAYS):
            raise IndexFailure("ARTIFACT_METADATA_NOT_READY")
        sleep(METADATA_DELAYS[attempt])


def build_index(stage, repo, commit, run, attempt, tracked, pages_artifact):
    require(repo==REPO and SHA.fullmatch(commit) and RUN.fullmatch(run) and RUN.fullmatch(attempt))
    require(stage.is_dir() and not stage.is_symlink()
            and pages_artifact.get("name")==f"github-pages-{run}-{attempt}"
            and type(pages_artifact.get("id")) is int and pages_artifact["id"]>0
            and pages_artifact.get("digest","").startswith("sha256:") and DIGEST(pages_artifact["digest"][7:]))
    pages=sorted(stage.rglob("*.html"))
    require(0<len(pages)<=MAX_ROWS)
    table={}
    for path in pages:
        rel=path.relative_to(stage).as_posix()
        if not SAFE_REL.fullmatch(rel) or path.is_symlink() or any(
                (stage/Path(*Path(rel).parts[:i])).is_symlink() for i in range(1,len(Path(rel).parts))):
            continue
        with path.open("rb") as f:
            raw=f.read(MAX_BODY+1)
        if not raw or len(raw)>MAX_BODY:
            continue
        page=ContentSignals()
        try:
            page.feed(raw.decode("utf-8"))
        except (ValueError,TypeError):
            continue
        if page.head_count!=1 or len(page.canonicals)!=1 or not isinstance(page.canonicals[0],str):
            continue
        can=urlsplit(page.canonicals[0])
        if can.scheme!="https" or can.netloc!="cookandcollect.eu" or can.query or can.fragment:
            continue
        table[rel]={"canonical":page.canonicals[0],"markup_indexable":not page.noindex,
                    "body_sha256":hashlib.sha256(raw).hexdigest(),"tracked_inputs":pin_source(rel,tracked),
                    "title":page.title,"headings":page.headings}
    require(table)
    return {"schema":"cook-pages-content-index/1","repository":repo,"website_commit":commit,
            "deployment_run":run,"deployment_attempt":int(attempt),"pages_artifact":pages_artifact,
            "publication_authorized":False,"rows":table}

def main(argv,env):
    require(len(argv)==2,"INDEX_ARGUMENTS_INVALID")
    stage,output=map(Path,argv)
    require(not output.resolve().is_relative_to(stage.resolve()) and not output.exists(),
            "INDEX_OUTPUT_PATH_INVALID")
    require(subprocess.run(["git","rev-parse","HEAD"],check=True,capture_output=True,text=True).stdout.strip()==env["GITHUB_SHA"],
            "INDEX_SOURCE_HEAD_MISMATCH")
    run,attempt,commit=env["GITHUB_RUN_ID"],env["GITHUB_RUN_ATTEMPT"],env["GITHUB_SHA"]
    require(env["GITHUB_REF"]=="refs/heads/main","INDEX_SOURCE_REF_MISMATCH")
    artifact=named_artifact(env["GITHUB_TOKEN"],run,commit,f"github-pages-{run}-{attempt}")
    index=build_index(stage,env["GITHUB_REPOSITORY"],commit,run,attempt,tracked_sources(),artifact)
    data=(json.dumps(index,ensure_ascii=False,sort_keys=True,allow_nan=False)+"\n").encode()
    require(len(data)<=MAX_INDEX,"INDEX_SIZE_LIMIT")
    with output.open("xb") as f:
        f.write(data)
    print(f"PASS: built compact staging-only content index ({len(index['rows'])} public HTML entries). No origin claim.")

if __name__=="__main__":
    try:
        main(sys.argv[1:],os.environ)
    except IndexFailure as exc:
        sys.exit("Cook Pages content index not produced ["+str(exc)+"]; no private data logged.")
    except Exception:
        sys.exit("Cook Pages content index not produced [INDEX_UNEXPECTED]; no private data logged.")
