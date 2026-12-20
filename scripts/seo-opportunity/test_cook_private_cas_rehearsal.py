"""Fixture tests for the real GitHub rehearsal entry, no network in CI."""
import base64
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError
from unittest import TestCase
from unittest.mock import patch, MagicMock

import cook_budget_guard as guard
from cook_private_cas_rehearsal import ACK, IsolatedLedger, SYNTHETIC_PRIOR_SPEND, SYNTHETIC_SLOT, main

NOW=datetime(2026,12,21,1,17,tzinfo=timezone.utc)
ROOT="ops/rehearsals/cook-cas/run-123/"
LEDGER=ROOT+"synthetic-ledger.json"
RECEIPT=ROOT+"race-receipt.json"
ENV={
    "GITHUB_REPOSITORY":"antibes-apart/vintage","GITHUB_REF":"refs/heads/main","GITHUB_ACTOR":"antibes-apart",
    "GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_RUN_ATTEMPT":"1","GITHUB_RUN_ID":"123",
    "GITHUB_SHA":"f"*40,"CAS_ACK":ACK,"SEO_OPS_STORAGE_TOKEN":"fixture-synthetic",
}

class MemoryGitHub:
    def __init__(self):
        self.lock=Lock()
        self.head={}
        self.history={}
        self.puts=[]
        self.attempted_cycles=[]
        self.seq=0
        self.open_calls=[]
    def factory(self,token):
        if token!="fixture-synthetic":
            raise AssertionError("non-fixture credential attempted")
        return self
    def _save(self,path,body):
        self.seq+=1
        commit=f"{self.seq:040x}"
        blob=sha256(body).hexdigest()[:40]
        self.head[path]=(commit,blob,body)
        self.history[(path,commit)]=(blob,body)
        return commit
    def put(self,path,obj):
        assert path in (LEDGER,RECEIPT)
        body=json.dumps(obj,sort_keys=True).encode()
        with self.lock:
            assert path not in self.head
            commit=self._save(path,body)
        return {"sha256":sha256(body).hexdigest(),"storage_commit":commit}
    def read(self,path,commit):
        assert path in (LEDGER,RECEIPT)
        with self.lock:
            return self.history[(path,commit)][1]
    def api(self,path,body=None,expected=200):
        assert path.startswith("/contents/"+LEDGER)
        with self.lock:
            self.open_calls.append((path,body is None))
            _,blob,current=self.head[LEDGER]
            if body is None:
                ref=path.split("?ref=",1)[1]
                if ref!="main":
                    blob,current=self.history[(LEDGER,ref)]
                return {"path":LEDGER,"sha":blob,"size":len(current),"type":"file","encoding":"base64",
                        "content":base64.b64encode(current).decode()}
            assert path=="/contents/"+LEDGER and expected==200
            self.puts.append(body["sha"])
            payload=json.loads(base64.b64decode(body["content"]))
            self.attempted_cycles.append(next(iter(payload["requests"].values()))["cycle_id"])
            if body["sha"]!=blob:
                raise HTTPError(path,409,"fixture stale SHA",{},None)
            commit=self._save(LEDGER,base64.b64decode(body["content"]))
            return {"commit":{"sha":commit}}

class PrivateRehearsal(TestCase):
    def test_exact_cli_two_stages_and_no_mutation_on_independent_followup(self):
        backend=MemoryGitHub()
        with patch("cook_private_cas_rehearsal.output") as out,patch("builtins.print") as log:
            main("race",ENV,factory_from=backend.factory,clock=lambda:NOW)
            receipt=out.call_args.kwargs
            self.assertIn("one won, one was rejected",str(log.call_args))
        self.assertEqual(len(backend.puts),3) # two contenders and uncertainty marker
        self.assertEqual(backend.puts[0],backend.puts[1])
        self.assertEqual(set(backend.attempted_cycles[:2]), {"rehearsal:contender-1", "rehearsal:contender-2"})
        self.assertEqual(SYNTHETIC_PRIOR_SPEND+SYNTHETIC_SLOT,guard.CAP)
        self.assertGreater(SYNTHETIC_PRIOR_SPEND+2*SYNTHETIC_SLOT,guard.CAP)
        _,blob,before=backend.head[LEDGER]
        self.assertEqual(next(iter(json.loads(before)["requests"].values()))["state"],"UNCERTAIN")
        with patch("builtins.print") as log:
            main("followup",{**ENV,"RECEIPT_COMMIT":receipt["receipt_commit"],"RECEIPT_SHA256":receipt["receipt_sha256"]},
                 factory_from=backend.factory,clock=lambda:NOW)
        self.assertIn("independent budget gate also blocked",str(log.call_args))
        self.assertIn("zero provider requests",str(log.call_args))
        self.assertEqual(backend.head[LEDGER][1:],(blob,before))
        self.assertEqual(len(backend.puts),3)
        self.assertEqual(set(backend.head),{LEDGER,RECEIPT})

    def test_unapproved_command_and_real_storage_namespace_never_open(self):
        factory=MagicMock()
        with self.assertRaises(ValueError):
            main("race",{**ENV,"CAS_ACK":"WRONG"},factory_from=factory,clock=lambda:NOW)
        factory.assert_not_called()
        meta={"source_repo":"antibes-apart/vintage","project":"cook-and-collect","attempt":1,"run_id":"123"}
        raw=MagicMock()
        adapter=IsolatedLedger(raw,meta,NOW)
        with self.assertRaises(ValueError):
            adapter.api("/contents/budget/guards/fake?ref=main")
        with self.assertRaises(ValueError):
            adapter.read("budget/some-other-private-file","a"*40)
        raw.api.assert_not_called()
        raw.read.assert_not_called()
        self.assertNotEqual(adapter.file,guard.PATH)

    def test_workflow_only_uses_manual_approved_private_storage(self):
        s=(Path(__file__).resolve().parents[2]/".github/workflows/cook-private-cas-rehearsal.yml").read_text()
        self.assertNotIn("DATAFORSEO_",s)
        self.assertNotIn("schedule:",s)
        self.assertIn("needs: race",s)
        self.assertIn("secrets.SEO_OPS_STORAGE_TOKEN",s)
        testing=s.split("  race:",1)[0]
        self.assertNotIn("secrets.",testing)
