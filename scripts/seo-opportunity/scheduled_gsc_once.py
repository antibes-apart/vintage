"""Single native GitHub-scheduled Cook Search Console smoke for December 19, 2026."""
import argparse
import datetime as dt
import json
import os

import smoke

UTC = dt.timezone.utc
AFTER = dt.datetime(2026,12,19,19,43,tzinfo=UTC)
BEFORE = dt.datetime(2026,12,19,20,13,tzinfo=UTC)
CRON = "43 19 19 12 *"
REQUIRED = {"GITHUB_REPOSITORY":"antibes-apart/vintage", "GITHUB_REF":"refs/heads/main",
            "GITHUB_EVENT_NAME":"schedule", "COOK_GSC_CRON":CRON, "GITHUB_RUN_NUMBER":"1",
            "GITHUB_RUN_ATTEMPT":"1"}

def execute(phase,env,now,probe=smoke.gsc):
    if any(env.get(k)!=expected for k,expected in REQUIRED.items()):
        raise ValueError("This is not the first authorized scheduled run")
    if now.utcoffset() is None or not AFTER<=now<BEFORE:
        raise ValueError("Fixed UTC window closed")
    if phase=="guard":
        return {"status":"PASS","phase":"secret_free_guard","paid_requests":0}
    if phase!="gsc":
        raise ValueError("No such one-shot phase")
    result=probe(env,now.astimezone(UTC).date())
    return dict(result,mode="one_shot_native_schedule",paid_requests=0,
                dataforseo_called=False,dispatch_enabled=False,publish_enabled=False)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase",choices=["guard","gsc"])
    args=parser.parse_args()
    try:
        result=execute(args.phase,os.environ,dt.datetime.now(UTC))
    except Exception:
        parser.exit(1,"One-shot schedule or read-only smoke gate rejected; raw data withheld.\n")
    print(json.dumps(result,sort_keys=True))

if __name__=="__main__":
    main()
