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
    "cook-dynamic-discovery.yml",
    "cook-gsc-research.yml",
    "cook-monday-research.yml",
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

    def test_reusable_main_entrances_and_legacy_paid_lock_remain_guarded(self):
        runtime=(WORKFLOWS/"cook-reviewed-paid-runtime.yml").read_text()
        self.assertNotIn("schedule:",runtime)
        self.assertIn("github.event_name == 'workflow_dispatch'",runtime)
        self.assertIn("inputs.target_cycle == 'cook-monday-2026-12-21'",runtime)
        self.assertIn('ONE_SHOT_CYCLE="cook-monday-2026-12-21"',(ROOT/"scripts/seo-opportunity/cook_reviewed_paid_runtime.py").read_text())
        self.assertIn("SEED_PLAN_LIVE_ALLOWED = False",(ROOT/"scripts/seo-opportunity/cook_research_cycle.py").read_text())
        self.assertIn("default: proposals",(WORKFLOWS/"cook-monday-research.yml").read_text())
        self.assertIn("cook_reviewed_seed_handoff.py",(WORKFLOWS/"cook-reviewed-seed-handoff.yml").read_text())
        for name in ("scheduled_gsc_once.py","test_cook_budget_guard.py","test_cook_keyword_ideas_paid_adapter.py"):
            self.assertTrue((ROOT/"scripts/seo-opportunity"/name).is_file())
