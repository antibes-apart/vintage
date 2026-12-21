"""Receipt fixtures; no connection to CDN, GitHub, or DataForSEO."""
from datetime import datetime, timedelta, timezone
from email.message import Message
from hashlib import sha256
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch, MagicMock

from test_cook_budget_guard import MockStorage
from cook_dot_origin_evidence import current_deployment, dot_direct_observation, editorial_evidence

URL="https://cookandcollect.eu/fr/guides/test.html"
NOW=datetime(2026,12,21,1,17,tzinfo=timezone.utc)

class EditorialBoundary(TestCase):
    def setUp(self):
        self.store=MockStorage()
        self.source={"run_id":"100","workflow_commit":"a"*40,"attempt":1}
        self.inputs=SimpleNamespace(cycle="cook-monday-2026-12-21",review_commit="b"*40,review_sha256="b"*64,
                                   private_owner_urls=(URL,None))
        self.control={"site_evidence_commit":"c"*40,"website_commit":"d"*40,"deployment_run":"123"}
        self.origin={"purpose":"existing_target","url":URL,"final_url":URL,"canonical":URL,"http_status":200,
            "content_type":"text/html","indexable":True,"origin_sha256":"e"*64,"deployment_sha256":"e"*64,
            "direct_https":True,"unredirected":True}
        self.new={"purpose":"new_intent_research_only","url":None,"publication_authorized":False}
        self.receipt={"schema":"cook-dot-origin-attestation/1","verifier":"dot_private_editorial_review",
            "purpose":"keyword_research_only","source_identity":self.source,"cycle":self.inputs.cycle,
            "review_commit":self.inputs.review_commit,"review_sha256":self.inputs.review_sha256,
            "website_commit":self.control["website_commit"],"deployment_run":self.control["deployment_run"],
            "verified_at_utc":NOW.isoformat(),"checks":[self.origin,self.new],"publication_authorized":False}
        self.deployment=MagicMock()

    def pin(self):
        self.control["site_evidence_sha256"]=self.store.seed("budget/site-evidence/"+self.inputs.cycle+".json",
            self.control["site_evidence_commit"],self.receipt)["sha256"]

    def verify(self):
        self.pin()
        return editorial_evidence(self.store,self.control,self.inputs,self.source,NOW,
                                  "fixture-actions-read",deployment=self.deployment)

    def test_existing_target_and_research_only_route_in_one_exact_receipt(self):
        targets,expires=self.verify()
        self.assertEqual(targets,{URL,None})
        self.assertEqual(expires,NOW+timedelta(minutes=15))
        self.deployment.assert_called_once_with("fixture-actions-read","d"*40,"123")

    def test_all_new_intent_never_probes_or_claims_a_deployment(self):
        self.inputs.private_owner_urls=(None,)
        self.receipt["checks"]=[self.new]
        self.assertEqual(self.verify()[0],{None})
        self.deployment.assert_not_called()

    def test_url_stale_receipt_wrong_review_and_digest_are_rejected(self):
        for changes in ({"final_url":"https://cookandcollect.eu/fr/guides/other.html"},
                        {"indexable":False},{"http_status":403},{"origin_sha256":"f"*64},{"direct_https":False}):
            self.receipt["checks"]=[{**self.origin,**changes},self.new]
            with self.assertRaises(ValueError):
                self.verify()
        self.receipt["checks"]=[self.origin,self.new]
        original=self.receipt.copy()
        for changes in ({"review_sha256":"0"*64},{"website_commit":"0"*40},
                        {"verified_at_utc":(NOW-timedelta(minutes=16)).isoformat()},{"publication_authorized":True}):
            self.receipt={**original,**changes}
            with self.assertRaises(ValueError):
                self.verify()
        self.receipt=original
        self.pin()
        with self.assertRaisesRegex(ValueError,"digest"):
            editorial_evidence(self.store,{**self.control,"site_evidence_sha256":"0"*64},self.inputs,self.source,NOW,
                               "fixture-actions-read",deployment=self.deployment)
        self.deployment.assert_not_called()

    def test_latest_successful_github_pages_run_is_required(self):
        run={"id":123,"head_sha":"d"*40,"run_attempt":1,"event":"push","head_branch":"main",
             "path":".github/workflows/deploy.yml","repository":{"full_name":"antibes-apart/vintage"},
             "status":"completed","conclusion":"success"}
        jobs={"total_count":3,"jobs":[{"name":k,"conclusion":"success"} for k in ("tests / test","build","deploy")]}
        head={"ref":"refs/heads/main","object":{"type":"commit","sha":run["head_sha"]}}
        for attempt in (1,2):
            api=MagicMock(side_effect=[head,{"workflow_runs":[{**run,"run_attempt":attempt}]},jobs])
            self.assertEqual(current_deployment("fixture",run["head_sha"],"123",api=api),attempt)
            api.assert_called_with("fixture",f"/actions/runs/123/attempts/{attempt}/jobs?per_page=30")
        for changed in ({"id":124},{"status":"in_progress"},{"conclusion":"failure"},{"head_sha":"c"*40},
                        {"run_attempt":True},{"run_attempt":0}):
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                api=MagicMock(side_effect=[head,{"workflow_runs":[{**run,**changed}]}])
                current_deployment("fixture",run["head_sha"],"123",api=api)
        api=MagicMock(return_value={**head,"object":{"type":"commit","sha":"c"*40}})
        with self.assertRaisesRegex(ValueError,"revision changed"):
            current_deployment("fixture",run["head_sha"],"123",api=api)
        failed={**jobs,"jobs":[*jobs["jobs"][:2],{"name":"deploy","conclusion":"failure"}]}
        api=MagicMock(side_effect=[head,{"workflow_runs":[{**run,"run_attempt":2}]},failed])
        with self.assertRaisesRegex(ValueError,"not verified"):
            current_deployment("fixture",run["head_sha"],"123",api=api)

    def test_direct_authoring_helper_never_admits_noindex_or_bytes_changed(self):
        raw=b'<html><head><link rel="canonical" href="'+URL.encode()+b'"></head></html>'
        with patch("cook_dot_origin_evidence.urllib.request.build_opener") as client:
            response=client.return_value.open.return_value.__enter__.return_value
            response.headers=Message()
            response.headers["Content-Type"]="text/html"
            response.status=200
            response.geturl.return_value=URL
            response.read.return_value=raw
            self.assertEqual(dot_direct_observation(URL,sha256(raw).hexdigest())["origin_sha256"],sha256(raw).hexdigest())
            issued=client.return_value.open.call_args.args[0]
            self.assertEqual((issued.get_method(),issued.full_url),("GET",URL))
            with self.assertRaisesRegex(ValueError,"deployment body"):
                dot_direct_observation(URL,"a"*64)
            response.headers["X-Robots-Tag"]="noindex"
            with self.assertRaisesRegex(ValueError,"independently verify"):
                dot_direct_observation(URL,sha256(raw).hexdigest())
