"""Private archive promotion. Emits only the existing archive builder's public contract."""
import argparse, collections, hashlib, io, json, os, re, sqlite3, zipfile
from pathlib import Path
from PIL import Image, ImageOps

SAFE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
SENSITIVE = re.compile(r"@|https?://|catawiki|\b(?:buyer|acheteur|besteller|k[eä]ufer|order\s*(?:id|no|number)|commande\s*n[o°]|IBAN|shipping address|adresse de livraison)\b|(?:\d[ .-]?){8,}|[€$£]", re.I)
ROLES = {"overview", "interior", "underside", "lid", "detail", "side"}
BRANDS = {"le-creuset","cousances","staub","copper","other"}
CATEGORIES = {"Cocottes","Skillets & Pans","Saucepans & Casseroles","Baking & Serving Dishes","Terrines","Grill Pans","Fondues","Tea Light Holders","Copper","Spare Parts","Ice Buckets","Other"}

def digest(x): return hashlib.sha256(x).hexdigest()
def read(p): return json.loads(p.read_text())
def dump(p,x):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(x,ensure_ascii=False,indent=2,sort_keys=True)+"\n")
def stamp(x):
    return digest(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode())
def bi(x):
    if set(x)!={"en","fr"} or any(not isinstance(v,str) or not v.strip() or SENSITIVE.search(v) for v in x.values()):
        raise ValueError("Invalid bilingual or sensitive public text")
    return x
def prior_matches(gallery, known):
    """Hash matches are review leads only; no automatic object merge."""
    return sorted({z for p in gallery for z in known.get(p["image_id"],[])})
def authorized(policy, catalogue_sha, limit, start=1):
    return (policy.get("schema")=="cc.archive-rights/1" and policy.get("decision")=="first-party-only"
            and policy.get("receipt") and policy.get("catalogue_sha256")==catalogue_sha
            and policy.get("positions")==list(range(start,limit+1))
            and set(policy.get("permissions",())) in ({"original-photos"}, {"original-photos","original-descriptions"})
            and set(policy.get("excluded_classes",()))=={"third-party","unknown-origin","buyer-data"})
def pick(gallery,spec,excludes,preview=False):
    byseq={p["seq"]:p for p in gallery}; results=[]; seen=set(); roles=set()
    for entry in spec:
        if set(entry)!={"seq","role","alt","origin"} or entry["origin"]!=("private-evidence-preview" if preview else "first-party-review") or entry["role"] not in ROLES: continue
        p=byseq.get(entry["seq"]); alt=bi(entry["alt"])
        if not p or p["image_id"] in excludes or p["image_id"] in seen or entry["role"] in roles: continue
        results.append((p,entry["role"],alt));seen.add(p["image_id"]);roles.add(entry["role"])
    if not results or results[0][1]!="overview": return []
    return results[:5]

def render_image(source, path, slug, seq):
    im=ImageOps.exif_transpose(Image.open(io.BytesIO(source))).convert("RGB")
    if min(im.size)<140: raise ValueError("Unreadable responsive source")
    key=f"img/archive-specimens/{slug}/view-{seq}.webp"
    def variant(edge,out):
        a=im.copy();a.thumbnail((edge,edge))
        dest=path/out;dest.parent.mkdir(parents=True,exist_ok=True)
        a.save(dest,format="WEBP",quality=78 if edge==840 else 74,method=4)
        return {"key":out,"width":a.width,"height":a.height}
    return {**variant(840,key),"small":variant(420,key.replace(".webp","-small.webp"))}
