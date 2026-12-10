"""Repeatable private run on existing checked image roles and already normalized lead snapshots."""
from pathlib import Path
from collections import Counter
import argparse, subprocess, sys
from bridge import *
from catalogue import intake

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--prior",type=Path);parser.add_argument("--catalogue-manifest",type=Path)
    parser.add_argument("--catalogue-root",type=Path);parser.add_argument("--catalogue-ocr",action="store_true")
    args=parser.parse_args()
    prior=next((BASE/"release-build").glob("evidence-next.*"))
    snapshot=fresh_snapshot(prior/"export.py",load(prior/"reviewed.json"),load(prior/"approvals.json"))
    batch1=BASE/"batch01"; batch2=BASE/"batch02"
    lead_data=rows(batch2/"payload/text-leads.jsonl")
    joined,counts=target(lead_data,rows(batch2/"payload/reviewed-views.jsonl"),
                         norm:=rows(batch1/"payload/normalized-lots.jsonl"))
    sys.path.insert(0,str(batch2/"vision"))
    import scan_visual
    import PIL
    runtime=subprocess.check_output(["tesseract","--version"],text=True,timeout=3).splitlines()[0]
    reducer_sha=sha(Path(scan_visual.__file__).read_bytes())
    version=f"target-v1:{runtime}:{PIL.__version__}:{reducer_sha}"
    index=load(batch1/"private/photo-index.json")
    paths={p.name:p for p in (batch1/"private/packages").glob("*.zip")}
    patch=BASE/"Cook-Collect-1218-actualizare-galerii-66.zip";paths[patch.name]=patch
    existing_by_id={a["image_id"]:a for n in norm for a in n["gallery"]}
    visual=[]; hits=0; failures=Counter()
    for x in joined:
        def compute():
            asset=existing_by_id[x["image"]]
            r=scan_visual.analyze(asset,index,paths,"targeted","tesseract")
            return {k:r.get(k) for k in ("cue_candidates","quality","ocr_status","status")}
        try:result,hit=cache_get(ROOT/"private/cache",x["image"],version,compute)
        except (ValueError,OSError) as exc:failures[type(exc).__name__]+=1;continue
        hits+=hit
        visual.append({**x,"result":result,"status":"unreviewed"})
    doc_records=[]
    if args.catalogue_manifest and args.catalogue_root:
        doc_records=intake(args.catalogue_root,load(args.catalogue_manifest),args.catalogue_ocr)
    elif args.catalogue_manifest or args.catalogue_root or args.catalogue_ocr:raise ValueError("catalogue path and manifest required")
    evidence=bridge(snapshot)
    # No exact archive lot identity or review-grade new claim inferred from OCR or borrowed legacy assertions.
    baseline=load(args.prior) if args.prior else None
    if baseline:
        if baseline.get("schema")!="cc.final-handover-opportunity-matrix/1" or not isinstance(baseline.get("rows"),list):
            raise ValueError("baseline identity mismatch")
        selected=[x for x in baseline["rows"] if x.get("state")=="evidence-enrichment"]
        if len(selected)!=baseline.get("raw_state_totals",{}).get("evidence-enrichment"):raise ValueError("baseline count mismatch")
    else:selected=None
    key_result=compare_keys(selected,{},evidence)
    if baseline:key_result.update(baselineSourceSha256=sha(args.prior.read_bytes()),
        allMatrixRows=len(baseline["rows"]),rule="baseline state=evidence-enrichment; new exact approved claim required")
    present={(x["lot"],x["image"]) for x in visual if "marking_detail" in x["roles"]}
    manual=load(ROOT/"manual-review.json")
    for x in manual:
        if any((x["lot"],im) not in present for im in x["images"]) or x["disposition"]!="private-observation-only":
            raise ValueError("manual review not supported by examined asset")
    designer_pairs=Counter()
    for r in lead_data:
        models={c["value"] for c in r["claims"] if c["attribute"]=="model_collection" and isinstance(c["value"],str)}
        names={(c["value"].get("name"),c["value"].get("relation")) for c in r["claims"] if c["attribute"]=="designer" and isinstance(c["value"],dict)}
        for name,relation in names:
            if name and relation:
                for model in models:designer_pairs[name,model,relation]+=1
    save(ROOT/"private/designer-family-leads.json",{"scope":"seller-leads-only",
        "pairs":[{"name":k[0],"model":k[1],"relation":k[2],"lots":n} for k,n in sorted(designer_pairs.items())]})
    catalog_run={"status":"processed authorized manifest" if args.catalogue_manifest else "no authorized local catalogue manifest; historical processing held",
                 "actualTargetPages":len(doc_records),"records":doc_records}
    report={"schema":VERSION,"scope":"private-only","actualLeadLots":len(norm),"leadCounts":counts,
            "existingApprovedAssertionsBridged":len(evidence["records"]),"actualTargetedImages":len(joined),
            "imageSamplesProcessed":len(visual),"cacheHits":hits,"cacheMisses":len(visual)-hits,"imageFailures":dict(failures),
            "manualPrivateSpecimens":len(manual),"manualPrivateImages":sum(len(x["images"]) for x in manual),"designerModelRelationCells":len(designer_pairs),
            "novelApprovedAssertions":0,"publicImages":0,"paidCalls":0,
            "unreviewedOCRKinds":dict(Counter(c["kind"] for x in visual for c in x["result"]["cue_candidates"])),
            "catalogue":catalog_run,"keyComparison":key_result}
    save(ROOT/"private/bridge-result.json",evidence)
    save(ROOT/"private/visual-results.json",{"scope":"private-only","model":version,"records":visual})
    save(ROOT/"private/report.json",report)
    print(canonical(report).decode())
if __name__=="__main__":main()
