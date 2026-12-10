#!/usr/bin/env python3
"""Read reviewed GSC XLSX baselines and existing event summary aggregates offline."""
import argparse
from datetime import datetime, date
import io
import re
import hashlib
import json
import posixpath
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from cohort_monitor import BadInput, emit, iso, parse_inspection, read_json, required
from registry import exact, locale

PROP="sc-domain:cookandcollect.eu"
EVENTS={"view_item","select_item","begin_purchase_enquiry","submit_purchase_enquiry","begin_make_offer","submit_make_offer"}
RELEASED_COHORT="reviewed_release_dates_not_supplied"
START="2026-09-30"
END="2026-12-04"

def clean_entries(data):
    with ZipFile(io.BytesIO(data)) as z:
        required(len(z.infolist())<=50 and sum(f.file_size for f in z.infolist())<=15_000_000,"XLSX too large")
        required(len(set(z.namelist()))==len(z.namelist()),"duplicate XLSX member")
        def root(file): return ET.fromstring(z.read(file))
        rels=root("xl/_rels/workbook.xml.rels")
        relationships={el.get("Id"):el.get("Target") for el in rels if el.get("TargetMode")!="External"}
        book=root("xl/workbook.xml")
        names={el.get("name"):relationships[el.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")] for el in book.findall(".//{*}sheet")}
        refs=[]
        if "xl/sharedStrings.xml" in z.namelist():
            refs=["".join(s.text or "" for s in e.findall(".//{*}t")) for e in root("xl/sharedStrings.xml")]
        out={}
        for sheet in ("Chart","Pages","Filters","Countries"):
            dest=names.get(sheet)
            required(isinstance(dest,str) and not re.search(r"\.\.|\\",dest),"missing or unsafe XLSX sheet")
            doc = root(dest.lstrip("/") if dest.startswith("/") else posixpath.join("xl",dest))
            table=[]
            for row in doc.findall("./{*}sheetData/{*}row"):
                result=[]
                for c in row.findall("{*}c"):
                    require_formula=c.find("{*}f") is None
                    required(require_formula,"unexpected formula in export")
                    cell=c.get("r","")
                    required(re.fullmatch(r"[A-E][0-9]+",cell),"unexpected XLSX worksheet width")
                    index=ord(cell[0])-65
                    while len(result)<=index:result.append(None)
                    v=c.findtext("{*}v")
                    t=c.get("t")
                    if t=="s": result[index]=refs[int(v)]
                    elif t=="inlineStr": result[index]="".join(a.text or "" for a in c.findall(".//{*}is/{*}t"))
                    elif t in (None,"n"): result[index]=None if v is None else float(v)
                    else: required(t=="str","unsupported XLSX cell type");result[index]=v
                table.append(result)
            out[sheet]=table
    return out

def metrics(row):
    c,i,ctr,p=row
    required(isinstance(c,(int,float)) and isinstance(i,(int,float)) and
             c==int(c) and i==int(i) and 0<=c<=i, "unexpected GSC count")
    for x in (ctr,p):
        required(x is None or isinstance(x,(int,float)) and 0<=x<1e6,"bad GSC ratio")
    required(ctr is None or ctr<=1,"bad GSC CTR")
    return {"clicks":int(c),"impressions":int(i),"ctr":ctr if i else None,"position":p if i and p and p>=1 else None}

def by_dimension(rows, dimension):
    required(rows and rows[0]==[dimension,"Clicks","Impressions","CTR","Position"],"unexpected GSC dimension headers")
    output={}
    for row in rows[1:]:
        required(len(row)==5 and isinstance(row[0],str) and row[0] not in output,"unexpected gsc row")
        output[row[0]]=metrics(row[1:])
    return output

def xlsx_baseline(path, registry, export_receipt, declared_bounds, releases=None, inspection=None):
    raw=Path(path).read_bytes()
    required(len(raw)<=4_000_000,"XLSX too large")
    required(re.fullmatch(r"[a-zA-Z0-9._-]{1,120}",export_receipt or ""),"export receipt required")
    tabs=clean_entries(raw)
    filters=tabs["Filters"]
    required(len(filters)==3 and filters[0]==["Filter","Value"] and
             sorted((r[0] for r in filters[1:]))==["Date","Search type"] and
             dict(filters[1:])["Search type"] in ("Web","Web (text-based)"),"not an unsegmented Web export")
    chart=by_dimension(tabs["Chart"],"Date")
    for day in chart: iso(day)
    actual=[min(chart),max(chart)]
    required(actual==declared_bounds,"declared periods must match actual GSC chart rows")
    pages=by_dimension(tabs["Pages"],"Top pages")
    countries=by_dimension(tabs["Countries"],"Country")
    universe={r["url"] for r in registry["sitemap_routes"]}
    samples=registry["verified_samples"]
    eligible={r["url"] for r in registry["sitemap_routes"] if samples.get(r["url"],{}).get("canonical")==[r["url"]] and
        samples[r["url"]]["http"]=="observed_200" and not samples[r["url"]]["noindex_observed"]}
    inspected=parse_inspection(inspection, PROP, eligible)
    releases={} if releases is None else releases
    required(isinstance(releases,dict) and set(releases)<=universe,"release dates supplied for unknown routes")
    historical={}
    for u in sorted(eligible):
        row=pages.get(u)
        supplied=releases.get(u)
        if supplied is not None:iso(supplied)
        # Exact GSC row is usable historical visibility, not proof of the complete calendar baseline or release date.
        status=("exact_historical_page_row" if row is not None else "not_in_export")
        if supplied and supplied > actual[1]:
            required(row is None,"historical row conflicts with reviewed release date")
            status="post_window_release"
        span_status=("unknown_release_date" if not supplied else
                     "released_after_window" if supplied>actual[1] else
                     "partial_window" if actual[0]<supplied else "released_by_window_start")
        historical[u]={"status":status,"metrics":row,"released_on":supplied,"period_eligibility":span_status,
                       "index_status":"inspection_observed" if u in inspected else "not_checked",
                       "index_observation":inspected.get(u)}
    return {"source":"approved_gsc_ui_performance_xlsx","property":PROP,"export_receipt":export_receipt,
            "input_sha256":hashlib.sha256(raw).hexdigest(),"date_window_pt":actual,
            "latest_data_caution":"Historical snapshot; exact request processing time and report finality not attested by export.",
            "site_chart_totals":{k:sum(r[k] for r in chart.values()) for k in ("clicks","impressions")},
            "chart_rows":len(chart),"exported_page_rows":len(pages),"page_history":historical,
            "country_totals_property_only":{k:countries.get(k) for k in ("France","Netherlands","Belgium","Germany","Italy","Spain","Portugal")},
            "query_rows":"not_read_or_retained",
            "notes":["Do not infer a zero, post-release lift or indexing from a missing export row.",
                     "Country totals and exact Pages are separate aggregation surfaces; never join.",
                     "A date-specific, post-release finalized API request can use existing step 59 cohort_monitor with a separately approved read-only token."]}

def route_lists(registry):
    routes={}
    for u,x in registry["verified_samples"].items():
        p=exact(u)
        matches=re.fullmatch(r"/[a-z]{2}/guides/([a-z0-9-]+)\.html",p)
        if not matches or not x.get("tracking_present") or not x.get("tracking_sink_present") or x.get("canonical")!=[u] or x.get("noindex_observed"): continue
        # Current track.js uses FR vs fallback EN. Match only exact, unambiguous (list, emitted lang).
        emitted="fr" if x.get("html_lang")=="fr" else "en"
        routes.setdefault(("guide:"+matches.group(1),emitted),[]).append(u)
    return routes

def engagement(registry, doc=None, floor=5):
    required(type(floor) is int and 5<=floor<=100, "privacy floor must be 5–100")
    routes=route_lists(registry)
    statuses={u:{"guide_product_card_clicks":None,"linked_product_views":None,
                 "qualified_enquiries":None,"paid_direct_orders":None,"status":"no_authorized_aggregate"}
              for u in sorted({v for rr in routes.values() for v in rr})}
    if doc is None:
        return {"source":None,"window_utc":None,"privacy_floor":floor,"per_guide":statuses,
                "notes":["No report pulled; admin endpoint requires broad listing privilege.",
                         "Missing counts do not represent zero conversions; do not join with GSC."]}
    required(isinstance(doc,dict) and doc.get("schema_version")==1 and doc.get("source") in
             ("approved_existing_events_aggregate","synthetic_events_fixture_sandbox") and doc.get("time_zone")=="UTC",
             "unsupported event aggregate metadata")
    receipt=doc.get("receipt")
    required(isinstance(receipt,str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,120}",receipt),"aggregate review receipt required")
    window=doc.get("window")
    required(isinstance(window,list) and len(window)==2 and iso(window[0])<=iso(window[1]),"bad UTC window")
    rows=doc.get("rows")
    required(isinstance(rows,list) and len(rows)<5000,"no aggregate rows or capped source")
    totals={}
    held=0; unrelated=0
    for row in rows:
        allowed={"date","event","lang","list","count"}
        required(isinstance(row,dict) and set(row)<=allowed,"raw event fields are not accepted")
        d=iso(row.get("date"))
        e=row.get("event"); count=row.get("count")
        required(iso(window[0])<=d<=iso(window[1]) and e in EVENTS and type(count) is int and 1<=count<=1_000_000,
                 "bad event aggregate")
        if e not in ("select_item","view_item"):
            unrelated+=1; continue
        token=row.get("list")
        if not isinstance(token,str) or not re.fullmatch(r"guide:[a-z0-9-]{1,100}",token):
            unrelated+=1; continue
        dst=routes.get((token,row.get("lang")),[])
        if len(dst)!=1:
            held+=1; continue
        counts=totals.setdefault(dst[0],{})
        counts[e]=counts.get(e,0)+count
    for u,c in totals.items():
        statuses[u]["status"]="observed_aggregate_counts_subject_to_floor"
        for e,f in (("select_item","guide_product_card_clicks"),("view_item","linked_product_views")):
            n=c.get(e)
            if n is not None and n>=floor:statuses[u][f]=n
    return {"source":doc["source"],"window_utc":window,"privacy_floor":floor,"per_guide":statuses,
            "ambiguous_or_uninstrumented_rows_held":held,"non_route_attributable_rows_excluded":unrelated,
            "notes":["Only event counts with an exact unambiguous existing guide list are assigned.",
                     "French is emitted as fr and all other languages are emitted as en by the existing tracker. This does not identify viewer country.",
                     "A purchase enquiry is not an accepted or paid order. Existing submission aggregates do not establish which guide originated a lead.",
                     "Event dates are UTC, GSC dates Pacific; no join, conversion rate, unique-user count or zero inferred."]}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry",required=True)
    parser.add_argument("--xlsx")
    parser.add_argument("--receipt")
    parser.add_argument("--dates",nargs=2)
    parser.add_argument("--release-dates")
    parser.add_argument("--inspection")
    parser.add_argument("--events")
    parser.add_argument("--floor",type=int,default=5)
    parser.add_argument("--out",required=True)
    args=parser.parse_args()
    reg=read_json(args.registry)
    historical=None
    if args.xlsx:
        historical=xlsx_baseline(args.xlsx,reg,args.receipt,args.dates,
            read_json(args.release_dates) if args.release_dates else None,read_json(args.inspection) if args.inspection else None)
    emit({"schema_version":1,"search_console":historical,
          "engagement":engagement(reg,read_json(args.events) if args.events else None,args.floor)},args.out)
if __name__=="__main__":main()