def main(a):
    assert not a.out.exists(), "Use a fresh destination; rebuild does not carry stale media"
    a.out.mkdir(mode=0o700,parents=True)
    db=sqlite3.connect(a.catalogue.resolve().as_uri()+"?mode=ro",uri=True)
    rows=db.execute("select position,object_id from import_progress order by position").fetchall()
    if not 1<=a.start<=a.limit: raise ValueError('Invalid cohort bounds')
    if [p for p,_ in rows]!=list(range(1,len(rows)+1)) or len(rows)<a.limit: raise ValueError("Invalid stable catalogue sequence")
    norm={x["lot_id"]:x for x in map(json.loads,a.normalized.open())}
    if {i for _,i in rows}!=set(norm): raise ValueError("Canonical and normalized lot identities differ")
    public={p.parent.name:read(p) for p in a.existing.glob("*/info.json")}
    keys={}
    known=read(a.public_hashes)
    for slug,hs in known["archive_sha256"].items():
        if slug not in public: raise ValueError("Hash index references unknown public record")
        for h in hs: keys.setdefault(h,[]).append(slug)
    photo_index=read(a.photo_index); packs={}; photo_bytes=0
    policy=read(a.rights); rights=authorized(policy,digest(a.catalogue.read_bytes()),a.limit,a.start)
    excludes=set(policy.get("excluded_sha256",[])); reviews=read(a.review)
    review=reviews["records"]; used=set(public); processed=[]; registry=[]
    def photo(p):
        loc=photo_index[p["path"]]; z=loc["zip"]
        if z not in packs:
            if Path(z).name!=z: raise ValueError("Unsafe ZIP name")
            packs[z]=zipfile.ZipFile(a.packages/z if (a.packages/z).is_file() else a.patch.parent/z)
        b=packs[z].read(loc["member"])
        if p["image_id"]!=digest(b) or len(b)!=loc["size"]: raise ValueError("Archive source hash mismatch")
        return b
    byte_shares=collections.Counter(z["image_id"] for _,i in rows for z in {p["image_id"]:p for p in norm[i]["gallery"]}.values())
    for i,lot in rows:
        rec=norm[lot]; gallery=rec["gallery"]; exact=prior_matches(gallery,keys)
        status="uncertain-duplicate" if exact or any(byte_shares[p["image_id"]]>1 for p in gallery) else "set-or-component" if rec["units"]["kind"] not in {"unknown","declared_single"} else "new-review-candidate" if gallery and rec["category"]["id"] else "needs-evidence"
        if str(i) in known.get("visual_watch_positions",[]) and status=="new-review-candidate":status="uncertain-duplicate"
        if str(i) in known.get("visually_observed_set_positions",[]) and status=="new-review-candidate":status="set-or-component"
        registry.append({"position":i,"archive_identity":status,"exact_public_photo_matches":exact,"photo_count":len(gallery)})
        if not a.start<=i<=a.limit: continue
        r=review.get(str(i)); reasons=[]
        if status!="new-review-candidate": reasons.append(status)
        if not rights and not a.private_preview: reasons.append("no-collection-rights")
        if not r: reasons.append("standalone-evidence-or-photo-origin-not-reviewed")
        if r and (set(r)!={"slug","brand","category","title","meta","observations","photos","reviewed","kind"} or r["reviewed"] is not True or r["kind"]!="distinct-specimen"):reasons.append("invalid-review")
        if not reasons:
            choice=pick(gallery,r["photos"],excludes,preview=a.private_preview)
            if not choice: reasons.append("insufficient-complementary-authorized-photos")
        if reasons:
            processed.append({"position":i,"decision":"held","reasons":reasons});continue
        slug=r["slug"]
        if not SAFE.fullmatch(slug) or len(slug)>80 or slug in used or r["brand"] not in BRANDS or r["category"] not in CATEGORIES: raise ValueError("Invalid or colliding public identity")
        used.add(slug); title,meta=bi(r["title"]),bi(r["meta"])
        selected={x[0]["seq"] for x in choice}; findings=[]
        for o in r["observations"]:
            if set(o)!={"kind","refs","text"} or o["kind"]!="visible-observation" or not o["refs"] or not set(o["refs"])<=selected: raise ValueError("Unbound public observation")
            findings.append(bi(o["text"]))
        if len(findings)<2: raise ValueError("Specimen needs two distinct useful observations, not two specimens")
        photos=[]
        for j,(p,role,alt) in enumerate(choice,1):
            b=photo(p)
            v=render_image(b,a.out/("private-preview-media" if a.private_preview else "."),slug,j)
            photos.append({**v,"alt":alt});photo_bytes+=sum((a.out/("private-preview-media" if a.private_preview else ".")/t).stat().st_size for t in (v["key"],v["small"]["key"]))
        source={"schema_version":"1","slug":slug,"brand":r["brand"],"category":r["category"],"date_published":a.release_date,"date_modified":a.release_date,"photos":photos,
                "markings":[],"dimensions":[],"archive_findings":findings,
                **{lg:{"title":title[lg],"meta_description":meta[lg],"intro":[
                  "Photographed specimen from the Cook & Collect archive. Not available for purchase." if lg=="en" else "Exemplaire photographié des archives Cook & Collect. Non disponible à la vente."
                ],"condition":("The images document the piece as photographed; no current condition or functional assessment is implied." if lg=="en" else "Les images documentent cet exemplaire au moment de la prise de vue ; elles ne certifient ni son état actuel ni son fonctionnement.")} for lg in ("en","fr")}}
        dump(a.out/("private-preview-input" if a.private_preview else "archive")/slug/"info.json",source)
        processed.append({"position":i,"decision":"preview-only" if a.private_preview else "eligible","slug":slug,"selected_photos":len(photos),"content_fingerprint":stamp(source)})
    dump(a.out/"private-identity-registry.json",{"summary":dict(collections.Counter(r["archive_identity"] for r in registry)),"records":registry})
    dump(a.out/"private-cohort.json",{"processed":len(processed),"eligible":sum(x["decision"]=="eligible" for x in processed),"preview_only":sum(x["decision"]=="preview-only" for x in processed),"media_bytes":photo_bytes,"records":processed})
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("catalogue","normalized","photo-index","packages","patch","existing","public-hashes","rights","review","out"):p.add_argument("--"+k,required=True,type=Path)
    p.add_argument("--start",type=int,default=1);p.add_argument("--private-preview",action="store_true");p.add_argument("--limit",type=int,default=50);p.add_argument("--release-date",required=True)
    main(p.parse_args())
