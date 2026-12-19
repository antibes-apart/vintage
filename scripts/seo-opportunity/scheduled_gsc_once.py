"""Single native GitHub-scheduled Cook Search Console smoke for December 19, 2026."""
import argparse
import base64
import datetime as dt
import hashlib
import json
import os
import pathlib
from decimal import Decimal

import engine

import smoke

UTC = dt.timezone.utc
AFTER = dt.datetime(2026,12,19,19,20,tzinfo=UTC)
BEFORE = dt.datetime(2026,12,19,19,50,tzinfo=UTC)
CRON = "20 19 19 12 *"
DATAFORSEO_MODE = "one_authorized_live_request"  # Compile-time only; no runtime override.
LIVE_ENDPOINT = "https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live"
PUBLIC_SEED = "cocotte cousances doufeu"
LIMIT = 20
CAP_MICRO_USD = 20000
TASK_PRICE_MICRO_USD = 12000
ITEM_PRICE_MICRO_USD = 120
PUBLIC_ARCHIVE_CONTEXT = "cousances-oval-black-cast-iron-cocotte-with-bridge-handle-9a2f28"


REQUIRED = {"GITHUB_REPOSITORY":"antibes-apart/vintage", "GITHUB_REF":"refs/heads/main",
            "GITHUB_EVENT_NAME":"schedule", "COOK_GSC_CRON":CRON, "GITHUB_RUN_NUMBER":"1",
            "GITHUB_RUN_ATTEMPT":"1"}

def check_schedule(env,now):
    if any(env.get(k)!=expected for k,expected in REQUIRED.items()):
        raise ValueError("This is not the first authorized scheduled run")
    if now.utcoffset() is None or not AFTER<=now<BEFORE:
        raise ValueError("Fixed UTC window closed")
def confirmed_micro(value):
    if type(value) not in (int,float):
        raise ValueError("Unexpected reported billing type")
    amount=Decimal(str(value))*1_000_000
    if not amount.is_finite() or amount!=amount.to_integral_value() or not 0<=amount<=CAP_MICRO_USD:
        raise ValueError("Reported cost is unknown or beyond approved cap")
    return int(amount)

def live_keyword_ideas(env,transport=smoke.request):
    if DATAFORSEO_MODE!="one_authorized_live_request" or not 1<=LIMIT<=20:
        raise ValueError("Only the compiled single-request policy is allowed")
    estimate=TASK_PRICE_MICRO_USD+LIMIT*ITEM_PRICE_MICRO_USD
    if not 0<estimate<=CAP_MICRO_USD:
        raise ValueError("Estimated maximum exceeds approved cap; no request")
    login,password=env["DATAFORSEO_LOGIN"],env["DATAFORSEO_PASSWORD"]
    if not login or not password or ":" in login or any(c in login+password for c in "\r\n"):
        raise ValueError("No usable scoped API credential")
    auth="Basic "+base64.b64encode(f"{login}:{password}".encode()).decode()
    task={"keywords":[PUBLIC_SEED],"location_code":2250,"language_code":"fr","limit":LIMIT,
          "include_serp_info":False,"include_clickstream_data":False}
    # Single POST and zero retries. A timeout is uncertain spend, never grounds to retry.
    response=transport(LIVE_ENDPOINT,json.dumps([task]).encode(),
                       {"Authorization":auth,"Content-Type":"application/json"})
    total=confirmed_micro(response.get("cost"))
    tasks=response.get("tasks",[])
    if response.get("status_code")!=20000 or not isinstance(tasks,list) or len(tasks)!=1:
        raise ValueError("Provider did not return one successful task")
    item=tasks[0]
    if item.get("status_code")!=20000 or confirmed_micro(item.get("cost"))!=total:
        raise ValueError("Provider task cost/status cannot be reconciled")
    results=item.get("result")
    if results is None:
        results=[]
    if not isinstance(results,list) or len(results)>1:
        raise ValueError("Unexpected result count")
    items=(results[0].get("items") or []) if results else []
    if not isinstance(items,list) or len(items)>LIMIT:
        raise ValueError("Provider exceeded approved result limit")
    matched=False
    for entry in items:
        keyword=entry.get("keyword")
        if not isinstance(keyword,str) or len(keyword)>255:
            raise ValueError("Unexpected keyword schema")
        # Only record an exact match to the explicitly approved public seed. All
        # other terms and item metrics are discarded in memory and never exported.
        matched |= engine.norm(keyword)==PUBLIC_SEED
    return {"provider":"dataforseo_keyword_ideas","status":"PASS","tasks":1,
            "result_count":len(items),"cost_micro_usd":total,
            "max_estimate_micro_usd":estimate,"approved_public_seed":PUBLIC_SEED,
            "public_seed_exact_match":matched}

