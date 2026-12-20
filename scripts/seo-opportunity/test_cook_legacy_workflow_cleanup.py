"""Regression pins for the retired fixed-date Cook workflows only."""
from pathlib import Path
from unittest import TestCase

ROOT=Path(__file__).resolve().parents[2]
WORKFLOWS=ROOT/".github/workflows"
REMOVED={
    "seo-cron-heartbeat.yml",
    "seo-opportunity-gsc-schedule-once.yml",
    "seo-opportunity-dataforseo-live-20261220.yml",
    "seo-opportunity-dataforseo-private-20261220.yml",
}
RETAINED={
    "cook-dec21-single-keyword-pilot.yml",
    "cook-dynamic-discovery.yml",
    "cook-gsc-research.yml",
    "cook-monday-research.yml",
    "cook-private-cas-rehearsal.yml",
    "cook-private-github-storage-smoke.yml",
    "cook-private-seo-report.yml",
    "cook-reviewed-paid-runtime.yml",
    "cook-reviewed-seed-handoff.yml",
    "deploy.yml",
    "manage-items.yml",
    "seo-opportunity-observe.yml",
    "seo-opportunity-pilot.yml",
    "seo-opportunity-provider-smoke.yml",
    "tests.yml",
}

class ExpiredWorkflowCleanup(TestCase):
    def test_retired_file_names_not_present_or_invoked_by_active_workflows(self):
        names={p.name for p in WORKFLOWS.glob("*.yml")}
        self.assertTrue(REMOVED.isdisjoint(names))
        self.assertTrue(RETAINED.issubset(names))
        for path in WORKFLOWS.glob("*.yml"):
            body=path.read_text(encoding="utf-8")
            self.assertTrue(all(name not in body for name in REMOVED),path.name)

    def test_orphaned_fixed_native_probe_has_no_workflow_or_python_consumer(self):
        scripts=ROOT/"scripts/seo-opportunity"
        self.assertFalse((scripts/"scheduled_gsc_once.py").exists())
        self.assertFalse((scripts/"test_scheduled_gsc_once.py").exists())
        for path in (*WORKFLOWS.glob("*.yml"),*scripts.rglob("*.py")):
            if path.resolve()!=Path(__file__).resolve():
                self.assertNotIn("scheduled_gsc_once",path.read_text(encoding="utf-8"),path.name)

    def test_reusable_main_entrances_and_both_paid_locks_are_unchanged(self):
        self.assertIn('if: ${{ false }}',(WORKFLOWS/"cook-reviewed-paid-runtime.yml").read_text())
        self.assertIn("RUNTIME_ENABLED=False",(ROOT/"scripts/seo-opportunity/cook_reviewed_paid_runtime.py").read_text())
        self.assertIn("SEED_PLAN_LIVE_ALLOWED = False",(ROOT/"scripts/seo-opportunity/cook_research_cycle.py").read_text())
        self.assertIn("default: proposals",(WORKFLOWS/"cook-monday-research.yml").read_text())
        self.assertIn("cook_reviewed_seed_handoff.py",(WORKFLOWS/"cook-reviewed-seed-handoff.yml").read_text())
        for name in ("test_cook_budget_guard.py","test_cook_keyword_ideas_paid_adapter.py","test_cook_dec21_single_keyword_pilot.py"):
            self.assertTrue((ROOT/"scripts/seo-opportunity"/name).is_file())
