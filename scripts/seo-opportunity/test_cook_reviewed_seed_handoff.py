import hashlib
import json
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch, MagicMock

from cook_private_report import REPO, directory
from cook_keyword_ideas_offline import ENDPOINT, compile_reviewed_keyword_ideas
from cook_reviewed_seed_handoff import prepare_review, read_review, source_event, WORKFLOW, main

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

class OwnerPriorityReview(TestCase):
    setUp=ReviewBoundary.setUp
    pin=ReviewBoundary.pin

    def priority_fixture(self):
        temporary=TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root=Path(temporary.name)
        pic=root/"items/fictive-aramis/photo.jpg"
        pic.parent.mkdir(parents=True)
        pic.write_bytes(b"fixture cover")
        fact={"id":"fictive-aramis","sold":False,"directSale":True,
              "fr":{"title":"Service à thé Aramis vintage"},"cover":"items/fictive-aramis/photo.jpg"}
        for n in ("manifest.json","internal-ads-catalogue.json"):
            (root/n).write_text(json.dumps({"items":[fact],"selection":[]}))
        self.today=date(2026,12,21)
        self.source["date_paris"]="2026-12-21"
        self.root=directory(self.source)
        discovery=self.pin("discovery.json","b",{"identity":self.source,"selection":{
            "paid_requests":0,"primary_seed_plan":self.plan}})
        self.proposal=self.pin("proposal-receipt.json","c",{
            "schema":"cook-private-proposal-receipt/1","identity":self.source,"paid_requests":0,
            "gsc_commit":"d"*40,"discovery_commit":discovery[0],"discovery_sha256":discovery[1]})
        self.review.update({"source_identity":self.source,"proposal_commit":self.proposal[0],
                            "proposal_sha256":self.proposal[1]})
        phrase="service à thé aramis vintage"
        url="https://cookandcollect.eu/fr/collection/fictive-aramis.html"
        week={"start":"2026-12-13","end":"2026-12-19","at_limit":False,
              "rows":[{"keys":[phrase,url,"fra","MOBILE"],"impressions":3}]}
        report={"identity":self.source,"captured_at_utc":"2026-12-21T01:14:00+00:00",
                "provider":"search-console","data_kind":"live-finalized","property":"sc-domain:cookandcollect.eu",
                "data":{"dimensions":["query","page","country","device"],"final_through":"2026-12-19","periods":{"week":week,
                "current":{"start":"2026-11-22","end":"2026-12-19","at_limit":True,"rows":[]}}}}
        _,digest=self.pin("search-console.json","d",report)
        entry={"phrase":phrase,"review_reason":"Owner prioritizes the evidenced commercial group.",
               "disposition":"owner_priority_existing_target","canonical":url,"website_commit":"f"*40,
               "intent":"buy","stock_or_archive_record":"catalog:fictive-aramis","gsc_period":"week","gsc_sha256":digest,
               "market":"FR","language":"fr"}
        return root,entry,report,fact

    def prepare_priority(self,root,chosen,website_commit="f"*40):
        review={**self.review,"approved_seeds":chosen}
        pin=self.pin("reviews/"+self.cycle+".json","e",review)
        return prepare_review(self.store,self.source,self.cycle,self.proposal,pin,self.today,
                              evidence_root=root,website_commit=website_commit)

    def test_default_localized_review_reads_exact_sealed_candidate_without_an_owner_override(self):
        root,fr,gsc,_=self.priority_fixture()
        row=gsc["data"]["periods"]["week"]["rows"][0]
        row["keys"][2]="bel"
        _,digest=self.pin("search-console.json","d",gsc)
        be={**fr,"market":"BE","gsc_sha256":digest,"disposition":"localized_existing_target"}
        def reseal(supplement):
            discovery=self.pin("discovery.json","b",{"identity":self.source,"selection":{
                "paid_requests":0,"primary_seed_plan":self.plan,"localized_automatic_observations":supplement}})
            self.proposal=self.pin("proposal-receipt.json","c",{
                "schema":"cook-private-proposal-receipt/1","identity":self.source,"paid_requests":0,
                "gsc_commit":"d"*40,"discovery_commit":discovery[0],"discovery_sha256":discovery[1]})
            self.review["proposal_sha256"]=self.proposal[1]
        item={**be,"record":be["stock_or_archive_record"]}
        group={"market":"BE","language":"fr","ranked_seeds":[item]}
        record={"schema":"cook-private-localized-observation/1","paid_dispatch_enabled":False,
                "publication_authorized":False,"markets":[group]}
        reseal(record)
        selected=self.prepare_priority(root,[*self.review["approved_seeds"],be])
        self.assertEqual(selected.locales,(("FR","fr"),("BE","fr")))
        self.assertEqual(selected.private_owner_urls[1],be["canonical"])
        for drift in ({**record,"markets":[]},{**record,"markets":[group,group]},{**record,"paid_dispatch_enabled":True}):
            reseal(drift)
            with self.assertRaises(ValueError):
                self.prepare_priority(root,[be])

    def test_owner_priority_can_lead_ranked_entries_using_fresh_week_instead_of_capped_month(self):
        root,entry,_,_=self.priority_fixture()
        original=json.dumps(self.plan,sort_keys=True)
        approved=self.prepare_priority(root,[entry,*self.review["approved_seeds"]])
        self.assertEqual(approved.private_owner_urls[0],entry["canonical"])
        self.assertEqual(json.loads(approved.offline.request_bodies[0])[0]["keywords"],[entry["phrase"]])
        self.assertEqual(len(approved.offline.request_bodies),2)
        self.assertFalse(approved.offline.provider_dispatch_enabled)
        self.assertEqual(json.dumps(self.plan,sort_keys=True),original)
        self.store.put.assert_not_called()

    def test_priority_rejects_bad_order_duplicate_wrong_domain_wrong_stock_and_recipes(self):
        root,entry,report,fact=self.priority_fixture()
        for candidates in ([*self.review["approved_seeds"],entry],[entry,entry],
                           [{**entry,"canonical":"https://other.invalid/fr/collection/fictive-aramis.html"}],
                           [{**entry,"stock_or_archive_record":"catalog:not-this-item"}],
                           [{**entry,"intent":"compare"}],
                           [{**entry,"market":"NL","language":"nl"}],
                           [{**entry,"market":"BE","language":"fr"}],
                           [{**entry,"gsc_period":"current"}],
                           [{**entry,"website_commit":"9"*40}],
                           [{**entry,"gsc_sha256":"0"*64}]):
            with self.assertRaises((ValueError,KeyError)):
                self.prepare_priority(root,candidates)
        recipe=entry["phrase"]+" recette"
        report["data"]["periods"]["week"]["rows"][0]["keys"][0]=recipe
        _,digest=self.pin("search-console.json","d",report)
        with self.assertRaises(ValueError):
            self.prepare_priority(root,[{**entry,"phrase":recipe,"gsc_sha256":digest}])
        for sold,direct in ((True,True),(False,False)):
            (root/"manifest.json").write_text(json.dumps({"items":[{**fact,"sold":sold,"directSale":direct}],"selection":[]}))
            with self.assertRaises(ValueError):
                self.prepare_priority(root,[entry])

    def test_fresh_sealed_positive_same_country_page_observation_required(self):
        root,entry,report,_=self.priority_fixture()
        row=report["data"]["periods"]["week"]["rows"][0]
        mutations=[
            ("different source",{**report,"identity":{**self.source,"run_id":"999"}}),
            ("stale capture",{**report,"captured_at_utc":"2026-12-20T01:14:00+00:00"}),
            ("unfinalized export",{**report,"data_kind":"live"}),
        ]
        for label,check in mutations:
            _,digest=self.pin("search-console.json","d",check)
            with self.subTest(label=label),self.assertRaises(ValueError):
                self.prepare_priority(root,[{**entry,"gsc_sha256":digest}])
        for bad_keys in ([entry["phrase"],entry["canonical"],"bel","MOBILE"],
                         [entry["phrase"],entry["canonical"]+"-wrong","fra","MOBILE"],
                         [entry["phrase"]+" extra",entry["canonical"],"fra","MOBILE"]):
            row["keys"]=bad_keys
            _,digest=self.pin("search-console.json","d",report)
            with self.assertRaises(ValueError):
                self.prepare_priority(root,[{**entry,"gsc_sha256":digest}])
        row["keys"]=[entry["phrase"],entry["canonical"],"fra","MOBILE"]
        row["impressions"]=0
        _,digest=self.pin("search-console.json","d",report)
        with self.assertRaises(ValueError):
            self.prepare_priority(root,[{**entry,"gsc_sha256":digest}])

    def test_same_observed_spelling_in_two_markets_requires_distinct_evidence(self):
        root,fr,report,fact=self.priority_fixture()
        report["data"]["periods"]["week"]["rows"].append(
            {"keys":[fr["phrase"],fr["canonical"],"bel","DESKTOP"],"impressions":1})
        _,digest=self.pin("search-console.json","d",report)
        fr={**fr,"gsc_sha256":digest}
        be={**fr,"market":"BE"}
        exact=self.prepare_priority(root,[fr,be,*self.review["approved_seeds"]])
        bodies=[json.loads(b)[0] for b in exact.offline.request_bodies]
        self.assertEqual([(b["location_code"],b["language_code"]) for b in bodies],[(2250,"fr"),(2056,"fr"),(2250,"fr")])
        self.assertFalse(exact.offline.provider_dispatch_enabled)
        with self.assertRaises(ValueError):
            self.prepare_priority(root,[fr,be,{**be,"market":"CH"}])
        plain=self.prepare_priority(root,self.review["approved_seeds"])
        self.assertEqual(plain.offline,compile_reviewed_keyword_ideas(("synthetic private phrase",)))

    def test_english_market_requires_observed_english_canonical_and_product_title(self):
        root,fr,report,fact=self.priority_fixture()
        product={**fact,"title":"Vintage Aramis tea service set"}
        for n in ("manifest.json","internal-ads-catalogue.json"):
            (root/n).write_text(json.dumps({"items":[product],"selection":[]}))
        phrase="vintage aramis tea service"
        url="https://cookandcollect.eu/en/collection/fictive-aramis.html"
        report["data"]["periods"]["week"]["rows"].append({"keys":[phrase,url,"gbr","MOBILE"],"impressions":1})
        _,digest=self.pin("search-console.json","d",report)
        en={**fr,"phrase":phrase,"market":"GB","language":"en","canonical":url,"gsc_sha256":digest}
        exact=self.prepare_priority(root,[en])
        self.assertEqual(exact.private_owner_urls,(url,))
        body=json.loads(exact.offline.request_bodies[0])[0]
        self.assertEqual((body["location_code"],body["language_code"]),(2826,"en"))
        with self.assertRaises(ValueError):
            self.prepare_priority(root,[{**en,"canonical":fr["canonical"]}])
        (root/"manifest.json").write_text(json.dumps({"items":[{**product,"language":"fr"}],"selection":[]}))
        with self.assertRaises(ValueError):
            self.prepare_priority(root,[en])

    def test_owner_scope_rejects_non_europe_even_with_exact_observed_english_product(self):
        root,fr,report,fact=self.priority_fixture()
        product={**fact,"title":"Vintage Aramis tea service set"}
        for n in ("manifest.json","internal-ads-catalogue.json"):
            (root/n).write_text(json.dumps({"items":[product],"selection":[]}))
        phrase="vintage aramis tea service"
        url="https://cookandcollect.eu/en/collection/fictive-aramis.html"
        for market,country in (("CA","can"),("US","usa"),("RO","rou"),("NL","nld")):
            report["data"]["periods"]["week"]["rows"].append({"keys":[phrase,url,country,"MOBILE"],"impressions":1})
            _,digest=self.pin("search-console.json","d",report)
            invalid={**fr,"phrase":phrase,"market":market,"language":"en","canonical":url,"gsc_sha256":digest}
            with self.subTest(market=market),self.assertRaises(ValueError):
                self.prepare_priority(root,[invalid])
            with self.assertRaises(ValueError):
                compile_reviewed_keyword_ideas((phrase,),locales=((market,"en"),))
