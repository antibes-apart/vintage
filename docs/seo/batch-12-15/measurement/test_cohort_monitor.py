import copy
from datetime import date
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import urllib.error

import cohort_monitor as m

LIVE = "https://cookandcollect.eu/fr/guides/test-26.html"
NEW = "https://cookandcollect.eu/en/guides/test-26.html"
HOLD = "https://cookandcollect.eu/nl/guides/test-26.html"
PROP = "sc-domain:cookandcollect.eu"
DAY = date(2026, 12, 10)
TOKEN = "fixture-token"
EOF = {"responseAggregationType": "byPage"}
ROW = {"responseAggregationType": "byPage", "rows": [{"clicks": 0, "impressions": 28, "position": 11.3}]}
GOOD = {"responseAggregationType": "byPage", "rows": [{"clicks": 3, "impressions": 30, "position": 5.2}]}

def make():
    return {"schema_version": 1, "cohort_id": "test", "property": PROP,
            "pages": [
                {"url": LIVE, "status": "live_indexable", "locale": "fr", "family": "size", "released_on": "2026-10-12"},
                {"url": NEW, "status": "live_indexable", "locale": "en", "family": "size", "released_on": "2026-12-03"},
                {"url": HOLD, "status": "preview", "locale": "nl", "family": "size"}
            ]}

def collect(pages=None, countries=("fra",), send=lambda *args: ROW):
    return m.collect(pages or make(), "2026-12-07", 7, countries, TOKEN, send=send, today=DAY)

