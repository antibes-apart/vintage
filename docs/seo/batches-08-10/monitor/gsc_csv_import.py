#!/usr/bin/env python3
"""Read-only fallback for a Search Console Web Performance ZIP of CSV tables."""
import argparse
import csv
from datetime import date
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import os
import re
import sys
import unicodedata
from urllib.parse import urlsplit
from zipfile import ZipFile, BadZipFile

HERE = Path(__file__).resolve()
# Original step 59 source; allow standalone package extraction with a bundled copy beside this file.
if not (HERE.parent / "cohort_monitor.py").exists():
    sys.path.insert(0, str(HERE.parents[2] / "batch06" / "monitor"))
from cohort_monitor import BadInput, cohort, emit, iso, parse_inspection, read_json, required

TABLES = {
    "chart": ("chart", "graphique"),
    "pages": ("pages",),
    "queries": ("queries", "requêtes"),
    "countries": ("countries", "pays"),
    "filters": ("filters", "filtres"),
}
HEADERS = {
    "chart": ("date",),
    "pages": ("top pages", "page", "pages les plus populaires", "meilleures pages"),
    "queries": ("top queries", "query", "requêtes les plus fréquentes", "requêtes les plus populaires"),
    "countries": ("country", "pays"),
    "filters": ("filter", "filtre"),
}
METRICS = (
    ("clicks", "clics"), ("impressions",), ("ctr",), ("position",),
)
WEB = ("web", "web (text-based)", "web (texte)", "web (textuel)")
LIMITATIONS = [
    "Chart, pages, search queries and countries are separately aggregated marginals; never join or sum them.",
    "Search Console may truncate representative tables, suppress queries, or include filters. A missing row is not zero.",
    "Reported export zeros may stand for unavailable values; CTR and position at zero impressions are unknown.",
    "A Search appearance or performance row does not establish current indexation. Use a separate timestamped URL Inspection result.",
    "Dates are Pacific chart bounds; declared property and UI filter completeness must be independently checked from the approved export context.",
]

def clean(s):
    return unicodedata.normalize("NFC", s).strip().casefold()

def read_members(path):
    required(path.stat().st_size <= 16_000_000, "CSV ZIP exceeds size limit")
    out = {}
    with ZipFile(path) as z:
        infos = z.infolist()
        required(len(infos) <= 32 and sum(i.file_size for i in infos) <= 24_000_000, "invalid ZIP size")
        for item in infos:
            raw = item.filename
            p = PurePosixPath(raw)
            required(not p.is_absolute() and ".." not in p.parts and "\\" not in raw and not (item.flag_bits & 1),
                     "unsafe ZIP member")
            if item.is_dir() or p.suffix.lower() != ".csv":
                continue
            alias = clean(p.stem)
            key = next((name for name, names in TABLES.items() if alias in names), None)
            if key is not None:
                required(key not in out and item.file_size <= 8_000_000, "duplicate or oversized data table")
                out[key] = z.read(item).decode("utf-8-sig")
    required({"chart", "pages", "queries", "filters"} <= set(out), "missing standard Chart, Pages, Queries or Filters CSV")
    return out

def csv_rows(text):
    # GSC emits comma-delimited CSV for English export. Some spreadsheet locales use semicolon.
    first = text.splitlines()[0] if text else ""
    delimiter = ";" if first.count(";") > first.count(",") else ","
    rows = list(csv.reader(io.StringIO(text, newline=""), delimiter=delimiter, strict=True))
    required(rows and len(rows) <= 1002, "missing or oversized standard export table")
    return delimiter, rows[0], [row for row in rows[1:] if row and any(s.strip() for s in row)]

def integer(s):
    t = s.strip().replace("\u202f", "").replace("\xa0", "").replace(" ", "")
    required(re.fullmatch(r"\d{1,15}", t), "invalid count")
    return int(t)

