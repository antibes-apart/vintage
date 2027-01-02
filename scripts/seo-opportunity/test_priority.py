import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import engine
import gsc_fixture_handoff as handoff
import priority as p

CYCLE = "cook-gsc-2026-12-21"
FAMILY = "FR:fr:bord-compare-reviewed"


class Priorities(unittest.TestCase):
    def setUp(self):
        self.doc = engine.read(p.SIGNALS)
        self.signal = self.doc["signals"][FAMILY]
        self.review = engine.read(p.REVIEW)["intents"][FAMILY]

    def test_weights_and_paid_competition(self):
        self.assertEqual(p.WEIGHTS, dict(demand=25, readiness=25, commercial=20,
                                        organic=15, scale=10, timing=5))
        full = dict(self.signal, volume=1000, organic_difficulty=0,
                    impressions=dict(current=50, previous=0))
        review = dict.fromkeys(p.EMPTY_REVIEW, 100)
        self.assertEqual(p.score(full, review)["minimum"], 100)
        for key in p.EMPTY_REVIEW:
            self.assertEqual(p.score(full, {**review,key:0})["minimum"], 100-p.WEIGHTS[key])
        self.assertEqual(p.score(dict(full, organic_difficulty=100), review)["minimum"], 85)
        self.assertEqual(p.score(dict(full, paid_competition=0), review), p.score(full, review))
        self.assertEqual(p.score(dict(full, volume=0, impressions=dict(current=0,previous=10)),
                                 review)["minimum"], 75)

    def test_missing_and_zero(self):
        unknown = p.score(dict(self.signal, volume=None, organic_difficulty=None), self.review)
        zero = p.score(dict(self.signal, volume=0, organic_difficulty=None), self.review)
        self.assertEqual(unknown["minimum"], zero["minimum"])
        self.assertEqual(unknown["maximum"] - zero["maximum"], 15)
        self.assertIn("organic", unknown["unknown"])
        self.assertEqual(zero["coverage"] - unknown["coverage"], 15)
        with self.assertRaises(ValueError):
            p.score(dict(self.signal, organic_difficulty=float("nan")), self.review)

    def test_windows_and_unknown_impressions(self):
        p.validate_periods(self.doc, CYCLE)
        for key in self.doc["windows"]:
            bad = copy.deepcopy(self.doc)
            bad["windows"][key][0] = "2026-01-01"
            with self.assertRaises(ValueError):
                p.validate_periods(bad, CYCLE)
        self.signal["impressions"]["previous"] = None
        self.assertIn("trend", p.score(self.signal, self.review)["unknown"])
        self.signal["impressions"]["week"] = 999
        with self.assertRaises(ValueError):
            p.validate_periods(self.doc, CYCLE)

    def test_gates_and_owner_enrichment(self):
        group = dict(id=FAMILY, family="baking-serving", evidence=[], canonical_owner=None)
        for gate in (*p.GATES, "commercial", "remaining_intent_gap"):
            value = 0 if gate == "commercial" else False
            row = p.enrich(group, self.signal, {**self.review,gate:value})
            self.assertEqual(row["action"], "HOLD")
        owner = "/fr/archive/reference-archive-baking-serving-dishes.html"
        enriched = p.enrich(group, self.signal, dict(self.review,owner=owner))
        self.assertEqual(enriched["action"], "IMPROVE_EXISTING")
        self.assertEqual(enriched["owner"], owner)
        self.assertIn("owner_conflict", p.enrich(dict(group,canonical_owner=owner),
                                                 self.signal, self.review)["reasons"])
        with self.assertRaises(ValueError):
            p.enrich(group, self.signal, dict(self.review,additional_archive=["../private.json"]))

    def test_stable_groups_and_holds(self):
        result = p.checked_backlog(CYCLE)
        rows = result["backlog"]
        self.assertEqual([r["action"] for r in rows], ["IMPROVE_EXISTING", "EXPAND_FAMILY"]+["HOLD"]*3)
        self.assertEqual(sum(r["id"] == "FR:fr:plat-marque-32" for r in rows), 1)
        self.assertEqual(rows[1]["volume"], 9)
        self.assertEqual(len(rows[1]["historical_evidence"]), 2)
        self.assertIn("duplicate_intent", rows[2]["reasons"])
        self.assertIn("insufficient_evidence", rows[3]["reasons"])
        self.assertFalse(result["publish_enabled"] or result["dispatch_enabled"])
        self.assertNotIn("RAW QUERY", json.dumps(result))
        groups = engine.opportunities(engine.read(engine.HERE/"seeds.json"),
                                      engine.read(p.FIXTURES/"demand.json"),engine.ROOT)
        with patch.object(engine,"opportunities",return_value=list(reversed(groups))):
            self.assertEqual(p.checked_backlog(CYCLE), result)
        with patch.object(p,"AS_OF",p.AS_OF + p.g.DAY):
            self.assertTrue(all(row["action"] == "HOLD" for row in p._rank(CYCLE)["backlog"]))

    def test_end_to_end_ci_identity_and_digest(self):
        env = dict(os.environ, GITHUB_REPOSITORY="antibes-apart/vintage", GITHUB_RUN_ID="12345",
                   GITHUB_RUN_ATTEMPT="1", GITHUB_EVENT_NAME="pull_request",
                   GITHUB_SHA=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
                   CYCLE_ID=CYCLE, RESEARCH_MODE="ci-fixture", ARTIFACT_ID="9876")
        cmd = [sys.executable, handoff.__file__]
        with tempfile.TemporaryDirectory() as producer, tempfile.TemporaryDirectory() as reader:
            output = Path(producer)/"outputs"
            subprocess.run(cmd+["produce"], env=dict(env,RUNNER_TEMP=producer,GITHUB_OUTPUT=str(output)),
                           capture_output=True, check=True)
            env.update(RUNNER_TEMP=reader, EXPECTED_DIGEST=dict(
                line.split("=") for line in output.read_text().splitlines())["digest"])
            target = Path(reader)/"synthetic.json"
            data = (Path(producer)/target.name).read_bytes()
            target.write_bytes(data)
            def run(**changes):
                return subprocess.run(cmd+["consume"], env={**env,**changes}, capture_output=True)
            for changes in (dict(GITHUB_RUN_ID="12346"),dict(GITHUB_RUN_ATTEMPT="2"),
                            dict(CYCLE_ID="cook-gsc-2026-12-24"),dict(EXPECTED_DIGEST="0"*64),
                            dict(GITHUB_REPOSITORY="other/repo"),dict(GITHUB_SHA="0"*40)):
                self.assertNotEqual(run(**changes).returncode, 0)
            for field in ("source","priority_sha256","windows"):
                changed = handoff.packed({**json.loads(data),field:"invalid"})
                target.write_bytes(changed)
                self.assertNotEqual(run(EXPECTED_DIGEST=hashlib.sha256(changed).hexdigest()).returncode, 0)
            target.write_bytes(data)
            success = run()
            self.assertEqual(success.returncode, 0)
            priority = json.loads(success.stdout)["priority"]
            self.assertEqual(priority["sha256"],hashlib.sha256(handoff.packed(
                engine.read(p.FIXTURES/"priority-expected.json"))).hexdigest())
            self.assertNotIn(b"synthetic-private-term", data + success.stdout)
            self.assertNotEqual(run().returncode, 0)
