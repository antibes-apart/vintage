"""Select review candidates from finalized Cook query/page rows and public archive evidence."""
from collections import Counter, defaultdict
from datetime import date
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import urlsplit

ORIGIN = "https://cookandcollect.eu"
ROUTE = re.compile(r"/fr/(?:archive|guides|shop|collection)/(?:[a-z0-9-]+(?:/[a-z0-9-]+)*/?|[a-z0-9-]+(?:/[a-z0-9-]+)*\.html)?")
WORD = re.compile(r"[^\W_]+", re.UNICODE)
STOP = frozenset("a au aux avec c d dans de des du en et il l la le les mais ou par pas pour qu que qui s sans se sur un une".split())
DIMS = ["query", "page", "country", "device"]
MAX_REVIEW = 12

def terms(text):
    folded = unicodedata.normalize("NFKD", text.casefold())
    return tuple(word for word in WORD.findall("".join(c for c in folded if not unicodedata.combining(c)))
                 if word not in STOP and len(word) >= 2)

def valid_query(q):
    return (isinstance(q, str) and 2 <= len(q) <= 100 and not re.search(r"[@/:\\]|[\x00-\x1f\x7f]", q)
            and not re.search(r"(?:\+?\d[\s().-]*){7,}", q) and len(terms(q)) >= 2)

def landing(value):
    if not isinstance(value, str) or not value.startswith(ORIGIN + "/"):
        return None
    parsed = urlsplit(value)
    return value if ROUTE.fullmatch(parsed.path) and not parsed.query and not parsed.fragment else None

def archive_evidence(root):
    root = Path(root)
    release = json.loads((root / "archive/public-photo-release.json").read_text(encoding="utf-8"))["objects"]
    facts = []
    for slug, pin in sorted(release.items()):
        if not re.fullmatch(r"[a-z0-9-]+", slug):
            continue
        path = root / "archive" / slug / "info.json"
        if path.is_symlink() or path.parent.is_symlink() or not path.is_file():
            continue
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != pin.get("record_sha256"):
            continue
        obj = json.loads(raw)
        title = obj.get("fr", {}).get("title", "")
        if obj.get("slug") != slug or not isinstance(title, str) or len(terms(title)) < 2:
            continue
        for asset in pin.get("assets", []):
            value = asset.get("path", "")
            if not re.fullmatch(r"/img/archive-specimens/" + re.escape(slug) + r"/[a-z0-9-]+\.webp", value):
                continue
            photo = root / value[1:]
            if not photo.is_symlink() and photo.is_file() and hashlib.sha256(photo.read_bytes()).hexdigest() == asset.get("sha256"):
                facts.append({"title": title, "record": f"archive/{slug}/info.json", "photo": value, "reference_route": f"{ORIGIN}/fr/archive/{slug}.html"})
                break
    return facts

