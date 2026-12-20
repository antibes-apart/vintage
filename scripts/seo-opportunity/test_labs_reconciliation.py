import copy
from datetime import datetime, timedelta
from decimal import Decimal
import json
from pathlib import Path
import subprocess
import sys
import unittest

import labs_fixture as f
import labs_reconciliation as r


class ReconciliationTests(unittest.TestCase):
    def setUp(self):
        self.case = f.fixture()
        self.rows = json.loads(self.case["passes"][0]["pages"][0])["tasks"][0]["result"]

    def blocked(self, case):
        result = r.audit(case, f.NOW)
        self.assertFalse(result["paidEnabled"])
        self.assertFalse(result["accountComplete"])

    def test_decimal_without_rounding(self):
        self.assertEqual(r.micros(Decimal("0.0144000")), 14400)
        self.assertEqual(r.micros(Decimal("1e-6")), 1)
        for value in (True, None, 0.0144, "0.0144", Decimal("NaN"), Decimal("1e-7"),
                      Decimal("-1"), Decimal("1e-999999")):
            with self.assertRaises(r.Gap):
                r.micros(value)

    def test_known_pair_and_aggregate_only(self):
        proof = r.audit(self.case, f.NOW)
        self.assertTrue(proof["accountComplete"])
        self.assertEqual((proof["matched"],proof["knownMicros"],proof["total"]), (2,28800,28800))
        self.assertFalse(proof["paidEnabled"])
        result = subprocess.run([sys.executable, "-B", f.__file__], capture_output=True, check=True)
        self.assertEqual(result.stderr,b"")
        self.assertEqual(set(json.loads(result.stdout)), {"source","queryStable","matched",
                                                          "knownMicros","accountComplete","paidEnabled"})
        for private in [*r.FIXTURE_IDS, r.PATH, "metadata","fixture-1"]:
            self.assertNotIn(private, result.stdout.decode())

    def test_missing_or_unstable_coverage(self):
        for key, value in (("account","unknown"), ("source","live"), ("passes",[]),
                           ("cutoff","2026-12-21 01:10:00 +00:00")):
            self.blocked({**self.case,key:value})
        self.assertFalse(r.audit(self.case, f.NOW+timedelta(seconds=41))["accountComplete"])
        for change in (dict(account="other"),dict(observed=f.CUTOFF),dict(pages=[]),
                       dict(pages=[f.page(self.rows,0)]),dict(pages=[f.page([],0)]),
                       dict(pages=[f.page(self.rows,0),f.page([],1)]),
                       dict(pages=[f.page(self.rows,0),f.page([],2),f.page([],2)])):
            case = copy.deepcopy(self.case)
            case["passes"][1].update(change)
            self.blocked(case)

    def test_conflicting_duplicate_and_late_ids(self):
        for changed in (self.rows[0],dict(self.rows[0],cost=0.01)):
            case = copy.deepcopy(self.case)
            for capture in case["passes"]:
                capture["pages"] = [f.page(self.rows,0),f.page([changed],2),f.page([],3)]
            self.blocked(case)
        self.case["passes"][1]["pages"] = [
            f.page(self.rows,0), f.page([dict(self.rows[0],id="00000000-0000-0000-0000-000000000003")],2),
            f.page([],3)]
        self.blocked(self.case)

    def test_response_and_query_echo(self):
        for target, key, value in [
            ("root","cost",1),("root","tasks_error",1),("root","status_code",40000),
            ("task","result_count",1),("task","path",["v3","other","id_list"]),
            ("task","cost",0.01),("task","status_code",20001),
            ("data","include_metadata",1),("data","sort","desc"),("data","offset",False),
            ("data","datetime_from",f.CUTOFF),("data","limit",1000)]:
            case = copy.deepcopy(self.case)
            page = json.loads(case["passes"][0]["pages"][0])
            task = page["tasks"][0]
            {"root":page,"task":task,"data":task["data"]}[target][key] = value
            case["passes"][0]["pages"][0] = json.dumps(page).encode()
            self.blocked(case)
        for bad in (b'{"cost":0,"cost":1}',b'{"cost":NaN}',b"[]"*150000):
            with self.assertRaises(r.Gap):
                r.parse_page(bad,{})

    def test_unknown_is_not_zero_and_utc_required(self):
        for change in (dict(status="pending",cost=0),dict(status=20000),dict(cost=None),
                       dict(metadata=None),dict(metadata={"keyword":"private"}),dict(url="other"),
                       dict(datetime_done=None),dict(datetime_posted="2026-12-20 01:15:00 +01:00"),
                       dict(datetime_done=f.CUTOFF),dict(cost=0.0144001)):
            case = copy.deepcopy(self.case)
            for capture in case["passes"]:
                capture["pages"][0] = f.page([dict(self.rows[0],**change),self.rows[1]],0)
            self.blocked(case)

    def test_no_statement_no_account_proof(self):
        del self.case["statement"]
        self.case["user_data"] = {"balance":50,"statistics":{"day":0.02880}}
        proof = r.audit(self.case,f.NOW)
        self.assertTrue(proof["queryStable"])
        self.blocked(self.case)

    def test_billing_mismatch_or_unsettled(self):
        for changes in ({"complete":False},{"final":False},{"unresolved":1},{"account":"other"},
                        {"currency":"EUR"},{"total":Decimal("0.02881")},{"through":f.START}):
            case = copy.deepcopy(self.case)
            case["statement"].update(changes)
            self.blocked(case)
        for changes in (dict(id="wrong"),dict(settled=False),dict(receipt="fixture-2"),
                        dict(project=None),dict(cost=0),dict(billed=f.CUTOFF)):
            case = copy.deepcopy(self.case)
            case["statement"]["charges"][0].update(changes)
            self.blocked(case)

    def test_paris_billing_date_instead_of_post_date(self):
        self.assertEqual(r.month_start(f.NOW),r.timestamp("2026-11-30 23:00:00 +00:00"))
        summer = datetime(2026,7,15,tzinfo=r.UTC)
        self.assertEqual(r.month_start(summer),r.timestamp("2026-06-30 22:00:00 +00:00"))
        original = r.audit(self.case,f.NOW)
        self.case["statement"]["charges"][0]["billed"] = "2026-12-20 23:00:00 +00:00"
        late = r.audit(self.case,f.NOW)
        self.assertTrue(late["accountComplete"])
        self.assertNotEqual(late["ledgerSha256"],original["ledgerSha256"])

    def test_out_of_band_manual_charge(self):
        statement = self.case["statement"]
        statement["charges"].append(dict(id=None, kind="manual", project="cook", settled=True,
            receipt="fixture-3", billed="2026-11-30 23:00:00 +00:00",cost=Decimal("0.01")))
        self.blocked(self.case)
        statement["total"] = Decimal("0.03880")
        self.assertEqual(r.audit(self.case,f.NOW)["total"],38800)
        statement["charges"][-1]["billed"] = "2026-11-30 22:59:59 +00:00"
        self.blocked(self.case)

    def test_js_gateway_contract_without_network(self):
        proof = r.audit(self.case,f.NOW)
        script = """
          import {coversBilling} from './reconciliation.mjs';
          import assert from 'node:assert/strict';
          import {readFileSync} from 'node:fs';
          const a=JSON.parse(readFileSync(0,'utf8'));
          const b={month:'2026-12',asOf:a.asOf,total:28800,
            rows:[1,2].map(i=>({receipt:'fixture-'+i,amount:14400,date:'2026-12-20',project:'cook'}))};
          assert.equal(await coversBilling(a,b),true);
          assert.equal(await coversBilling(null,b),false);
          assert.equal(await coversBilling({...a,accountComplete:false},b),false);
          b.rows[0].claim='cook/job';
          assert.equal(await coversBilling(a,b),false);
          delete b.rows[0].claim;
          b.rows[0].date='2026-12-21';
          assert.equal(await coversBilling(a,b),false);
        """
        result = subprocess.run(["node","--input-type=module","-e",script],
            cwd=Path(__file__).parent/"gateway",input=json.dumps(proof).encode(),capture_output=True)
        self.assertEqual(result.returncode,0)

    def test_sparse_pages_and_bounded_enumeration(self):
        for pages in ([f.page(self.rows[:1],0), f.page(self.rows[1:],1), f.page([],2)],
                      [f.page(self.rows[::-1],0),f.page([],2)], [f.page([],0)]*6):
            case = copy.deepcopy(self.case)
            for capture in case["passes"]:
                capture["pages"] = pages
            self.blocked(case)
        # Identical omissions in both passes still conflict with an independent receipt.
        for capture in self.case["passes"]:
            capture["pages"] = [f.page(self.rows[:1],0),f.page([],1)]
        self.blocked(self.case)

    def test_extra_late_charge_requires_its_own_settlement(self):
        extra = f.sample("00000000-0000-0000-0000-000000000003","2026-12-20 23:03:00 +00:00")
        for capture in self.case["passes"]:
            capture["pages"] = [f.page(self.rows,0), f.page([extra],2), f.page([],3)]
        self.blocked(self.case)
        statement = self.case["statement"]
        statement["total"] = Decimal("0.04320")
        statement["charges"].append(dict(id=extra["id"], receipt="fixture-3", project="cook",
            kind=r.LABS, cost=Decimal("0.01440"), billed=extra["datetime_done"], settled=True))
        self.assertTrue(r.audit(self.case,f.NOW)["accountComplete"])

    def test_retention_and_stale_snapshot(self):
        late = datetime(2026,12,31,12,tzinfo=r.UTC)
        self.case["cutoff"] = "2026-12-31 11:59:59 +00:00"
        with self.assertRaises(r.Gap):
            r.stable_query(self.case,late)
        self.case["passes"][0]["observed"] = f.CUTOFF
        self.blocked(self.case)
