"""Fixture-only tests for protected runtime and account-cutover ingress."""
from datetime import datetime, timezone
from decimal import Decimal
import json
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch, MagicMock

import cook_budget_guard as g
import cook_reviewed_paid_runtime as rt
from cook_research_cycles import cycle_day, cycle_id_for
import test_cook_budget_guard as base

NOW=datetime(2026,12,21,2,30,tzinfo=timezone.utc)
FP="a"*64
CYCLE="cook-monday-2026-12-21"

class ExclusiveIngress(TestCase):
    def setUp(self):
        self.store=base.MockStorage()
        sample=base.GuardTests()
        sample.setUp()
        self.body={k:v for k,v in sample.proof_record.items()
                   if k not in ("global_daily_limit_micro_usd","provider_setting_verified","utc_reset_verified")}
        self.body.update(mode="exclusive_cas",prior_spend_micro_usd=954400,other_unsettled_micro_usd=20000,
                         account_fingerprint=FP,cutover_commit="b"*40)
        self.cutover={"schema":"cook-dataforseo-exclusive-cutover/1","mode":"owner_protected_exclusive_issuer",
            "month_paris":"2026-12","account_fingerprint":FP,"cutover_at_utc":"2026-12-20T21:30:00+00:00",
            "verified_at_utc":"2026-12-20T21:39:00+00:00","previous_credentials_revoked":True,
            "new_credential_exclusive_to_cas_issuer":True,"all_clients_either_disabled_or_cas":True,
            "outside_charges_disabled":True,"independent_pending_bound_verified":True,
            "independent_settled_baseline_verified":True,"prior_spend_micro_usd":954400,"other_unsettled_micro_usd":20000}
        self.pin()

    def pin(self):
        cut=self.store.seed("budget/issuer/2026-12-cutover.json","b"*40,self.cutover)
        self.body["cutover_sha256"]=cut["sha256"]
        self.proof=self.store.seed(g.evidence_path("2026-12"),"c"*40,self.body)

    def reserve(self, fingerprint=FP):
        read=self.store.seed("budget/provider-readbacks/cook-fixture.json","d"*40,{
            "schema":"cook-dataforseo-money-readback/1","cycle_id":CYCLE,"observed_at_utc":NOW.isoformat(),
            "balance_micro_usd":45599,"account_fingerprint":fingerprint})
        return g.reserve_cycle(self.store,NOW,CYCLE,14400,{"guard_commit":self.proof["storage_commit"],
             "guard_sha256":self.proof["sha256"],"request_id":"cook-exact-1"},
             {"balance":Decimal("0.045599"),"account_fingerprint":fingerprint},read)

    def test_exact_fingerprint_and_conservative_pending_bound_bind_shared_ledger(self):
        with self.assertRaisesRegex(g.Blocked,"account id"):
            self.reserve("e"*64)
        lease=self.reserve()
        self.assertEqual(lease.ceiling_micro_usd,14400)
        with self.assertRaisesRegex(g.Blocked,"freezes"):
            g.authorize(self.store,NOW,"apart-other","apart-request",1,self.proof["storage_commit"],
                        self.proof["sha256"],account_fingerprint=FP)
        self.assertEqual(json.loads(self.store.body)["requests"]["cook-exact-1"]["state"],"RESERVED")

    def test_screenshot_alone_cannot_attest_zero_pending_or_exclusive_access(self):
        self.cutover["independent_pending_bound_verified"]=False
        self.cutover["other_unsettled_micro_usd"]=0
        self.body["other_unsettled_micro_usd"]=0
        self.pin()
        with self.assertRaisesRegex(g.Blocked,"pending exposure"):
            self.reserve()
        self.cutover["independent_pending_bound_verified"]=True
        self.cutover["previous_credentials_revoked"]=False
        self.pin()
        with self.assertRaises(g.Blocked):
            self.reserve()

    def test_cutover_after_usage_baseline_leaves_an_unbounded_gap(self):
        self.cutover["cutover_at_utc"]="2026-12-20T21:39:00+00:00"
        self.pin()
        with self.assertRaises(g.Blocked):
            self.reserve()

    def test_ledger_not_funded_beyond_combined_monthly_ceiling(self):
        self.cutover["other_unsettled_micro_usd"]=9_031_201
        self.body["other_unsettled_micro_usd"]=9_031_201
        self.pin()
        with self.assertRaisesRegex(g.Blocked,"budget exhausted"):
            self.reserve()

