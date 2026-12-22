"""Reviewed Keyword Ideas runner. No workflow enables its transport."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import json
import re
import urllib.request
from zoneinfo import ZoneInfo

from cook_budget_guard import reserve_cycle, settle_cycle, load_proof, balance_micro_usd
from cook_keyword_ideas_offline import (ENDPOINT, BASE_MICRO_USD, PER_RESULT_MICRO_USD,
    ESTIMATE_PER_SEED, RESULT_LIMIT, compile_reviewed_keyword_ideas)
from cook_private_report import directory, valid, volume
from cook_dynamic_discovery import landing
from cook_reviewed_seed_handoff import VerifiedReviewedKeywordInputs, private_json, strict_json
from cook_research_cycle import provider_status, preflight_balance_micro_usd
from cook_research_cycles import cycle_id_for
from smoke import NoRedirect, MAX_BYTES

PARIS=ZoneInfo("Europe/Paris")
QUOTE_FILE="budget/quotes/cook-keyword-ideas-fr.json"

def provider_post(body, authorization):
    """Fixed HTTPS endpoint, bounded no-redirect transport, one POST per call."""
    client=urllib.request.build_opener(NoRedirect())
    req=urllib.request.Request(ENDPOINT,data=body,headers={"Authorization":authorization,"Content-Type":"application/json"},method="POST")
    with client.open(req,timeout=20) as res:
        valid(res.status==200,"provider HTTP status")
        raw=res.read(MAX_BYTES+1)
    valid(len(raw)<=MAX_BYTES,"provider response too large")
    return strict_json(raw,decimal=True)

def decode_provider_record(raw):
    return strict_json(raw,decimal=True)

def provider_balance_readback(authorization, store, here, cycle, now):
    # The same credential goes to this non-billable read and to each paid
    # POST. Never accept a balance obtained on a different billing account.
    money=provider_status(authorization,decode=decode_provider_record,bind_account=True)
    # Budget only the conservative whole-micro available balance. Provider
    # charges, exposure and proof remain exact and are never rounded down.
    available,rounded_down=preflight_balance_micro_usd(money["balance"])
    settled_money={**money,"balance":Decimal(available).scaleb(-6)}
    path=directory(here)+"/reviewed-provider-balance.json"
    rec=store.put(path,{"schema":"cook-dataforseo-money-readback/1","identity":here,"cycle_id":cycle,
        "observed_at_utc":now.astimezone(timezone.utc).isoformat(),
        "provider":"dataforseo","currency":"USD","source":"appendix/user_data (non-billable)",
        "balance_micro_usd":balance_micro_usd(settled_money["balance"]),
        "available_balance_precision":"floored" if rounded_down else "exact",
        "account_fingerprint":money.get("account_fingerprint")})
    return settled_money,{**rec,"path":path}

def validate_quote(store, pin, now):
    quote=private_json(store,QUOTE_FILE,*pin)
    observed=datetime.fromisoformat(quote["observed_at_utc"])
    valid(observed.utcoffset()==timedelta(0) and timedelta(0)<=now.astimezone(timezone.utc)-observed<=timedelta(hours=24)
          and quote.get("schema")=="cook-keyword-ideas-price/1" and quote.get("currency")=="USD"
          and quote.get("endpoint")==ENDPOINT and quote.get("base_micro_usd")==BASE_MICRO_USD
          and quote.get("per_result_micro_usd")==PER_RESULT_MICRO_USD,"current independent price pin required")

def cost_micro(value):
    valid(type(value) in (int,Decimal),"invalid or inexact provider cost")
    d=Decimal(str(value))
    valid(d.is_finite() and 0<=d<=100_000 and len(d.as_tuple().digits)<=32,"invalid numeric cost")
    if d==0:
        return 0
    if d<Decimal("0.000001"):
        raise ValueError("unreconcilable provider cost")
    n,q=d.as_integer_ratio()
    cost,rem=divmod(n*1_000_000,q)
    valid(rem==0,"unreconcilable provider cost")
    return cost

def parse_result(raw, expected):
    target=json.loads(expected)[0]
    valid(isinstance(raw,dict) and raw.get("status_code")==20000 and raw.get("tasks_count")==1
          and raw.get("tasks_error")==0 and isinstance(raw.get("tasks"),list) and len(raw["tasks"])==1,"provider envelope")
    task=raw["tasks"][0]
    actual=cost_micro(raw["cost"])
    valid(task["status_code"]==20000 and cost_micro(task["cost"])==actual and task.get("result_count")==1,"provider task/charge")
    result,=task["result"]
    valid(result["se_type"]=="google" and result["seed_keywords"]==[x.lower() for x in target["keywords"]]
          and result["location_code"]==target["location_code"] and result["language_code"]==target["language_code"]
          and result["offset"]==0,"wrong provider seed/mode binding")
    items=result.get("items")
    if items is None and result.get("items_count")==0:
        items=[]
    valid(isinstance(items,list) and type(result["items_count"]) is int and len(items)==result["items_count"]<=RESULT_LIMIT,
          "invalid number of provider rows")
    observed=[]
    for row in items:
        keyword=row["keyword"]
        valid(isinstance(keyword,str) and 0<len(keyword)<=255,"invalid keyword row")
        info=row.get("keyword_info") or {}
        points=info.get("monthly_searches") or []
        valid(isinstance(points,list) and len(points)<=24,"invalid provider trends")
        by_month=[]
        for point in points:
            y,m=point["year"],point["month"]
            valid(type(y) is int and 2000<=y<=datetime.now(PARIS).year and type(m) is int and 1<=m<=12,"invalid provider month")
            by_month.append({"month":f"{y:04d}-{m:02d}","search_volume":volume(point["search_volume"])})
        observed.append({"keyword":keyword,"estimated_monthly_search_volume":volume(info.get("search_volume")),
                         "monthly_searches":by_month})
    return {"seed":target["keywords"][0],"cost_micro_usd":actual,"rows":observed}

def execute_reviewed_keyword_ideas(inputs, here, store, clock, budget_identity, quote_pin, authorize_vendor,
                    verify_canonical, *, runtime_authorized=False, transport=provider_post, balance_reader=provider_balance_readback,
                    evidence_mode="live_origin"):
    # No production workflow passes this switch or any vendor credentials.
    valid(runtime_authorized is True and isinstance(inputs,VerifiedReviewedKeywordInputs),"paid execution not activated")
    valid(not any(inputs.discovery_flags),"native discovery requires regular reviewed route")
    valid(evidence_mode in ("live_origin","repository_content"),"unrecognized research evidence mode")
    valid(here.get("source_repo")=="antibes-apart/vintage" and here.get("project")=="cook-and-collect"
          and here.get("attempt")==1 and isinstance(here.get("run_id"),str)
          and re.fullmatch(r"[1-9][0-9]{0,19}",here["run_id"]) and here["run_id"]!=inputs.source_run
          and re.fullmatch(r"[a-f0-9]{40}",here.get("workflow_commit","")),"paid source run identity required")
    now=clock()
    valid(now.utcoffset() is not None and inputs.cycle==cycle_id_for(now.astimezone(PARIS).date())
          and here.get("date_paris")==now.astimezone(PARIS).date().isoformat(),"paid cycle not current")
    originals=tuple(json.loads(x)[0]["keywords"][0] for x in inputs.offline.request_bodies)
    plan=compile_reviewed_keyword_ideas(originals,locales=inputs.locales)
    valid(inputs.offline.provider_dispatch_enabled is False and plan==inputs.offline
          and len(inputs.private_owner_urls)==len(originals),"invalid private execution plan")
    valid(all((url is None and locale==("FR","fr"))
              or (url is not None and landing(url,language=locale[1]))
              for url,locale in zip(inputs.private_owner_urls,inputs.locales)),
          "reviewed market and canonical language mismatch")
    valid(evidence_mode=="repository_content" or all(locale==("FR","fr") for locale in inputs.locales),
          "localized research requires exact deployed repository content")
    load_proof(store,now,budget_identity.get("guard_commit"),budget_identity.get("guard_sha256"))
    validate_quote(store,quote_pin,now)
    valid(all(verify_canonical(url) for url in dict.fromkeys(inputs.private_owner_urls)),"fresh exact canonicals required")
    cycle=inputs.cycle
    request_id=cycle+":run-"+here["run_id"]
    authorization=authorize_vendor()
    valid(isinstance(authorization,str) and authorization.startswith("Basic ") and "\n" not in authorization
          and "\r" not in authorization,"authorized vendor transport incomplete")
    provider_money,balance_receipt=balance_reader(authorization,store,here,cycle,clock())
    lease=reserve_cycle(store,clock(),cycle,plan.estimated_max_micro_usd,{**budget_identity,"request_id":request_id},
                        provider_money,balance_receipt,require_clear=True)
    results=[]
    try:
        for payload,locale,target in zip(plan.request_bodies,inputs.locales,inputs.private_owner_urls):
            valid(cycle==cycle_id_for(clock().astimezone(PARIS).date()),"cycle expired before request")
            results.append(parse_result(transport(payload,authorization),payload))
            results[-1].update(market=locale[0],language=locale[1],location_code=json.loads(payload)[0]["location_code"],
                               canonical=target)
            results[-1]["purpose"]=("new_intent_research_only" if target is None
                                   else "attached_to_existing_reviewed_target")
            if results[-1]["cost_micro_usd"]>ESTIMATE_PER_SEED:
                break # settle the observed charge, never dispatch another body
        total=sum(x["cost_micro_usd"] for x in results)
        path=directory(here)+"/reviewed-keyword-ideas.json"
        saved=store.put(path,{"identity":here,"cycle_id":cycle,"request_id":request_id,"source_run":inputs.source_run,
                              "review_commit":inputs.review_commit,"review_sha256":inputs.review_sha256,
                              "currency":"USD","cost_micro_usd":total,"research":results,
                              "content_evidence_scope":evidence_mode,"publication_authorized":False})
        saved["path"]=path
    except Exception:
        try:
            settle_cycle(store,clock(),cycle,lease,None,None)
        except Exception:
            pass # original full reservation survives ambiguous processing
        raise
    price_mismatch=any(x["cost_micro_usd"]>ESTIMATE_PER_SEED for x in results)
    if price_mismatch and total<=plan.estimated_max_micro_usd:
        settle_cycle(store,clock(),cycle,lease,None,None)
        raise ValueError("provider unit price exceeded quote; paused for reconciliation")
    state=settle_cycle(store,clock(),cycle,lease,total,saved)
    valid(state=="SETTLED" and len(results)==len(plan.request_bodies) and not price_mismatch,"provider charged outside expected envelope")
    return {"paid_requests":len(results),"actual_cost_micro_usd":total} # no terms or seed bodies
