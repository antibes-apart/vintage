"""Offline-only tests for authorized native research; no provider credentials."""
import hashlib
import json
from dataclasses import replace
from unittest import TestCase
from unittest.mock import patch

from cook_keyword_ideas_offline import RESEARCH_LOCALES, COOK_RESEARCH_COUNTRIES, compile_reviewed_keyword_ideas
from cook_reviewed_seed_handoff import DISCOVERY_DISPOSITION
from cook_repository_evidence import author_checks
import test_cook_reviewed_seed_handoff as handoff_tests
import test_cook_regular_reviewed_research as runtime_tests


class NativeDiscovery(TestCase):
    def setUp(self):
        self.fixture=handoff_tests.OwnerPriorityReview()
        self.fixture.setUp()
        self.addCleanup(self.fixture.doCleanups)

    def entry(self):
        root,old,gsc,fact=self.fixture.priority_fixture()
        gsc["data"]["periods"]["week"]["rows"].append(
            {"keys":["unrelated observed country row",old["canonical"],"deu","MOBILE"],"impressions":1})
        _,digest=self.fixture.pin("search-console.json","d",gsc)
        reviewed={**old,"phrase":"aramis teeservice kaufen","disposition":DISCOVERY_DISPOSITION,
                  "market":"DE","language":"de","gsc_sha256":digest,"evidence_language":"fr",
                  "evidence_phrase":"service à thé aramis vintage",
                  "native_review":"agent_reviewed_native_intent",
                  "distinct_question":"Discover native shopping language for the evidenced tea service.",
                  "semantic_anchors":[{"native":"aramis teeservice","evidence":"aramis thé"}],
                  "market_observation":"observed_in_returned_market_rows"}
        return root,reviewed,gsc,fact

    def test_official_market_pairs_exact_and_luxembourg_coverage_only(self):
        expected={("AT","de"):2040,("BE","fr"):2056,("BE","nl"):2056,("BE","de"):2056,
                  ("CZ","cs"):2203,("FR","fr"):2250,("DE","de"):2276,("HU","hu"):2348,
                  ("IE","en"):2372,("IT","it"):2380,("NL","nl"):2528,("PL","pl"):2616,
                  ("PT","pt"):2620,("RO","ro"):2642,("SK","sk"):2703,("ES","es"):2724,
                  ("CH","de"):2756,("CH","fr"):2756,("CH","it"):2756,("GB","en"):2826}
        self.assertEqual({k:v[1] for k,v in RESEARCH_LOCALES.items()},expected)
        self.assertEqual({a for a,_ in expected},set(COOK_RESEARCH_COUNTRIES)-{"LU"})
        self.assertTrue(all(v[0]==COOK_RESEARCH_COUNTRIES[k[0]] for k,v in RESEARCH_LOCALES.items()))
        for locale,code in expected.items():
            task=compile_reviewed_keyword_ideas(("synthetic discovery phrase",),locales=(locale,))
            body=json.loads(task.request_bodies[0])[0]
            self.assertEqual((body["location_code"],body["language_code"]),(code,locale[1]))
            self.assertFalse(task.provider_dispatch_enabled)
        for locale in (("LU","fr"),("RO","en"),("CA","fr")):
            with self.assertRaises(ValueError):
                compile_reviewed_keyword_ideas(("synthetic discovery phrase",),locales=(locale,))

    def test_new_native_seed_not_in_gsc_and_cross_language_owner(self):
        root,entry,gsc,_=self.entry()
        self.assertTrue(all(r["keys"][0]!=entry["phrase"] for r in gsc["data"]["periods"]["week"]["rows"]))
        exact=self.fixture.prepare_priority(root,[entry])
        self.assertEqual(exact.locales,(("DE","de"),))
        self.assertEqual(exact.owner_languages,("fr",))
        self.assertEqual(exact.discovery_flags,(True,))
        self.assertEqual(exact.private_owner_urls,(entry["canonical"],))
        body=json.loads(exact.offline.request_bodies[0])[0]
        self.assertEqual((body["keywords"],body["language_code"],body["location_code"]),
                         ([entry["phrase"]],"de",2276))
        self.fixture.store.put.assert_not_called()
        ro={**entry,"market":"RO","language":"ro","phrase":"serviciu ceai aramis cumpărare",
            "semantic_anchors":[{"native":"aramis ceai","evidence":"aramis thé"}],
            "market_observation":"not_observed_in_returned_market_rows"}
        result=self.fixture.prepare_priority(root,[ro])
        self.assertEqual(result.locales,(("RO","ro"),))
        self.assertEqual(result.owner_languages,("fr",))
        accented={**entry,"phrase":"aramis teeservice größe kaufen"}
        self.assertIn("größe",json.loads(self.fixture.prepare_priority(root,[accented]).offline.request_bodies[0])[0]["keywords"][0])

    def test_wrong_owner_wrong_translation_wrong_market_claim_and_private_phrase_rejected(self):
        root,entry,gsc,fact=self.entry()
        for drift in (
            {"market":"LU","language":"fr"},
            {"evidence_language":"de"},
            {"canonical":"https://other.invalid/fr/collection/fictive-aramis.html"},
            {"website_commit":"9"*40},
            {"stock_or_archive_record":"catalog:other"},
            {"evidence_phrase":"service à café aramis vintage"},
            {"semantic_anchors":[{"native":"does not occur","evidence":"aramis thé"}]},
            {"semantic_anchors":[{"native":"aramis","evidence":"aramis"}]},
            {"native_review":"unreviewed"},
            {"phrase":entry["phrase"]+" rezept"},
            {"phrase":"person@example.org aramis"},
            {"intent":"compare"},
            {"market_observation":"not_observed_in_returned_market_rows"},
            {"gsc_sha256":"0"*64},
        ):
            with self.subTest(drift=tuple(drift)),self.assertRaises(ValueError):
                self.fixture.prepare_priority(root,[{**entry,**drift}])
        for changed in ({**gsc,"captured_at_utc":"2026-12-20T01:14:00+00:00"},
                        {**gsc,"identity":{**gsc["identity"],"run_id":"999"}}):
            _,digest=self.fixture.pin("search-console.json","d",changed)
            with self.assertRaises(ValueError):
                self.fixture.prepare_priority(root,[{**entry,"gsc_sha256":digest}])
        _,digest=self.fixture.pin("search-console.json","d",gsc)
        for changes in ({"sold":True},{"directSale":False},{"curated":True},{"hidden":True}):
            (root/"manifest.json").write_text(json.dumps({"items":[{**fact,**changes}],"selection":[]}))
            with self.assertRaises(ValueError):
                self.fixture.prepare_priority(root,[{**entry,"gsc_sha256":digest}])

    def test_exact_archive_evidence_and_native_identification(self):
        root,entry,gsc,_=self.entry()
        slug="fictional-oval-cocotte"
        record=root/"archive"/slug/"info.json";record.parent.mkdir(parents=True)
        record.write_text(json.dumps({"slug":slug,"en":{"title":"Fictional oval cocotte"},"fr":{"title":"Cocotte ovale fictive"}}))
        media=root/"img/archive-specimens"/slug/"view-1.webp";media.parent.mkdir(parents=True)
        media.write_bytes(b"synthetic authorized image bytes")
        manifest=root/"archive/public-photo-release.json"
        manifest.write_text(json.dumps({"objects":{slug:{"record_sha256":hashlib.sha256(record.read_bytes()).hexdigest(),
            "assets":[{"path":"/"+str(media.relative_to(root)),"sha256":hashlib.sha256(media.read_bytes()).hexdigest()}]}}}))
        archive={**entry,"phrase":"fictional bräter erkennen","intent":"identify_date",
                 "canonical":"https://cookandcollect.eu/en/archive/"+slug+".html",
                 "stock_or_archive_record":str(record.relative_to(root)),
                 "evidence_language":"en","evidence_phrase":"identify fictional oval cocotte",
                 "semantic_anchors":[{"native":"fictional bräter","evidence":"fictional cocotte"}]}
        chosen=self.fixture.prepare_priority(root,[archive])
        self.assertEqual(chosen.owner_languages,("en",))
        self.assertTrue(chosen.discovery_flags[0])
        buying_hypothesis={**archive,"phrase":"fictional bräter kaufen","intent":"buy",
                           "evidence_phrase":"buy fictional oval cocotte"}
        research=self.fixture.prepare_priority(root,[buying_hypothesis])
        self.assertTrue(research.discovery_flags[0])  # archive evidence is never stock
        media.write_bytes(b"wrong")
        with self.assertRaises(ValueError):
            self.fixture.prepare_priority(root,[archive])

    def test_repository_evidence_language_binding_and_private_research_only_report(self):
        # The exact author check needs the actual FR owner language, not the DE
        # research query language. A default call still rejects mismatched scope.
        url="https://cookandcollect.eu/fr/archive/fixture.html"
        rel="fr/archive/fixture.html"
        index={"rows":{rel:{"canonical":url,"markup_indexable":True,"body_sha256":"a"*64,
                            "tracked_inputs":["archive/fixture/info.json"]}}}
        with self.assertRaises(ValueError):
            author_checks(index,(url,),locales=(("DE","de"),))
        checked=author_checks(index,(url,),locales=(("DE","de"),),owner_languages=("fr",))
        self.assertEqual(checked[0]["url"],url)
        self.assertFalse(checked[0]["publication_authorized"])
        flow=runtime_tests.Flow();flow.setUp()
        fixture=flow.selection
        native_plan=compile_reviewed_keyword_ideas(("synthetic de discovery",),locales=(("DE","de"),))
        flow.selection=replace(fixture,private_owner_urls=(url,),locales=(("DE","de"),),offline=native_plan,
                               owner_languages=("fr",),discovery_flags=(True,))
        self.assertEqual(flow.call()["actual_cost_micro_usd"],14400)
        report=next(v for k,v in flow.store.items.items() if k.endswith("/reviewed-keyword-ideas.json"))
        row=report["research"][0]
        self.assertIsNone(row["canonical"])
        self.assertEqual(row["evidence_owner"],url)
        self.assertTrue(row["research_only"])
        self.assertFalse(report["publication_authorized"])
