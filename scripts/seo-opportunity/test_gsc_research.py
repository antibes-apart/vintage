import datetime as dt
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import parse_qs

import gsc_research as g

CYCLE = "cook-gsc-2026-12-21"
FAKE = {"GSC_OAUTH_" + k: "fixture" for k in ("CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN")}


class ResearchTests(unittest.TestCase):
    def test_calendar(self):
        for end in (dt.date(2024, 2, 29), dt.date(2027, 1, 1), dt.date(2026, 3, 29)):
            times = g.windows(end)
            for name, length in zip(("week", "current", "previous", "quarter"), (7, 28, 28, 90)):
                first, last = map(dt.date.fromisoformat, times[name])
                self.assertEqual((last - first).days + 1, length)
                self.assertEqual(last, end - (28 if name == "previous" else 0)*g.DAY)
            self.assertEqual(dt.date.fromisoformat(times["previous"][1]) + g.DAY,
                             dt.date.fromisoformat(times["current"][0]))
        for bad in ("cook-gsc-2026-12-20", "cook-gsc-20261221", "cook-gsc-2026-02-29"):
            with self.assertRaises(ValueError):
                g.cycle_date(bad)

    def test_final_probe_and_dimensions(self):
        for cycle, last in (("cook-gsc-2026-03-30", "2026-03-28"),
                            ("cook-gsc-2026-10-26", "2026-10-24"),
                            ("cook-gsc-2026-01-01", "2025-12-30")):
            calls = []

            def transport(url, data, headers):
                if url == g.TOKEN_URL:
                    self.assertEqual(parse_qs(data.decode())["scope"], [g.READONLY_SCOPE])
                else:
                    self.assertTrue(url.endswith("sc-domain%3Acookandcollect.eu/searchAnalytics/query"))
                    self.assertEqual(headers["Authorization"], "Bearer fixture-only")
                    calls.append(json.loads(data))
                return g.synthetic(url, data, headers)

            report = g.collect(cycle, FAKE, transport)
            self.assertEqual(len(calls), 7)
            self.assertEqual(calls[0]["endDate"], last)
            self.assertEqual(calls[0]["dimensions"], ["date"])
            self.assertEqual(report["final_through"], (dt.date.fromisoformat(last)-2*g.DAY).isoformat())
            for call in calls:
                self.assertEqual(call["dataState"], "final")
                self.assertLessEqual(call["rowLimit"], 1000)
            for call in calls[1:5]:
                self.assertEqual(call["dimensions"], ["query", "page", "country", "device"])

            for name, call in zip(("current", "previous"), calls[5:]):
                self.assertEqual(call["dimensions"], ["page"])
                period = report["page_report"]["page_periods"][name]
                self.assertEqual((period["start"],period["end"]), (call["startDate"],call["endDate"]))
                self.assertEqual(period["status"],"available")
                self.assertEqual(period["rows"][0]["clicks"],3)

    def test_optional_page_errors_and_limit(self):
        def transport(url, data, headers):
            if url != g.TOKEN_URL:
                payload=json.loads(data)
                if payload["dimensions"]==["page"]:
                    if payload["endDate"] == "2026-12-17":
                        raise OSError("private provider error")
                    return {"rows":[dict(keys=[f"https://example.invalid/{i}"], clicks=0,
                                         impressions=1, ctr=0, position=12) for i in range(g.LIMIT)]}
            return g.synthetic(url,data,headers)
        report=g.collect(CYCLE, FAKE, transport)
        self.assertEqual(len(report["periods"]),4)
        statuses=[p["status"] for p in report["page_report"]["page_periods"].values()]
        self.assertIn("available",statuses)
        self.assertIn("unavailable",statuses)
        for period in report["page_report"]["page_periods"].values():
            self.assertEqual(period["at_limit"],True if period["status"]=="available" else None)

    def test_reject_scope_or_data_errors(self):
        for bad in ("broad", "empty", "future", "overflow", "nan"):
            def transport(url, data, headers):
                obj = g.synthetic(url, data, headers)
                if url == g.TOKEN_URL:
                    if bad == "broad":
                        obj["scope"] += " other"
                elif json.loads(data)["dimensions"] == ["date"]:
                    if bad == "empty":
                        return {}
                    if bad == "future":
                        obj["rows"][0]["keys"] = ["2030-01-01"]
                elif bad == "overflow":
                    obj["rows"] *= 1001
                elif bad == "nan":
                    obj["rows"][0]["ctr"] = float("nan")
                return obj
            with self.assertRaises(ValueError):
                g.collect(CYCLE, FAKE, transport)

    def test_retrieval_binding(self):
        binding = g.identity(CYCLE, dict(GITHUB_REPOSITORY=g.REPO, GITHUB_RUN_ID="12",
                                        GITHUB_RUN_ATTEMPT="1", GITHUB_SHA="a"*40))
        with tempfile.TemporaryDirectory() as tmp, sqlite3.connect(":memory:") as db:
            folder = Path(tmp)
            report = g.rehearse(db, binding, folder)
            self.assertEqual(len(report["periods"]), 4)
            encrypted = (folder / "report.p7m").read_bytes()
            self.assertNotIn(b"synthetic-private-term", encrypted)
            key = folder / "key.pem"
            with self.assertRaises(ValueError):
                g.retrieve(db, binding, encrypted, key)
            db.execute("UPDATE reports SET consumed=0")
            for field in ("cycle", "run", "attempt", "commit", "project"):
                with self.assertRaises(ValueError):
                    g.retrieve(db, {**binding, field:"wrong"}, encrypted, key)
            with self.assertRaises(ValueError):
                g.retrieve(db, binding, encrypted[:-1], key)

    def test_cli_and_restarted_replay(self):
        env = dict(os.environ, GITHUB_REPOSITORY=g.REPO, GITHUB_RUN_ID="12",
                   GITHUB_RUN_ATTEMPT="1", GITHUB_SHA=subprocess.check_output(
                       ["git","rev-parse","HEAD"], text=True).strip())
        with tempfile.TemporaryDirectory() as tmp:
            state = Path(tmp) / "claims.sqlite"
            cmd = [sys.executable, g.__file__, "--cycle", CYCLE, "--state", str(state)]
            for changes, expected in (({},0), ({"GITHUB_RUN_ATTEMPT":"2"},1),
                                      ({"GITHUB_RUN_ID":"13"},1), ({"GITHUB_SHA":"a"*40},1)):
                p = subprocess.run(cmd, env={**env, **changes}, capture_output=True)
                self.assertEqual(p.returncode, expected)
                for private in (b"synthetic-private-term", b"example.invalid", b"fixture-only", b"PRIVATE KEY"):
                    self.assertNotIn(private, p.stdout + p.stderr + state.read_bytes())
                if not expected:
                    self.assertTrue(json.loads(p.stdout)["retrieved"])
                else:
                    self.assertEqual(p.stderr.strip(), b"Research rehearsal blocked")


