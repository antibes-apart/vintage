"""Private, offline bridge. No changes to the existing CC-EVID or Identify Agent contracts."""
from collections import Counter, defaultdict
from pathlib import Path
import copy, hashlib, importlib.util, json, os, re, sys, tempfile
ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent
VERSION="CC-IDENTIFY-PSEO-BRIDGE/1"
BASIS="CC-EVID-01/1"
TARGETS={
 "maker_mark":{"underside","marking_detail","lid"},
 "origin_mark":{"underside","marking_detail","lid"},
 "mark_token":{"marking_detail","underside","lid"},
 "dimension":{"measurements"},
 "colour_family":{"overview","interior"},
 "finish":{"overview","interior"},
 "shape":{"overview","underside"},
 "construction":{"lid","underside"}
}
ALLOWED_CUES={"origin_phrase","wordmark_text","length_unit_text","near_wordmark_number"}
HEX=re.compile(r"^[0-9a-f]{64}$")
KEY=re.compile(r"^[a-z0-9-]+(?:/[a-z0-9-]+)+$")

def canonical(data):
    return json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
def sha(raw):
    return hashlib.sha256(raw).hexdigest()
def load(p):
    return json.loads(p.read_bytes())
def rows(p):
    with p.open() as f:
        return [json.loads(l) for l in f if l.strip()]
def save(path,data):
    if not path.parent.is_dir():
        path.parent.mkdir(parents=True, mode=0o700)
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix=".bridge-")
    try:
        with os.fdopen(fd,"wb") as f:f.write(canonical(data)+b"\n")
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
def fresh_snapshot(exporter_path, reviewed, approvals):
    spec=importlib.util.spec_from_file_location("cc_prior_exporter",exporter_path)
    if not spec or not spec.loader:raise ValueError("unavailable legacy exporter")
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
    result=m.build(reviewed,approvals)
    if result["schema_version"]!=BASIS:raise ValueError("legacy schema mismatch")
    return result
def bridge(snapshot):
    if snapshot.get("schema_version")!=BASIS:
        raise ValueError("legacy schema mismatch")
    supported=[]
    scope_for={"specimen-observation":"specimen", "manufacturer-description":"manufacturer-variant",
      "dated-advertisement":"archive-document"}
    property_scopes={"lid-mark":"specimen","lid-construction":"specimen","body-length":"specimen",
      "hands-free-knob":"manufacturer-variant","auto-mijoteur-knob":"manufacturer-variant","documented-year":"archive-document"}
    for x in snapshot["records"]:
        c,p,s=x["claim"], x["page"], x["source"]
        scope=property_scopes.get(c["property_name"])
        if not scope or scope_for.get(c["claim_type"]) != scope or s["image_rights"]!="link-only" or c["review_state"]!="approved" or c["conflicts"]:
            raise ValueError("unsupported evidence or scope")
        # Type labels and exact existing values are carried, never discarded or translated.
        supported.append({"claimId":c["id"],"entityId":x["entity_id"],"property":c["property_name"],"scope":scope,
           "reviewVersion":c["review_version"],"claimType":c["claim_type"],"value":copy.deepcopy(x["claim_value"]),
           "support":c["support"],"uncertainty":c["uncertainty"],"source":{"url":s["url"],"id":s["id"],"rights":"link-only"},
           "page":{"id":p["id"],"locator":p["page_label"]}})
    return {"schema":VERSION,"legacySchema":BASIS,"legacySha256":sha(canonical(snapshot)),
        "visibility":"private-only","records":sorted(supported,key=lambda x:x["claimId"])}
def target(leads, review_roles, normalized):
    images={r["lot_id"]:{x["image_id"]:x for x in r["gallery"]} for r in normalized}
    contexts=defaultdict(set)
    counts=Counter()
    for r in leads:
        if r["lot_id"] not in images:raise ValueError("unknown lot")
        context=r["lot_id"]
        attrs={c["attribute"] for c in r["claims"]}
        contexts[context].update(attrs)
        counts.update(attrs)
    gathered={}
    for rv in review_roles:
        lot, im = rv["lot_id"], rv["image_id"]
        if not HEX.fullmatch(im) or im not in images.get(lot,()) or rv.get("source")!="direct-private-photo-review":
            raise ValueError("unverified image role")
        current=set(rv["roles"])
        acts=sorted(k for k in contexts[lot] if k in TARGETS and TARGETS[k]&current)
        if acts:
            if (lot,im) in gathered:raise ValueError("duplicate reviewed image role")
            gathered[lot,im]={"lot":lot,"image":im,"roles":sorted(current),"attributes":acts}
    return sorted(gathered.values(),key=lambda x:(x["lot"],x["image"])),dict(counts)
def cache_get(cache,image,model,compute):
    if not HEX.fullmatch(image) or not re.fullmatch(r"[a-zA-Z0-9_.:/ -]+",model):raise ValueError("invalid cache key")
    k=sha(canonical([VERSION,image,model]))
    p=cache/(k+".json")
    def validate(out):
        if not isinstance(out,dict) or set(out)!={"cue_candidates","quality","ocr_status","status"}:raise ValueError("invalid cached result")
        if not isinstance(out["cue_candidates"],list):raise ValueError("invalid cache cues")
        for c in out["cue_candidates"]:
            if set(c)!={"kind","id","confidence","source","assertion_status"} or c["kind"] not in ALLOWED_CUES or c["assertion_status"]!="unverified-image-text":
                raise ValueError("invalid evidence cue")
        if out["quality"] is not None and out["quality"].get("palette_scope")!="image-pixels-not-object-color":
            raise ValueError("palette scope mismatch")
        if out["status"]!="analyzed" or out["ocr_status"]!="completed":raise ValueError("incomplete extraction")
    if p.exists():
        r=load(p)
        if set(r)!={"key","image","model","result","resultDigest"} or r["key"]!=k or r["image"]!=image or r["model"]!=model or sha(canonical(r["result"]))!=r["resultDigest"]:
            raise ValueError("cache content mismatch")
        validate(r["result"]);return r["result"],True
    out=compute()
    validate(out)
    save(p,{"key":k,"image":image,"model":model,"result":out,"resultDigest":sha(canonical(out))})
    return out,False

def compare_keys(prior, mapping, evidence):
    """Compare exact keys only. No upgraded counts when baseline or precise support missing."""
    if not isinstance(prior,list):
        return {"baselineRows":None,"comparableKeys":0,"upgradedKeys":0,"status":"exact baseline unavailable"}
    old={}
    for x in prior:
        if not KEY.fullmatch(x.get("key","")) or x["key"] in old:raise ValueError("invalid or duplicate baseline key")
        old[x["key"]]=set(x["claimIds"]) if isinstance(x.get("claimIds"),list) else None
    seen=set(x["claimId"] for x in evidence["records"])
    common=sorted(set(old)&set(mapping))
    upgrades=[]
    for k in common:
        # Reviewer-approved exact mapping: a route-level relationship doesn't identify lots.
        if mapping[k].get("verifiedExact") is not True or old[k] is None:continue
        incoming=set(mapping[k].get("claimIds",()))
        if not incoming or not incoming<=seen:raise ValueError("unproven mapping")
        ids=sorted(incoming-old[k])
        if ids:upgrades.append({"key":k,"newClaimIds":ids})
    return {"baselineRows":len(prior),"comparableKeys":len(common),"upgradedKeys":len(upgrades),"proof":upgrades,"status":"exact baseline compared"}
