"""Repository-only keyword research evidence from exact GitHub Pages build output."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

from cook_dot_origin_evidence import MAX_AGE, current_deployment
from cook_dynamic_discovery import landing
from cook_pages_content_index import MAX_INDEX, named_artifact, pin_source
from cook_private_report import valid
from cook_reviewed_seed_handoff import DIGEST, RUN, SHA, private_json, strict_json

FILE="cook-pages-content-index.json"
MAX_ZIP=3_000_000

def validate_snapshot_index(zipped_file, index_artifact, pages_commit, run, attempt=1):
    """Dot uses the authorized GitHub artifact download; no site network fetch."""
    valid(type(attempt) is int and RUN(str(attempt)),"invalid Pages deployment attempt")
    expected_name=f"cook-pages-content-{run}-{attempt}"
    valid(index_artifact["name"]==expected_name and index_artifact["digest"].startswith("sha256:")
          and DIGEST(index_artifact["digest"][7:]),"wrong compact GitHub artifact")
    p=Path(zipped_file)
    with p.open("rb") as f:
        blob=f.read(MAX_ZIP+1)
    valid(len(blob)<=MAX_ZIP and len(blob)==index_artifact["size_in_bytes"]
          and sha256(blob).hexdigest()==index_artifact["digest"][7:],"compact GitHub archive hash mismatch")
    from io import BytesIO
    with ZipFile(BytesIO(blob)) as archive:
        members=archive.infolist()
        valid(len(members)==1 and members[0].filename==FILE and 0<members[0].file_size<=MAX_INDEX,
              "invalid compact GitHub archive shape")
        with archive.open(members[0]) as z:
            source=z.read(MAX_INDEX+1)
    valid(len(source)<=MAX_INDEX,"content index too large")
    index=strict_json(source)
    valid(index.get("schema")=="cook-pages-content-index/1" and index.get("repository")=="antibes-apart/vintage"
          and index.get("website_commit")==pages_commit and index.get("deployment_run")==run
          and type(index.get("deployment_attempt")) is int and index["deployment_attempt"]==attempt and index.get("publication_authorized") is False
          and isinstance(index.get("rows"),dict),"repository snapshot identity mismatch")
    validate_pages_artifact(index["pages_artifact"],run,attempt)
    return index,sha256(source).hexdigest()

def validate_pages_artifact(meta,run,attempt=1):
    valid(isinstance(meta,dict) and set(meta)=={"id","name","digest","size_in_bytes"}
          and type(meta["id"]) is int and meta["id"]>0 and meta["name"]==f"github-pages-{run}-{attempt}"
          and type(meta["size_in_bytes"]) is int and meta["size_in_bytes"]>0
          and meta["digest"].startswith("sha256:") and DIGEST(meta["digest"][7:]),
          "exact Pages packaging identity required")

def author_checks(index, owner_urls, *, locales=None, owner_languages=None):
    if locales is None:
        locales=(("FR","fr"),)*len(owner_urls)
    valid(len(locales)==len(owner_urls),"missing localized content binding")
    if owner_languages is None:
        owner_languages=tuple(locale[1] for locale in locales)
    valid(len(owner_languages)==len(owner_urls) and all(language in ("fr","en") for language in owner_languages),
          "missing reviewed repository owner language")
    checks=[]
    for wanted,language in zip(owner_urls,owner_languages):
        if wanted is None:
            checks.append({"purpose":"new_intent_research_only","url":None,"publication_authorized":False})
            continue
        valid(landing(wanted,language=language),"unsupported reviewed repository route")
        rel=urlsplit(wanted).path.removeprefix("/")
        row=index["rows"].get(rel)
        valid(isinstance(row,dict) and row.get("canonical")==wanted and row.get("markup_indexable") is True
              and DIGEST(row.get("body_sha256")) and isinstance(row.get("tracked_inputs"),list),
              "built canonical content is missing or excluded")
        refs=row["tracked_inputs"]
        valid(all(isinstance(x,str) for x in refs)
              and refs==pin_source(rel,set(refs)),"invalid tracked content provenance")
        checks.append({"purpose":"repository_content_only","url":wanted,"staged_path":rel,
                       "canonical":wanted,"body_sha256":row["body_sha256"],"tracked_inputs":refs,
                       "markup_indexable":True,"public_host_verified":False,"publication_authorized":False})
    return checks

def repository_evidence(store, control, prepared, source, now, token, *,
                        deployment=current_deployment, get_artifact=named_artifact):
    path="budget/site-evidence/"+prepared.cycle+".json"
    doc=private_json(store,path,control["site_evidence_commit"],control["site_evidence_sha256"])
    fields={"schema","verifier","purpose","source_identity","cycle","review_commit","review_sha256",
            "website_commit","deployment_run","verified_at_utc","checks","publication_authorized",
            "pages_artifact","index_artifact","index_content_sha256","public_host_verified"}
    valid(set(doc)==fields and doc["schema"]=="cook-dot-repository-content/1"
          and doc["verifier"]=="dot_private_editorial_review" and doc["purpose"]=="keyword_research_only"
          and doc["source_identity"]==source and doc["cycle"]==prepared.cycle
          and doc["review_commit"]==prepared.review_commit and doc["review_sha256"]==prepared.review_sha256
          and doc["website_commit"]==control["website_commit"] and doc["deployment_run"]==control["deployment_run"]
          and doc["publication_authorized"] is False and doc["public_host_verified"] is False
          and DIGEST(doc["index_content_sha256"]),"repository evidence does not bind this exact protected review")
    checked=datetime.fromisoformat(doc["verified_at_utc"])
    valid(checked.utcoffset()==timedelta(0) and timedelta(0)<=now.astimezone(timezone.utc)-checked<=MAX_AGE,
          "repository receipt expired")
    run,commit=doc["deployment_run"],doc["website_commit"]
    valid(RUN(run) and SHA(commit),"invalid deployed repository source")
    rows=doc["checks"]
    valid(isinstance(rows,list) and len(rows)==len(prepared.private_owner_urls)==len(prepared.locales),
          "incomplete repository checklist")
    verified=set()
    owner_languages=getattr(prepared,"owner_languages",()) or tuple(locale[1] for locale in prepared.locales)
    valid(len(owner_languages)==len(rows) and all(language in ("fr","en") for language in owner_languages),
          "missing reviewed repository owner language")
    for wanted,row,language in zip(prepared.private_owner_urls,rows,owner_languages):
        if wanted is None:
            valid(row=={"purpose":"new_intent_research_only","url":None,"publication_authorized":False},
                  "new intent has no production target")
            verified.add(None)
            continue
        required={"purpose","url","staged_path","canonical","body_sha256","tracked_inputs","markup_indexable",
                  "public_host_verified","publication_authorized"}
        valid(isinstance(row,dict) and set(row)==required and landing(wanted,language=language) and row["url"]==wanted
              and row["purpose"]=="repository_content_only" and row["canonical"]==wanted
              and row["staged_path"]==urlsplit(wanted).path.removeprefix("/") and DIGEST(row["body_sha256"])
              and row["markup_indexable"] is True and row["public_host_verified"] is False
              and row["publication_authorized"] is False and isinstance(row["tracked_inputs"],list)
              and all(isinstance(p,str) for p in row["tracked_inputs"])
              and row["tracked_inputs"]==pin_source(row["staged_path"],set(row["tracked_inputs"])),
              "invalid selected built content or attempted publication claim")
        verified.add(wanted)
    attempt=deployment(token,commit,run)
    validate_pages_artifact(doc["pages_artifact"],run,attempt)
    official_pages=get_artifact(token,run,commit,f"github-pages-{run}-{attempt}")
    valid(official_pages==doc["pages_artifact"],"Pages artifact identity/digest moved or expired")
    official=get_artifact(token,run,commit,f"cook-pages-content-{run}-{attempt}")
    valid(official==doc["index_artifact"],"compact artifact identity/digest moved or expired")
    return frozenset(verified),checked+MAX_AGE