class HandoffTests(unittest.TestCase):
    def setUp(self):
        import gsc_fixture_handoff as handoff
        self.h = handoff
        self.env = dict(GITHUB_REPOSITORY=g.REPO, GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="1",
                        GITHUB_EVENT_NAME="workflow_dispatch", GITHUB_REF="refs/heads/main",
                        GITHUB_WORKFLOW_REF=f"{g.REPO}/{handoff.WORKFLOW}@refs/heads/main",
                        GITHUB_SHA=subprocess.check_output(["git","rev-parse","HEAD"], text=True).strip(),
                        CYCLE_ID=CYCLE, RESEARCH_MODE="dot-fixture")

    def test_dispatch_guards(self):
        self.assertEqual(self.h.context(self.env)["mode"], "dot-fixture")
        for key, value in (("GITHUB_EVENT_NAME","push"), ("GITHUB_REF","refs/heads/feature"),
                           ("GITHUB_RUN_ATTEMPT","2"), ("GITHUB_WORKFLOW_REF","other"),
                           ("RESEARCH_MODE","live"), ("GITHUB_REPOSITORY","other"),
                           ("CYCLE_ID","cook-gsc-2026-12-22")):
            with self.assertRaises(ValueError):
                self.h.context({**self.env,key:value})

    def test_manual_entry_and_restarted_reader(self):
        with tempfile.TemporaryDirectory() as producer, tempfile.TemporaryDirectory() as reader:
            output = Path(producer) / "outputs"
            env = {**os.environ, **self.env, "RUNNER_TEMP":producer, "GITHUB_OUTPUT":str(output)}
            cmd = [sys.executable, self.h.__file__]
            subprocess.run(cmd + ["produce"], env=env, capture_output=True, check=True)
            meta = dict(line.split("=") for line in output.read_text().splitlines())
            target = Path(reader) / "synthetic.json"
            target.write_bytes((Path(producer) / target.name).read_bytes())
            env.update(RUNNER_TEMP=reader, EXPECTED_DIGEST=meta["digest"], ARTIFACT_ID="999")
            for change, expected in (({"GITHUB_RUN_ID":"124"},1), ({"EXPECTED_DIGEST":"0"*64},1),
                                     ({"CYCLE_ID":"cook-gsc-2026-12-24"},1), ({},0), ({},1)):
                p = subprocess.run(cmd + ["consume"], env={**env, **change}, capture_output=True)
                self.assertEqual(p.returncode, expected)
                if expected:
                    self.assertEqual(p.stderr.strip(), b"Fixture handoff blocked")
                else:
                    self.assertEqual(json.loads(p.stdout)["status"], "VERIFIED")
                for private in (b"synthetic-private-term", b"example.invalid", b"fixture-only",
                                b"PRIVATE KEY", b"query", b"page"):
                    self.assertNotIn(private, target.read_bytes() + p.stdout + p.stderr)

    def test_roundtrip_never_exports(self):
        binding = self.h.context(dict(self.env, RESEARCH_MODE="roundtrip"))
        with tempfile.TemporaryDirectory() as tmp, sqlite3.connect(":memory:") as db:
            path = Path(tmp) / "synthetic.json"
            self.h.produce(db, binding, path)
            self.assertFalse(path.exists())
