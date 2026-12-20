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
