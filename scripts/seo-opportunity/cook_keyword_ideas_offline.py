"""Offline-only construction for Cook's already reviewed Keyword Ideas subset."""
from dataclasses import dataclass, field
import json
import unicodedata

from cook_dynamic_discovery import terms, valid_query

ENDPOINT="https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live"
LOCATION_CODE=2250
LANGUAGE_CODE="fr"
# Google Labs provider locale: reviewed against official supported locations CSV 2026-11-02.
# Limit to the product/archive languages supported by current repository evidence.
# Owner's study scope; eligibility additionally needs a provider-supported pair
# and a verified product/archive route in the corresponding language.
COOK_RESEARCH_COUNTRIES={
    "GB":"gbr","IE":"irl","FR":"fra","BE":"bel","NL":"nld","LU":"lux","DE":"deu","AT":"aut","CH":"che",
    "PL":"pol","CZ":"cze","SK":"svk","HU":"hun","RO":"rou","ES":"esp","PT":"prt","IT":"ita",
}
COOK_RESEARCH_MARKETS=frozenset(COOK_RESEARCH_COUNTRIES)
OWNER_PRIORITY_LOCALES={("FR","fr"):("fra",2250),("BE","fr"):("bel",2056),("CH","fr"):("che",2756),
                        ("GB","en"):("gbr",2826),("IE","en"):("irl",2372)}
# Official Google Labs locations/languages CSV (2026-11-02), verified
# 2026-12-22: SHA256 4634f2437cca5cd8edb773114dfe6bc9e89864d9b8b5154f246901b09bf8a6b3.
# https://docs.dataforseo.com/v3/dataforseo_labs/locations_and_languages/
# Luxembourg remains in GSC coverage but is absent from the provider CSV.
# Existing localized-owner evidence remains FR/EN; research queries may have
# a different native locale after an explicitly reviewed discovery binding.
RESEARCH_LOCALES={
    ("AT","de"):("aut",2040),("BE","fr"):("bel",2056),("BE","nl"):("bel",2056),
    ("BE","de"):("bel",2056),("CZ","cs"):("cze",2203),("FR","fr"):("fra",2250),
    ("DE","de"):("deu",2276),("HU","hu"):("hun",2348),("IE","en"):("irl",2372),
    ("IT","it"):("ita",2380),("NL","nl"):("nld",2528),("PL","pl"):("pol",2616),
    ("PT","pt"):("prt",2620),("RO","ro"):("rou",2642),("SK","sk"):("svk",2703),
    ("ES","es"):("esp",2724),("CH","de"):("che",2756),("CH","fr"):("che",2756),
    ("CH","it"):("che",2756),("GB","en"):("gbr",2826),
}
MAX_SEEDS=4
RESULT_LIMIT=20
BASE_MICRO_USD=12_000
PER_RESULT_MICRO_USD=120
ESTIMATE_PER_SEED=BASE_MICRO_USD+RESULT_LIMIT*PER_RESULT_MICRO_USD
ESTIMATE_CYCLE_BOUND=60_000

@dataclass(frozen=True)
class OfflineKeywordIdeaPlan:
    # Even debug repr and callers inspecting the safe counts must not see seeds.
    request_bodies: tuple[bytes,...]=field(repr=False)
    estimated_max_micro_usd: int
    provider_dispatch_enabled: bool=False

def compile_reviewed_keyword_ideas(seeds, *, locales=None):
    """Compile in memory after private receipt validation. Never authorizes I/O."""
    if type(seeds) is not tuple or not 1<=len(seeds)<=MAX_SEEDS:
        raise ValueError("reviewed keyword count out of bounds")
    locales=(('FR','fr'),)*len(seeds) if locales is None else locales
    if (type(locales) is not tuple or len(locales)!=len(seeds) or not all(type(k) is tuple and len(k)==2
            and all(isinstance(v,str) for v in k) and k[0] in COOK_RESEARCH_MARKETS and k in RESEARCH_LOCALES for k in locales)):
        raise ValueError("unsupported reviewed keyword locale")
    bodies=[]
    seen=set()
    for phrase,locale in zip(seeds,locales):
        if (not valid_query(phrase)
            or any(unicodedata.category(c).startswith("C") or not (c.isalnum() or c in " '-’") for c in phrase)
            or phrase!=" ".join(phrase.split())):
            raise ValueError("unsupported reviewed phrase shape")
        # No accent/case/spacing version of the same identity may be billed
        # twice; the actual request does not replace the reviewed phrase.
        key=locale,terms(phrase)
        if key in seen:
            raise ValueError("duplicate reviewed keyword identity")
        seen.add(key)
        body=[{"keywords":[phrase],"location_code":RESEARCH_LOCALES[locale][1],"language_code":locale[1],
               "limit":RESULT_LIMIT,"closely_variants":True,"include_serp_info":False,"include_clickstream_data":False}]
        bodies.append(json.dumps(body,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8"))
    max_estimate=len(bodies)*ESTIMATE_PER_SEED
    if not 0<max_estimate<=ESTIMATE_CYCLE_BOUND:
        raise ValueError("offline keyword estimate exceeds research envelope")
    return OfflineKeywordIdeaPlan(tuple(bodies),max_estimate)