def decimal(s, delimiter):
    t = s.strip().replace(",", ".") if delimiter == ";" else s.strip()
    required(re.fullmatch(r"\d{1,8}(?:\.\d{1,12})?", t), "invalid decimal")
    return float(t)

def metrics(values, delimiter):
    clicks, impressions = map(integer, values[:2])
    required(clicks <= impressions, "clicks exceed impressions")
    rate = values[2].strip()
    if rate in ("", "~", "-", "—"):
        ctr = None
    else:
        required(rate.endswith("%"), "CTR must be exported as a percentage")
        ctr = decimal(rate[:-1], delimiter) / 100
        required(0 <= ctr <= 1, "invalid CTR")
    pos = values[3].strip()
    position = None if pos in ("", "~", "-", "—") else decimal(pos, delimiter)
    return {"clicks": clicks, "impressions": impressions, "ctr": ctr if impressions else None,
            "position": position if impressions and position is not None and position >= 1 else None}

def data_table(name, text, keep=True):
    delimiter, header, rows = csv_rows(text)
    require_len = 2 if name == "filters" else 5
    require_head = clean(header[0]) in HEADERS[name] if header else False
    require_shape = len(header) == require_len and all(len(r) == require_len for r in rows)
    required(require_head and require_shape, f"invalid {name} CSV table schema")
    if name == "filters":
        required(clean(header[1]) in ("value", "valeur"), "invalid filters header")
        pairs = [(clean(r[0]), clean(r[1])) for r in rows]
        type_rows = [v for k, v in pairs if k in ("search type", "type de recherche")]
        dates = [v for k, v in pairs if k == "date"]
        extra = set(k for k, _ in pairs) - {"search type", "type de recherche", "date"}
        required(len(type_rows) == 1 and type_rows[0] in WEB and len(dates) == 1 and not extra,
                 "expected unsegmented Web Performance export; extra search filters are not accepted")
        return {"search_type": "web", "ui_date_selector_label": dates[0], "extra_filters": False}
    required(all(clean(v) in ms for v, ms in zip(header[1:], METRICS)), f"invalid {name} metrics schema")
    result, seen = [], set()
    for row in rows:
        key = row[0].strip()
        required(bool(key) and key not in seen and len(key) <= 2048, f"empty or duplicate {name} dimension row")
        seen.add(key)
        if name == "chart":
            iso(key)
        elif name == "pages":
            u = urlsplit(key)
            required(u.scheme in ("https", "http") and u.hostname and
                     (u.hostname == "cookandcollect.eu" or u.hostname.endswith(".cookandcollect.eu")) and
                     not u.username and not u.password and not u.fragment, "invalid exported site URL")
        m = metrics(row[1:], delimiter)
        if keep:
            result.append({"key": key, **m})
    return {"rows": result if keep else None, "rows_in_export": len(rows),
            "potential_1000_row_cap": len(rows) >= 1000}

def import_zip(path, property_id, approval_receipt, declared_bounds, keep_queries=False, synthetic=False):
    required(property_id in ("sc-domain:cookandcollect.eu", "https://cookandcollect.eu/"), "use exact approved Cook & Collect property")
    required(re.fullmatch(r"[a-zA-Z0-9._-]{1,120}", approval_receipt or ""), "approved export receipt required")
    start, end = map(iso, declared_bounds)
    required(start <= end, "invalid date window")
    p = Path(path)
    contents = read_members(p)
    filters = data_table("filters", contents["filters"])
    tables = {name: data_table(name, contents[name], keep=name != "queries" or keep_queries)
              for name in ("chart", "pages", "queries", "countries") if name in contents}
    chart = tables["chart"]["rows"]
    require_chart = chart and all(start <= iso(r["key"]) <= end for r in chart)
    required(require_chart and min(r["key"] for r in chart) == start.isoformat() and
             max(r["key"] for r in chart) == end.isoformat(), "declared window must match actual chart endpoints")
    return {"schema_version": 1, "source": "synthetic-gsc-export-fixture" if synthetic else "gsc-ui-performance-csv-zip",
            "property": property_id, "approval_receipt": approval_receipt,
            "input_sha256": hashlib.sha256(p.read_bytes()).hexdigest(),
            "time_zone": "America/Los_Angeles", "search_type": "web",
            "scope": "unsegmented_web_export", "filters": filters,
            "period": {"from": start.isoformat(), "through": end.isoformat()},
            "tables": tables, "private_query_rows_retained": keep_queries, "limitations": LIMITATIONS}