class MonitorTest(unittest.TestCase):
    def test_request_uses_final_data_and_eligible_exact_url(self):
        calls = []
        def sender(prop, token, body):
            calls.append((prop, token, body))
            return ROW
        s = collect(send=sender)
        self.assertEqual(len(calls), 8)
        self.assertEqual(s["windows"], {"current": ["2026-12-01", "2026-12-07"], "previous": ["2026-11-24", "2026-11-30"]})
        codes = set()
        for prop, token, b in calls:
            self.assertEqual((prop, token), (PROP, TOKEN))
            self.assertEqual((b["type"], b["dataState"], b["aggregationType"], b["rowLimit"]), ("web", "final", "auto", 1))
            f = b["dimensionFilterGroups"][0]["filters"]
            self.assertIn(f[0]["expression"], (LIVE, NEW))
            self.assertEqual(f[0]["operator"], "equals")
            if len(f) == 2:
                codes.add(f[1]["expression"])
        self.assertEqual(codes, {"fra"})
        self.assertNotIn(TOKEN, json.dumps(s))
        self.assertNotIn(HOLD, s["responses"])

    def test_observed_zero_separate_from_absent(self):
        s = collect()
        s["responses"][LIVE]["previous"]["total"] = EOF
        del s["responses"][NEW]["previous"]
        s["responses"][NEW]["current"]["total"] = EOF
        r = m.report(make(), s)
        pages = {p["url"]: p for p in r["pages"]}
        self.assertEqual(pages[LIVE]["search"]["current"]["clicks"], 0)
        self.assertIsNone(pages[LIVE]["search"]["previous"])
        self.assertEqual(pages[LIVE]["search_status"]["previous"], "no_gsc_row")
        self.assertEqual(pages[NEW]["search_status"]["previous"], "not_collected")
        self.assertIsNone(pages[NEW]["absolute_click_impression_change"])
        self.assertEqual(r["observed_page_sums_not_property_totals"]["current"]["observed_page_click_sum"], 0)
        self.assertIsNone(r["observed_page_sums_not_property_totals"]["previous"]["observed_page_click_sum"])
        self.assertEqual(pages[NEW]["index_status"], "not_checked")
        self.assertIsNone(pages[LIVE]["delivered_engagement"])

    def test_delta_only_for_matched_released_page(self):
        s = collect()
        for u in (LIVE, NEW):
            s["responses"][u]["current"]["total"] = GOOD
        pages = {p["url"]: p for p in m.report(make(), s)["pages"]}
        self.assertEqual(pages[LIVE]["absolute_click_impression_change"], {"clicks": 3, "impressions": 2})
        self.assertEqual(pages[NEW]["comparison_status"], "not_comparable_release_date")
        self.assertIsNone(pages[NEW]["absolute_click_impression_change"])

    def test_inspection_is_explicit_and_not_inferred(self):
        s = collect()
        i = {"schema_version": 1, "property": PROP, "source": "google-url-inspection",
             "pages": {LIVE: {"inspected_at": "2026-12-10T09:00:00-08:00", "verdict": "NEUTRAL",
                              "coverage_state": "Duplicate", "google_canonical": NEW}}}
        pages = {p["url"]: p for p in m.report(make(), s, inspection=i)["pages"]}
        self.assertEqual(pages[LIVE]["index_status"], "inspection_observed")
        self.assertFalse(pages[LIVE]["index_observation"]["canonical_matches_requested_url"])
        self.assertEqual(pages[NEW]["index_status"], "not_checked")
        i["pages"][LIVE]["inspected_at"] = "2026-12-10T09:00:00"
        self.assertRaises(m.BadInput, m.report, make(), s, None, i)

    def test_engagement_unknowns_and_explicit_zero(self):
        s = collect()
        e = {"schema_version": 1, "windows": s["windows"], "time_zone": "America/Los_Angeles",
             "source": "synthetic-engagement", "pages": {LIVE: {"current": {"guide_to_shop_clicks": 0, "qualified_enquiries": 2}}}}
        r = m.report(make(), s, e)
        p = next(p for p in r["pages"] if p["url"] == LIVE)
        self.assertEqual(p["delivered_engagement"]["current"]["guide_to_shop_clicks"], 0)
        self.assertEqual(p["delivered_engagement"]["current"]["qualified_enquiries"], 2)
        self.assertIsNone(p["delivered_engagement"]["current"]["confirmed_direct_orders"])
        e["pages"][LIVE]["current"]["customer_email"] = "fake@example.test"
        self.assertRaises(m.BadInput, m.report, make(), s, e)

    def test_no_live_no_requests(self):
        c = make()
        c["pages"] = c["pages"][-1:]
        s = collect(c, send=lambda *a: self.fail("unexpected request"))
        self.assertEqual(s["responses"], {})
        self.assertEqual(m.report(c, s)["pages"], [])

    def test_dates_property_and_schema_are_validated(self):
        self.assertRaises(m.BadInput, m.collect, make(), "2026-12-08", 7, [], TOKEN, today=DAY)
        self.assertRaises(m.BadInput, collect, countries=["usa"])
        c = make()
        c["pages"][0]["url"] = "https://cookandcollect.eu.evil.test/x"
        self.assertRaises(m.BadInput, collect, c)
        s = collect()
        s["windows"]["previous"][1] = "2026-11-29"
        self.assertRaises(m.BadInput, m.report, make(), s)

    def test_malformed_api_response_fails_closed(self):
        for row in ({"error": {}}, {"responseAggregationType": "byProperty", "rows": [{}]},
                    {"responseAggregationType": "byPage", "rows": [ROW, ROW]}):
            self.assertRaises(m.BadInput, collect, send=lambda *a: row)

    def test_transport_encoded_endpoint_and_no_redirects(self):
        class Opener:
            def open(self, request, timeout):
                self.req, self.timeout = request, timeout
                return io.BytesIO(b'{"responseAggregationType":"byPage"}')
        opener = Opener()
        self.assertEqual(m.post(PROP, TOKEN, {}, opener), EOF)
        self.assertEqual(opener.req.full_url, "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Acookandcollect.eu/searchAnalytics/query")
        self.assertEqual(opener.req.get_method(), "POST")
        self.assertEqual(opener.req.get_header("Authorization"), "Bearer " + TOKEN)
        self.assertIsNone(m.NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.test/"))

    def test_transport_failure_sanitized(self):
        class Opener:
            def open(self, request, timeout):
                raise urllib.error.HTTPError(request.full_url, 401, TOKEN, {}, None)
        with self.assertRaisesRegex(m.BadInput, "HTTP 401") as cm:
            m.post(PROP, TOKEN, {}, Opener())
        self.assertNotIn(TOKEN, str(cm.exception))

    def test_query_patterns_bounded_separate_and_reviewed(self):
        s = collect()
        q = {"schema_version": 1, "source": "google-search-console-query-review", "review_receipt": "fixture",
             "property": PROP, "cohort_id": s["cohort_id"], "windows": s["windows"],
             "time_zone": "America/Los_Angeles", "type": "web", "data_state": "final", "dimensions": ["query"],
             "pages": {LIVE: {"current": {"page_equals": LIVE, "rows": [
                 {"keys": ["first impression lead"], "clicks": 0, "impressions": 28, "position": 11},
                 {"keys": ["second impression lead"], "clicks": 1, "impressions": 20, "position": 8},
             ]}, "previous": {"page_equals": LIVE, "rows": []}}}}
        r = m.report(make(), s, queries=q, query_top=1)
        p = next(p for p in r["pages"] if p["url"] == LIVE)
        current = p["private_query_patterns"]["current"]
        self.assertEqual(current["reviewed_rows"], 2)
        self.assertEqual(current["query_patterns"][0]["query"], "second impression lead")
        self.assertEqual(p["private_query_patterns"]["previous"]["status"], "no_visible_query_rows")
        other = next(p for p in r["pages"] if p["url"] == NEW)
        self.assertIsNone(other["private_query_patterns"]["current"]["query_patterns"])
        self.assertEqual(p["search"]["current"]["clicks"], 0)
        q["source"] = "synthetic-query-fixture"
        self.assertRaises(m.BadInput, m.report, make(), s, None, None, q)
        s["source"] = "synthetic-fixture"
        self.assertTrue(m.report(make(), s, queries=q)["private_query_snapshot_included"])
        q["pages"][LIVE]["current"]["page_equals"] = NEW
        self.assertRaises(m.BadInput, m.report, make(), s, None, None, q)

    def test_query_cli_refuses_stdout(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            (folder/"cohort").write_text(json.dumps(make()))
            args = ["report", "--cohort", str(folder/"cohort"), "--snapshot", "unused", "--queries", "private"]
            with patch("sys.stderr", new=io.StringIO()) as stderr:
                self.assertEqual(m.main(args), 2)
            self.assertIn("stdout is disabled", stderr.getvalue())

    def test_report_cli_is_offline_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            for name, value in [("cohort", make()), ("snapshot", collect())]:
                (folder / name).write_text(json.dumps(value))
            args = ["report", "--cohort", str(folder/"cohort"), "--snapshot", str(folder/"snapshot"),
                    "--out", str(folder/"report")]
            with patch.object(m.urllib.request, "build_opener", side_effect=AssertionError), patch("sys.stderr", new=io.StringIO()):
                self.assertEqual(m.main(args), 0)
                data = (folder/"report").read_bytes()
                self.assertEqual(m.main(args), 2)
                self.assertEqual((folder/"report").read_bytes(), data)

if __name__ == "__main__":
    unittest.main()
