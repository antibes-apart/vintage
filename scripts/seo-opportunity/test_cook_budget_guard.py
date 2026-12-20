import base64
import datetime as dt
import hashlib
import json
import unittest

import cook_budget_guard as g

UTC=dt.timezone.utc
NOW=dt.datetime(2026,12,21,1,17,tzinfo=UTC)
PROOF="d"*40
READBACK="e"*40

class MockStorage:
    def __init__(self):
        self.body=b'{"schema":"cook-dataforseo-ledger/1","requests":{}}\n'
        self.blob="1"*40
        self.history={}
        self.seq=0
        self.on_put=None
        self.readback_corrupt=False

    def api(self,path,body=None,expected=200):
        if body is None:
            if path!="/contents/"+g.PATH+"?ref=main":
                raise OSError("Untrusted path")
            return {"sha":self.blob,"path":g.PATH,"type":"file","encoding":"base64",
                    "content":base64.b64encode(self.body).decode(),"size":len(self.body)}
        if self.on_put:
            hook,self.on_put=self.on_put,None
            hook()
        if path!="/contents/"+g.PATH or expected!=200 or body["branch"]!="main" or body["sha"]!=self.blob:
            raise OSError("409 stale Contents SHA")
        self.seq+=1
        self.blob=f"{self.seq+5:040x}"
        commit=f"{self.seq+100:040x}"
        self.body=base64.b64decode(body["content"])
        self.history[(g.PATH,commit)]=self.body
        return {"commit":{"sha":commit}}

    def read(self,path,commit):
        data=self.history[(path,commit)]
        return b"corrupted" if self.readback_corrupt and path==g.PATH else data

    def seed(self,path,commit,value):
        body=(json.dumps(value,sort_keys=True)+"\n").encode()
        self.history[(path,commit)]=body
        return {"path":path,"storage_commit":commit,"sha256":hashlib.sha256(body).hexdigest()}