class ProtectedRuntime(TestCase):
    def setUp(self):
        self.here={"schema_version":1,"project":"cook-and-collect","date_paris":"2026-12-21",
             "source_repo":"antibes-apart/vintage","run_id":"201","attempt":1,"workflow_commit":"e"*40}
        self.source={**self.here,"date_paris":"2026-12-20","run_id":"100","workflow_commit":"a"*40}
        self.env={"GITHUB_REPOSITORY":"antibes-apart/vintage","GITHUB_REF":"refs/heads/main","GITHUB_ACTOR":"antibes-apart",
             "GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_RUN_ATTEMPT":"1","GITHUB_RUN_ID":"201","GITHUB_SHA":"e"*40,
             "GITHUB_WORKFLOW_REF":"antibes-apart/vintage/.github/workflows/cook-reviewed-paid-runtime.yml@refs/heads/main",
             "GITHUB_WORKFLOW_SHA":"e"*40,"TARGET_CYCLE":CYCLE,"PROPOSAL_COMMIT":"b"*40,"PROPOSAL_SHA256":"b"*64,
             "REVIEW_COMMIT":"d"*40,"REVIEW_SHA256":"d"*64,"RUNTIME_APPROVAL":"COOK_REVIEWED_PAID",
             "SEO_OPS_STORAGE_TOKEN":"fixture-private-contents","GITHUB_TOKEN":"fixture-actions-read"}
        self.approve={"schema":"cook-reviewed-paid-approval/1","mode":"owner_protected_exclusive_issuer","cycle":CYCLE,
             "runtime_commit":"e"*40,"source_identity":self.source,"proposal_commit":"b"*40,"proposal_sha256":"b"*64,
             "review_commit":"d"*40,"review_sha256":"d"*64,"guard_commit":"f"*40,"guard_sha256":"f"*64,
             "quote_commit":"c"*40,"quote_sha256":"c"*64,"site_evidence_commit":"2"*40,"site_evidence_sha256":"2"*64,
             "website_commit":"e"*40,"deployment_run":"123","evidence_scope":"live_origin","not_before_utc":"2026-12-21T02:25:00+00:00",
             "expires_utc":"2026-12-21T02:40:00+00:00","max_cost_micro_usd":14400}
        self.store=base.MockStorage()
        self.pin()

    def pin(self):
        p=self.store.seed("budget/approvals/"+CYCLE+".json","1"*40,self.approve)
        self.env.update(APPROVAL_COMMIT=p["storage_commit"],APPROVAL_SHA256=p["sha256"])

    def test_default_runtime_cannot_use_storage_or_execute_with_any_secret(self):
        execute=MagicMock()
        with patch.object(rt,"RUNTIME_ENABLED",False), patch.object(rt,"Storage") as storage, \
             self.assertRaisesRegex(ValueError,"runtime disabled"):
            rt.run(self.env,clock=lambda:NOW,execute=execute)
        storage.assert_not_called()
        execute.assert_not_called()

    def test_rejects_replayed_wrong_sha_or_overlong_owner_approval(self):
        for changes in ({"runtime_commit":"f"*40},{"review_commit":"c"*40},
                        {"expires_utc":"2026-12-21T03:01:01+00:00"}):
            with self.subTest(changed=tuple(changes)),self.assertRaises(ValueError):
                self.approve.update(changes)
                self.pin()
                rt.approved(self.store,self.env,self.here,self.source,NOW)

    def test_rejects_wrong_time_event_attempt_and_cycle_before_storage(self):
        for changes, hour in (({},1), ({},4), ({"GITHUB_EVENT_NAME":"schedule"},2),
                              ({"GITHUB_RUN_ATTEMPT":"2"},2), ({"TARGET_CYCLE":"cook-thursday-2026-12-24"},2)):
            with self.subTest(changes=changes,hour=hour), patch.object(rt,"Storage") as storage, self.assertRaises(ValueError):
                rt.run({**self.env,**changes},clock=lambda:NOW.replace(hour=hour))
            storage.assert_not_called()
        with self.assertRaisesRegex(ValueError,"slot is closed"):
            rt.one_shot_clock(rt.ONE_SHOT_END)

    def test_rejects_approval_over_twenty_thousand_micros(self):
        self.approve["max_cost_micro_usd"]=20_001
        self.pin()
        with self.assertRaisesRegex(ValueError,"approval binding"):
            rt.approved(self.store,self.env,self.here,self.source,NOW)

    def test_two_reviewed_seeds_are_blocked_before_provider_or_budget(self):
        prepared=MagicMock()
        prepared.offline.request_bodies=(b"seed1",b"seed2")
        prepared.private_owner_urls=(None,None)
        execute=MagicMock()
        with patch.object(rt,"Storage",return_value=self.store), \
             patch.object(rt,"source_context",return_value=(self.here,self.source)), \
             patch.object(rt,"prepare_review",return_value=prepared),patch.object(rt,"load_proof") as proof, \
             self.assertRaisesRegex(ValueError,"one reviewed keyword request"):
            rt.run(self.env,clock=lambda:NOW,execute=execute)
        proof.assert_not_called()
        execute.assert_not_called()

    def test_exact_entry_delegates_to_injected_adapter_only_under_whole_proof(self):
        execute=MagicMock(return_value={"paid_requests":1})
        prepared=MagicMock()
        prepared.offline.estimated_max_micro_usd=14400
        prepared.offline.request_bodies=(b"fixture",)
        prepared.private_owner_urls=(None,)
        proof=MagicMock(mode="exclusive_cas",account_fingerprint=FP)
        with patch.object(rt,"RUNTIME_ENABLED",True),patch.object(rt,"Storage",return_value=self.store) as storage, \
             patch.object(rt,"source_context",return_value=(self.here,self.source)), \
             patch.object(rt,"prepare_review",return_value=prepared),patch.object(rt,"load_proof",return_value=proof), \
             patch.object(rt,"editorial_evidence",return_value=(frozenset({"https://cookandcollect.eu/fr/guides/test.html"}),NOW+rt.APPROVAL_AGE)), \
             patch("builtins.print") as out:
            rt.run(self.env,clock=lambda:NOW,execute=execute)
        execute.assert_called_once()
        storage.assert_called_once_with("fixture-private-contents")
        self.assertIs(execute.call_args.args[2],self.store)
        self.assertTrue(execute.call_args.kwargs["runtime_authorized"])
        self.assertIn("paid_requests=1",str(out.call_args))

    def test_protected_workflow_is_first_attempt_manual_one_shot_and_serialized(self):
        w=(Path(__file__).resolve().parents[2]/".github/workflows/cook-reviewed-paid-runtime.yml").read_text()
        self.assertIn("github.event_name == 'workflow_dispatch'",w)
        self.assertIn("github.run_attempt == '1'",w)
        self.assertIn("inputs.target_cycle == 'cook-monday-2026-12-21'",w)
        self.assertIn("environment: cook-reviewed-paid-runtime",w)
        self.assertIn("group: dataforseo-account-exclusive-cas-main",w)
        self.assertNotIn("schedule:",w)
        fixtures=w.split("  protected_runtime:",1)[0]
        self.assertNotIn("secrets.",fixtures)
        self.assertIn("secrets.SEO_OPS_STORAGE_TOKEN",w)
        self.assertNotIn("SEO_OPS_REVIEW_READ_TOKEN",w)
        self.assertNotIn("SEO_OPS_EXCLUSIVE_CAS_WRITE_TOKEN",w)
        self.assertTrue(rt.RUNTIME_ENABLED)

    def test_cycle_slots_use_exact_paris_monday_and_thursday_dates(self):
        self.assertEqual(cycle_id_for(NOW.date()),"cook-monday-2026-12-21")
        thu=datetime(2026,12,24,tzinfo=timezone.utc).date()
        self.assertEqual(cycle_id_for(thu),"cook-thursday-2026-12-24")
        self.assertEqual(cycle_day("cook-thursday-2026-12-24"),thu)
        with self.assertRaisesRegex(ValueError,"weekday mismatch"):
            cycle_day("cook-monday-2026-12-24")
        self.assertIsNone(cycle_id_for(datetime(2026,12,25,tzinfo=timezone.utc).date()))

    def test_repository_mode_is_explicit_and_never_uses_live_origin_observer(self):
        execute=MagicMock(return_value={"paid_requests":1})
        prepared=MagicMock()
        prepared.offline.estimated_max_micro_usd=14400
        prepared.offline.request_bodies=(b"fixture",)
        prepared.private_owner_urls=(None,)
        proof=MagicMock(mode="exclusive_cas",account_fingerprint=FP)
        self.approve["evidence_scope"]="repository_content"
        self.pin()
        with patch.object(rt,"RUNTIME_ENABLED",True),patch.object(rt,"Storage",return_value=self.store), \
             patch.object(rt,"source_context",return_value=(self.here,self.source)), \
             patch.object(rt,"prepare_review",return_value=prepared),patch.object(rt,"load_proof",return_value=proof), \
             patch.object(rt,"repository_evidence",return_value=(frozenset({"https://cookandcollect.eu/fr/guides/test.html"}),NOW+rt.APPROVAL_AGE)) as repo, \
             patch.object(rt,"editorial_evidence",side_effect=AssertionError("not a live origin claim")) as origin, \
             patch("builtins.print"):
            rt.run(self.env,clock=lambda:NOW,execute=execute)
        repo.assert_called_once()
        origin.assert_not_called()
        self.assertEqual(execute.call_args.kwargs["evidence_mode"],"repository_content")
