"""Cook Monday live research runner. Flow: finalized GSC -> evidence -> reserve -> one POST/target."""
from datetime import date, datetime
from decimal import Decimal
import base64
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo

from cook_budget_guard import balance_micro_usd, load_proof, reserve_cycle, settle_cycle
from cook_dynamic_discovery import archive_evidence, catalog_evidence, landing, shortlist, terms
from cook_localized_observation import localized_observation
from cook_private_report import ESTIMATE, LIVE_ENDPOINT, Storage, directory, identity, money, output, receipt, valid, volume
from smoke import NoRedirect, request

PARIS = ZoneInfo("Europe/Paris")
APPROVAL = "COOK_MONDAY_RESEARCH_MAX_006_USD"
MAX_TARGETS = 4
# Disabled until primary evidence-ranked Keyword Ideas has its own reviewed
# transport, canonical eligibility, stable dedup and account reservation.
SEED_PLAN_LIVE_ALLOWED = False
TRIAL_LIMIT = 60_000
FIRST_LIVE_DATE = date(2026, 12, 21)
UTC = ZoneInfo("UTC")
USER_DATA = "https://api.dataforseo.com/v3/appendix/user_data"

def auth():
    login,password = os.environ.get("DATAFORSEO_LOGIN",""),os.environ.get("DATAFORSEO_PASSWORD","")
    valid(login and password and ":" not in login and not any(c in login+password for c in "\r\n"), "provider credentials unavailable")
    return "Basic "+base64.b64encode(f"{login}:{password}".encode()).decode()

def provider_status(authorization, *, decode=None, bind_account=False):
    # Official Appendix User Data GET is non-billable. Whitelist outputs; no name,
    # credentials, raw billing metadata, or query rows are exposed to Actions logs.
    client = urllib.request.build_opener(NoRedirect())
    req = urllib.request.Request(USER_DATA, headers={"Authorization":authorization,"Accept":"application/json"})
    with client.open(req, timeout=20) as res:
        valid(res.status==200,"billing HTTP")
        raw = res.read(2_000_001)
    valid(len(raw)<=2_000_000,"billing response size")
    response=json.loads(raw, parse_float=Decimal) if decode is None else decode(raw)
    valid(response.get("status_code")==20000 and response.get("cost")==0
          and isinstance(response.get("tasks"),list) and len(response["tasks"])==1,"billing envelope")
    task=response["tasks"][0]
    valid(task["status_code"]==20000 and task["cost"]==0 and len(task["result"])==1,"billing task")
    account=task["result"][0]
    live=account["money"]
    valid(isinstance(live,dict) and "balance" in live,"billing money object")
    result={"balance":live["balance"]}
    if bind_account:
        login=account.get("login")
        valid(isinstance(login,str) and 1<=len(login)<=254 and login==login.strip()
              and all(ord(c)>=32 and ord(c)!=127 for c in login),"verified provider identity unavailable")
        result["account_fingerprint"]=hashlib.sha256(("dataforseo:account:"+login).encode()).hexdigest()
    return result

class NegativeBalance(ValueError):
    pass

def preflight_balance_micro_usd(value):
    """Floor only the available balance shown in the free connectivity receipt."""
    valid(type(value) in (int,float,Decimal),"invalid provider balance type")
    if type(value) is not Decimal:
        value=Decimal(str(value))
    valid(value.is_finite() and value<=100_000 and len(value.as_tuple().digits)<=64,
          "invalid or unbounded provider balance")
    if value<0:
        raise NegativeBalance("appendix_balance_negative")
    if value<Decimal("0.000001"):
        return 0, bool(value)
    numerator,denominator=value.as_integer_ratio()
    whole,sub_micro=divmod(numerator*1_000_000,denominator)
    return whole, bool(sub_micro)

