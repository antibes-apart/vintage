import hashlib
import json
from datetime import date
from unittest import TestCase
from unittest.mock import patch, MagicMock

from cook_private_report import REPO, directory
from cook_keyword_ideas_offline import ENDPOINT, compile_reviewed_keyword_ideas
from cook_reviewed_seed_handoff import read_review, source_event, WORKFLOW, main

class ReviewBoundary(TestCase):
    def setUp(self):
        self.today=date(2026,12,20)
        self.source={"schema_version":1,"project":"cook-and-collect","date_paris":"2026-12-20",
            "source_repo":REPO,"run_id":"100","attempt":1,"workflow_commit":"a"*40}
        self.cycle="cook-monday-2026-12-21"
        self.root=directory(self.source)
        self.index={}
        self.store=MagicMock()
        self.store.read.side_effect=lambda path,commit:self.index[(path,commit)]
        self.plan={"schema":"cook-private-seed-plan/1","endpoint":"keyword_ideas/live",
            "mode":"review_only_no_spend","market":"FR","language":"fr","location_code":2250,
            "paid_dispatch_enabled":False,"ranked_seeds":[
                {"phrase":"synthetic private phrase","market":"FR","language":"fr","observed_landing_page":"https://cookandcollect.eu/fr/guides/example.html","evidence":[{"record":"fixture"}]}]}
        discovery=self.pin("discovery.json","b",{"identity":self.source,"selection":{
            "paid_requests":0,"primary_seed_plan":self.plan}})
        self.proposal=self.pin("proposal-receipt.json","c",{
            "schema":"cook-private-proposal-receipt/1","identity":self.source,"paid_requests":0,
            "gsc_commit":"d"*40,"discovery_commit":discovery[0],"discovery_sha256":discovery[1]})
        self.review={"schema":"cook-private-reviewed-seeds/1","purpose":"dot_review_no_spend",
            "source_identity":self.source,"cycle":self.cycle,
            "proposal_commit":self.proposal[0],"proposal_sha256":self.proposal[1],
            "market":"FR","language":"fr","paid_dispatch_authorized":False,
            "approved_seeds":[{"phrase":"synthetic private phrase","review_reason":"fixture exact identity and future demand check"}]}

    def pin(self,name,short,obj):
        body=json.dumps(obj,sort_keys=True).encode()
        commit=short*40
        self.index[(self.root+"/"+name,commit)]=body
        return commit,hashlib.sha256(body).hexdigest()

    def read(self,review=None):
        pin=self.pin("reviews/"+self.cycle+".json","e",self.review if review is None else review)
        return read_review(self.store,self.source,self.cycle,self.proposal,pin,self.today)

    def test_exact_source_and_private_review(self):
        self.assertEqual(self.read(),1)
        self.assertEqual(self.store.read.call_count,3)
        self.store.put.assert_not_called()

    def test_fails_tampered_receipt_wrong_run_duplicate_or_unranked(self):
        for changes in ({"cycle":"cook-monday-2026-12-28"},
                        {"source_identity":{**self.source,"run_id":"101"}},
                        {"paid_dispatch_authorized":True},
                        {"proposal_sha256":"0"*64},
                        {"approved_seeds":self.review["approved_seeds"]*2},
                        {"approved_seeds":[{"phrase":"invented private term","review_reason":"not proposed source term"}]}):
            with self.subTest(changed=tuple(changes)),self.assertRaises(ValueError):
                self.read({**self.review,**changes})
        self.proposal=(self.proposal[0],"0"*64)
        with self.assertRaises(ValueError):
            self.read()

    def run_metadata(self):
        run={"id":100,"run_attempt":1,"event":"workflow_dispatch","head_branch":"main",
             "head_sha":"a"*40,"path":WORKFLOW+"@main","repository":{"full_name":REPO},
             "actor":{"login":"antibes-apart"},"status":"completed","conclusion":"success"}
        jobs=[{"name":k,"conclusion":"success" if k!="research" else "skipped"}
                for k in ("test","gsc","select","research")]
        return run,jobs

    def test_only_exact_completed_proposals_run_accepted(self):
        run,jobs=self.run_metadata()
        source_event(run,jobs,self.source)
        for changes in ({"run_attempt":2},{"event":"pull_request"},{"path":".github/workflows/other.yml"},
                        {"head_sha":"b"*40},{"conclusion":"failure"}):
            with self.assertRaises(ValueError):
                source_event({**run,**changes},jobs,self.source)
        with self.assertRaises(ValueError):
            source_event(run,[*jobs[:3],{"name":"research","conclusion":"success"}],self.source)

    def test_manual_entry_displays_count_only_and_uses_read_only_storage(self):
        run,jobs=self.run_metadata()
        review=self.pin("reviews/"+self.cycle+".json","e",self.review)
        env={"GITHUB_REPOSITORY":REPO,"GITHUB_REF":"refs/heads/main","GITHUB_ACTOR":"antibes-apart",
             "GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_RUN_ATTEMPT":"1","GITHUB_RUN_ID":"200",
             "GITHUB_SHA":"f"*40,"SOURCE_RUN":"100","SOURCE_SHA":"a"*40,"SOURCE_DAY":"2026-12-20",
             "REVIEW_ACK":"COOK_REVIEW_ONLY","GITHUB_TOKEN":"fixture-readonly-github",
             "SEO_OPS_STORAGE_TOKEN":"fixture-private-store","TARGET_CYCLE":self.cycle,
             "PROPOSAL_COMMIT":self.proposal[0],"PROPOSAL_SHA256":self.proposal[1],
             "REVIEW_COMMIT":review[0],"REVIEW_SHA256":review[1]}
        with patch("cook_reviewed_seed_handoff.datetime") as clock, \
             patch("cook_reviewed_seed_handoff.Storage",return_value=self.store) as storage, \
             patch("cook_reviewed_seed_handoff.github_json", side_effect=[run,{"total_count":4,"jobs":jobs}]), \
             patch("builtins.print") as msg:
            clock.now.return_value.date.return_value=self.today
            main(env)
        storage.assert_called_once_with("fixture-private-store")
        self.store.put.assert_not_called()
        self.assertIn("paid_requests=0",str(msg.call_args))
        self.assertNotIn("synthetic private phrase",str(msg.call_args))

    def test_exact_review_constructs_only_approved_phrase_without_transport(self):
        with patch("cook_reviewed_seed_handoff.compile_reviewed_keyword_ideas",
                   wraps=compile_reviewed_keyword_ideas) as compiled:
            self.assertEqual(self.read(),1)
        compiled.assert_called_once_with(("synthetic private phrase",))
        self.store.put.assert_not_called()

    def test_offline_exact_french_payload_caps_and_redaction(self):
        a,b="poêle émaillée", "cocotte cousances"
        compiled=compile_reviewed_keyword_ideas((a,b))
        self.assertFalse(compiled.provider_dispatch_enabled)
        self.assertEqual(compiled.estimated_max_micro_usd,28_800)
        self.assertEqual(ENDPOINT,"https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live")
        self.assertEqual(len(compiled.request_bodies),2)
        for expected,body in zip((a,b),compiled.request_bodies):
            self.assertEqual(json.loads(body),[{"keywords":[expected],"location_code":2250,
                        "language_code":"fr","limit":20,"closely_variants":True,
                        "include_serp_info":False,"include_clickstream_data":False}])
            self.assertNotIn(expected,repr(compiled))
        four=compile_reviewed_keyword_ideas((a,b,"plat vintage","terrine ovale"))
        self.assertEqual(four.estimated_max_micro_usd,57_600)

    def test_request_compiler_rejects_duplicate_and_unapproved_shapes_without_echo(self):
        attempts=((),("poêle émaillée","POELE EMAILLEE"),("cocotte 01 12 23 34 45",),("plat https://example.invalid",),
                  ("cocotte\u202e cousances",),("cocotte cousances  d'occasion",),
                  ("a b","c d","e f","g h","i j"))
        for values in attempts:
            with self.assertRaises(ValueError) as raised:
                compile_reviewed_keyword_ideas(values)
            for value in values:
                self.assertNotIn(value,str(raised.exception))

    def test_thursday_reviews_are_tied_to_thursday_not_relabelled_monday(self):
        self.cycle="cook-thursday-2026-12-24"
        self.review["cycle"]=self.cycle
        self.assertEqual(self.read(),1)
        self.cycle="cook-monday-2026-12-24"
        self.review["cycle"]=self.cycle
        with self.assertRaisesRegex(ValueError,"weekday mismatch"):
            self.read()

    def test_explicit_new_intent_never_gets_a_production_candidate_url(self):
        from cook_reviewed_seed_handoff import prepare_review
        self.plan["ranked_seeds"][0]["intent_disposition"]="review_possible_distinct_intent_no_new_url_approved"
        discovery=self.pin("discovery.json","b",{"identity":self.source,"selection":{
            "paid_requests":0,"primary_seed_plan":self.plan}})
        self.proposal=self.pin("proposal-receipt.json","c",{
            "schema":"cook-private-proposal-receipt/1","identity":self.source,"paid_requests":0,
            "gsc_commit":"d"*40,"discovery_commit":discovery[0],"discovery_sha256":discovery[1]})
        self.review["proposal_sha256"]=self.proposal[1]
        self.review["approved_seeds"][0].update(disposition="new_intent_research_only",
            distinct_question="Fixture: identify this particular intended label",new_intent_evidence=["fixture"],
            overlap_review="distinct_question_no_existing_owner_not_an_access_fallback")
        pin=self.pin("reviews/"+self.cycle+".json","e",self.review)
        checked=prepare_review(self.store,self.source,self.cycle,self.proposal,pin,self.today)
        self.assertEqual(checked.private_owner_urls,(None,))
        self.review["approved_seeds"][0]["overlap_review"]="page_returned_403"
        denied=self.pin("reviews/"+self.cycle+".json","e",self.review)
        with self.assertRaisesRegex(ValueError,"distinct-owner"):
            prepare_review(self.store,self.source,self.cycle,self.proposal,denied,self.today)
