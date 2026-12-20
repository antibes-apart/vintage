import datetime as dt
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from cook_dynamic_discovery import ORIGIN, archive_evidence, catalog_evidence, shortlist, landing, valid_query

class DynamicDiscovery(unittest.TestCase):
    def make_report(self, rows):
        return {"data_kind":"live-finalized", "provider":"search-console", "property":"sc-domain:cookandcollect.eu",
                "data":{"dimensions":["query","page","country","device"],"final_through":"2026-12-17",
                        "periods":{"28d":{"start":"2026-11-20","end":"2026-12-17","at_limit":False,"rows":rows}}}}
    def row(self, q, page="/fr/guides/exemple.html", country="fra", device="DESKTOP", impressions=10, pos=12):
        return {"keys":[q, ORIGIN+page, country, device],"impressions":impressions,"clicks":1,"position":pos}
    def test_dynamic_ranking_and_evidence(self):
        facts = [{"title":"Cocotte ovale en fonte","record":"archive/fixture/info.json","photo":"/test"},
                 {"title":"Gril hexagonal brun","record":"archive/another/info.json","photo":"/test",
                  "reference_route":ORIGIN+"/fr/archive/another.html"}]
        report = self.make_report([self.row("cocotte ovale"),self.row("cocotte ovale",device="MOBILE",pos=8),
                                   self.row("cocotte ovale",page="/fr/archive/autre.html",impressions=5),
                                   self.row("veau braisé",impressions=999)])
        result = shortlist(report,facts)
        top = result["search_console_candidates"][0]
        self.assertEqual((top["query_normalized"],top["impressions"],top["weighted_position"],top["observed_other_pages"]),
                         ("cocotte ovale",20,10.0,1))
        self.assertEqual(top["archive_evidence"],facts[:1])
        self.assertIsNone(result["archive_candidates_without_match_in_selected_window"][0]["search_demand"])
        self.assertEqual({q["target"] for q in result["dataforseo_proposals_not_sent"]},
                         {ORIGIN+"/fr/guides/exemple.html",ORIGIN+"/fr/archive/another.html"})
        self.assertTrue(all("keywords" not in p for p in result["dataforseo_proposals_not_sent"]))
        self.assertEqual(result["paid_requests"],0)
        self.assertFalse(result["publication_authorized"])
    def test_filters_country_urls_personal_shaped_queries(self):
        report = self.make_report([self.row("cocotte ronde",country="bel"),
                                   self.row("alice@example.invalid"),self.row("vase 0123456789"),
                                   self.row("petite assiette",page="/fr/guides/p.html?x=1"),
                                   self.row("poele rouge",impressions=2)])
        self.assertEqual(shortlist(report,[])["search_console_candidates"],[])
        self.assertIsNone(landing("https://cookandcollect.eu.evil/fr/guides/ok.html"))
        self.assertFalse(valid_query("contact 01 23 45 67 89"))
    def test_fails_wrong_provenance(self):
        r=self.make_report([])
        r["data_kind"]="fixture"
        with self.assertRaises(ValueError):
            shortlist(r,[])
    def test_requires_matching_record_and_photo(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            rec=root/"archive/obj/info.json"
            rec.parent.mkdir(parents=True)
            rec.write_text(json.dumps({"slug":"obj","fr":{"title":"Plat ovale bleu"}}))
            img=root/"img/archive-specimens/obj/view-1.webp"
            img.parent.mkdir(parents=True)
            img.write_bytes(b"fixture")
            sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
            (root/"archive/public-photo-release.json").write_text(json.dumps({"objects":{"obj":{
                "record_sha256":sha(rec),"assets":[{"path":"/img/archive-specimens/obj/view-1.webp","sha256":sha(img)}]}}}))
            self.assertEqual(len(archive_evidence(root)),1)
            img.write_bytes(b"not the pin")
            self.assertEqual(archive_evidence(root),[])


    def test_primary_seeds_rank_change_with_live_inputs_not_fixed(self):
        facts=[{"title":"Cocotte ovale en fonte Cousances","record":"archive/c/info.json","photo":"/test",
                "reference_route":ORIGIN+"/fr/archive/cocotte.html"},
               {"title":"Gril hexagonal brun","record":"archive/g/info.json","photo":"/test",
                "reference_route":ORIGIN+"/fr/archive/gril.html"}]
        shop=[{"title":"Cocotte Cousances ovale","record":"catalog:stock",
               "reference_route":ORIGIN+"/fr/collection/stock.html"}]
        rows=[self.row("Comment dater une cocotte Cousances",page="/fr/shop/cousances.html",impressions=11),
              self.row("prix gril hexagonal",impressions=5),
              self.row("cocotte cousances raymond loewy",impressions=99),
              self.row("dater une cocotte cousances",page="/fr/shop/cousances.html",impressions=6)]
        result=shortlist(self.make_report(rows),facts,shop)
        plan=result["primary_seed_plan"]
        self.assertEqual(len(plan["ranked_seeds"]),2)
        top=plan["ranked_seeds"][0]
        self.assertEqual(top["intent"],"identify_date")
        self.assertEqual(top["intent_disposition"],"review_possible_distinct_intent_no_new_url_approved")
        self.assertIn("dater",top["phrase"])
        self.assertEqual(set(x["kind"] for x in top["evidence"]),{"photo_pinned_archive","available_regular_snapshot"})
        self.assertEqual(len(plan["holds"]),1)
        self.assertIn("not_supported",plan["holds"][0]["reason"])
        self.assertFalse(plan["paid_dispatch_enabled"])
        self.assertFalse(plan["publication_authorized"])
        self.assertEqual(shortlist(self.make_report(rows[1:2]),facts,shop)["primary_seed_plan"]["ranked_seeds"][0]["phrase"],"prix gril hexagonal")
        reverse=shortlist(self.make_report(list(reversed(rows))),facts,shop)
        self.assertEqual(reverse["primary_seed_plan"],plan)

    def test_commerce_snapshot_requires_both_regular_sources_and_cover(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            cover=root/"items/live/cover.jpg"
            cover.parent.mkdir(parents=True)
            cover.write_bytes(b"fixture")
            live={"id":"live","fr":{"title":"Cocotte ovale"},"directSale":True,"sold":False,"cover":"items/live/cover.jpg"}
            stale={**live,"id":"sold","sold":True}
            curated={**live,"id":"curated"}
            (root/"manifest.json").write_text(json.dumps({"items":[live,stale,curated]}))
            (root/"internal-ads-catalogue.json").write_text(json.dumps({"items":[live,{**stale,"sold":False}]}))
            self.assertEqual([x["record"] for x in catalog_evidence(root)],["catalog:live"])
            cover.unlink()
            self.assertEqual(catalog_evidence(root),[])

if __name__=="__main__":
    unittest.main()
