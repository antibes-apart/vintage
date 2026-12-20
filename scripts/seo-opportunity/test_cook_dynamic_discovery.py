import datetime as dt
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from cook_dynamic_discovery import ORIGIN, archive_evidence, shortlist, landing, valid_query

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

if __name__=="__main__":
    unittest.main()
