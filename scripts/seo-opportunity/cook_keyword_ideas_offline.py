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
            and all(isinstance(v,str) for v in k) and k[0] in COOK_RESEARCH_MARKETS and k in OWNER_PRIORITY_LOCALES for k in locales)):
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
        body=[{"keywords":[phrase],"location_code":OWNER_PRIORITY_LOCALES[locale][1],"language_code":locale[1],
               "limit":RESULT_LIMIT,"closely_variants":True,"include_serp_info":False,"include_clickstream_data":False}]
        bodies.append(json.dumps(body,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8"))
    max_estimate=len(bodies)*ESTIMATE_PER_SEED
    if not 0<max_estimate<=ESTIMATE_CYCLE_BOUND:
        raise ValueError("offline keyword estimate exceeds research envelope")
    return OfflineKeywordIdeaPlan(tuple(bodies),max_estimate)
