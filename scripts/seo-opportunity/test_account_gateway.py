import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import datetime, timedelta
from pathlib import Path
from threading import Barrier

from account_gateway import Blocked, FixtureGateway, PARIS, Snapshot


class AccountTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "account.sqlite"
        self.now = datetime(2026, 12, 21, 2, 15, tzinfo=PARIS)
        self.calls = []
        self.cost = 14400
        self.spent = 0
        self.override = {}
        self.gateway = self.open()

    def open(self):
        return FixtureGateway(self.path, lambda: self.now, self)

    def snapshot(self):
        return replace(Snapshot(self.now, 50_000_000, self.now.strftime("%Y-%m"),
                                self.spent, self.now.date()), **self.override)

    def simulate(self, ident, request):
        self.calls.append(ident)
        if self.cost is None:
            raise TimeoutError
        self.spent += self.cost
        return self.cost

    def buy(self, project="cook", key="one", word="test", service=None):
        return (service or self.gateway).research(project, self.now.date().isoformat(),
                                                  key, word, "France", "French")

    def manual(self, amount, project="cook", days=1):
        self.gateway.import_manual(str(self.spent), project, self.now.date()-timedelta(days), amount)
        self.spent += amount

    def test_december_reconciliation(self):
        self.manual(14400)
        self.manual(14400)
        self.gateway.import_manual("0", "cook", self.now.date()-timedelta(days=1), 14400)
        self.assertEqual(self.spent, 28800)
        self.spent += 1
        with self.assertRaises(Blocked):
            self.buy()
        self.spent -= 1
        self.assertEqual(self.buy(), "settled")
        self.assertEqual(self.buy(), "duplicate")
        self.assertEqual(self.buy(key="retry", word=" TEST "), "reuse")
        with self.assertRaises(Blocked):
            self.buy(word="another")
        self.now += timedelta(days=3)
        self.assertEqual(self.buy(key="thursday"), "reuse")
        self.assertEqual(len(self.calls), 1)

    def test_racing_projects_one_slot(self):
        self.manual(980000, days=0)
        gate = Barrier(2)

        def compete(project):
            worker = self.open()
            gate.wait()
            try:
                return self.buy(project, service=worker)
            except Blocked:
                return "blocked"

        with ThreadPoolExecutor(2) as pool:
            self.assertCountEqual(pool.map(compete, ["cook", "apart"]), ["settled", "blocked"])
        self.assertEqual(len(self.calls), 1)

    def test_duplicate_cycle_and_wrong_day(self):
        with self.assertRaises(Blocked):
            self.gateway.research("cook", "2026-12-24", "one", "test", "France", "French")
        gate = Barrier(2)

        def dispatch(_):
            worker = self.open()
            gate.wait()
            try:
                return self.buy(service=worker)
            except Blocked:
                return "blocked"

        with ThreadPoolExecutor(2) as pool:
            outcomes = list(pool.map(dispatch, range(2)))
        self.assertEqual(outcomes.count("settled"), 1)
        self.assertEqual(len(self.calls), 1)

    def test_timeout_and_restart(self):
        self.cost = None
        with self.assertRaises(TimeoutError):
            self.buy()
        for project in ("cook", "apart"):
            with self.assertRaises(Blocked):
                self.buy(project, service=self.open())
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute("SELECT maximum,actual FROM ledger").fetchone(), (16082, None))
        self.gateway.reconcile(self.calls[0], 14400)
        self.spent = 14400
        self.assertEqual(self.buy(), "duplicate")
        self.assertEqual(len(self.calls), 1)

    def test_project_reserve_and_month(self):
        self.manual(5_990_000)
        with self.assertRaises(Blocked):
            self.buy()
        self.manual(1_990_000, "apart")
        with self.assertRaises(Blocked):
            self.buy("apart")
        self.now = self.now.replace(month=1, year=2027, day=4)
        self.spent = 0
        self.assertEqual(self.buy(), "settled")

    def test_account_ceiling_even_if_other_project_overspent(self):
        self.manual(9_990_000)
        with self.assertRaises(Blocked):
            self.buy("apart")

    def test_thursday(self):
        self.now += timedelta(days=3)
        self.manual(585000, days=0)
        with self.assertRaises(Blocked):
            self.buy()

    def test_preflight(self):
        for self.override in (dict(balance=None), dict(balance=16081), dict(spent=False),
                              dict(observed=self.now-timedelta(seconds=61)), dict(month="2026-11")):
            with self.assertRaises(Blocked):
                self.buy()
        self.override = {}
        self.now = self.now.replace(year=2027, month=2, day=1)
        with self.assertRaises(Blocked):
            self.buy()
        self.assertFalse(self.calls)

    def test_cache_version(self):
        self.buy()
        version = self.now.date()
        self.now += timedelta(days=35)
        self.spent = 0
        self.override = dict(freshness=version)
        self.assertEqual(self.buy(key="new"), "reuse")
        self.override = {}
        self.assertEqual(self.buy(key="new"), "settled")

    def test_overrun(self):
        self.cost = 20000
        with self.assertRaises(Blocked):
            self.buy()
        with self.assertRaises(Blocked):
            self.buy("apart")


class DiscoveryTests(unittest.TestCase):
    def test_independent_inputs(self):
        import engine
        body = engine.read(engine.HERE / "fixtures/discovery.json")
        result = engine.discovery_candidates(body, engine.ROOT)
        self.assertEqual(len(result["gsc"]), 2)
        self.assertTrue(result["objects"])
        body["rows"] = []
        self.assertEqual(engine.discovery_candidates(body, engine.ROOT)["objects"], result["objects"])
        body["provenance"] = "live"
        with self.assertRaises(ValueError):
            engine.discovery_candidates(body, engine.ROOT)