def shortlist(report, facts):
    if report.get("data_kind") != "live-finalized" or report.get("provider") != "search-console" or report.get("property") != "sc-domain:cookandcollect.eu":
        raise ValueError("finalized Cook Search Console report required")
    data = report["data"]
    if data["dimensions"] != DIMS:
        raise ValueError("unexpected Search Console dimensions")
    date.fromisoformat(data["final_through"])
    period = next((p for p in data["periods"].values()
                   if (date.fromisoformat(p["end"]) - date.fromisoformat(p["start"])).days == 27
                   and p["end"] == data["final_through"]), None)
    if period is None:
        raise ValueError("current finalized 28-day window missing")
    per_query = defaultdict(dict)
    for row in period["rows"]:
        q, url, country, _device = row["keys"]
        if country != "fra" or not landing(url) or not valid_query(q):
            continue
        imp, clk, pos = (row[k] for k in ("impressions", "clicks", "position"))
        if any(type(x) not in (int, float) or not math.isfinite(x) or x < 0 for x in (imp, clk, pos)) or clk > imp:
            raise ValueError("invalid observed metrics")
        metrics = per_query[" ".join(terms(q))].setdefault(url, [0, 0, 0])
        metrics[0] += imp
        metrics[1] += clk
        metrics[2] += imp * pos
    doc_terms = [set(terms(fact["title"])) for fact in facts]
    prevalence = Counter(word for indexed in doc_terms for word in indexed)
    selected, covered = [], set()
    for q, by_page in per_query.items():
        ranked = sorted(by_page.items(), key=lambda p: (-p[1][0], p[0]))
        page, (impressions, clicks, weighted_position) = ranked[0]
        if impressions < 4:
            continue
        qwords = set(q.split())
        hits = []
        for i, words in enumerate(doc_terms):
            common = qwords & words
            if len(common) >= 2 and len(common) * 2 >= len(qwords):
                hits.append((sum(1 / prevalence[w] for w in common), facts[i]["record"], i))
        evidence_ids = [i for _, _, i in sorted(hits, key=lambda x: (-x[0], x[1]))[:3]]
        covered.update(evidence_ids)
        selected.append({"query_normalized": q, "observed_landing_page": page,
                         "observed_other_pages": len(by_page) - 1,
                         "impressions": impressions, "clicks": clicks,
                         "weighted_position": round(weighted_position / impressions, 2),
                         "archive_evidence": [facts[i] for i in evidence_ids],
                         "action": "verify_existing_owner_or_intent_overlap"})
    selected.sort(key=lambda c: (-bool(c["archive_evidence"]), -c["impressions"], c["query_normalized"]))
    selected = selected[:MAX_REVIEW]
    archive_only = sorted((f for i, f in enumerate(facts) if i not in covered),
                          key=lambda f: (-sum(1 / prevalence[w] for w in set(terms(f["title"]))), f["record"]))[:6]
    proposals = []
    for candidate in selected:
        page = candidate["observed_landing_page"]
        if page not in proposals and any(urlsplit(page).path.startswith(f"/fr/{k}/") for k in ("guides", "archive", "shop")):
            proposals.append(page)
    proposals = proposals[:3]
    for fact in archive_only:
        page = fact.get("reference_route")
        if landing(page) and page not in proposals and len(proposals) < 4:
            proposals.append(page)
            break
    return {"market": "FR", "language": "fr", "source_window": {"start":period["start"], "end":period["end"],
            "at_row_limit":period["at_limit"]}, "verified_public_archive_records": len(facts),
            "search_console_candidates": selected,
            "archive_candidates_without_match_in_selected_window": [
                {**f, "search_demand": None, "action":"check_intent_and_existing_owner"} for f in archive_only],
            "dataforseo_proposals_not_sent": [
                {"endpoint":"keywords_for_site/live", "target":p, "location_code":2250, "language_code":"fr",
                 "limit":20, "include_clickstream_data":False, "include_serp_info":False,
                 "requires":"public_canonical_verification_and_budget_reservation"} for p in proposals[:4]],
            "publication_authorized":False, "paid_requests":0}

def main():
    from cook_private_report import Storage, directory, identity, receipt, valid
    from datetime import datetime
    import os
    from zoneinfo import ZoneInfo
    now = datetime.now(ZoneInfo("Europe/Paris"))
    execution = identity(os.environ, now.date())
    run, day, sha = (os.environ[k] for k in ("SOURCE_RUN", "SOURCE_DAY", "SOURCE_SHA"))
    valid(re.fullmatch(r"[1-9][0-9]{0,19}",run) and re.fullmatch(r"[a-f0-9]{40}",sha)
          and date.fromisoformat(day).isoformat()==day and 0 <= (now.date()-date.fromisoformat(day)).days <= 14,
          "invalid or stale source binding")
    expected = {**execution, "date_paris":day, "run_id":run, "workflow_commit":sha}
    store = Storage(os.environ.get("SEO_OPS_STORAGE_TOKEN"))
    root = directory(expected)
    head = store.api("/git/ref/heads/main")["object"]["sha"]
    manifest = json.loads(store.read(root + "/manifest.json", head))
    valid(manifest.get("identity")==expected and manifest.get("status")=="complete", "invalid source manifest")
    entries = [e for e in manifest["reports"] if e.get("file") == "search-console.json"
               and e.get("provider") == "search-console" and e.get("data_kind") == "live-finalized"]
    valid(len(entries)==1, "invalid source receipt")
    item = entries[0]
    saved = store.read(root + "/search-console.json", item["storage_commit"])
    checked = receipt("search-console.json", item["storage_commit"], saved)
    valid(all(item.get(k)==v for k,v in checked.items()), "source digest mismatch")
    report = json.loads(saved)
    valid(report.get("identity")==expected, "source identity mismatch")
    result = shortlist(report, archive_evidence(Path.cwd()))
    valid(result["verified_public_archive_records"]>0, "public evidence missing")
    store.put(root + f"/discovery/run-{execution['run_id']}.json",
              {"source":expected, "execution":execution, "created_at":now.isoformat(), "result":result})
    print("PASS: verified and stored private dynamic discovery; paid requests: 0")

if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("Dynamic discovery rejected invalid source or storage; no private data logged.")