def observations(manifest, report, inspection=None):
    cohort_id, prop, live, blocked = cohort(manifest)
    require_meta = isinstance(report, dict) and report.get("schema_version") == 1 and (
        report.get("source") in ("gsc-ui-performance-csv-zip", "synthetic-gsc-export-fixture") and
        report.get("search_type") == "web" and report.get("time_zone") == "America/Los_Angeles" and
        report.get("property") == prop and report.get("scope") == "unsegmented_web_export")
    required(require_meta, "wrong property or source for export observations")
    period = report["period"]
    start, end = iso(period["from"]), iso(period["through"])
    table = report["tables"]["pages"]["rows"]
    require_table = isinstance(table, list) and all(isinstance(r, dict) and
        set(r) == {"key", "clicks", "impressions", "ctr", "position"} and isinstance(r["key"], str) for r in table)
    required(require_table and len({r["key"] for r in table}) == len(table), "bad page marginal data")
    values = {r["key"]: {k: v for k, v in r.items() if k != "key"} for r in table}
    inspected = parse_inspection(inspection, prop, live)
    result = []
    for u, row in sorted(live.items()):
        released = row.get("released_on")
        status = ("release_unknown" if released is None else
                  "unreleased" if iso(released) > end else
                  "partial_window" if iso(released) > start else
                  "observed" if u in values else "not_in_export")
        result.append({"url": u, "family": row["family"], "locale": row["locale"],
                       "status": status, "metrics": values[u] if status == "observed" else None,
                       "index_status": "inspection_observed" if u in inspected else "not_checked",
                       "index_observation": inspected.get(u),
                       "period": period})
    for row in blocked:
        result.append({"url": row["url"], "status": "excluded_not_live", "route_status": row["status"],
                       "metrics": None, "index_status": "not_checked", "period": period})
    return {"schema_version": 1, "cohort_id": cohort_id, "property": prop, "source": report["source"],
            "approval_receipt": report["approval_receipt"], "input_sha256": report["input_sha256"],
            "page_observations": result, "period": period, "limitations": LIMITATIONS}

def cli(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="action", required=True)
    a = modes.add_parser("import")
    a.add_argument("--zip", required=True)
    a.add_argument("--property", required=True)
    a.add_argument("--approval-receipt", required=True)
    a.add_argument("--start", required=True)
    a.add_argument("--end", required=True)
    a.add_argument("--include-private-query-rows", action="store_true")
    a.add_argument("--synthetic", action="store_true", help="label test fixture; never use for real exports")
    a.add_argument("--out", required=True)
    b = modes.add_parser("cohort")
    b.add_argument("--cohort", required=True)
    b.add_argument("--report", required=True)
    b.add_argument("--inspection")
    b.add_argument("--out", required=True)
    args = parser.parse_args(argv)
    try:
        if args.action == "import":
            result = import_zip(args.zip, args.property, args.approval_receipt, [args.start, args.end],
                                args.include_private_query_rows, args.synthetic)
        else:
            result = observations(read_json(args.cohort), read_json(args.report),
                                  read_json(args.inspection) if args.inspection else None)
        emit(result, args.out)
    except (BadInput, TypeError, ValueError, OSError, KeyError, BadZipFile, csv.Error, RuntimeError) as error:
        print(f"CSV import: {error if isinstance(error, BadInput) else type(error).__name__}; no successful output", file=sys.stderr)
        return 2
    return 0

if __name__ == "__main__":
    sys.exit(cli())