class GuardTests(unittest.TestCase):
    def setUp(self):
        self.store=MockStorage()
        self.proof_record={"schema":"cook-dataforseo-account-guard/1","mode":"global_daily",
            "month_paris":"2026-12","verified_at_utc":"2026-12-20T21:40:00+00:00",
            "baseline_utc_from":"2026-11-30T00:00:00+00:00","baseline_utc_through":"2026-12-20T21:38:00+00:00",
            "prior_spend_micro_usd":0,"other_unsettled_micro_usd":0,"account_wide_verified":True,
            "auto_recharge_disabled":True,"utc_reset_verified":True,
            "global_daily_limit_micro_usd":300000,"provider_setting_verified":True}
        self.pin()

    def pin(self):
        self.digest=self.store.seed(g.evidence_path("2026-12"),PROOF,self.proof_record)["sha256"]

    def book(self,cycle="cook:2026-12-21",rid="cook-20261221",cost=20_000):
        return g.authorize(self.store,NOW,cycle,rid,cost,PROOF,self.digest)

    def test_exact_private_CAS_and_duplicate_cycle_or_request(self):
        token=self.book()
        self.assertEqual(token.month,"2026-12")
        self.assertEqual(token.ceiling_micro_usd,20_000)
        self.assertIn((g.PATH,token.commit),self.store.history)
        with self.assertRaisesRegex(g.Blocked,"Duplicate"):
            self.book(rid="different")
        with self.assertRaisesRegex(g.Blocked,"Duplicate"):
            self.book(cycle="different")

    def test_concurrent_stale_reservation_never_issues_second_lease(self):
        competitor=[]
        self.store.on_put=lambda:competitor.append(self.book(cycle="alternate",rid="alternate"))
        with self.assertRaisesRegex(OSError,"409"):
            self.book()
        self.assertEqual(len(competitor),1)
        self.assertEqual(set(json.loads(self.store.body)["requests"]),{"alternate"})

    def test_unconfirmed_write_and_prior_month_uncertain_are_fail_closed(self):
        self.store.readback_corrupt=True
        with self.assertRaisesRegex(g.Blocked,"not confirmed"):
            self.book()
        self.store.readback_corrupt=False
        with self.assertRaisesRegex(g.Blocked,"Duplicate"):
            self.book()
        doc=json.loads(self.store.body)
        row=doc["requests"]["cook-20261221"]
        row.update(month_paris="2026-11",reserved_at_utc="2026-11-16T01:17:00+00:00",
                   ceiling_micro_usd=9_999_999,state="UNCERTAIN")
        self.store.body=(json.dumps(doc)+"\n").encode()
        with self.assertRaisesRegex(g.Blocked,"budget exhausted"):
            self.book(cycle="new",rid="new")

    def test_unknown_cost_preserves_reservation_and_above_estimate_freezes(self):
        token=self.book()
        self.assertEqual(g.reconcile(self.store,token,None),"UNCERTAIN")
        row=json.loads(self.store.body)["requests"]["cook-20261221"]
        self.assertEqual(row["ceiling_micro_usd"],20_000)
        self.assertIsNone(row["actual_micro_usd"])
        self.assertEqual(g.reconcile(self.store,token,20_001),"OVER_ESTIMATE")
        with self.assertRaisesRegex(g.Blocked,"freezes"):
            self.book(cycle="other",rid="other")
        with self.assertRaisesRegex(g.Blocked,"Conflicting"):
            g.reconcile(self.store,token,0)

    def test_immutable_provider_guard_and_paris_boundary(self):
        with self.assertRaisesRegex(g.Blocked,"independently pinned"):
            g.authorize(self.store,NOW,"cycle","request",20_000,PROOF,"f"*64)
        self.proof_record["baseline_utc_from"]="2026-12-01T00:00:00+00:00"
        self.pin()
        with self.assertRaisesRegex(g.Blocked,"boundary"):
            self.book()
        self.proof_record["baseline_utc_from"]="2026-11-30T00:00:00+00:00"
        self.proof_record["prior_spend_micro_usd"]=7_000_000
        self.pin()
        with self.assertRaisesRegex(g.Blocked,"daily maximum"):
            self.book()
        month,first,last=g.month_window(dt.datetime(2026,3,29,1,17,tzinfo=UTC))
        self.assertEqual(month,"2026-03")
        self.assertEqual(first.isoformat(),"2026-02-28T23:00:00+00:00")
        self.assertEqual(last.isoformat(),"2026-03-31T22:00:00+00:00")

    def test_wrapper_requires_independent_receipts_and_known_bound(self):
        readback=self.store.seed("budget/provider-readbacks/cook-dec21.json",READBACK,
            {"schema":"cook-dataforseo-money-readback/1","cycle_id":"cook:2026-12-21",
             "observed_at_utc":"2026-12-21T01:16:00+00:00","balance_micro_usd":123_000})
        identity={"guard_commit":PROOF,"guard_sha256":self.digest,"request_id":"cook-20261221"}
        with self.assertRaisesRegex(g.Blocked,"readback"):
            g.reserve_cycle(self.store,NOW,"cook:2026-12-21",20_000,identity,{"balance":0.08},readback)
        lease=g.reserve_cycle(self.store,NOW,"cook:2026-12-21",20_000,identity,{"balance":0.123},readback)
        summary=self.store.seed("reports/cook/2026/12/21/run-123/dataforseo.json","e"*40,
            {"cycle_id":"cook:2026-12-21","request_id":"cook-20261221","cost_micro_usd":14_400})
        with self.assertRaisesRegex(g.Blocked,"does not match"):
            g.settle_cycle(self.store,NOW,"cook:2026-12-21",lease,0,summary)
        self.assertEqual(g.settle_cycle(self.store,NOW,"cook:2026-12-21",lease,14_400,summary),"SETTLED")

    def test_trial_path_needs_no_overdraft_and_no_topup_evidence(self):
        proof=self.proof_record
        for key in ("global_daily_limit_micro_usd","provider_setting_verified","utc_reset_verified"):
            del proof[key]
        proof.update(mode="trial_only",maximum_trial_balance_micro_usd=123_000,
                     trial_only_funding_verified=True,no_overdraft_verified=False,
                     no_topup_until_month_end_verified=True)
        self.pin()
        with self.assertRaisesRegex(g.Blocked,"Trial|trial"):
            self.book()
        proof["no_overdraft_verified"]=True
        self.pin()
        self.assertEqual(self.book().ceiling_micro_usd,20_000)

if __name__=="__main__":
    unittest.main()
