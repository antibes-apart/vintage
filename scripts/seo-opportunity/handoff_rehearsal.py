"""Local synthetic cross-process state/queue rehearsal. Never uses network or dispatches."""
import argparse
import datetime as dt
import hashlib
import json
import os
import tempfile
import pathlib
import re
import sqlite3

import engine

SAFE_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9:_-]{0,89}",re.ASCII)
SHA = re.compile(r"[a-f0-9]{64}",re.ASCII)
MAX_ARTIFACT = 20_000
MAX_REVIEW_AGE = dt.timedelta(minutes=15)
ESSENTIAL = {"run_id","ready_at","candidate_ids","canonical_format","paid_requests",
             "publish_enabled","dispatch_enabled"}

def checked_id(value):
    if not isinstance(value,str) or not SAFE_ID.fullmatch(value):
        raise ValueError("Invalid fixture identifier")
    return value

def empty():
    return {"runs":{},"reservations":{}}

def packed(value):
    return json.dumps(value,sort_keys=True,ensure_ascii=True,separators=(",",":")).encode()

class Conflict(Exception):
    pass

class SQLiteCAS:
    """Compare-and-swap local test backend, same read-version/write-if-current pattern as Contents CAS."""
    def __init__(self,path):
        self.path=path
        with sqlite3.connect(path,timeout=10) as db:
            db.execute("CREATE TABLE IF NOT EXISTS state (key INTEGER PRIMARY KEY CHECK(key=1), version INTEGER NOT NULL, payload TEXT NOT NULL)")
            db.execute("INSERT OR IGNORE INTO state VALUES(1,0,?)",(packed(empty()).decode(),))

    def snapshot(self):
        with sqlite3.connect(self.path,timeout=10) as db:
            version,doc=db.execute("SELECT version,payload FROM state WHERE key=1").fetchone()
        return version,json.loads(doc)

    def put(self,version,doc):
        with sqlite3.connect(self.path,timeout=10) as db:
            n=db.execute("UPDATE state SET version=version+1,payload=? WHERE key=1 AND version=?",
                         (packed(doc).decode(),version)).rowcount
            if n!=1:
                raise Conflict("State moved")

    def change(self,mutator):
        for _ in range(12):
            version,doc=self.snapshot()
            result,dirty=mutator(doc)
            if not dirty:
                return result
            try:
                self.put(version,doc)
                return result
            except Conflict:
                continue
        raise Conflict("CAS retry limit")

def reserve(doc,run_id,now,estimate):
    if type(estimate) is not int or estimate <= 0:
        raise ValueError("Positive integer simulation estimate required")
    old=doc["reservations"].get(run_id)
    if old is not None:
        if old["estimate"] != estimate:
            raise ValueError("Reservation changed for same attempt")
        return False
    month=now.strftime("%Y-%m")
    if any(x["state"]=="OVER_ESTIMATE" for x in doc["reservations"].values()):
        raise OverflowError("BUDGET_EXCEEDED: reconcile simulated over-estimate")
    used=sum(x.get("actual",x["estimate"]) for x in doc["reservations"].values() if x["month"]==month)
    engine.reserve(used,estimate)
    doc["reservations"][run_id]={"state":"RESERVED","estimate":estimate,"month":month}
    return True

def start(store,run_id,now,estimate):
    checked_id(run_id)
    def apply(doc):
        if not reserve(doc,run_id,now,estimate):
            return {"status":doc["runs"][run_id]["status"],"result":"IDEMPOTENT"},False
        doc["runs"][run_id]={"status":"RUNNING","started_at":now.isoformat()}
        return {"status":"RUNNING","result":"RESERVED"},True
    return store.change(apply)

def _settle_amount(doc,run_id,confirmed):
    if type(confirmed) is not int or confirmed < 0:
        raise ValueError("Explicit confirmed integer simulation settlement required")
    row=doc["reservations"][run_id]
    if "actual" in row:
        if row["actual"] != confirmed:
            raise ValueError("Conflicting settlement")
        return False
    row.update(actual=confirmed,state="SETTLED" if confirmed <= row["estimate"] else "OVER_ESTIMATE")
    return True

