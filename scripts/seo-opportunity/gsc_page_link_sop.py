"""Private, offline selection for the fortnightly internal-link review.

Rank returned page aggregates, never sum the query dimension or infer impressions
from absent rows. The caller still chooses topically appropriate links and edits.
"""
import datetime as dt
import hashlib
import json
import re

from gsc_research import clean_rows, check, windows


def select(report, canonicals):
    check(report["schema"] == "cook-gsc-page-periods/1" and report["dimensions"] == ["page"])
    limit = report["row_limit"]
    check(type(limit) is int and 0 < limit <= 1000)
    final = dt.date.fromisoformat(report["final_through"])
    canonical = set(canonicals)
    check(all(isinstance(url, str) and url.startswith("https://cookandcollect.eu/") for url in canonical))
    coverage, data = {}, {}
    for name in ("current", "previous"):
        period = report["page_periods"][name]
        check((period["start"], period["end"]) == windows(final)[name])
        check(period["status"] in ("available", "unavailable"))
        rows = period["rows"]
        check(isinstance(rows,list) and len(rows) <= limit)
        if period["status"] == "unavailable":
            check(rows == [] and period["at_limit"] is None)
            coverage[name] = dict(status="unavailable", returned=None, matched=None, unmatched=None)
            data[name] = {}
            continue
        check(type(period["at_limit"]) is bool and period["at_limit"] == (len(rows)==limit))
        clean = clean_rows(rows, 1)
        data[name] = {r["keys"][0]: {k:v for k,v in r.items() if k != "keys"} for r in clean
                      if r["keys"][0] in canonical}
        # Search Console can omit rows even below the limit.
        coverage[name] = dict(status="partial_at_limit" if period["at_limit"] else "observed_rows_only",
                              returned=len(clean), matched=len(data[name]), unmatched=len(clean)-len(data[name]))
    def entry(item):
        url, metrics = item
        return dict(url=url, current=metrics, previous=data["previous"].get(url))
    authority = sorted((i for i in data["current"].items() if i[1]["clicks"] > 0),
                       key=lambda i:(-i[1]["clicks"],-i[1]["impressions"],i[0]))[:10]
    weak = sorted((i for i in data["current"].items()
                   if 8 <= i[1]["position"] <= 30 and i[1]["impressions"] > 0),
                  key=lambda i:(-i[1]["impressions"],i[1]["position"],i[0]))[:15]
    return dict(final_through=final.isoformat(), coverage=coverage, authority=[entry(i) for i in authority],
                weak=[entry(i) for i in weak], max_links_per_weak_page=3)


def select_from_receipt(primary, supplemental_bytes, canonicals):
    """Bind the saved private page report to the exact primary collection.

    The caller obtains supplemental_bytes using the immutable storage_commit from
    the primary report receipt, not the current private main branch.
    """
    check(primary["provider"] == "search-console" and primary["data_kind"] == "live-finalized"
          and primary["property"] == "sc-domain:cookandcollect.eu")
    ref = primary.get("page_report", {})
    check(ref.get("status") == "stored" and ref.get("file") == "search-console-pages.json")
    check(isinstance(ref.get("storage_commit"),str) and re.fullmatch(r"[a-f0-9]{40}",ref["storage_commit"]))
    check(type(supplemental_bytes) is bytes and type(ref.get("bytes")) is int
          and 0 < len(supplemental_bytes) == ref["bytes"] <= 900_000
          and hashlib.sha256(supplemental_bytes).hexdigest() == ref.get("sha256"))
    supplemental = json.loads(supplemental_bytes)
    check(supplemental["identity"] == primary["identity"]
          and supplemental["captured_at_utc"] == primary["captured_at_utc"]
          and supplemental["property"] == primary["property"]
          and supplemental["provider"] == primary["provider"]
          and supplemental["data_kind"] == "live-finalized-page-periods"
          and supplemental["data"]["final_through"] == primary["data"]["final_through"])
    return select(supplemental["data"], canonicals)
