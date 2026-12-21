"""No credentials or real requests; exercise the ordinary production route through fixtures."""
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import json
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch, MagicMock

import cook_regular_reviewed_research as engine
from cook_keyword_ideas_offline import compile_reviewed_keyword_ideas
from cook_reviewed_seed_handoff import VerifiedReviewedKeywordInputs

NOW=datetime(2026,12,24,2,34,tzinfo=timezone.utc)
CYCLE="cook-thursday-2026-12-24"
S="a"*40
PIN="a"*64
QUOTE=14_400

class Storage:
    def __init__(self):
        self.items={}
    def put(self,path,obj):
        if path in self.items:
            raise ValueError("duplicate create-only claim")
        self.items[path]=json.loads(json.dumps(obj))
        return {"storage_commit":S,"sha256":PIN}
    def read(self,*args):
        raise AssertionError("incorrectly read without fixture")

class Flow(TestCase):
    def setUp(self):
        self.store=Storage()
        self.now=NOW
        self.here={"date_paris":"2026-12-24","workflow_commit":S,"run_id":"1000"}
        self.source={**self.here,"run_id":"999"}
        self.env={"TARGET_CYCLE":CYCLE,"GITHUB_WORKFLOW_REF":engine.WORKFLOW,"GITHUB_WORKFLOW_SHA":S,
                  "PLAN_SHA256":PIN,"PLAN_COMMIT":S,"PROPOSAL_COMMIT":S,"PROPOSAL_SHA256":PIN,
                  "REVIEW_COMMIT":S,"REVIEW_SHA256":PIN,"GITHUB_TOKEN":"fixture token","GITHUB_SHA":S,"GITHUB_RUN_ID":"1000"}
        self.doc={"schema":"cook-regular-reviewed-plan/1","cycle":CYCLE,"runtime_commit":S,
                  "source_identity":self.source,"proposal_commit":S,"proposal_sha256":PIN,"review_commit":S,
                  "review_sha256":PIN,"website_commit":S,"deployment_run":"123","quote_commit":S,
                  "quote_sha256":PIN,"reviewed_at_utc":(NOW-timedelta(minutes=2)).isoformat(),
                  "expires_utc":(NOW+timedelta(minutes=13)).isoformat(),"max_cost_micro_usd":500_000}
        locales=(("BE","fr"),("GB","en"))
        plan=compile_reviewed_keyword_ideas(("fictional maker service","fictional maker set"),locales=locales)
        self.selection=VerifiedReviewedKeywordInputs("999",S,CYCLE,S,PIN,(
            "https://cookandcollect.eu/fr/collection/fixture-a.html",
            "https://cookandcollect.eu/en/collection/fixture-b.html"),plan,locales)
        self.authorize=MagicMock(return_value="Basic fixture")
        self.balance=MagicMock(return_value=4*QUOTE)
        self.money=Decimal("0.01440")
        self.transport=MagicMock(side_effect=self.reply)
        self.evidence=MagicMock(return_value={"deployment_attempt":2,"public_host_verified":False})
        self.root="paid-research/cook/"+CYCLE

    def reply(self,payload,authorization):
        self.assertIn(self.root+"/claim.json",self.store.items)
        body=json.loads(payload)[0]
        self.assertEqual(authorization,"Basic fixture")
        return {"status_code":20000,"cost":self.money,"tasks_count":1,"tasks_error":0,"tasks":[{
            "status_code":20000,"cost":self.money,"result_count":1,"result":[{
            "se_type":"google","seed_keywords":body["keywords"],"location_code":body["location_code"],
            "language_code":body["language_code"],"items_count":0,"offset":0,"items":None}]}]}

    def call(self,enabled=True):
        with patch.object(engine,"command",side_effect=None if enabled else ValueError("unverified Cook operator command"),
            return_value={"date":self.now.astimezone(engine.PARIS).date().isoformat(),"cycle":CYCLE,"plan_commit":S,"plan_sha256":PIN}), \
             patch.object(engine,"verify_source_for",return_value=(self.here,self.source)), \
             patch.object(engine,"private_json",return_value=self.doc),patch.object(engine,"prepare_review",return_value=self.selection), \
             patch.object(engine,"validate_quote"):
            return engine.run(self.env,clock=lambda:self.now,storage=lambda _:self.store,transport=self.transport,
                read_balance=self.balance,authorize=self.authorize,verify=self.evidence,checkout_sha=S)

    def test_exactly_once_coupled_transports_and_private_result(self):
        self.assertEqual(self.call(),{"paid_requests":2,"actual_cost_micro_usd":28_800})
        locations=[json.loads(c.args[0])[0]["location_code"] for c in self.transport.call_args_list]
        self.assertEqual(locations,[2056,2826])
        report,=[p for p in self.store.items if p.endswith("reviewed-keyword-ideas.json")]
        self.assertEqual([x["market"] for x in self.store.items[report]["research"]],["BE","GB"])
        outcome=self.store.items[self.root+"/outcome.json"]
        self.assertEqual((outcome["status"],outcome["actual_cost_micro_usd"]),("SETTLED",28_800))
        with self.assertRaisesRegex(ValueError,"duplicate"):
            self.call()
        self.assertEqual(self.transport.call_count,2)

    def test_readback_balance_reduces_the_batch_without_changing_review_order(self):
        self.balance.return_value=QUOTE+1
        self.assertEqual(self.call()["paid_requests"],1)
        self.assertEqual(json.loads(self.transport.call_args.args[0])[0]["location_code"],2056)
        claim=self.store.items[self.root+"/claim.json"]
        self.assertEqual((claim["planned_requests"],claim["reviewed_requests"]),(1,2))

    def test_disabled_gate_wrong_cycle_or_stale_content_holds_before_auth(self):
        with self.assertRaisesRegex(ValueError,"unverified Cook operator"):
            self.call(False)
        self.now=NOW+timedelta(days=1)
        with self.assertRaisesRegex(ValueError,"Paris cycle"):
            self.call()
        self.now=NOW
        self.evidence.side_effect=ValueError("deployment unverified")
        with self.assertRaisesRegex(ValueError,"deployment unverified"):
            self.call()
        self.authorize.assert_not_called()
        self.transport.assert_not_called()

    def test_uncertain_charge_prevents_another_paid_call(self):
        self.transport.side_effect=TimeoutError()
        with self.assertRaises(TimeoutError):
            self.call()
        with self.assertRaisesRegex(ValueError,"duplicate"):
            self.call()
        self.transport.assert_called_once()
        outcome=self.store.items[self.root+"/outcome.json"]
        self.assertEqual(outcome["status"],"UNCERTAIN")
        self.assertIsNone(outcome["actual_cost_micro_usd"])

    def test_workflow_uses_existing_environment_but_never_captures_pr_credentials(self):
        w=(Path(__file__).resolve().parents[2]/".github/workflows/cook-regular-reviewed-research.yml").read_text()
        test,paid=w.split("  private_research:",1)
        self.assertNotIn("secrets.",test)
        self.assertIn("github.event_name == 'issue_comment'",paid)
        self.assertIn("/cook-seo research ",paid)
        self.assertNotIn("workflow_run:",w)
        self.assertIn("environment: seo-opportunity-sandbox",paid)
        self.assertNotIn("schedule:",w)