def fail(store,run_id,now,uncertain):
    checked_id(run_id)
    def apply(doc):
        run=doc["runs"][run_id]
        if now < engine.instant(run["started_at"]):
            raise ValueError("Failure precedes start")
        if run["status"] == "FAILED":
            return {"status":"FAILED","result":"IDEMPOTENT"},False
        if run["status"] != "RUNNING":
            raise ValueError("Cannot fail a completed/claimed run")
        run.update(status="FAILED",failed_at=now.isoformat(),billing_uncertain=uncertain)
        if not uncertain:
            _settle_amount(doc,run_id,0)
        return {"status":"FAILED","reservation_held":uncertain},True
    return store.change(apply)

def settle(store,run_id,confirmed):
    checked_id(run_id)
    def apply(doc):
        run=doc["runs"][run_id]
        if run["status"] != "FAILED":
            raise ValueError("Only failed runs need manual synthetic settlement")
        changed=_settle_amount(doc,run_id,confirmed)
        return {"status":doc["reservations"][run_id]["state"]},changed
    return store.change(apply)

def approved_ids():
    # Raw synthetic discovery terms remain in the ephemeral provider fixture; this
    # consumer only exposes IDs independently approved under evidence/intent review.
    seeds=engine.read(engine.HERE/"seeds.json")
    rows=engine.opportunities(seeds,engine.read(engine.HERE/"fixtures/demand.json"),engine.ROOT)
    return {checked_id(r["id"]) for r in rows if r["action"] != "HOLD"}

def artifact(data):
    if not isinstance(data,dict) or set(data)!=ESSENTIAL:
        raise ValueError("Unexpected artifact schema")
    checked_id(data["run_id"])
    engine.instant(data["ready_at"])
    ids=data["candidate_ids"]
    if (not isinstance(ids,list) or not ids or len(ids)>20 or ids!=sorted(set(ids))
            or set(map(checked_id,ids))-approved_ids()):
        raise ValueError("Unreviewed candidate or unsafe identifier")
    if (data["canonical_format"]!="cook-fixture-ready/1" or type(data["paid_requests"]) is not int
            or data["paid_requests"]!=0 or data["publish_enabled"] is not False
            or data["dispatch_enabled"] is not False):
        raise ValueError("Unsafe fixture flags")
    return data

def ready(store,run_id,now,path):
    checked_id(run_id)
    data=artifact({"run_id":run_id,"ready_at":now.isoformat(),"candidate_ids":sorted(approved_ids()),
                   "canonical_format":"cook-fixture-ready/1","paid_requests":0,
                   "publish_enabled":False,"dispatch_enabled":False})
    digest=hashlib.sha256(packed(data)).hexdigest()
    receipt={"status":"READY","run_id":run_id,"sha256":digest}
    def apply(doc):
        run=doc["runs"][run_id]
        if now < engine.instant(run["started_at"]):
            raise ValueError("READY precedes start")
        if run["status"]=="READY" and run["sha256"]==digest:
            return receipt,False
        if run["status"]!="RUNNING":
            raise ValueError("Late completion must not supersede state")
        _settle_amount(doc,run_id,0)
        run.update(status="READY",ready_at=data["ready_at"],sha256=digest)
        return receipt,True
    if path.exists() and path.read_bytes()!=packed(data):
        raise ValueError("Refusing to overwrite an unrelated ready artifact")
    result=store.change(apply)
    # The receipt is visible only after matching bytes are in place. If interrupted
    # after CAS and before output, rerun with the same timestamp and run.
    if path.exists():
        if path.read_bytes()!=packed(data):
            raise ValueError("Refusing to overwrite an unrelated ready artifact")
    else:
        # Fixed canonical byte format permits an independent exact digest check.
        path.parent.mkdir(parents=True,exist_ok=True)
        fd,tmp=tempfile.mkstemp(prefix=".ready-",dir=path.parent)
        try:
            with os.fdopen(fd,"wb") as stream:
                stream.write(packed(data))
                stream.flush()
                os.fsync(stream.fileno())
            try:
                os.link(tmp,path)
            except FileExistsError:
                if path.read_bytes()!=packed(data):
                    raise ValueError("Concurrent writer changed artifact")
        finally:
            os.unlink(tmp)
    return result

