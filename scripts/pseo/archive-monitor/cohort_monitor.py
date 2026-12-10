#!/usr/bin/env python3
"""Read only Search Console observations for an explicitly eligible URL cohort."""
import argparse
from datetime import date, datetime, timedelta, timezone
import json
import math
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = "https://www.googleapis.com/webmasters/v3/sites/"
SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
GSC_SOURCE = "google-search-console-search-analytics"
COUNTRIES = {"nld", "bel", "deu", "ita", "esp", "prt", "fra"}
ENG_FIELDS = ("guide_to_shop_clicks", "qualified_enquiries", "confirmed_direct_orders")
LAG_DAYS = 3

class BadInput(Exception):
    pass

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def required(ok, why):
    if not ok:
        raise BadInput(why)

def read_json(path):
    with open(path, encoding="utf-8") as file:
        return json.load(file)

def emit(doc, out):
    payload = json.dumps(doc, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False)
    if out:
        # Never silently overwrite a prior observation snapshot or report.
        fd = os.open(out, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(payload + "\n")
    else:
        print(payload)

def iso(s):
    required(isinstance(s, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", s), "invalid ISO date")
    return date.fromisoformat(s)

def cohort(doc):
    required(isinstance(doc, dict) and doc.get("schema_version") == 1, "bad cohort schema")
    name, prop = doc.get("cohort_id"), doc.get("property")
    required(isinstance(name, str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", name), "bad cohort id")
    required(prop in ("sc-domain:cookandcollect.eu", "https://cookandcollect.eu/"), "bad property")
    live, excluded, seen = {}, [], set()
    rows = doc.get("pages")
    required(isinstance(rows, list) and 0 < len(rows) <= 100, "expected 1–100 explicit cohort pages")
    for p in rows:
        required(isinstance(p, dict), "bad cohort page")
        u = p.get("url")
        required(isinstance(u, str) and not re.search(r"[\s\\]", u), "bad cohort URL")
        parsed = urllib.parse.urlsplit(u)
        required(parsed.scheme == "https" and parsed.netloc == "cookandcollect.eu" and
                 parsed.path.startswith("/") and not parsed.fragment and not parsed.query and
                 not parsed.path.startswith("//") and u not in seen, "noncanonical, duplicate or unsafe cohort URL")
        seen.add(u)
        state, lang, family = p.get("status"), p.get("locale"), p.get("family")
        required(state in ("live_indexable", "preview", "hold", "noindex"), "bad route status")
        required(isinstance(lang, str) and re.fullmatch(r"[a-z]{2}(?:-[A-Z]{2})?", lang), "bad locale")
        required(isinstance(family, str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", family), "bad family")
        for field in ("released_on",):
            if p.get(field) is not None:
                iso(p[field])
        if state == "live_indexable":
            live[u] = {"url": u, "locale": lang, "family": family, "released_on": p.get("released_on")}
        else:
            excluded.append({"url": u, "status": state})
    return name, prop, live, excluded

def windows(end, span):
    required(type(span) is int and 7 <= span <= 28, "window must be 7–28 days")
    e = iso(end)
    start = e - timedelta(days=span - 1)
    return {
        "current": [start.isoformat(), e.isoformat()],
        "previous": [(start - timedelta(days=span)).isoformat(), (start - timedelta(days=1)).isoformat()],
    }

def load_float(x, minimum=0, maximum=None):
    required(type(x) in (float, int) and math.isfinite(x) and x >= minimum and (maximum is None or x <= maximum), "bad metric")
    return x

def row_metrics(row):
    clicks, impressions = load_float(row.get("clicks")), load_float(row.get("impressions"))
    required(clicks == int(clicks) and impressions == int(impressions) and clicks <= impressions, "bad GSC counts")
    return {"clicks": int(clicks), "impressions": int(impressions),
            "ctr": clicks / impressions if impressions else None,
            "position": load_float(row.get("position"), 1) if impressions else None}

def response_metrics(result):
    required(isinstance(result, dict) and "error" not in result, "unexpected GSC response")
    if result.get("responseAggregationType") not in ("byPage", "auto"):
        # A wholly empty success may omit both rows and aggregation.
        required(result.get("responseAggregationType") is None and not result.get("rows"), "unexpected GSC aggregation")
    rows = result.get("rows", [])
    required(isinstance(rows, list) and len(rows) <= 1, "expected zero or one matching aggregate row")
    if not rows:
        return None
    required(isinstance(rows[0], dict) and not rows[0].get("keys"), "unexpected GSC row dimension")
    return row_metrics(rows[0])

def query_body(url, bounds, country=None):
    start, end = bounds
    filters = [{"dimension": "page", "operator": "equals", "expression": url}]
    if country:
        filters += [{"dimension": "country", "operator": "equals", "expression": country}]
    return {"startDate": start, "endDate": end, "type": "web", "dataState": "final",
            "aggregationType": "auto", "rowLimit": 1,
            "dimensionFilterGroups": [{"groupType": "and", "filters": filters}]}

def post(property_id, token, body, opener=None):
    service = ROOT + urllib.parse.quote(property_id, safe="") + "/searchAnalytics/query"
    req = urllib.request.Request(service, data=json.dumps(body).encode("utf-8"),
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
                                 method="POST")
    try:
        with (opener or urllib.request.build_opener(NoRedirect())).open(req, timeout=30) as resp:
            # Do not log request headers, body or opaque upstream errors.
            data = resp.read(1_000_001)
            required(len(data) <= 1_000_000, "API response too large")
            return json.loads(data)
    except urllib.error.HTTPError as error:
        raise BadInput(f"Search Console request failed: HTTP {error.code}; no report written") from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise BadInput("Search Console unavailable; no report written") from None

def collect(manifest, end, span, countries, token, send=post, today=None):
    name, prop, live, _ = cohort(manifest)
    required(isinstance(token, str) and re.fullmatch(r"[a-zA-Z0-9._+~/=-]{8,4096}", token), "missing or invalid injected bearer token")
    today = today or datetime.now(ZoneInfo("America/Los_Angeles")).date()
    require_end = iso(end)
    required(require_end <= today - timedelta(days=LAG_DAYS), "end date is within the fixed 3-day Pacific data-lag buffer")
    bounds = windows(end, span)
    countries = list(countries)
    required(len(set(countries)) == len(countries) and set(countries) <= COUNTRIES, "use unique supported country codes")
    required(len(live) * 2 * (1 + len(countries)) <= 200, "split cohort: maximum 200 read requests per invocation")
    if not live:
        return {"schema_version": 1, "source": GSC_SOURCE, "property": prop, "cohort_id": name,
                "time_zone": "America/Los_Angeles", "type": "web", "data_state": "final",
                "windows": bounds, "country_codes": countries, "responses": {}}
    response = {}
    for u in sorted(live):
        current = {}
        for label, days in bounds.items():
            row = send(prop, token, query_body(u, days))
            response_metrics(row)
            localized = {}
            for code in countries:
                cr = send(prop, token, query_body(u, days, code))
                response_metrics(cr)
                localized[code] = cr
            current[label] = {"total": row, "countries": localized}
        response[u] = current
    return {"schema_version": 1, "source": GSC_SOURCE, "property": prop, "cohort_id": name,
            "time_zone": "America/Los_Angeles", "type": "web", "data_state": "final",
            "captured_at": datetime.now(timezone.utc).isoformat(),
            "windows": bounds, "country_codes": countries, "responses": response}

def parse_windows(d):
    required(isinstance(d, dict) and set(d) == {"current", "previous"}, "bad snapshot windows")
    required(all(isinstance(v, list) and len(v) == 2 for v in d.values()), "bad snapshot dates")
    start, end = map(iso, d["current"])
    required(windows(end.isoformat(), (end - start).days + 1) == d, "windows must be adjacent and equally long")
    return d

def parse_engagement(doc, bounds, live):
    if doc is None:
        return None
    required(isinstance(doc, dict) and doc.get("schema_version") == 1 and doc.get("windows") == bounds and
             doc.get("time_zone") == "America/Los_Angeles", "engagement and GSC windows/time zone mismatch")
    required(isinstance(doc.get("source"), str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", doc["source"]),
             "supply an aggregate engagement source id, not user data")
    values = doc.get("pages")
    required(isinstance(values, dict) and set(values) <= set(live), "engagement contains a non-cohort URL")
    for u, collection in values.items():
        required(isinstance(collection, dict) and set(collection) <= set(bounds), "invalid engagement period")
        for entry in collection.values():
            required(isinstance(entry, dict) and set(entry) <= set(ENG_FIELDS), "unsupported engagement fields or personal data")
            for x in entry.values():
                required(x is None or type(x) is int and x >= 0, "engagement must be aggregated count or null")
    return values

def delta(after, before):
    if after is None or before is None:
        return None
    return {field: after[field] - before[field] for field in ("clicks", "impressions")}

def parse_inspection(doc, prop, live):
    if doc is None:
        return {}
    required(isinstance(doc, dict) and doc.get("schema_version") == 1 and
             doc.get("property") == prop and doc.get("source") == "google-url-inspection",
             "wrong URL Inspection snapshot metadata")
    entries = doc.get("pages")
    required(isinstance(entries, dict) and set(entries) <= set(live), "inspection contains a non-cohort URL")
    statuses = {}
    for u, row in entries.items():
        required(isinstance(row, dict) and set(row) <= {"inspected_at", "verdict", "coverage_state", "google_canonical"},
                 "bad URL Inspection record")
        at = row.get("inspected_at")
        required(isinstance(at, str), "URL Inspection observation must be timestamped")
        timestamp = datetime.fromisoformat(at)
        required(timestamp.utcoffset() is not None, "URL Inspection observation needs an offset")
        verdict = row.get("verdict")
        required(verdict in ("PASS", "PARTIAL", "FAIL", "NEUTRAL", "VERDICT_UNSPECIFIED"), "unknown URL Inspection verdict")
        coverage = row.get("coverage_state")
        canonical = row.get("google_canonical")
        required(coverage is None or isinstance(coverage, str) and len(coverage) <= 300, "bad coverage state")
        required(canonical is None or isinstance(canonical, str) and len(canonical) <= 2048 and
                 urllib.parse.urlsplit(canonical).scheme in ("http", "https"), "bad inspected canonical")
        statuses[u] = {"inspected_at": at, "verdict": verdict, "coverage_state": coverage,
                       "google_canonical": canonical,
                       "canonical_matches_requested_url": None if canonical is None else canonical == u}
    return statuses

def parse_queries(doc, prop, name, bounds, live, source, top_n):
    if doc is None:
        return None
    required(type(top_n) is int and 1 <= top_n <= 20, "query top N must be 1–20")
    required(isinstance(doc, dict) and doc.get("schema_version") == 1 and
             doc.get("property") == prop and doc.get("cohort_id") == name and
             doc.get("windows") == bounds and doc.get("time_zone") == "America/Los_Angeles" and
             doc.get("type") == "web" and doc.get("data_state") == "final" and
             doc.get("dimensions") == ["query"], "wrong Search Console query snapshot metadata")
    query_source = "synthetic-query-fixture" if source == "synthetic-fixture" else "google-search-console-query-review"
    required(doc.get("source") == query_source, "synthetic query data cannot be mixed with real observations")
    receipt = doc.get("review_receipt")
    required(isinstance(receipt, str) and re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", receipt),
             "reviewed private query snapshot requires a review receipt id")
    pages = doc.get("pages")
    required(isinstance(pages, dict) and set(pages) <= set(live), "query snapshot contains a non-cohort URL")
    out = {}
    for u, collection in pages.items():
        required(isinstance(collection, dict) and set(collection) <= set(bounds), "invalid query snapshot period")
        out[u] = {}
        for label, item in collection.items():
            required(isinstance(item, dict) and set(item) == {"page_equals", "rows"} and item["page_equals"] == u,
                     "query snapshot row lacks exact URL filter")
            rows = item["rows"]
            required(isinstance(rows, list) and len(rows) <= 100, "query snapshot exceeds reviewed row limit")
            parsed, seen = [], set()
            for row in rows:
                required(isinstance(row, dict) and set(row) == {"keys", "clicks", "impressions", "position"},
                         "only reviewed Search Console query metrics are accepted")
                keys = row["keys"]
                required(isinstance(keys, list) and len(keys) == 1 and isinstance(keys[0], str) and
                         0 < len(keys[0]) <= 200 and not any(ord(ch) < 32 for ch in keys[0]),
                         "invalid query text")
                q = keys[0]
                required(q.strip() == q and q not in seen, "empty or duplicate query")
                seen.add(q)
                parsed.append({"query": q, **row_metrics(row)})
            selected = sorted(parsed, key=lambda x: (-x["clicks"], -x["impressions"], x["query"]))[:top_n]
            out[u][label] = {"status": "observed_top_n" if selected else "no_visible_query_rows",
                             "reviewed_rows": len(parsed), "query_patterns": selected}
    return out

def report(manifest, snapshot, engagement=None, inspection=None, queries=None, query_top=10):
    name, prop, live, excluded = cohort(manifest)
    required(isinstance(snapshot, dict) and snapshot.get("schema_version") == 1 and
             snapshot.get("source") in (GSC_SOURCE, "synthetic-fixture") and
             snapshot.get("cohort_id") == name and snapshot.get("property") == prop and
             snapshot.get("type") == "web" and snapshot.get("data_state") == "final" and
             snapshot.get("time_zone") == "America/Los_Angeles", "wrong GSC snapshot metadata")
    bounds = parse_windows(snapshot.get("windows"))
    raw = snapshot.get("responses")
    required(isinstance(raw, dict) and set(raw) <= set(live), "snapshot contains unexpected or non-live URLs")
    countries = snapshot.get("country_codes", [])
    required(isinstance(countries, list) and all(isinstance(v, str) for v in countries) and
             len(set(countries)) == len(countries) and set(countries) <= COUNTRIES, "invalid snapshot countries")
    eng = parse_engagement(engagement, bounds, live)
    index = parse_inspection(inspection, prop, live)
    patterns = parse_queries(queries, prop, name, bounds, live, snapshot["source"], query_top)
    rendered = []
    for u, p in sorted(live.items()):
        periods = raw.get(u, {})
        required(isinstance(periods, dict) and set(periods) <= set(bounds), "bad page periods")
        page = dict(p)
        page["search"] = {}
        page["search_status"] = {}
        page["delivered_engagement"] = None if eng is None else {
            label: {k: eng.get(u, {}).get(label, {}).get(k) for k in ENG_FIELDS} for label in bounds
        }
        page["countries"] = {code: {} for code in countries}
        page["country_status"] = {code: {} for code in countries}
        for label in bounds:
            period = periods.get(label, {})
            required(isinstance(period, dict), "bad snapshot period")
            country_rows = period.get("countries", {})
            required(isinstance(country_rows, dict) and set(country_rows) <= set(countries), "unexpected country response")
            result = response_metrics(period["total"]) if "total" in period else None
            page["search"][label] = result
            page["search_status"][label] = "observed" if result is not None else "no_gsc_row" if "total" in period else "not_collected"
            for code in countries:
                m = response_metrics(country_rows[code]) if code in country_rows else None
                page["countries"][code][label] = m
                page["country_status"][code][label] = "observed" if m is not None else "no_gsc_row" if code in country_rows else "not_collected"
        released = p["released_on"]
        # Newly released URLs are a cohort, not a fully matched pre/post trend.
        comparable = released is not None and iso(released) <= iso(bounds["previous"][0])
        page["absolute_click_impression_change"] = delta(page["search"]["current"], page["search"]["previous"]) if comparable else None
        page["comparison_status"] = ("matched" if page["absolute_click_impression_change"] is not None else "missing_observation") if comparable else "not_comparable_release_date"
        page["index_status"] = "inspection_observed" if u in index else "not_checked"
        page["index_observation"] = index.get(u)
        if patterns is not None:
            page["private_query_patterns"] = {label: patterns.get(u, {}).get(label,
                {"status": "not_collected", "reviewed_rows": None, "query_patterns": None}) for label in bounds}
        rendered.append(page)
    totals = {}
    for label in bounds:
        observed = [r["search"][label] for r in rendered if r["search"][label] is not None]
        totals[label] = {"observed_pages": len(observed), "eligible_pages": len(rendered),
                         "observed_page_click_sum": sum(x["clicks"] for x in observed) if observed else None,
                         "observed_page_impression_sum": sum(x["impressions"] for x in observed) if observed else None}
    return {"schema_version": 1, "cohort_id": name, "source": snapshot["source"], "property": prop,
            "time_zone": "America/Los_Angeles", "windows": bounds, "pages": rendered, "excluded": excluded,
            "engagement_source": None if engagement is None else engagement["source"],
            "private_query_snapshot_included": queries is not None,
            "observed_page_sums_not_property_totals": totals, "limitations": [
              "No row or not collected does not mean zero; observed zero is preserved.",
              "Impressions indicate observed Search appearance, not current index status. Inspection records apply only as of their timestamps.",
              "Country groupings are based on viewer location, not query language.",
              "Engagement counts come from a separate supplied aggregate and do not imply organic attribution.",
              "Do not interpret a newly released/uncovered window as a measured lift.",
              "Query patterns are private, trimmed to approved rows/top N; suppressed or omitted queries remain unknown and are not additive to page or property totals."
            ]}

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    subs = parser.add_subparsers(dest="mode", required=True)
    c = subs.add_parser("collect", help="Google API only; requires injected GSC_ACCESS_TOKEN")
    c.add_argument("--cohort", required=True)
    c.add_argument("--end")
    c.add_argument("--days", type=int, default=28)
    c.add_argument("--country", action="append", default=[])
    c.add_argument("--out")
    r = subs.add_parser("report", help="offline; no network or credentials")
    r.add_argument("--cohort", required=True)
    r.add_argument("--snapshot", required=True)
    r.add_argument("--engagement")
    r.add_argument("--inspection")
    r.add_argument("--queries", help="optional reviewed, private query snapshot")
    r.add_argument("--query-top", type=int, default=10)
    r.add_argument("--out")
    a = parser.parse_args(argv)
    try:
        manifest = read_json(a.cohort)
        if a.mode == "report":
            required(not a.queries or a.out, "reports containing private queries require --out; stdout is disabled")
            emit(report(manifest, read_json(a.snapshot),
                        read_json(a.engagement) if a.engagement else None,
                        read_json(a.inspection) if a.inspection else None,
                        read_json(a.queries) if a.queries else None, a.query_top), a.out)
        else:
            today = datetime.now(ZoneInfo("America/Los_Angeles")).date()
            end = a.end or (today - timedelta(days=LAG_DAYS)).isoformat()
            emit(collect(manifest, end, a.days, a.country, os.environ.get("GSC_ACCESS_TOKEN"), today=today), a.out)
    except (BadInput, ValueError, OSError, TypeError, KeyError) as error:
        print(f"cohort monitor: {error if isinstance(error, BadInput) else type(error).__name__}; no successful output", file=sys.stderr)
        return 2
    return 0

if __name__ == "__main__":
    sys.exit(main())
