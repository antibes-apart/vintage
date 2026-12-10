"""Private archive corpus triage. No publishing or raw transaction field reads."""
import argparse, collections, hashlib, io, json, sqlite3, zipfile
from pathlib import Path
from PIL import Image,ImageOps

RANGES=[(51,200),(201,400),(401,600),(601,800),(801,1000),(1001,1218)]
LEADS={"capacity","colour_family","construction","designer","dimension","finish","handle_type","historical_colour_name","lid_type","maker_mark","mark_token","material","model_collection","origin_mark","shape","weight"}

def fromjson(p):return json.loads(Path(p).read_text())
def canonical(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()
def digest(x):return hashlib.sha256(x).hexdigest()
def db(p):return sqlite3.connect(Path(p).resolve().as_uri()+"?mode=ro",uri=True)
def dhash(img):
    l=list(img.convert("L").resize((9,8),Image.Resampling.BILINEAR).getdata())
    return sum((l[i]>l[i+1])<<j for j,i in enumerate(k for k in range(72) if k%9<8))
def safe_dir(p):
    p.mkdir(mode=0o700,parents=True,exist_ok=False)
def run(raw,enriched,normalized,images,packages,patch,first,out,upper=1218, previous=None):
    raw,enriched,normalized,images,packages,patch,first,out=map(Path,(raw,enriched,normalized,images,packages,patch,first,out))
    safe_dir(out)
    with db(raw) as sql, db(enriched) as evidence:
        sequence=sql.execute("select position,object_id from import_progress order by position").fetchall()
        canonical_lots={lot for _,lot in sequence}
        norm={j["lot_id"]:j for j in map(json.loads,normalized.open())}
        assert len(sequence)==len(norm)==1218 and canonical_lots==set(norm)
        assert [x for x,_ in sequence]==list(range(1,1219))
        evidence_map=collections.defaultdict(dict)
        for lot,a,c in evidence.execute("select lot_id,attribute,coverage from attributes"):
            if c=="lead_present" and a in LEADS:evidence_map[lot][a]=[]
        for lot,a,v,c in evidence.execute("select lot_id,attribute,value_json,confidence from observations"):
            if a in evidence_map[lot] and c in {"catalogue_lead","unresolved_label"}:evidence_map[lot][a].append(v)
    index=fromjson(images)
    first_records={p["position"]:p for p in fromjson(first)["records"]}
    sealed={i:{"decision":x["decision"], **({"slug":x["slug"]} if x["decision"]=="eligible" else {})} for i,x in first_records.items()}
    duplicates=collections.Counter(k for _,lot in sequence if _<=upper for k in {p["image_id"] for p in norm[lot]["gallery"]})
    prior_imgs={p["image_id"] for i,lot in sequence if i in sealed and sealed[i]["decision"]=="eligible" for p in norm[lot]["gallery"]}
    caches={}; processed=0; cached=0; considered=0
    prev={x["position"]:x for x in fromjson(previous)["rows"]} if previous else {}
    pack={}
    def photo(p):
        key=p["image_id"]
        if key in caches:return caches[key]
        it=index.get(p["path"])
        if not it:return None
        name=it["zip"];assert name==Path(name).name
        if name not in pack:pack[name]=zipfile.ZipFile(packages/name if (packages/name).exists() else patch.parent/name)
        try:
            src=pack[name].read(it["member"]);assert digest(src)==key and len(src)==it["size"]
            with Image.open(io.BytesIO(src)) as op:
                m=ImageOps.exif_transpose(op);m.load();w,h=m.size
                d=dict(seq=p["seq"],width=w,height=h,bytes=len(src),similarity_hash=f"{dhash(m):016x}")
        except (OSError,ValueError,KeyError,AssertionError):d=None
        caches[key]=d
        return d
    rows=[]
    for i,lot in sequence:
        if i>upper:break
        rec=norm[lot]; g=rec["gallery"]; maker=rec["brand"]["id"]; cat=rec["category"]["id"]; kind=rec["units"]["kind"]
        evid=evidence_map[lot]; flags=set()
        if any(duplicates[z["image_id"]]>1 for z in g):flags.add("shared-exact-source-byte-lead")
        if i>50 and any(z["image_id"] in prior_imgs for z in g):flags.add("may-overlap-published-specimen")
        token=digest(canonical([i,maker,cat,kind,sorted(evid.items()),[(z["seq"],z["image_id"]) for z in g],sorted(flags)]))
        if i in prev and prev[i]["revision"]==token:
            rows.append(prev[i]);cached+=1; continue
        processed+=1
        views=[]
        if i>50 and g:
            # One representative plus one downstream gallery view, no machine role claim.
            prefer=[g[0]]
            for j in (len(g)//2,len(g)-1):
                if g[j]["image_id"] not in {x["image_id"] for x in prefer}:prefer.append(g[j])
            for z in prefer:
                considered+=1
                m=photo(z)
                if m:views.append({**m,"seq":z["seq"]})
        if i in sealed:
            state="previously-published" if sealed[i]["decision"]=="eligible" else "previously-held"
        elif not cat or not g:state="insufficient-structured-evidence"
        elif flags:state="duplicate-review"
        elif kind not in {"declared_single","unknown"}:state="set-or-component-review"
        elif not views or views[0]["seq"]!=g[0]["seq"] or min(views[0]["width"],views[0]["height"])<140:state="photo-quality-review"
        else:state="private-candidate-needs-content-and-rights-review"
        rows.append({"position":i,"maker_lead":maker,"category_lead":cat,"unit_status":kind,
            "gallery_count":len(g),"visual_samples":views,"evidence_axes":sorted(evid),"flags":sorted(flags),
            "disposition":state,"revision":token,**({"public_slug":sealed[i]["slug"]} if i in sealed and "slug" in sealed[i] else {})})
    for z in pack.values():z.close()
    states=lambda xs:dict(sorted(collections.Counter(z["disposition"] for z in xs).items()))
    phases=[{"step":i+111,"start":a,"end":min(b,upper),"lots":len(xs),"by_disposition":states(xs)} for i,(a,b) in enumerate(RANGES) if a<=upper for xs in [[z for z in rows if a<=z["position"]<=b]]]
    sumdata={"processed_after_50":max(0,upper-50),"rows":len(rows),"new_public_records":0,"decoded_sample_occurrences":sum(len(r['visual_samples']) for r in rows),"unique_hash_validation_work":len(caches),"sample_requests_current_run":considered,
             "incremental_cache_reused":cached,"recomputed_rows":processed,"states":states(rows),"phases":phases,
             "range_has_release_rights":False,"note":"All imagery and classification are private leads. Marking, rights, near matches, object count and page eligibility cannot be inferred. No publication."}
    for path,value in (("summary.json",sumdata),("ledger.json",{"summary":sumdata,"rows":rows})):
        (out/path).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+"\n")
    return sumdata

if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("raw","enriched","normalized","images","packages","patch","first","out"):p.add_argument("--"+k,required=True)
    p.add_argument("--upper",type=int,default=1218)
    p.add_argument("--previous")
    a=p.parse_args()
    print(json.dumps(run(**vars(a)),ensure_ascii=False))