def claim(store,run_id,expected,now,path,review,consumer):
    checked_id(run_id)
    checked_id(consumer)
    if not SHA.fullmatch(expected):
        raise ValueError("Exact trusted receipt SHA is required")
    with path.open("rb") as f:
        raw=f.read(MAX_ARTIFACT+1)
    if len(raw)>MAX_ARTIFACT or hashlib.sha256(raw).hexdigest()!=expected:
        raise ValueError("Artifact bytes do not match exact trusted receipt")
    data=artifact(json.loads(raw))
    if data["run_id"]!=run_id:
        raise ValueError("This artifact belongs to another run")
    age=now-engine.instant(data["ready_at"])
    def apply(doc):
        run=doc["runs"].get(run_id,{})
        if run.get("sha256")!=expected or run.get("ready_at")!=data["ready_at"]:
            raise ValueError("Artifact does not match persistent READY record")
        if run.get("consumer")==consumer and run["status"] in {"PROCESSING","COMPLETED"}:
            return dict(run,result="IDEMPOTENT"),False
        if run["status"]!="READY" or not dt.timedelta(0)<=age<=MAX_REVIEW_AGE:
            raise ValueError("Run no longer claimable or artifact is stale")
        # A newer collector result can supersede an earlier READY receipt.
        if any(other.get("ready_at") and engine.instant(other["ready_at"])>engine.instant(run["ready_at"])
               for key,other in doc["runs"].items() if key!=run_id):
            raise ValueError("Newer READY receipt superseded this run")
        selected={}
        for candidate in data["candidate_ids"]:
            owner=engine.current_ownership(review,now,candidate)
            if owner is not None and owner["remaining_intent_gap"]:
                selected[candidate]=owner["owner"]
        if not selected:
            return {"run_id":run_id,"status":"HELD","result":"NO_REVIEWED_GAP"},False
        run.update(status="PROCESSING",consumer=consumer,candidates=selected,publish_enabled=False,dispatch_enabled=False)
        return dict(run,result="CLAIMED"),True
    return store.change(apply)

def complete(store,run_id,consumer):
    checked_id(run_id)
    checked_id(consumer)
    def apply(doc):
        run=doc["runs"][run_id]
        if run.get("consumer")!=consumer or run["status"] not in {"PROCESSING","COMPLETED"}:
            raise ValueError("Run not claimed by this synthetic consumer")
        if run["status"]=="COMPLETED":
            return dict(run,result="IDEMPOTENT"),False
        run.update(status="COMPLETED",publication_verified=False)
        return dict(run,result="SIMULATION_COMPLETE"),True
    return store.change(apply)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db",required=True,type=pathlib.Path)
    commands=parser.add_subparsers(dest="cmd",required=True)
    for name in ("start","ready","fail","settle","claim","complete"):
        command=commands.add_parser(name)
        command.add_argument("--run-id",required=True)
        if name in {"start","ready","fail","claim"}:
            command.add_argument("--at",required=True)
        if name == "start":
            command.add_argument("--estimate",required=True,type=int)
        if name == "settle":
            command.add_argument("--confirmed",required=True,type=int)
        if name in {"ready","claim"}:
            command.add_argument("--artifact",required=True,type=pathlib.Path)
        if name=="fail":
            command.add_argument("--uncertain",action="store_true")
        if name=="claim":
            command.add_argument("--sha256",required=True)
            command.add_argument("--canonical-review",required=True,type=pathlib.Path)
        if name in {"claim","complete"}:
            command.add_argument("--consumer",required=True)
    args=parser.parse_args()
    store=SQLiteCAS(args.db)
    r=args.run_id
    at=engine.instant(args.at) if hasattr(args,"at") else None
    if args.cmd=="start":
        result=start(store,r,at,args.estimate)
    elif args.cmd=="ready":
        result=ready(store,r,at,args.artifact)
    elif args.cmd=="fail":
        result=fail(store,r,at,args.uncertain)
    elif args.cmd=="settle":
        result=settle(store,r,args.confirmed)
    elif args.cmd=="claim":
        result=claim(store,r,args.sha256,at,args.artifact,args.canonical_review,args.consumer)
    else:
        result=complete(store,r,args.consumer)
    print(json.dumps(result,sort_keys=True))

if __name__=="__main__":
    main()
