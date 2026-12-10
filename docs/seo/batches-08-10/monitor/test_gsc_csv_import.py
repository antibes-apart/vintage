from copy import deepcopy
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

import gsc_csv_import as g

PROP = "sc-domain:cookandcollect.eu"
URL = "https://cookandcollect.eu/en/guides/test.html"
PENDING = "https://cookandcollect.eu/en/guides/test-pending.html"
MISSING = "https://cookandcollect.eu/fr/guides/test-missing.html"
PARTIAL = "https://cookandcollect.eu/fr/guides/test-partial.html"
AFTER = "https://cookandcollect.eu/fr/guides/test-after.html"
UNKNOWN = "https://cookandcollect.eu/fr/guides/test-unknown.html"
DATES = ("2026-09-30", "2026-10-01")
PRIMARY_TABLES = {
    "Chart.csv": "Date,Clicks,Impressions,CTR,Position\n2026-09-30,0,20,0%,9.1\n2026-10-01,3,111,2.7%,4.5\n",
    "Pages.csv": f"Top pages,Clicks,Impressions,CTR,Position\n{URL},0,16,0%,9.1\n{PARTIAL},3,100,3%,4.0\n{PENDING},3,100,3%,3.5\n",
    "Queries.csv": "Top queries,Clicks,Impressions,CTR,Position\nprivate example,2,10,20%,4\n",
    "Countries.csv": "Country,Clicks,Impressions,CTR,Position\nFrance,3,80,3.75%,4\n",
    "Filters.csv": "Filter,Value\nSearch type,Web (text-based)\nDate,Custom\n",
}
MANIFEST = {"schema_version": 1, "property": PROP, "cohort_id": "test", "pages":
            [{"url": u, "status": status, "locale": u.split("/")[3], "family": "test", "released_on": r}
             for u, status, r in (
              (URL, "live_indexable", "2026-09-01"), (PENDING, "preview", None),
              (MISSING, "live_indexable", "2026-09-01"), (PARTIAL, "live_indexable", "2026-10-01"),
              (AFTER, "live_indexable", "2026-10-02"), (UNKNOWN, "live_indexable", None))]}

class ImportTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "fixture.zip"

    def tearDown(self):
        self.temp.cleanup()

    def make(self, tables=None):
        with ZipFile(self.path, "w") as z:
            for name, value in (tables or PRIMARY_TABLES).items():
                z.writestr(name, value)

    def imp(self, **kwargs):
        return g.import_zip(self.path, PROP, "private-fixture-receipt", DATES, synthetic=True, **kwargs)

    def test_tables_stay_separate(self):
        self.make()
        report = self.imp()
        self.assertEqual(report["source"], "synthetic-gsc-export-fixture")
        self.assertEqual(report["tables"]["pages"]["rows"][0]["clicks"], 0)
        self.assertEqual(report["tables"]["countries"]["rows"][0]["clicks"], 3)
        self.assertIsNone(report["tables"]["queries"]["rows"])
        self.assertEqual(report["tables"]["queries"]["rows_in_export"], 1)
        self.assertEqual(self.imp(keep_queries=True)["tables"]["queries"]["rows"][0]["key"], "private example")

    def test_eligibility_and_no_inference(self):
        self.make()
        obs = g.observations(MANIFEST, self.imp())
        by_url = {o["url"]: o for o in obs["page_observations"]}
        self.assertEqual(by_url[URL]["metrics"]["impressions"], 16)
        self.assertEqual(by_url[URL]["metrics"]["clicks"], 0)
        for u, status in (
            (MISSING, "not_in_export"), (PARTIAL, "partial_window"), (AFTER, "unreleased"),
            (UNKNOWN, "release_unknown"), (PENDING, "excluded_not_live")
        ):
            self.assertEqual(by_url[u]["status"], status)
            self.assertIsNone(by_url[u]["metrics"])
        self.assertEqual(by_url[URL]["index_status"], "not_checked")

    def test_reviewed_inspection_is_explicit(self):
        self.make()
        ins = {"schema_version": 1, "property": PROP, "source": "google-url-inspection",
               "pages": {URL: {"inspected_at": "2026-10-02T00:00:00-07:00", "verdict": "PASS",
                               "coverage_state": "Synthetic example only", "google_canonical": URL}}}
        obs = {x["url"]:x for x in g.observations(MANIFEST, self.imp(), ins)["page_observations"]}
        self.assertEqual(obs[URL]["index_status"], "inspection_observed")
        self.assertIsNone(obs[URL]["index_observation"].get("presently_indexed"))

    def test_rejects_mismatched_metadata(self):
        self.make()
        self.assertRaises(g.BadInput, g.import_zip, self.path, PROP, "ok", (DATES[0], "2026-10-02"))
        report = self.imp()
        report["property"] = "https://cookandcollect.eu/"
        self.assertRaises(g.BadInput, g.observations, MANIFEST, report)

    def test_rejects_unsafe_zip_and_duplicate_dimensions(self):
        self.make(PRIMARY_TABLES | {"../Queries.csv": PRIMARY_TABLES["Queries.csv"]})
        self.assertRaises(g.BadInput, self.imp)
        self.make(PRIMARY_TABLES | {"Queries.csv": PRIMARY_TABLES["Queries.csv"] + "private example,2,10,20%,4\n"})
        self.assertRaises(g.BadInput, self.imp)

    def test_filters_never_silently_removed(self):
        self.make(PRIMARY_TABLES | {"Filters.csv": PRIMARY_TABLES["Filters.csv"] + "Country,France\n"})
        self.assertRaises(g.BadInput, self.imp)

    def test_unknown_zero_and_ambiguous_absence(self):
        values = g.metrics(["0","0","0%","0"], ",")
        self.assertEqual(values, {"clicks":0, "impressions":0, "ctr":None, "position":None})
        self.assertRaises(g.BadInput, g.metrics, ["1","0","0%","0"], ",")
        self.assertEqual(g.metrics(["0","28","~","-"], ",")["ctr"], None)
        self.assertEqual(g.metrics(["0","28","0%","-"], ",")["position"], None)

    def test_locale_and_utf8_bom(self):
        csv = "Pays;Clics;Impressions;CTR;Position\nFrance;3;100;3,0%;8,5\n"
        tables = {k:v for k,v in PRIMARY_TABLES.items() if k != "Countries.csv"} | {"Pays.csv": "\ufeff" + csv}
        self.make(tables)
        self.assertEqual(self.imp()["tables"]["countries"]["rows"][0]["position"], 8.5)

    def test_report_outputs_private_files(self):
        self.make()
        out = Path(self.temp.name) / "report.json"
        args = ["import", "--zip", str(self.path), "--property", PROP, "--approval-receipt", "test",
                "--start", DATES[0], "--end", DATES[1], "--out", str(out), "--synthetic"]
        self.assertEqual(g.cli(args), 0)
        self.assertEqual(out.stat().st_mode & 0o777, 0o600)
        self.assertEqual(g.cli(args), 2)

if __name__ == "__main__":
    unittest.main()
