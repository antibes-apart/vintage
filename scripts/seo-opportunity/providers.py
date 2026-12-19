"""Prepare requests and normalize provider payloads. Deliberately no live transport."""
from datetime import date
from urllib.parse import quote

PROPERTY = "sc-domain:cookandcollect.eu"
LABS_SUGGESTIONS = "https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_suggestions/live"

def suggestion_request(keyword, location_name, language_name):
    if not isinstance(keyword, str) or not keyword.strip() or len(keyword) > 80:
        raise ValueError("Invalid reviewed seed")
    if location_name not in {"France", "Netherlands", "Belgium", "Germany", "Italy", "Spain", "Portugal", "United Kingdom"}:
        raise ValueError("Market not enabled")
    if language_name not in {"French", "Dutch", "German", "Italian", "Spanish", "Portuguese", "English"}:
        raise ValueError("Language not enabled")
    return LABS_SUGGESTIONS, [{"keyword": keyword, "location_name": location_name,
                               "language_name": language_name, "limit": 20,
                               "include_serp_info": False, "include_clickstream_data": False,
                               "include_seed_keyword": True}]

def gsc_request(start, end):
    if date.fromisoformat(start) > date.fromisoformat(end):
        raise ValueError("Invalid Search Console interval")
    return ("https://www.googleapis.com/webmasters/v3/sites/" + quote(PROPERTY, safe="") + "/searchAnalytics/query",
            {"startDate": start, "endDate": end, "dimensions": ["query", "page", "country"],
             "rowLimit": 1000, "dataState": "final", "type": "web"})

def suggestion_aggregates(body, approved_normalized_keys, norm):
    """Only exact reviewed seeds; omit provider text and raw payload."""
    found = {}
    if body.get("status_code") != 20000:
        raise ValueError("DataForSEO result unavailable")
    for task in body.get("tasks") or []:
        if task.get("status_code") != 20000:
            raise ValueError("DataForSEO task failed")
        for result in task.get("result") or []:
            items = list(result.get("items") or [])
            seed = result.get("seed_keyword_data")
            if seed is not None:
                if not isinstance(seed, dict):
                    raise ValueError("Unexpected seed keyword object")
                items.append(seed)
            for item in items:
                key = norm(item.get("keyword") or "")
                if key not in approved_normalized_keys:
                    continue
                volume = (item.get("keyword_info") or {}).get("search_volume")
                difficulty = (item.get("keyword_properties") or {}).get("keyword_difficulty")
                value = {k: v for k, v in (("volume", volume), ("difficulty", difficulty)) if type(v) is int and v >= 0}
                if "difficulty" in value and value["difficulty"] > 100:
                    del value["difficulty"]
                if key in found and value != found[key]:
                    raise ValueError("Conflicting provider values")
                if value:
                    found[key] = value
    return found

def gsc_aggregates(body, approved, norm):
    """Map reviewed exact (query, canonical URL, country) combinations to safe identifiers."""
    result = {}
    for row in body.get("rows", []):
        keys = row.get("keys", [])
        if len(keys) != 3:
            raise ValueError("Unexpected Search Console dimensions")
        review_id = approved.get((norm(keys[0]), keys[1], keys[2]))
        if review_id is None:
            continue
        if review_id in result:
            raise ValueError("Duplicate Search Console row; refine the reviewed matching keys")
        fields = {}
        for k in ("impressions", "clicks", "ctr", "position"):
            val = row.get(k)
            if type(val) not in (int, float) or not 0 <= val < float("inf"):
                raise ValueError(f"Invalid Search Console {k}")
            fields[k] = val
        if fields["clicks"] > fields["impressions"] or fields["ctr"] > 1:
            raise ValueError("Invalid Search Console ratio")
        result[review_id] = fields
    return result
