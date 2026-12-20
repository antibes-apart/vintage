"""Two-job private GitHub Contents CAS rehearsal, isolated from the real ledger."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time, timezone
from hashlib import sha256
import json
import os
import re
import sys
from threading import Barrier
from urllib.error import HTTPError

import cook_budget_guard as guard
from cook_private_report import Storage, identity, output, valid

ACK="COOK_SYNTHETIC_GITHUB_CAS_ONLY"
PROOF_COMMIT="1"*40
SYNTHETIC_SLOT=25_000
SYNTHETIC_PRIOR_SPEND=guard.CAP-SYNTHETIC_SLOT
RUN=re.compile(r"[1-9][0-9]{0,19}",re.ASCII)
HEX=re.compile(r"[a-f0-9]{40}",re.ASCII)
DIGEST=re.compile(r"[a-f0-9]{64}",re.ASCII)

def setup_context(meta,now):
    valid(meta["source_repo"]=="antibes-apart/vintage" and meta["project"]=="cook-and-collect"
          and meta["attempt"]==1 and RUN.fullmatch(meta["run_id"]),"isolated rehearsal identity")
    # Independent from monetary or production report roots. No caller path.
    prefix="ops/rehearsals/cook-cas/run-"+meta["run_id"]
    month,start,_=guard.month_window(now)
    floor=datetime.combine(start.date(),time.min,timezone.utc)
    proof={
        "schema":"cook-dataforseo-account-guard/1","mode":"trial_only","month_paris":month,
        "verified_at_utc":now.astimezone(timezone.utc).isoformat(),"baseline_utc_from":floor.isoformat(),
        "baseline_utc_through":now.astimezone(timezone.utc).isoformat(),"prior_spend_micro_usd":SYNTHETIC_PRIOR_SPEND,
        "other_unsettled_micro_usd":0,"auto_recharge_disabled":True,"account_wide_verified":True,
        "maximum_trial_balance_micro_usd":SYNTHETIC_SLOT,"trial_only_funding_verified":True,
        "no_overdraft_verified":True,"no_topup_until_month_end_verified":True,
    }
    # This synthetic proof exists in memory only. Never write it in any repo.
    body=json.dumps(proof,sort_keys=True,separators=(",",":")).encode()
    return prefix,guard.evidence_path(month),body,sha256(body).hexdigest()

class IsolatedLedger:
    def __init__(self,storage,meta,now,barrier=None):
        self._storage=storage
        self.prefix,self.proof_path,self._proof,self.proof_digest=setup_context(meta,now)
        self.file=self.prefix+"/synthetic-ledger.json"
        self.barrier=barrier
        self.first_blob=None
        self.put_sha=None

    def read(self,path,commit):
        valid(isinstance(commit,str) and HEX.fullmatch(commit),"invalid rehearsal ref")
        if path==self.proof_path and commit==PROOF_COMMIT:
            return self._proof
        valid(path==guard.PATH,"real private budget/report paths forbidden")
        return self._storage.read(self.file,commit)

    def api(self,path,body=None,expected=200):
        if body is None and path=="/contents/"+guard.PATH+"?ref=main":
            meta=self._storage.api("/contents/"+self.file+"?ref=main")
            valid(meta.get("path")==self.file and HEX.fullmatch(meta.get("sha","")),"wrong rehearsal blob")
            if self.first_blob is None:
                self.first_blob=meta["sha"]
                if self.barrier is not None:
                    self.barrier.wait(timeout=35)
            return {**meta,"path":guard.PATH}
        valid(path=="/contents/"+guard.PATH and expected==200 and isinstance(body,dict)
              and body.get("branch")=="main" and HEX.fullmatch(body.get("sha","")),"unsafe rehearsal mutation")
        self.put_sha=body["sha"]
        safe={**body,"message":"Cook synthetic CAS rehearsal (no provider or real spend)"}
        return self._storage.api("/contents/"+self.file,safe,expected)

def run_race(factory,meta,now):
    master=factory()
    scope=IsolatedLedger(master,meta,now)
    initial=master.put(scope.file,{"schema":"cook-dataforseo-ledger/1","requests":{}})
    initial_commit=initial["storage_commit"]
    valid(HEX.fullmatch(initial_commit),"unverified initial rehearsal commit")
    initial_meta=master.api("/contents/"+scope.file+"?ref="+initial_commit)
    initial_blob=initial_meta["sha"]
    valid(initial_meta.get("path")==scope.file and HEX.fullmatch(initial_blob),"unverified isolated initial blob")
    barrier=Barrier(2)
    workers=[IsolatedLedger(factory(),meta,now,barrier) for _ in range(2)]
    def attempt(args):
        worker,number=args
        request=f"rehearsal:{meta['run_id']}:contender-{number}"
        try:
            lease=guard.authorize(worker,now,f"rehearsal:contender-{number}",request,SYNTHETIC_SLOT,PROOF_COMMIT,worker.proof_digest,require_clear=True)
            return "accepted",lease,worker
        except HTTPError as exc:
            if exc.code not in (409,422):
                raise
            return "stale_rejected",None,worker
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(attempt,zip(workers,(1,2))))
    valid(all(w.first_blob==initial_blob==w.put_sha for _,_,w in results),"contenders did not use same initial blob")
    won=[lease for status,lease,_ in results if status=="accepted"]
    valid(len(won)==1 and sum(status=="stale_rejected" for status,_,_ in results)==1,"CAS did not admit exactly one writer")
    lease=won[0]
    state=guard.reconcile(scope,lease,None)
    valid(state=="UNCERTAIN","uncertain synthetic reservation was not preserved")
    blob,doc=guard._read(scope)
    valid(set(doc["requests"])=={lease.request_id} and doc["requests"][lease.request_id]["state"]=="UNCERTAIN",
          "isolated read-back has unexpected rows")
    receipt=master.put(scope.prefix+"/race-receipt.json",{
        "schema":"cook-github-cas-rehearsal/1","identity":meta,"winning_request":lease.request_id,
        "month_paris":lease.month,"remaining_slots_before":1,"initial_blob":initial_blob,"uncertain_blob":blob,"successful_writes":1,"stale_conflicts":1,
        "synthetic_state":"UNCERTAIN","provider_requests":0,"real_budget_touched":False})
    return receipt

def run_followup(storage,meta,now,commit,digest):
    valid(HEX.fullmatch(commit) and DIGEST.fullmatch(digest),"invalid rehearsal receipt pin")
    scope=IsolatedLedger(storage,meta,now)
    raw=storage.read(scope.prefix+"/race-receipt.json",commit)
    valid(sha256(raw).hexdigest()==digest,"rehearsal receipt mismatch")
    receipt=json.loads(raw)
    valid(receipt.get("schema")=="cook-github-cas-rehearsal/1" and receipt.get("identity")==meta
          and receipt.get("month_paris")==guard.month_window(now)[0] and receipt.get("remaining_slots_before")==1
          and receipt.get("successful_writes")==1 and receipt.get("stale_conflicts")==1
          and receipt.get("synthetic_state")=="UNCERTAIN" and receipt.get("provider_requests")==0
          and receipt.get("real_budget_touched") is False,"wrong isolated rehearsal evidence")
    old,before=guard._read(scope)
    winner=receipt["winning_request"]
    valid(old==receipt["uncertain_blob"] and set(before["requests"])=={winner}
          and before["requests"][winner]["state"]=="UNCERTAIN","rehearsal state changed before follow-up")
    # Exercise both independent gates on the real backend without allowing a write:
    # strict uncertainty is checked first, and standalone capacity also rejects.
    for require_clear,reason in ((True,"Previous uncertain or incomplete request freezes"),
                                 (False,"Paris month budget exhausted")):
        try:
            guard.authorize(scope,now,"rehearsal:next",f"rehearsal:{meta['run_id']}:next",SYNTHETIC_SLOT,
                            PROOF_COMMIT,scope.proof_digest,require_clear=require_clear)
        except guard.Blocked as exc:
            valid(reason in str(exc),"wrong reason for stopping next synthetic cycle")
        else:
            raise ValueError("unexpected next-cycle reservation")
    new,after=guard._read(scope)
    valid(new==old and after==before and scope.put_sha is None,"follow-up changed isolated ledger")
    print("PASS: latest synthetic UNCERTAIN reservation blocked a different cycle; independent budget gate also blocked; zero provider requests; real ledger untouched.")

def main(mode,env, *, factory_from=Storage, clock=lambda:datetime.now(timezone.utc)):
    valid(env.get("CAS_ACK")==ACK,"synthetic-only acknowledgment required")
    now=clock()
    meta=identity(env,now.astimezone(guard.PARIS).date())
    factory=lambda:factory_from(env.get("SEO_OPS_STORAGE_TOKEN"))
    if mode=="race":
        receipt=run_race(factory,meta,now)
        output(receipt_commit=receipt["storage_commit"],receipt_sha256=receipt["sha256"])
        print("PASS: two synthetic contenders used the same initial blob for the final affordable slot; one won, one was rejected; winner UNCERTAIN.")
    elif mode=="followup":
        run_followup(factory(),meta,now,env["RECEIPT_COMMIT"],env["RECEIPT_SHA256"])
    else:
        raise ValueError("unknown isolated rehearsal mode")

if __name__=="__main__":
    try:
        main(sys.argv[1],os.environ)
    except Exception:
        sys.exit("Cook synthetic CAS rehearsal failed safely. No private data logged; no provider path.")