class PageSignals(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals=[]
        self.exclude=False
    def handle_starttag(self, tag, attrs):
        values=dict(attrs)
        if tag=="link" and "canonical" in values.get("rel","").lower().split():
            self.canonicals.append(values.get("href"))
        if tag=="meta" and values.get("name","").lower() in ("robots","googlebot"):
            self.exclude |= bool(re.search(r"\b(?:noindex|none)\b",values.get("content",""),re.I))

def canonical_status(url):
    if not landing(url):
        return "route_rejected"
    client=urllib.request.build_opener(NoRedirect())
    try:
        req=urllib.request.Request(url,headers={"Accept":"text/html"})
        with client.open(req,timeout=10) as res:
            if res.status!=200:
                return "http_"+str(res.status) if type(res.status) is int and 300<=res.status<=599 else "http_error"
            if res.geturl()!=url:
                return "url_mismatch"
            if res.headers.get_content_type()!="text/html":
                return "not_html"
            if re.search(r"\b(?:noindex|none)\b",res.headers.get("X-Robots-Tag",""),re.I):
                return "noindex_header"
            content=res.read(1_000_001)
        if len(content)>1_000_000:
            return "response_too_large"
        page=PageSignals()
        page.feed(content.decode("utf-8"))
        if page.exclude:
            return "noindex_markup"
        return "verified" if page.canonicals==[url] else "canonical_mismatch"
    except urllib.error.HTTPError as error:
        return "http_"+str(error.code) if type(error.code) is int and 300<=error.code<=599 else "http_error"
    except OSError:
        return "transport_error"
    except (TypeError, ValueError):
        return "invalid_html"

def is_canonical(url):
    return canonical_status(url)=="verified"

def run_target(candidate, authorization, transport=request):
    target=candidate["target"]
    valid(landing(target) is not None, "unsafe target")
    p={"target":target,"location_code":2250,"language_code":"fr","limit":20,
       "include_serp_info":False,"include_clickstream_data":False}
    raw=transport(LIVE_ENDPOINT,json.dumps([p]).encode(),
                  {"Authorization":authorization,"Content-Type":"application/json"})
    tasks=raw.get("tasks")
    valid(raw.get("status_code")==20000 and isinstance(tasks,list) and len(tasks)==1,"invalid Labs response")
    task=tasks[0]
    charge=money(raw["cost"])
    valid(task["status_code"]==20000 and money(task["cost"])==charge and charge<=ESTIMATE,"unexpected charge")
    result,=task["result"]
    valid(result["target"]==target and result["location_code"]==2250 and result["language_code"]=="fr","result bind")
    rows=result.get("items") or []
    valid(isinstance(rows,list) and result["items_count"]==len(rows) and len(rows)<=20,"invalid result count")
    items=[]
    for row in rows:
        k=row["keyword"]
        valid(isinstance(k,str) and 0<len(k)<=255,"invalid keyword row")
        info=row.get("keyword_info") or {}
        series=info.get("monthly_searches") or []
        valid(isinstance(series,list) and len(series)<=24,"invalid trend")
        months=[]
        for point in series:
            y,m=point["year"],point["month"]
            valid(type(y) is int and 2000<=y<=datetime.now(PARIS).year and type(m) is int and 1<=m<=12,"invalid month")
            months.append({"month":f"{y:04d}-{m:02d}","search_volume":volume(point["search_volume"])})
        items.append({"keyword":k,"estimated_monthly_search_volume":volume(info.get("search_volume")),
                      "monthly_searches":months})
    return {"request":p,"cost_micro_usd":charge,"rows":items}

def brief(discovery, paid):
    grouped=[]
    for q in discovery["search_console_candidates"]:
        base=set(terms(q["query_normalized"]))
        offers=[]
        for target in paid:
            for kw in target["rows"]:
                match=set(terms(kw["keyword"]))
                if len(base&match)>=2 and 2*len(base&match)>=len(base|match):
                    offers.append({**kw,"source_target":target["request"]["target"]})
        grouped.append({"observed_opportunity":q,"related_estimates":offers[:8],
                        "recommendation":"check_existing_canonical_then_improve_if_intent_matches",
                        "new_url_requires_distinct_intent_and_evidence":True})
    return {"market":"FR","source_window":discovery["source_window"],"opportunities":grouped,
            "archive_research_queue":discovery["archive_candidates_without_match_in_selected_window"],
            "publication_authorized":False}

def main(mode, checkpoint=lambda _: None):
    checkpoint("primary_seed_paid_dispatch_disabled")
    valid(mode!="live" or SEED_PLAN_LIVE_ALLOWED,"primary seed paid dispatch is not implemented")
    checkpoint("workflow_identity")
    now=datetime.now(PARIS)
    ident=identity(os.environ,now.date(),operator="gsc" if mode=="select" else None)
    checkpoint("private_storage_open")
    store=Storage(os.environ.get("SEO_OPS_STORAGE_TOKEN"))
    dest=directory(ident)
    if mode=="select":
        checkpoint("gsc_report_read")
        source_commit=os.environ["GSC_COMMIT"]
        saved=store.read(dest+"/search-console.json",source_commit)
        data=json.loads(saved)
        valid(data.get("identity")==ident,"wrong GSC report")
        checkpoint("archive_evidence_read")
        archived=archive_evidence(Path.cwd())
        checkpoint("built_catalogue_evidence_read")
        catalogue=catalog_evidence(Path.cwd())
        checkpoint("finalized_gsc_seed_ranking")
        result=shortlist(data,archived,catalogue)
        result["localized_automatic_observations"]=localized_observation(data,Path.cwd(),evidence={
            "fr":(catalogue,archived),
            "en":(catalog_evidence(Path.cwd(),language="en"),archive_evidence(Path.cwd(),language="en")),
        })
        valid(result["verified_public_archive_records"]>0,"verified archive unavailable")
        checkpoint("editorial_targets_pending")
        # The protected selector proposes only. Dot alone can attest origin.
        canonical_checks=[(p,"pending_dot_editorial_review") for p in result["dataforseo_proposals_not_sent"]]
        result["complementary_url_research_only"]=True
        result["canonical_targets"]=[]
        result["canonical_checks"]=[{"target":p["target"],"status":status} for p,status in canonical_checks]
        checkpoint("discovery_receipt_write")
        value=store.put(dest+"/discovery.json",{"identity":ident,"selection":result})
        if os.environ.get("CYCLE_MODE")=="proposals":
            proposal=store.put(dest+"/proposal-receipt.json",{
                "schema":"cook-private-proposal-receipt/1","identity":ident,
                "discovery_commit":value["storage_commit"],"discovery_sha256":value["sha256"],
                "gsc_commit":source_commit,"paid_requests":0})
            output(commit=value["storage_commit"],proposal_commit=proposal["storage_commit"],
                   proposal_sha256=proposal["sha256"])
        else:
            output(commit=value["storage_commit"])
        outcomes=sorted({status for _,status in canonical_checks})
        print("PASS: dynamic discovery stored privately; no provider charge. Canonical outcomes: "
              + (", ".join(outcomes) if outcomes else "no_proposals") + ".")
        return
    checkpoint("dispatch_mode")
    valid(mode in ("preflight","live"),"invalid mode")
    checkpoint("discovery_receipt_read")
    raw=store.read(dest+"/discovery.json",os.environ["DISCOVERY_COMMIT"])
    data=json.loads(raw)
    valid(data["identity"]==ident,"wrong discovery report")
    discovery=data["selection"]
    checkpoint("target_gate")
    targets=discovery["canonical_targets"]
    valid(isinstance(targets,list) and len(targets)<=MAX_TARGETS and len({p["target"] for p in targets})==len(targets),"invalid canonical targets")
    cycle="cook-monday-"+now.date().isoformat()
    amount=len(targets)*ESTIMATE
    valid(0<=amount<=TRIAL_LIMIT,"cycle bound")
    guard_commit=os.environ.get("SEO_OPS_BUDGET_GUARD_COMMIT")
    guard_sha=os.environ.get("SEO_OPS_BUDGET_GUARD_SHA256")
    if mode=="live":
        valid(targets and amount>0,"no fresh canonical targets")
        checkpoint("live_authorization_window")
        valid(os.environ.get("CYCLE_APPROVAL")==APPROVAL and now.date()==FIRST_LIVE_DATE
              and now.hour==2 and 15<=now.minute<=50,"not the approved first Paris Monday window")
        # A missing/different guard must stop even before provider credentials are used.
        checkpoint("account_guard_proof")
        load_proof(store,now,guard_commit,guard_sha)
        checkpoint("live_canonical_recheck")
        valid(all(is_canonical(p["target"]) for p in targets),"recorded canonicals changed")
    checkpoint("provider_credentials")
    provider_auth=auth()
    checkpoint("appendix_http_and_schema")
    provider=provider_status(provider_auth)
    checkpoint("appendix_balance_precision")
    rounded_down=False
    if mode=="preflight":
        try:
            spendable_balance,rounded_down=preflight_balance_micro_usd(provider.get("balance"))
        except NegativeBalance:
            checkpoint("appendix_balance_negative")
            raise
    else:
        spendable_balance=balance_micro_usd(provider.get("balance"))
    checkpoint("private_balance_receipt_write")
    provider_path=dest+"/provider-budget-read.json"
    provider_receipt=store.put(provider_path,{"schema":"cook-dataforseo-money-readback/1",
        "identity":ident,"cycle_id":cycle,"observed_at_utc":datetime.now(UTC).isoformat(),
        "provider":"dataforseo","currency":"USD","source":"appendix/user_data (non-billable)",
        "balance_micro_usd":spendable_balance})
    provider_receipt["path"]=provider_path
    if mode=="preflight":
        try:
            load_proof(store,now,guard_commit,guard_sha)
            guard_status="account evidence verified; no live reservation attempted"
        except Exception:
            guard_status="verified account evidence unavailable; paid mode blocked"
        target_status="canonical candidates present" if targets else "no canonical targets; paid mode blocked"
        rounding_status="; available balance precision normalized downward" if rounded_down else ""
        print(f"PASS: non-billable provider authorization and private balance read{rounding_status}; {guard_status}; {target_status}. No paid calls.")
        return
    request_id=cycle+":run-"+ident["run_id"]
    budget_identity={"guard_commit":guard_commit,"guard_sha256":guard_sha,"request_id":request_id}
    checkpoint("atomic_budget_reservation")
    account_lease=reserve_cycle(store,datetime.now(PARIS),cycle,amount,budget_identity,provider,provider_receipt)
    paid=[]
    try:
        # Unique canonical targets, maximum estimate reserved in one account-wide CAS.
        checkpoint("paid_provider_request_possible")
        for p in targets:
            paid.append(run_target(p,provider_auth))
        checkpoint("paid_report_write")
        total=sum(x["cost_micro_usd"] for x in paid)
        result_path=dest+"/dataforseo.json"
        saved=store.put(result_path,{"identity":ident,"cycle_id":cycle,"request_id":request_id,
                     "provider":"dataforseo","data_kind":"live-dynamic-targets",
                     "currency":"USD","cost_micro_usd":total,"research":paid})
        saved["path"]=result_path
    except Exception:
        # Ambiguous transport or storage may still have cost money. Even if this
        # second CAS fails, the original fully reserved lease remains in place.
        try:
            settle_cycle(store,datetime.now(PARIS),cycle,account_lease,None,None)
        except Exception:
            pass
        raise
    checkpoint("budget_settlement")
    state=settle_cycle(store,datetime.now(PARIS),cycle,account_lease,total,saved)
    valid(state=="SETTLED","above-estimate account guard frozen")
    checkpoint("private_report_finalization")
    review=store.put(dest+"/opportunities.json",{"identity":ident,"result":brief(discovery,paid)})
    manifest=[]
    for name,pin in (("search-console.json",os.environ["GSC_COMMIT"]),("discovery.json",os.environ["DISCOVERY_COMMIT"]),
                     ("provider-budget-read.json",provider_receipt["storage_commit"]),
                     ("dataforseo.json",saved["storage_commit"]),("opportunities.json",review["storage_commit"])):
        body=store.read(dest+"/"+name,pin)
        valid(json.loads(body)["identity"]==ident,"report identity mismatch")
        manifest.append(receipt(name,pin,body))
    store.put(dest+"/manifest.json",{"identity":ident,"status":"complete","cycle":cycle,
        "reports":manifest,"account_reservation_commit":account_lease.commit,
        "dataforseo_paid_requests":len(paid),"dataforseo_cost_micro_usd":total})
    print("PASS: completed live research and private read-back.")

def cli(mode):
    stage = "dispatch_mode"
    def checkpoint(value):
        nonlocal stage
        stage = value
    try:
        main(mode, checkpoint)
    except Exception:
        # Only fixed in-code stage labels are public. The exception itself may
        # contain private paths, provider bodies, or bearer credentials.
        raise SystemExit(f"Cook cycle halted at {stage}. No private data logged; never retry a potentially paid run.") from None


if __name__=="__main__":
    cli(sys.argv[1] if len(sys.argv)==2 else None)