def public_archive_context(match):
    path=f"archive/{PUBLIC_ARCHIVE_CONTEXT}/info.json"
    if not engine.public_evidence_exists(path,engine.ROOT):
        raise ValueError("Public archive evidence missing")
    record=engine.read(engine.ROOT/path)
    if record.get("brand")!="cousances" or record.get("slug")!=PUBLIC_ARCHIVE_CONTEXT:
        raise ValueError("Public archive evidence no longer matches brand context")
    return {"canonical":f"/fr/archive/{PUBLIC_ARCHIVE_CONTEXT}.html",
            "scope":"cousances_maker_context_only_no_doufeu_model_claim",
            "relationship":"exact_public_seed_signal" if match else "public_seed_context_no_exact_signal"}

def archive_probe():
    source=engine.HERE/"fixtures/demand.json"
    seeds=engine.HERE/"seeds.json"
    index=engine.HERE/"fixtures/canonical-review.json"
    # Synthetic timing for the committed review; production UTC was checked above.
    simulated=engine.instant("2026-12-19T02:19:00+01:00")
    out={}
    for candidate in engine.opportunities(engine.read(seeds),engine.read(source),engine.ROOT):
        owner=engine.current_ownership(index,simulated,candidate["id"])
        if candidate["action"]!="HOLD" and owner is not None and owner["remaining_intent_gap"] and candidate["evidence"]:
            out[candidate["id"]]={"owner":owner["owner"],
                                  "evidence_count":len(candidate["evidence"])}
    return out

def strict_summary(summary,expected):
    if not isinstance(summary,dict) or set(summary)!=set(expected):
        raise ValueError("Unrecognized provider summary schema")
    for key,test in expected.items():
        if not test(summary[key]):
            raise ValueError("Provider summary values failed the allowlist")
    return summary

def report(env,now):
    gsc=strict_summary(json.loads(env["SAFE_GSC_SUMMARY"]),
        {"provider":lambda x:x=="search_console","status":lambda x:x=="PASS",
         "scope":lambda x:x=="read_only","rows_returned":lambda x:type(x) is int and 0<=x<=1,
         "window_date":lambda x:x==(now.astimezone(UTC).date()-dt.timedelta(days=7)).isoformat()})
    if DATAFORSEO_MODE!="one_authorized_live_request":
        raise ValueError("Live report not authorized in this build")
    dataforseo=strict_summary(json.loads(env["SAFE_DATAFORSEO_SUMMARY"]),
        {"provider":lambda x:x=="dataforseo_keyword_ideas","status":lambda x:x=="PASS","tasks":lambda x:type(x) is int and x==1,
         "result_count":lambda x:type(x) is int and 0<=x<=LIMIT,
         "cost_micro_usd":lambda x:type(x) is int and 0<=x<=CAP_MICRO_USD,
         "max_estimate_micro_usd":lambda x:type(x) is int and x==TASK_PRICE_MICRO_USD+LIMIT*ITEM_PRICE_MICRO_USD<=CAP_MICRO_USD,
         "approved_public_seed":lambda x:x==PUBLIC_SEED,"public_seed_exact_match":lambda x:type(x) is bool})
    if not env["GITHUB_RUN_ID"].isascii() or not env["GITHUB_RUN_ID"].isdecimal():
        raise ValueError("Unexpected run identity")
    return {"schema":"cook-native-one-shot/1","run_id":env["GITHUB_RUN_ID"],"run_attempt":1,
            "gsc":gsc,"dataforseo":dataforseo,
            "archive_probe":{"fixture_source":"synthetic_review_with_current_public_evidence",
                             "public_seed_context":public_archive_context(dataforseo["public_seed_exact_match"]),
                             "fixture_reviewed":archive_probe()},
            "dispatch_enabled":False,"publish_enabled":False,"paid_requests":1}

def execute(phase,env,now,probe=smoke.gsc,dataforseo_probe=live_keyword_ideas):
    check_schedule(env,now)
    if phase=="guard":
        return {"status":"PASS","phase":"secret_free_guard","provider_called_by_guard":False}
    if phase=="gsc":
        return probe(env,now.astimezone(UTC).date())
    if phase=="dataforseo":
        if DATAFORSEO_MODE!="one_authorized_live_request":
            raise ValueError("Live provider not authorized in this build")
        return dataforseo_probe(env)
    if phase=="report":
        return report(env,now)
    raise ValueError("No such one-shot phase")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase",choices=["guard","gsc","dataforseo","report"])
    parser.add_argument("--out",type=pathlib.Path)
    args=parser.parse_args()
    try:
        result=execute(args.phase,os.environ,dt.datetime.now(UTC))
        if args.phase=="report":
            if args.out is None:
                raise ValueError("Report artifact output required")
            raw=(json.dumps(result,sort_keys=True,ensure_ascii=True)+"\n").encode()
            if len(raw)>16000:
                raise ValueError("Bounded safe report exceeded its cap")
            with args.out.open("xb") as stream:
                stream.write(raw)
            result={"status":"PASS","kind":"bounded_one_shot_report","run_id":result["run_id"],
                    "sha256":hashlib.sha256(raw).hexdigest(),"size":len(raw)}
    except Exception:
        parser.exit(1,"One-shot schedule or read-only smoke gate rejected; raw data withheld.\n")
    print(json.dumps(result,sort_keys=True))

if __name__=="__main__":
    main()
