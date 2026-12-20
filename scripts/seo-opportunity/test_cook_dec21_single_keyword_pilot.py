from datetime import timedelta
import json
from pathlib import Path
from urllib.error import HTTPError
from unittest import TestCase
from unittest.mock import patch, MagicMock

import cook_dec21_single_keyword_pilot as pilot
from cook_keyword_ideas_offline import compile_reviewed_keyword_ideas, ESTIMATE_PER_SEED

class Store:
    def __init__(self):
        self.rows={}
    def put(self,path,obj):
        if path in self.rows:
            raise ValueError("create-only conflict")
        self.rows[path]=json.loads(json.dumps(obj))
        return {"sha256":"a"*64,"storage_commit":"b"*40}

class OneShot(TestCase):
    def setUp(self):
        self.env={"GITHUB_REPOSITORY":"antibes-apart/vintage","GITHUB_REF":"refs/heads/main",
                  "GITHUB_ACTOR":"antibes-apart","GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_RUN_ATTEMPT":"1",
                  "GITHUB_WORKFLOW_REF":pilot.WORKFLOW_REF,"GITHUB_SHA":"f"*40,"GITHUB_WORKFLOW_SHA":"f"*40,
                  "SOURCE_DAY":pilot.DAY,"TARGET_CYCLE":pilot.CYCLE,"PROPOSAL_COMMIT":"a"*40,"PROPOSAL_SHA256":"a"*64,
                  "REVIEW_COMMIT":"c"*40,"REVIEW_SHA256":"c"*64,"PILOT_PLAN_COMMIT":"d"*40,"PILOT_PLAN_SHA256":"d"*64,
                  "GITHUB_TOKEN":"fixture","SEO_OPS_STORAGE_TOKEN":"fixture"}
        self.here={"date_paris":pilot.DAY,"run_id":"100","workflow_commit":"f"*40}
        self.source={**self.here,"run_id":"99"}
        self.ctrl={"schema":"cook-dec21-one-shot-plan/1","mode":"owner_authorized_single_request",
                   "cycle":pilot.CYCLE,"runtime_commit":self.here["workflow_commit"],"source_identity":self.source,
                   "proposal_commit":"a"*40,"proposal_sha256":"a"*64,"review_commit":"c"*40,"review_sha256":"c"*64,
                   "website_commit":"f"*40,
                   "deployment_run":"88","quote_commit":"b"*40,"quote_sha256":"b"*64,
                   "reviewed_at_utc":pilot.START.isoformat(),"expires_utc":(pilot.START+timedelta(minutes=20)).isoformat(),
                   "max_cost_micro_usd":20_000}
        self.store=Store()
        self.offline=compile_reviewed_keyword_ideas(("cocotte cousances doufeu",))
        self.seed=MagicMock(offline=self.offline,private_owner_urls=(None,),review_commit="c"*40,review_sha256="c"*64)
        self.transport=MagicMock(return_value={"result":"fixture"})
        self.read_balance=MagicMock(return_value=20_000)
        self.result={"seed":"cocotte cousances doufeu","cost_micro_usd":ESTIMATE_PER_SEED,"rows":[]}
        for target,kwargs in {
            "source_context":{"return_value":(self.here,self.source)},
            "prepare_review":{"return_value":self.seed},"private_json":{"return_value":self.ctrl},
            "validate_quote":{},"repository_evidence":{"return_value":(frozenset({None}),pilot.END)},
            "directory":{"return_value":"reports/cook/2026/12/21/run-100"},
            "parse_result":{"return_value":self.result},
        }.items():
            p=patch.object(pilot,target,**kwargs)
            p.start()
            self.addCleanup(p.stop)

    def perform(self,env=None,clock=None,storage=None):
        pilot.run(self.env if env is None else env,clock=clock or (lambda:pilot.START),
                  storage=storage or (lambda token:self.store),transport=self.transport,
                  read_balance=self.read_balance,authorize=lambda:"Basic fixture")

    def test_one_paid_request_claim_then_no_duplicate_across_distinct_runs(self):
        def confirm_claim(payload,authorization):
            self.assertEqual(self.store.rows[pilot.ROOT+"/claim.json"]["status"],"RESERVED")
            self.assertEqual(payload,self.offline.request_bodies[0])
            return {}
        self.transport.side_effect=confirm_claim
        with patch("builtins.print"):
            self.perform()
        self.assertEqual(self.store.rows[pilot.ROOT+"/outcome.json"]["status"],"SETTLED")
        self.assertEqual(self.store.rows[pilot.ROOT+"/outcome.json"]["actual_cost_micro_usd"],ESTIMATE_PER_SEED)
        self.here["run_id"]="101" # same date-fixed claim path regardless of dispatch ID
        with self.assertRaisesRegex(ValueError,"create-only conflict"):
            self.perform()
        self.transport.assert_called_once()

    def test_uncertain_transport_freezes_the_only_slot(self):
        self.transport.side_effect=TimeoutError
        with self.assertRaises(TimeoutError):
            self.perform()
        self.assertEqual(self.store.rows[pilot.ROOT+"/outcome.json"]["status"],"UNCERTAIN")
        with self.assertRaisesRegex(ValueError,"create-only conflict"):
            self.perform()
        self.transport.assert_called_once()

    def test_approval_balance_and_multiple_seeds_block_without_claim(self):
        for value in (500_001,14_399):
            self.ctrl["max_cost_micro_usd"]=value
            with self.assertRaises(ValueError):
                self.perform()
        self.ctrl["max_cost_micro_usd"]=20_000
        self.read_balance.return_value=1
        with self.assertRaisesRegex(ValueError,"balance"):
            self.perform()
        self.read_balance.return_value=20_000
        self.seed.private_owner_urls=(None,None)
        self.seed.offline=compile_reviewed_keyword_ideas(("cocotte cousances doufeu","cocotte fonte française"))
        self.ctrl["max_cost_micro_usd"]=500_000 # normal approval covers quote; the balance is the only blocker
        self.read_balance.return_value=20_000 # enough for one, not the reviewed two
        with self.assertRaisesRegex(ValueError,"balance"):
            self.perform()
        self.transport.assert_not_called()
        self.assertFalse(self.store.rows)

    def test_wide_date_retry_or_wrong_source_never_gets_storage(self):
        storage=MagicMock()
        for changes in ({"GITHUB_RUN_ATTEMPT":"2"},{"GITHUB_EVENT_NAME":"schedule"},
                        {"GITHUB_ACTOR":"different"},{"SOURCE_DAY":"2026-12-19"}):
            with self.assertRaisesRegex(ValueError,"dispatch"):
                self.perform({**self.env,**changes},storage=storage)
        with self.assertRaisesRegex(ValueError,"window"):
            self.perform(clock=lambda:pilot.END,storage=storage)
        storage.assert_not_called()
        self.transport.assert_not_called()

    def test_wrong_website_or_quote_prevents_provider_access(self):
        for field in ("repository_evidence","validate_quote"):
            with patch.object(pilot,field,side_effect=ValueError("not verified")),self.assertRaises(ValueError):
                self.perform()
        self.read_balance.assert_not_called()
        self.transport.assert_not_called()
        self.assertFalse(self.store.rows)

    def test_trial_and_normal_use_disjoint_claims_and_trial_enforces_one_seed(self):
        self.source["date_paris"]=pilot.TRIAL_DAY
        self.here["date_paris"]=pilot.TRIAL_DAY
        self.ctrl["reviewed_at_utc"]=pilot.TRIAL_START.isoformat()
        self.ctrl["expires_utc"]=(pilot.TRIAL_START+timedelta(minutes=20)).isoformat()
        trial_env={**self.env,"SOURCE_DAY":pilot.TRIAL_DAY}
        self.seed.private_owner_urls=(None,None)
        self.seed.offline=compile_reviewed_keyword_ideas(("cocotte cousances doufeu","cocotte fonte française"))
        with self.assertRaisesRegex(ValueError,"seed count"):
            self.perform(trial_env,clock=lambda:pilot.TRIAL_START)
        self.transport.assert_not_called()
        self.seed.private_owner_urls=(None,)
        self.seed.offline=self.offline
        with patch("builtins.print"):
            self.perform(trial_env,clock=lambda:pilot.TRIAL_START)
        self.assertIn("paid-pilot/cook/2026-12-20/claim.json",self.store.rows)
        self.assertEqual(self.store.rows["paid-pilot/cook/2026-12-20/outcome.json"]["status"],"SETTLED")
        self.assertNotIn(pilot.ROOT+"/claim.json",self.store.rows)
        self.assertNotIn(pilot.ROOT+"/outcome.json",self.store.rows)
        self.source.update(date_paris=pilot.DAY,run_id="99")
        self.here.update(date_paris=pilot.DAY,run_id="101")
        self.ctrl["reviewed_at_utc"]=pilot.START.isoformat()
        self.ctrl["expires_utc"]=(pilot.START+timedelta(minutes=20)).isoformat()
        with patch.object(pilot,"directory",return_value="reports/cook/2026/12/21/run-101"),patch("builtins.print"):
            self.perform()
        self.assertEqual(self.store.rows[pilot.ROOT+"/outcome.json"]["status"],"SETTLED")
        self.assertEqual(self.store.rows["paid-pilot/cook/2026-12-20/outcome.json"]["status"],"SETTLED")
        self.assertEqual(self.transport.call_count,2)

    def test_normal_approved_multiple_requests_stop_before_next_on_uncertain(self):
        self.seed.private_owner_urls=(None,None)
        self.seed.offline=compile_reviewed_keyword_ideas(("cocotte cousances doufeu","cocotte fonte française"))
        self.ctrl["max_cost_micro_usd"]=500_000
        self.read_balance.return_value=28_800
        self.transport.side_effect=TimeoutError
        with self.assertRaises(TimeoutError):
            self.perform()
        self.transport.assert_called_once()
        self.assertEqual(self.store.rows[pilot.ROOT+"/claim.json"]["planned_requests"],2)
        self.assertEqual(self.store.rows[pilot.ROOT+"/claim.json"]["quote_micro_usd"],28_800)
        self.assertEqual(self.store.rows[pilot.ROOT+"/outcome.json"]["status"],"UNCERTAIN")

    def test_artifact_redirect_uses_only_official_token_and_anonymous_allowlisted_blob(self):
        client=MagicMock()
        response=MagicMock()
        response.__enter__.return_value.status=200
        response.__enter__.return_value.read.return_value=b"abc"
        location="https://productionresultssa0.blob.core.windows.net/store/item?sig=fixture"
        client.open.side_effect=[HTTPError("https://api.github.com",302,"fixture",{"Location":location},None),response]
        self.assertEqual(pilot.download_zip("fixture",12,3,open_client=lambda _:client),b"abc")
        self.assertEqual(client.open.call_args_list[0].args[0].get_header("Authorization"),"Bearer fixture")
        self.assertIsNone(client.open.call_args_list[1].args[0].get_header("Authorization"))
        client.reset_mock()
        client.open.side_effect=[HTTPError("https://api.github.com",302,"fixture",{"Location":"https://evil.example/zip?sig=x"},None)]
        with self.assertRaisesRegex(ValueError,"storage host"):
            pilot.download_zip("fixture",12,3,open_client=lambda _:client)
        client.open.assert_called_once()

    def test_workflow_gives_secrets_only_to_fixed_manual_job(self):
        path=Path(__file__).resolve().parents[2]/".github/workflows/cook-dec21-single-keyword-pilot.yml"
        before,after=path.read_text().split("  one_shot:",1)
        self.assertNotIn("secrets.",before)
        self.assertNotIn("schedule:",before+after)
        self.assertIn("environment: seo-opportunity-sandbox",after)
        self.assertIn("github.run_attempt == '1'",after)
