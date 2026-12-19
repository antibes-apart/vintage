import concurrent.futures
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

import engine
import providers

class Pilot(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.state = pathlib.Path(self.dir.name) / "state.json"
        self.review = pathlib.Path(self.dir.name) / "review.json"
        self.review.write_bytes((engine.HERE / "fixtures/canonical-review.json").read_bytes())

    def run_cli(self, *args, error=False):
        if args[0] == "claim-fixture" and "--canonical-review" not in args:
            args += ("--canonical-review",str(self.review),"--at","2026-12-19T02:19:00+01:00")
        proc = subprocess.run([sys.executable, str(engine.HERE/"engine.py"), "--state", str(self.state), *args],
                              capture_output=True, text=True)
        if error:
            self.assertNotEqual(proc.returncode, 0)
            return proc
        self.assertEqual(proc.returncode, 0, proc.stderr)
        return json.loads(proc.stdout)

    def test_end_to_end_and_same_id_retry(self):
        self.run_cli("claim-fixture", "--run-id", "r1", "--mission-id", "m1", error=True)
        args = ("collect-fixture", "--run-id", "r1", "--at", "2026-12-19T02:17:00+01:00")
        self.assertEqual(self.run_cli(*args)["admitted"], 3)
        self.assertEqual(self.run_cli(*args)["outcome"], "IDEMPOTENT")
        claim = ("claim-fixture", "--run-id", "r1", "--mission-id", "m1")
        result = self.run_cli(*claim)
        self.assertEqual(result, self.run_cli(*claim))
        self.assertNotIn("FR:fr:anses-fil", result["opportunities"])
        self.assertIn("FR:fr:bord-compare-reviewed", result["opportunities"])
        self.run_cli("claim-fixture", "--run-id", "r1", "--mission-id", "m2", error=True)
        done = self.run_cli("complete-fixture", "--mission-id", "m1")
        self.assertEqual(done["status"], "COMPLETED")
        self.assertFalse(done["publication_verified"])
        self.assertEqual(self.run_cli("complete-fixture", "--mission-id", "m1"), done)
        state = engine.read(self.state)
        self.assertFalse(state["budget"])
        self.assertNotIn("UNAPPROVED RAW QUERY UNUSED", self.state.read_text())
        self.assertEqual(state["queue"]["FR:fr:plat-marque-32"]["action"], "IMPROVE_EXISTING")
        self.assertEqual(len(state["queue"]["FR:fr:plat-marque-32"]["seed_queries"]), 2)
        self.assertEqual(state["queue"]["FR:fr:anses-fil"]["action"], "HOLD")
        self.assertEqual(state["queue"]["FR:fr:anses-fil"]["claim_hold"], "NO_REMAINING_INTENT_GAP")
        self.assertNotIn("synthetic unknown phrase no export", self.state.read_text().lower())
        self.assertEqual(state["queue"]["FR:fr:attribution-inconnue"]["action"], "HOLD")
        self.assertEqual(state["queue"]["FR:fr:rebord-sans-demande"]["action"], "HOLD")

    def test_claim_rechecks_owner_added_after_collection_and_requires_gap(self):
        self.run_cli("collect-fixture","--run-id","r1","--at","2026-12-19T02:17:00+01:00")
        ident = "FR:fr:bord-compare-reviewed"
        self.assertIsNone(engine.read(self.state)["queue"][ident]["canonical_owner"])
        reviews = engine.read(self.review)
        a = reviews["intents"][ident]
        a.update(owner="/fr/archive/reference-archive-baking-serving-dishes.html",remaining_intent_gap=False)
        # One stale signal and one incomplete record must not become claims.
        reviews["intents"]["FR:fr:plat-marque-32"]["reviewed_at"]="2026-12-18T02:17:00+01:00"
        reviews["intents"]["FR:fr:anses-fil"]["review_complete"]=False
        engine.save_atomic(self.review,reviews)
        self.assertEqual(self.run_cli("claim-fixture","--run-id","r1","--mission-id","m1")["status"],"HELD")
        queue = engine.read(self.state)["queue"]
        self.assertEqual(queue[ident]["canonical_owner"],a["owner"])
        self.assertEqual(queue[ident]["claim_hold"],"NO_REMAINING_INTENT_GAP")
        self.assertEqual(queue["FR:fr:plat-marque-32"]["claim_hold"],"OWNER_CHECK_UNAVAILABLE")
        self.assertEqual(queue["FR:fr:anses-fil"]["claim_hold"],"OWNER_CHECK_UNAVAILABLE")
        a["remaining_intent_gap"]=True
        engine.save_atomic(self.review,reviews)
        claimed=self.run_cli("claim-fixture","--run-id","r1","--mission-id","m1")
        self.assertEqual(claimed["opportunities"],[ident])
        updated=engine.read(self.state)["queue"][ident]
        self.assertEqual(updated["action"],"IMPROVE_EXISTING")
        self.assertEqual(updated["canonical_owner"],a["owner"])

    def test_cadence_and_concurrent_duplicate(self):
        with concurrent.futures.ThreadPoolExecutor(4) as executor:
            outcomes = list(executor.map(lambda _: self.run_cli("collect-fixture", "--run-id", "first",
                                                                  "--at", "2026-12-29T01:00Z")["outcome"], range(4)))
        self.assertEqual(outcomes.count("COLLECTED"), 1)
        self.assertEqual(outcomes.count("IDEMPOTENT"), 3)
        self.assertEqual(self.run_cli("collect-fixture", "--run-id", "too-soon",
                                      "--at", "2027-01-01T00:59Z")["outcome"], "CADENCE_WAIT")
        self.assertEqual(self.run_cli("collect-fixture", "--run-id", "second",
                                      "--at", "2027-01-01T01:00Z")["outcome"], "COLLECTED")

    def test_budget_fail_closed(self):
        self.assertEqual(engine.reserve(4_999_999, 1), 5_000_000)
        with self.assertRaises(OverflowError):
            engine.reserve(5_000_000, 1)
        for estimate in [0, -1, None, 1.0, False]:
            with self.assertRaises(ValueError):
                engine.reserve(0, estimate)

    def test_durable_reservation_uses_utc_month_and_retains_uncertain_cost(self):
        old = engine.instant("2026-12-31T23:59Z")
        same = engine.instant("2027-01-01T00:59+01:00")
        new = engine.instant("2027-01-01T01:00+01:00")
        self.assertEqual(engine.reserve_request(self.state, old, "key1", 5_000_000)["outcome"], "NEW_RESERVATION")
        self.assertEqual(engine.reserve_request(self.state, new, "key1", 5_000_000)["outcome"], "ALREADY_RESERVED")
        with self.assertRaises(OverflowError):
            engine.reserve_request(self.state, same, "key2", 1)
        self.assertEqual(engine.reserve_request(self.state, new, "key2", 1)["status"], "RESERVED")
        with self.assertRaises(ValueError):
            engine.settle_request(self.state, "key2", None)
        self.assertEqual(engine.read(self.state)["budget"]["2027-01"]["key2"]["status"], "RESERVED")
        self.assertEqual(engine.settle_request(self.state, "key2", 2)["status"], "OVER_ESTIMATE")
        with self.assertRaises(OverflowError):
            engine.reserve_request(self.state, new, "key3", 1)

    def test_provider_payloads_and_no_raw_queries(self):
        url, payload = providers.suggestion_request("plat vintage", "France", "French")
        self.assertTrue(url.endswith("keyword_suggestions/live"))
        self.assertEqual(payload[0]["limit"], 20)
        self.assertFalse(payload[0]["include_clickstream_data"])
        url, payload = providers.gsc_request("2026-11-01", "2026-11-30")
        self.assertIn("sc-domain%3Acookandcollect.eu", url)
        self.assertEqual(payload["dataState"], "final")
        body = {"status_code":20000, "tasks":[{"status_code":20000, "result":[{
            "seed_keyword_data":{"keyword":"plat vintage", "keyword_info":{"search_volume":0}}, "items":[
            {"keyword":"autre plat", "keyword_info":{"search_volume":80}},
            {"keyword":"unreviewed raw", "keyword_info":{"search_volume":30}}]}]}]}
        self.assertEqual(providers.suggestion_aggregates(body, {"plat vintage"}, engine.norm),
                         {"plat vintage":{"volume":0}})
        body = {"rows":[{"keys":["Plat vintage","https://cookandcollect.eu/fr/archive/","fra"],
                          "impressions":10,"clicks":1,"ctr":0.1,"position":12}]}
        approved = {("plat vintage","https://cookandcollect.eu/fr/archive/","fra"):"safe-intent"}
        self.assertEqual(providers.gsc_aggregates(body, approved, engine.norm)["safe-intent"]["clicks"],1)
        self.assertEqual(providers.gsc_aggregates(body, {}, engine.norm), {})

    def test_rejects_bad_evidence_and_unlabelled_input(self):
        self.assertFalse(engine.public_evidence_exists("../AGENTS.md", engine.ROOT))
        self.assertFalse(engine.public_evidence_exists("/archive/not-a-record/info.json", engine.ROOT))
        self.assertFalse(engine.public_evidence_exists("archive/not-a-record/info.json", engine.ROOT))
        with self.assertRaises(ValueError):
            engine.opportunities([], {"provenance":"live"}, engine.ROOT)

if __name__ == "__main__":
    unittest.main()
