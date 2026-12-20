import datetime as dt
import json
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

import private_gsc as p


class PrivateTests(unittest.TestCase):
    def test_disabled(self):
        self.assertFalse(p.HOSTED)
        result = subprocess.run([sys.executable, p.__file__], capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, b"")
        self.assertEqual(result.stderr, b"Private collection blocked\n")
        workflow = (Path(__file__).resolve().parents[2] / p.WORKFLOW).read_text()
        self.assertIn("false &&", workflow)
        self.assertIn("environment: seo-opportunity-gsc", workflow)
        for forbidden in ("DATAFORSEO", "upload-artifact", "pull_request", "schedule:"):
            self.assertNotIn(forbidden, workflow)

    def test_exact_readonly_transport(self):
        def fixture(url, data, headers):
            return json.dumps(p.g.synthetic(url, data, headers)).encode(), ""
        fake = {"GSC_OAUTH_" + k:"fixture" for k in ("CLIENT_ID","CLIENT_SECRET","REFRESH_TOKEN")}
        with patch.object(p, "request", side_effect=fixture) as post:
            result = p.g.collect("cook-gsc-2026-12-21", fake, p.google)
            self.assertEqual(len(result["periods"]), 4)
            self.assertEqual(post.call_count, 6)
            for url, data in (("https://example.invalid",b""),
                              (p.g.TOKEN_URL,b"scope=broad"),
                              (p.QUERY,b'{"dataState":"all"}')):
                with self.assertRaises(ValueError):
                    p.google(url, data, {})
            self.assertEqual(post.call_count, 6)

    def test_forged_or_replayed_response(self):
        store = p.Store("a"*64, lambda *_: (b'{"status":"held","binding":{}}',"0"*64))
        with self.assertRaises(ValueError):
            store.call("/claim", {})

    def test_binding(self):
        env = dict(CYCLE_ID="cook-gsc-2026-12-21", GITHUB_EVENT_NAME="workflow_dispatch",
                   GITHUB_REF="refs/heads/main", GITHUB_RUN_ATTEMPT="1", GITHUB_SHA="a"*40,
                   GITHUB_RUN_ID="123", GITHUB_REPOSITORY=p.g.REPO,
                   GITHUB_WORKFLOW_REF=f"{p.g.REPO}/{p.WORKFLOW}@refs/heads/main")
        day = dt.date(2026,12,21)
        self.assertEqual(p.binding(env, day)["run"], "123")
        for k,v in (("GITHUB_EVENT_NAME","pull_request"), ("GITHUB_RUN_ATTEMPT","2"),
                    ("GITHUB_REF","refs/heads/other"), ("CYCLE_ID","cook-gsc-2026-12-24")):
            with self.assertRaises(ValueError):
                p.binding({**env,k:v}, day)

    def test_existing_environment_references(self):
        import re
        workflows = Path(__file__).resolve().parents[2] / ".github/workflows"
        names = {"GSC_OAUTH_CLIENT_ID", "GSC_OAUTH_CLIENT_SECRET", "GSC_OAUTH_REFRESH_TOKEN"}
        for file in ("cook-gsc-private.yml", "seo-opportunity-provider-smoke.yml",
                     "seo-opportunity-gsc-schedule-once.yml"):
            source = (workflows / file).read_text()
            self.assertIn("environment: seo-opportunity-gsc", source)
            mappings = re.findall(r"(GSC_OAUTH_[A-Z_]+): \$\{\{ secrets\.(GSC_OAUTH_[A-Z_]+) \}\}", source)
            self.assertEqual(set(mappings), {(name, name) for name in names})

    @patch.dict(p.os.environ, {"GITHUB_ACTIONS": ""})
    def test_independent_identity_and_exact_collector_before_storage(self):
        run = dict(repository={"full_name":p.g.REPO}, head_branch="main", event="workflow_dispatch",
                   path=p.WORKFLOW, status="completed", conclusion="success", run_attempt=1,
                   head_sha="a"*40, id=1234)
        job = dict(id=5678, name="collect", run_id=1234, status="completed", conclusion="success",
                   steps=[dict(name="Collect and seal for private retrieval",
                               status="completed", conclusion="success")])
        params = dict(expected_cycle="cook-gsc-2026-12-21", approved_sha="a"*40, expected_run=1234,
                      collector_id=5678, jobs=[job], delivery="d"*64, folder=Path("."))
        binding = dict(project="cook-and-collect", repository=p.g.REPO, property=p.g.PROPERTY,
                       cycle=params["expected_cycle"], run="1234", attempt="1", commit="a"*40,
                       workflow=p.WORKFLOW, ref="refs/heads/main")
        receipt = dict(binding=binding, status="ready", ciphertext_sha256="b"*64)
        with patch.object(p, "hosted") as store, patch.object(p, "consume") as consume:
            import tempfile
            with tempfile.NamedTemporaryFile() as temp:
                args = (receipt, run, Path(temp.name), "c"*64)
                for change in (dict(expected_cycle="cook-gsc-2026-12-24"), dict(approved_sha="e"*40),
                               dict(expected_run=1235), dict(collector_id=5679), dict(jobs=[]),
                               dict(jobs=[job, job]), dict(jobs=[dict(job, run_id=1235)]),
                               dict(jobs=[dict(job, conclusion="skipped")]),
                               dict(jobs=[dict(job, steps=[])]), dict(jobs=[dict(job, run_attempt=2)]),
                               dict(jobs=[dict(job, head_sha="e"*40)])):
                    with self.assertRaises(ValueError):
                        p.read_verified_run(*args, **{**params, **change})
                store.assert_not_called()
                p.read_verified_run(*args, **params)
                consume.assert_called_once()
