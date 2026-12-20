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

def require(value):
    if not value:
        raise ValueError("invalid or unverified staged Pages input")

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

def named_artifact(token, run, commit, name, *, api=github_json):
    require(RUN.fullmatch(run) and SHA.fullmatch(commit) and re.fullmatch(r"[a-z0-9-]+",name))
    endpoint=f"/actions/runs/{run}/artifacts?name={name}&per_page=2"
    result=api(token,endpoint)
    if result.get("total_count")==0:
        time.sleep(2) # official artifact metadata may appear shortly after upload
        result=api(token,endpoint)
    rows=result["artifacts"]
    require(result["total_count"]==len(rows)==1)
    item=rows[0]; run_meta=item["workflow_run"]
    require(type(item["id"]) is int and item["id"]>0 and item["name"]==name and item["expired"] is False
            and type(item["size_in_bytes"]) is int and item["size_in_bytes"]>0
            and str(run_meta["id"])==run and run_meta["head_sha"]==commit and run_meta["head_branch"]=="main"
            and run_meta["repository_id"]==1173898307 and run_meta["head_repository_id"]==1173898307
            and item["digest"].startswith("sha256:") and DIGEST(item["digest"][7:]))
    return {"id":item["id"],"name":name,"digest":item["digest"],"size_in_bytes":item["size_in_bytes"]}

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
    require(len(argv)==2)
    stage,output=map(Path,argv)
    require(not output.resolve().is_relative_to(stage.resolve()) and not output.exists())
    require(subprocess.run(["git","rev-parse","HEAD"],check=True,capture_output=True,text=True).stdout.strip()==env["GITHUB_SHA"])
    run,attempt,commit=env["GITHUB_RUN_ID"],env["GITHUB_RUN_ATTEMPT"],env["GITHUB_SHA"]
    require(env["GITHUB_REF"]=="refs/heads/main")
    artifact=named_artifact(env["GITHUB_TOKEN"],run,commit,f"github-pages-{run}-{attempt}")
    index=build_index(stage,env["GITHUB_REPOSITORY"],commit,run,attempt,tracked_sources(),artifact)
    data=(json.dumps(index,ensure_ascii=False,sort_keys=True,allow_nan=False)+"\n").encode()
    require(len(data)<=MAX_INDEX)
    with output.open("xb") as f:
        f.write(data)
    print(f"PASS: built compact staging-only content index ({len(index['rows'])} public HTML entries). No origin claim.")

if __name__=="__main__":
    try:
        main(sys.argv[1:],os.environ)
    except Exception:
        sys.exit("Cook Pages content index not produced; no private data logged.")
