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
            self.assertEqual(len(calls), 5)
            self.assertEqual(calls[0]["endDate"], last)
            self.assertEqual(calls[0]["dimensions"], ["date"])
            self.assertEqual(report["final_through"], (dt.date.fromisoformat(last)-2*g.DAY).isoformat())
            for call in calls:
                self.assertEqual(call["dataState"], "final")
                self.assertLessEqual(call["rowLimit"], 1000)
            for call in calls[1:]:
                self.assertEqual(call["dimensions"], ["query", "page", "country", "device"])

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
