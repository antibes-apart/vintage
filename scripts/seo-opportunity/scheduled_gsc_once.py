"""Single native GitHub-scheduled Cook Search Console smoke for December 19, 2026."""
import argparse
import datetime as dt
import hashlib
import json
import os
import pathlib

import engine

import smoke

UTC = dt.timezone.utc
AFTER = dt.datetime(2026,12,19,19,43,tzinfo=UTC)
BEFORE = dt.datetime(2026,12,19,20,13,tzinfo=UTC)
CRON = "43 19 19 12 *"
DATAFORSEO_MODE = "sandbox"  # Compile-time test scope. No runtime live switch.

REQUIRED = {"GITHUB_REPOSITORY":"antibes-apart/vintage", "GITHUB_REF":"refs/heads/main",
            "GITHUB_EVENT_NAME":"schedule", "COOK_GSC_CRON":CRON, "GITHUB_RUN_NUMBER":"1",
            "GITHUB_RUN_ATTEMPT":"1"}

def check_schedule(env,now):
    if any(env.get(k)!=expected for k,expected in REQUIRED.items()):
        raise ValueError("This is not the first authorized scheduled run")
    if now.utcoffset() is None or not AFTER<=now<BEFORE:
        raise ValueError("Fixed UTC window closed")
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
    if DATAFORSEO_MODE!="sandbox":
        raise ValueError("No live report authorization exists in this build")
    dataforseo=strict_summary(json.loads(env["SAFE_DATAFORSEO_SUMMARY"]),
        {"provider":lambda x:x=="dataforseo_sandbox","status":lambda x:x=="PASS","tasks":lambda x:type(x) is int and x==1,
         "result_sets":lambda x:type(x) is int and 0<=x<=1,"cost_usd":lambda x:type(x) is int and x==0,
         "data":lambda x:x=="dummy"})
    if not env["GITHUB_RUN_ID"].isascii() or not env["GITHUB_RUN_ID"].isdecimal():
        raise ValueError("Unexpected run identity")
    return {"schema":"cook-native-one-shot/1","run_id":env["GITHUB_RUN_ID"],"run_attempt":1,
            "gsc":gsc,"dataforseo":dataforseo,
            "archive_probe":{"source":"synthetic_review_with_current_public_evidence",
                             "provider_keyword_matched_ids":[],"fixture_reviewed":archive_probe()},
            "dispatch_enabled":False,"publish_enabled":False,"paid_requests":0}

def execute(phase,env,now,probe=smoke.gsc,sandbox_probe=smoke.sandbox):
    check_schedule(env,now)
    if phase=="guard":
        return {"status":"PASS","phase":"secret_free_guard","paid_requests":0}
    if phase=="gsc":
        return probe(env,now.astimezone(UTC).date())
    if phase=="dataforseo":
        if DATAFORSEO_MODE!="sandbox":
            raise ValueError("No live provider authorization exists in this build")
        return sandbox_probe(env)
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
