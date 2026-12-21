import datetime as dt
import json
from decimal import Decimal
from urllib.error import HTTPError
from unittest import TestCase
from unittest.mock import patch, MagicMock

from cook_research_cycle import PARIS, main, cli, canonical_status, is_canonical, NegativeBalance, preflight_balance_micro_usd, provider_status, run_target, brief

URL="https://cookandcollect.eu/fr/guides/example.html"

class CycleTests(TestCase):
    def canonical(self,text,header=""):
        res=MagicMock()
        res.status=200
        res.geturl.return_value=URL
        res.headers.get_content_type.return_value="text/html"
        res.headers.get.return_value=header
        res.read.return_value=text.encode()
        with patch("cook_research_cycle.urllib.request.build_opener") as client:
            client.return_value.open.return_value.__enter__.return_value=res
            return is_canonical(URL)
    def test_exact_canonical(self):
        tag=f'<link rel="canonical" href="{URL}">'
        self.assertTrue(self.canonical(tag))
        self.assertFalse(self.canonical(tag+tag))
        self.assertFalse(self.canonical(tag+'<meta name="robots" content="NOINDEX">'))
        self.assertFalse(self.canonical(tag,"googlebot: noindex"))
        self.assertFalse(is_canonical("https://example.com/fr/guides/not-ours.html"))
    def test_provider_price_and_no_manual_seed(self):
        response={"status_code":20000,"cost":.01212,"tasks":[{"status_code":20000,"cost":.01212,
           "result":[{"target":URL,"location_code":2250,"language_code":"fr","items_count":1,
                      "items":[{"keyword":"cocotte ovale","keyword_info":{"search_volume":4}}]}]}]}
        transport=MagicMock(return_value=response)
        r=run_target({"target":URL},"Basic fixture",transport)
        self.assertEqual(r["cost_micro_usd"],12120)
        self.assertNotIn("keywords",r["request"])
        self.assertEqual(r["request"]["target"],URL)
        self.assertEqual(transport.call_count,1)
        response["cost"]=.02
        with self.assertRaises(ValueError):
            run_target({"target":URL},"Basic fixture",transport)
        self.assertEqual(transport.call_count,2)
    def test_actions_remain_review_only(self):
        out=brief({"search_console_candidates":[{"query_normalized":"cocotte ovale"}],"source_window":{},
                   "archive_candidates_without_match_in_selected_window":[]},
                  [{"request":{"target":URL},"rows":[{"keyword":"cocotte ovale vintage"},{"keyword":"train antibes"}]}])
        self.assertEqual(len(out["opportunities"][0]["related_estimates"]),1)
        self.assertFalse(out["publication_authorized"])

    def fixture_cycle(self):
        now=dt.datetime(2026,12,21,2,17,tzinfo=PARIS)
        ident={"date_paris":"2026-12-21","run_id":"123"}
        store=MagicMock()
        store.read.return_value=json.dumps({"identity":ident,"selection":{
            "canonical_targets":[{"target":URL},{"target":"https://cookandcollect.eu/fr/archive/example.html"}]
        }}).encode()
        store.put.return_value={"storage_commit":"a"*40,"sha256":"b"*64}
        env={"DISCOVERY_COMMIT":"c"*40,"CYCLE_APPROVAL":"COOK_MONDAY_RESEARCH_MAX_006_USD",
             "SEO_OPS_BUDGET_GUARD_COMMIT":"d"*40,"SEO_OPS_BUDGET_GUARD_SHA256":"e"*64}
        return now,ident,store,env

    def test_preflight_actual_entry_point_never_reserves_or_sends_paid(self):
        now,ident,store,env=self.fixture_cycle()
        with patch("cook_research_cycle.SEED_PLAN_LIVE_ALLOWED",True), \
             patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.auth",return_value="fixture-auth"), \
             patch("cook_research_cycle.provider_status",return_value={"balance":0.123,"statistics":{"never_store":123}}) as provider, \
             patch("cook_research_cycle.load_proof",side_effect=ValueError("not verified")), \
             patch("cook_research_cycle.reserve_cycle") as reserve, \
             patch("cook_research_cycle.run_target") as paid, \
             patch("builtins.print") as print_message:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            main("preflight")
        provider.assert_called_once_with("fixture-auth")
        reserve.assert_not_called()
        paid.assert_not_called()
        path,record=store.put.call_args.args
        self.assertTrue(path.endswith("/provider-budget-read.json"))
        self.assertEqual(record["balance_micro_usd"],123000)
        self.assertNotIn("statistics",record)
        self.assertNotIn("123",str(print_message.call_args))
        self.assertIn("paid mode blocked",str(print_message.call_args))

    def test_live_entry_point_missing_account_proof_stops_before_provider_auth(self):
        now,ident,store,env=self.fixture_cycle()
        with patch("cook_research_cycle.SEED_PLAN_LIVE_ALLOWED",True), \
             patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.load_proof",side_effect=ValueError("not verified")), \
             patch("cook_research_cycle.auth") as auth, \
             patch("cook_research_cycle.run_target") as paid:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            with self.assertRaises(ValueError):
                main("live")
        auth.assert_not_called()
        paid.assert_not_called()

    def test_interrupted_paid_entry_point_reserves_whole_cycle_and_never_tries_next_target(self):
        now,ident,store,env=self.fixture_cycle()
        order=[]
        lease=object()
        def reserve_budget(*args):
            order.append("reserve")
            self.assertEqual(args[2:4],("cook-monday-2026-12-21",28800))
            self.assertEqual(args[4]["request_id"],"cook-monday-2026-12-21:run-123")
            self.assertTrue(args[6]["path"].endswith("/provider-budget-read.json"))
            return lease
        def vendor(*args):
            order.append("paid")
            raise TimeoutError("cost unknown")
        with patch("cook_research_cycle.SEED_PLAN_LIVE_ALLOWED",True), \
             patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.load_proof"), \
             patch("cook_research_cycle.is_canonical",return_value=True), \
             patch("cook_research_cycle.auth",return_value="fixture-auth"), \
             patch("cook_research_cycle.provider_status",return_value={"balance":0.123}), \
             patch("cook_research_cycle.reserve_cycle",side_effect=reserve_budget), \
             patch("cook_research_cycle.settle_cycle") as settle, \
             patch("cook_research_cycle.run_target",side_effect=vendor) as paid:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            with self.assertRaises(TimeoutError):
                main("live")
        self.assertEqual(order,["reserve","paid"])
        paid.assert_called_once()
        settle.assert_called_once()
        self.assertEqual(settle.call_args.args[-3:],(lease,None,None))

    def test_denied_canonical_has_fixed_status_without_transport_details(self):
        with patch("cook_research_cycle.urllib.request.build_opener") as client:
            client.return_value.open.side_effect=HTTPError(URL,403,"private-body",{},None)
            self.assertEqual(canonical_status(URL),"http_403")
            self.assertFalse(is_canonical(URL))
        self.assertEqual(canonical_status("https://invalid.example/private"),"route_rejected")

    def test_no_targets_can_read_only_preflight_but_live_never_authenticates(self):
        now,ident,store,env=self.fixture_cycle()
        store.read.return_value=json.dumps({"identity":ident,"selection":{"canonical_targets":[]}}).encode()
        with patch("cook_research_cycle.SEED_PLAN_LIVE_ALLOWED",True), \
             patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.auth",return_value="fixture-auth") as auth, \
             patch("cook_research_cycle.provider_status",return_value={"balance":0.012345}) as provider, \
             patch("cook_research_cycle.load_proof",return_value=object()), \
             patch("cook_research_cycle.reserve_cycle") as reserve, \
             patch("cook_research_cycle.run_target") as paid, \
             patch("builtins.print") as print_message:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            cli("preflight")
            self.assertIn("no canonical targets; paid mode blocked",str(print_message.call_args))
            with self.assertRaisesRegex(SystemExit,"halted at target_gate"):
                cli("live")
        auth.assert_called_once()
        provider.assert_called_once()
        reserve.assert_not_called()
        paid.assert_not_called()

    def test_cli_stage_never_includes_underlying_exception(self):
        with patch("cook_research_cycle.identity",side_effect=ValueError("private-account-value")):
            with self.assertRaises(SystemExit) as raised:
                cli("preflight")
        self.assertIn("workflow_identity",str(raised.exception))
        self.assertNotIn("private-account-value",str(raised.exception))

    def test_appendix_documented_envelope_only_passes_balance(self):
        content={"status_code":20000,"cost":0,"tasks_count":1,"tasks_error":0,"tasks":[{
          "status_code":20000,"cost":0,"result_count":1,"path":["v3","appendix","user_data"],
          "result":[{"login":"private@example.invalid","money":{
                     "balance":0.012345,"total":1,"limits":{"day":{}},"statistics":{"day":{}}}}]}]}
        with patch("cook_research_cycle.urllib.request.build_opener") as client:
            res=client.return_value.open.return_value.__enter__.return_value
            res.status=200
            res.read.return_value=json.dumps(content).encode()
            self.assertEqual(provider_status("Basic fixture-auth"),{"balance":Decimal("0.012345")})
            req=client.return_value.open.call_args.args[0]
            self.assertEqual(req.get_method(),"GET")
            self.assertEqual(req.full_url,"https://api.dataforseo.com/v3/appendix/user_data")
            content["cost"]=0.000001
            res.read.return_value=json.dumps(content).encode()
            with self.assertRaises(ValueError):
                provider_status("Basic fixture-auth")

    def test_real_live_entry_is_disabled_before_any_access(self):
        with patch("cook_research_cycle.Storage") as storage, \
             patch("cook_research_cycle.auth") as auth, \
             patch("cook_research_cycle.reserve_cycle") as reserve, \
             patch("cook_research_cycle.run_target") as paid:
            with self.assertRaisesRegex(SystemExit,"primary_seed_paid_dispatch_disabled"):
                cli("live")
        storage.assert_not_called()
        auth.assert_not_called()
        reserve.assert_not_called()
        paid.assert_not_called()

    def test_only_preflight_floors_nonnegative_decimal_balance(self):
        for v,expected in [(Decimal("0.012345987654"),(12345,True)),
                           (Decimal("0.00000099999"),(0,True)),(Decimal("0"),(0,False)),
                           (Decimal("1.234567"),(1234567,False))]:
            self.assertEqual(preflight_balance_micro_usd(v),expected)
        with self.assertRaisesRegex(NegativeBalance,"appendix_balance_negative"):
            preflight_balance_micro_usd(Decimal("-0.000001"))
        for v in (Decimal("NaN"),Decimal("Infinity"),
                  Decimal("100000.000001"),None,True,"0.012345"):
            with self.assertRaises(ValueError):
                preflight_balance_micro_usd(v)

    def test_fractional_preflight_and_negative_are_safely_distinguished(self):
        now,ident,store,env=self.fixture_cycle()
        with patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.auth",return_value="fixture-auth"), \
             patch("cook_research_cycle.provider_status",side_effect=[
                {"balance":Decimal("0.098765432")},{"balance":Decimal("-0.012345678")}]), \
             patch("cook_research_cycle.load_proof",side_effect=ValueError("not verified")), \
             patch("cook_research_cycle.run_target") as paid, \
             patch("builtins.print") as msg:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            cli("preflight")
            self.assertIn("normalized downward",str(msg.call_args))
            self.assertNotIn("098765432",str(msg.call_args))
            self.assertEqual(store.put.call_args.args[1]["balance_micro_usd"],98765)
            with self.assertRaises(SystemExit) as caught:
                cli("preflight")
            self.assertIn("appendix_balance_negative",str(caught.exception))
            self.assertNotIn("012345678",str(caught.exception))
        store.put.assert_called_once()
        paid.assert_not_called()

    def test_select_proposals_pins_private_report_without_provider(self):
        now,ident,store,env=self.fixture_cycle()
        env.update({"GSC_COMMIT":"f"*40,"CYCLE_MODE":"proposals"})
        store.read.return_value=json.dumps({"identity":ident}).encode()
        with patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.identity",return_value=ident), \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.archive_evidence",return_value=[]), \
             patch("cook_research_cycle.catalog_evidence",return_value=[]), \
             patch("cook_research_cycle.localized_observation",return_value={"markets":[]}) as localized, \
             patch("cook_research_cycle.shortlist",return_value={
                 "verified_public_archive_records":1,"dataforseo_proposals_not_sent":[],
                 "primary_seed_plan":{"ranked_seeds":[{"phrase":"private fixture"}]} }), \
             patch("cook_research_cycle.provider_status") as provider, \
             patch("cook_research_cycle.output") as output, \
             patch("builtins.print") as msg:
            clock.now.side_effect=lambda tz:now.astimezone(tz)
            cli("select")
        provider.assert_not_called()
        localized.assert_called_once()
        self.assertEqual(store.put.call_args_list[0].args[1]["selection"]["localized_automatic_observations"],{"markets":[]})
        self.assertEqual(len(store.put.call_args_list),2)
        self.assertTrue(store.put.call_args.args[0].endswith("/proposal-receipt.json"))
        self.assertEqual(store.put.call_args.args[1]["discovery_sha256"],"b"*64)
        self.assertEqual(store.put.call_args.args[1]["paid_requests"],0)
        self.assertIn("proposal_sha256",output.call_args.kwargs)
        self.assertNotIn("private fixture",str(msg.call_args))
