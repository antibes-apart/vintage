from dataclasses import replace
import datetime as dt
from decimal import Decimal
import json
from unittest import TestCase
from unittest.mock import MagicMock, patch
from pathlib import Path

import test_cook_budget_guard as guard_fixture
import test_cook_reviewed_seed_handoff as handoff_fixture
import cook_budget_guard as guard
from cook_keyword_ideas_offline import ENDPOINT, compile_reviewed_keyword_ideas
from cook_keyword_ideas_paid_adapter import execute_reviewed_keyword_ideas, QUOTE_FILE
from cook_reviewed_seed_handoff import prepare_review

class PrivateStore(guard_fixture.MockStorage):
    def put(self,path,obj):
        return self.seed(path,"c"*40,obj)

class PaidAdapterFixtures(TestCase):
    def setUp(self):
        self.fixture=handoff_fixture.ReviewBoundary()
        self.fixture.setUp()
        self.store=PrivateStore()
        seed="synthetic second phrase"
        self.fixture.plan["ranked_seeds"].append({"phrase":seed,"market":"FR","language":"fr",
                 "observed_landing_page":"https://cookandcollect.eu/fr/guides/another.html","evidence":[{"record":"fixture"}]})
        discovery=self.fixture.pin("discovery.json","b",{"identity":self.fixture.source,"selection":{
            "paid_requests":0,"primary_seed_plan":self.fixture.plan}})
        self.fixture.proposal=self.fixture.pin("proposal-receipt.json","c",{
            "schema":"cook-private-proposal-receipt/1","identity":self.fixture.source,"paid_requests":0,
            "gsc_commit":"d"*40,"discovery_commit":discovery[0],"discovery_sha256":discovery[1]})
        self.fixture.review.update(proposal_sha256=self.fixture.proposal[1])
        self.fixture.review["approved_seeds"].append({"phrase":seed,"review_reason":"fixture and intentionally mock-only"})
        review=self.fixture.pin("reviews/"+self.fixture.cycle+".json","e",self.fixture.review)
        self.store.history.update(self.fixture.index)
        self.inputs=prepare_review(self.store,self.fixture.source,self.fixture.cycle,self.fixture.proposal,review,self.fixture.today)
        self.now=guard_fixture.NOW
        self.here={**self.fixture.source,"date_paris":"2026-12-21","run_id":"200","workflow_commit":"e"*40}
        proof=guard_fixture.GuardTests()
        proof.setUp()
        self.store.history.update(proof.store.history)
        self.billing={"guard_commit":guard_fixture.PROOF,"guard_sha256":proof.digest}
        quote=self.store.seed(QUOTE_FILE,"2"*40,{"schema":"cook-keyword-ideas-price/1",
            "observed_at_utc":self.now.isoformat(),"currency":"USD","endpoint":ENDPOINT,
            "base_micro_usd":12_000,"per_result_micro_usd":120})
        self.quote=(quote["storage_commit"],quote["sha256"])
        self.balance=Decimal("0.09")
        self.readback=self.store.seed("budget/provider-readbacks/cook-fixture.json","3"*40,{
            "schema":"cook-dataforseo-money-readback/1","cycle_id":self.inputs.cycle,
            "observed_at_utc":self.now.isoformat(),"balance_micro_usd":90_000})
        self.auth=MagicMock(return_value="Basic fixture-auth")
        self.canonical=MagicMock(return_value=True)
        self.transport=MagicMock(side_effect=self.reply)
        self.balance_reader=MagicMock(side_effect=lambda *args:({"balance":self.balance},self.readback))

    def reply(self,payload,authorization,charge=Decimal('0.0144')):
        self.assertEqual(authorization,"Basic fixture-auth")
        reservations=list(json.loads(self.store.body)["requests"].values())
        self.assertEqual(len(reservations),1)
        self.assertEqual(reservations[0]["state"],"RESERVED")
        self.assertEqual(reservations[0]["ceiling_micro_usd"],28_800)
        body=json.loads(payload)[0]
        return {"status_code":20000,"cost":charge,"tasks_count":1,"tasks_error":0,"tasks":[{
            "status_code":20000,"cost":charge,"result_count":1,"result":[{
            "se_type":"google","seed_keywords":body["keywords"],"location_code":body["location_code"],"language_code":body["language_code"],
            "items_count":1,"offset":0,"items":[{"keyword":"fixture related","keyword_info":{"search_volume":10}}]}]}]}

    def call(self,enabled=True,mode="live_origin"):
        return execute_reviewed_keyword_ideas(self.inputs,self.here,self.store,lambda:self.now,self.billing,
             self.quote,self.auth,self.canonical,runtime_authorized=enabled,
             transport=self.transport,balance_reader=self.balance_reader,evidence_mode=mode)

    def states(self):
        return [r["state"] for r in json.loads(self.store.body)["requests"].values()]

    def test_exact_decimal_balance_and_atomic_actual_private_settlement(self):
        result=self.call()
        self.assertEqual(result,{"paid_requests":2,"actual_cost_micro_usd":28_800})
        self.assertEqual(self.transport.call_count,2)
        self.assertEqual(self.balance_reader.call_args.args[0],self.transport.call_args.args[1])
        self.assertEqual(self.states(),["SETTLED"])
        paths=[name for name,_ in self.store.history if name.endswith("/reviewed-keyword-ideas.json")]
        self.assertEqual(len(paths),1)
        self.assertNotIn("fixture related",str(result))
        with self.assertRaisesRegex(guard.Blocked,"Duplicate"):
            self.call()
        self.assertEqual(self.transport.call_count,2)

    def test_default_hold_and_missing_proof_canonicals_or_fractional_balance(self):
        with self.assertRaisesRegex(ValueError,"not activated"):
            self.call(False)
        good=self.billing["guard_sha256"]
        self.billing["guard_sha256"]="0"*64
        with self.assertRaises(guard.Blocked):
            self.call()
        self.billing["guard_sha256"]=good
        self.canonical.return_value=False
        with self.assertRaisesRegex(ValueError,"canonicals"):
            self.call()
        self.canonical.return_value=True
        self.balance=Decimal("0.09000009")
        with self.assertRaisesRegex(guard.Blocked,"whole micro"):
            self.call()
        self.assertFalse(self.states())
        self.transport.assert_not_called()
        self.auth.assert_called_once()
        self.balance_reader.assert_called_once()

    def localize(self):
        phrase="synthetic exact matching phrase"
        locales=(("FR","fr"),("BE","fr"))
        self.inputs=replace(self.inputs,locales=locales,
            offline=compile_reviewed_keyword_ideas((phrase,phrase),locales=locales))

    def test_differing_places_are_exact_and_private_even_with_same_phrase(self):
        self.localize()
        self.assertEqual(self.call(mode="repository_content")["paid_requests"],2)
        calls=[json.loads(c.args[0])[0] for c in self.transport.call_args_list]
        self.assertEqual([(b["location_code"],b["language_code"]) for b in calls],[(2250,"fr"),(2056,"fr")])
        self.assertEqual(calls[0]["keywords"],calls[1]["keywords"])
        ((_, _),body), = [(k,v) for k,v in self.store.history.items() if k[0].endswith("/reviewed-keyword-ideas.json")]
        data=json.loads(body)
        self.assertEqual([(b["market"],b["location_code"],b["language"],b["canonical"]) for b in data["research"]],
                         [("FR",2250,"fr",self.inputs.private_owner_urls[0]),
                          ("BE",2056,"fr",self.inputs.private_owner_urls[1])])

    def test_localized_missing_expected_mode_or_tampered_explicit_locale_never_reads_auth(self):
        self.localize()
        with self.assertRaisesRegex(ValueError,"repository content"):
            self.call()
        self.inputs=replace(self.inputs,locales=(("FR","fr"),("CH","fr")))
        with self.assertRaisesRegex(ValueError,"private execution plan"):
            self.call(mode="repository_content")
        self.auth.assert_not_called()
        self.transport.assert_not_called()

    def test_provider_wrong_result_locale_is_uncertain_and_never_tries_next(self):
        self.localize()
        def wrong(payload,auth):
            r=self.reply(payload,auth)
            r["tasks"][0]["result"][0]["location_code"]=2056
            return r
        self.transport.side_effect=wrong
        with self.assertRaisesRegex(ValueError,"wrong provider seed"):
            self.call(mode="repository_content")
        self.assertEqual(self.states(),["UNCERTAIN"])
        self.transport.assert_called_once()

    def test_timeout_keeps_reserve_and_blocks_subsequent_cycle(self):
        self.transport.side_effect=TimeoutError("fixture cannot determine charge")
        with self.assertRaises(TimeoutError):
            self.call()
        self.transport.assert_called_once()
        self.assertEqual(self.states(),["UNCERTAIN"])
        with self.assertRaisesRegex(guard.Blocked,"freezes"):
            guard.authorize(self.store,self.now,"cook-other","cook-other-request",
                    15_000,self.billing["guard_commit"],self.billing["guard_sha256"],require_clear=True)

    def test_unit_over_quote_under_batch_ceiling_still_freezes(self):
        self.transport.side_effect=lambda body,auth:self.reply(body,auth,Decimal('0.015'))
        with self.assertRaisesRegex(ValueError,"unit price exceeded"):
            self.call()
        self.transport.assert_called_once()
        self.assertEqual(self.states(),["UNCERTAIN"])
        with self.assertRaisesRegex(guard.Blocked,"freezes"):
            guard.authorize(self.store,self.now,"cook-other","cook-other-request",
                    15_000,self.billing["guard_commit"],self.billing["guard_sha256"],require_clear=True)

    def test_malformed_provider_metadata_never_advances_second_body(self):
        def wrong(payload,auth):
            r=self.reply(payload,auth)
            r["tasks"][0]["result"][0]["seed_keywords"]=["injured fixture"]
            return r
        self.transport.side_effect=wrong
        with self.assertRaisesRegex(ValueError,"wrong provider seed"):
            self.call()
        self.assertEqual(self.states(),["UNCERTAIN"])
        self.transport.assert_called_once()

    def test_default_nonbillable_readback_uses_checked_credential_once(self):
        from cook_keyword_ideas_paid_adapter import provider_balance_readback
        with patch("cook_keyword_ideas_paid_adapter.provider_status",return_value={"balance":Decimal("0.09")}) as provider:
            amount,receipt=provider_balance_readback("Basic fixture-auth",self.store,self.here,self.inputs.cycle,self.now)
        from cook_keyword_ideas_paid_adapter import decode_provider_record
        provider.assert_called_once_with("Basic fixture-auth",decode=decode_provider_record,bind_account=True)
        self.assertEqual(amount["balance"],Decimal("0.09"))
        stored=json.loads(self.store.read(receipt["path"],receipt["storage_commit"]))
        self.assertEqual(stored["balance_micro_usd"],90_000)
        self.assertEqual(stored["cycle_id"],self.inputs.cycle)
        self.assertNotIn("fixture-auth",str(stored))

    def test_wire_decimal_does_not_hide_fractional_billed_cost(self):
        from cook_keyword_ideas_paid_adapter import cost_micro, provider_post
        with patch("cook_keyword_ideas_paid_adapter.urllib.request.build_opener") as client:
            response=client.return_value.open.return_value.__enter__.return_value
            response.status=200
            response.read.return_value=b'{"cost":0.014400000000000000000000001}'
            response_document=provider_post(b'[{}]',"Basic fixture")
        self.assertEqual(response_document["cost"],Decimal("0.014400000000000000000000001"))
        with self.assertRaisesRegex(ValueError,"unreconcilable"):
            cost_micro(response_document["cost"])
        with self.assertRaisesRegex(ValueError,"inexact"):
            cost_micro(0.0144)

    def test_strict_decoder_blocks_ambiguous_evidence_or_cost(self):
        from cook_keyword_ideas_paid_adapter import provider_post, decode_provider_record
        for raw in (b'{"cost":0.012,"cost":0.020}',
                    b'{"money":{"balance":0,"balance":0.09}}',
                    b'{"money":{"balance":NaN}}',b'{"cost":Infinity}'):
            with self.subTest(case=raw), patch("cook_keyword_ideas_paid_adapter.urllib.request.build_opener") as client:
                response=client.return_value.open.return_value.__enter__.return_value
                response.status=200
                response.read.return_value=raw
                with self.assertRaises(ValueError):
                    provider_post(b'[{}]',"Basic fixture")
                with self.assertRaises(ValueError):
                    decode_provider_record(raw)

    def test_review_workflow_has_no_paid_execution_entry_or_credentials(self):
        root=Path(__file__).resolve().parents[2]
        w=(root/".github/workflows/cook-reviewed-seed-handoff.yml").read_text()
        self.assertIn("run: python3 scripts/seo-opportunity/cook_reviewed_seed_handoff.py",w)
        self.assertIn("test_cook_keyword_ideas_paid_adapter.py",w)
        self.assertNotIn("DATAFORSEO_",w)
        self.assertNotIn("runtime_authorized",w)
        self.assertNotIn("cook_keyword_ideas_paid_adapter.py \"",w)
        self.assertNotIn("schedule:",w)

    def test_paid_budget_readback_bounds_fractional_available_balance_only(self):
        from cook_keyword_ideas_paid_adapter import provider_balance_readback
        with patch("cook_keyword_ideas_paid_adapter.provider_status",return_value={
                "balance":Decimal("0.0455999999999"),"account_fingerprint":"e"*64}):
            amount,receipt=provider_balance_readback("Basic fixture-auth",self.store,self.here,self.inputs.cycle,self.now)
        stored=json.loads(self.store.read(receipt["path"],receipt["storage_commit"]))
        self.assertEqual(amount["balance"],Decimal("0.045599"))
        self.assertEqual(stored["balance_micro_usd"],45599)
        self.assertEqual(stored["available_balance_precision"],"floored")
        self.assertEqual(stored["account_fingerprint"],"e"*64)
