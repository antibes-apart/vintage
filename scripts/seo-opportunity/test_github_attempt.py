import copy
import unittest

from github_attempt import REPOSITORY, verify_attempt


SHA = "a" * 40
WORKFLOW = ".github/workflows/cook-gsc-private.yml"


class GitHubAttemptTests(unittest.TestCase):
    def setUp(self):
        self.run = dict(id=29, head_sha=SHA, head_branch="main", path=WORKFLOW, run_attempt=1,
                        event="workflow_dispatch", status="completed", conclusion="success",
                        created_at="2026-12-20T14:04:00Z", repository={"full_name": REPOSITORY},
                        head_repository={"full_name": REPOSITORY})
        self.job = dict(id=30, run_id=29, name="collect", head_sha=SHA, head_branch="main",
                        run_attempt=1, status="completed", conclusion="success")
        self.pages = [dict(total_count=1, jobs=[self.job])]
        self.args = dict(run_id=29, head=SHA, workflow=WORKFLOW, collector="collect", collector_id=30)

    def verify(self):
        return verify_attempt(self.run, self.pages, **self.args)

    def reject(self):
        with self.assertRaisesRegex(ValueError, "^GH_ATTEMPT_EVIDENCE_REJECTED$"):
            self.verify()

    def test_exact_binding(self):
        self.assertEqual(self.verify(), (self.run, [self.job]))

    def test_wrong_workflow_or_event(self):
        for key, value in [("path", ".github/workflows/other.yml"), ("event", "schedule"),
                           ("run_attempt", 2), ("created_at", "2026-12-22")]:
            with self.subTest(key=key):
                original = self.run[key]
                self.run[key] = value
                self.reject()
                self.run[key] = original

    def test_wrong_head_repo(self):
        self.run["head_repository"]["full_name"] = "elsewhere/vintage"
        self.reject()

    def test_missing_authentic_job_metadata(self):
        for key in ("run_attempt", "head_sha", "run_id"):
            value = self.job.pop(key)
            self.reject()
            self.job[key] = value

    def test_wrong_or_skipped_collector(self):
        self.args["collector_id"] = 31
        self.reject()
        self.args["collector_id"] = 30
        self.job["conclusion"] = "skipped"
        self.reject()

    def test_duplicate_collector_even_with_distinct_ids(self):
        self.pages[0]["total_count"] = 2
        self.pages[0]["jobs"].append(dict(self.job, id=31))
        self.reject()

    def test_complete_ordered_pages(self):
        more = [dict(self.job, id=i, name="verifier") for i in range(31, 131)]
        self.pages = [dict(total_count=101, jobs=[self.job] + more[:99]),
                      dict(total_count=101, jobs=more[99:])]
        self.assertEqual(len(self.verify()[1]), 101)
        self.pages.pop()
        self.reject()

    def test_duplicate_id_on_later_page(self):
        more = [dict(self.job, id=i, name="verifier") for i in range(31, 130)]
        self.pages = [dict(total_count=101, jobs=[self.job] + more),
                      dict(total_count=101, jobs=[copy.copy(more[0])])]
        self.reject()


if __name__ == "__main__":
    unittest.main()
