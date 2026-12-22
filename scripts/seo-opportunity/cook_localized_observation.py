"""Private, no-spend localized observation supplement to the legacy FR shortlist."""
from collections import defaultdict
from datetime import date
import math
from urllib.parse import urlsplit

from cook_dynamic_discovery import DIMS, archive_evidence, catalog_evidence, landing, terms
from cook_keyword_ideas_offline import COOK_RESEARCH_COUNTRIES, OWNER_PRIORITY_LOCALES, RESEARCH_LOCALES
from cook_reviewed_seed_handoff import priority_intent
from cook_private_report import valid

def localized_observation(report, root, *, evidence=None):
    """Rank qualified candidates by market×language, without an evergreen priority topic."""
    valid(report.get("provider")=="search-console" and report.get("data_kind")=="live-finalized"
          and report.get("property")=="sc-domain:cookandcollect.eu","invalid localized observation source")
    data=report["data"]
    final=date.fromisoformat(data["final_through"])
    valid(data["dimensions"]==DIMS,"invalid localized observation dimensions")
    windows={}
    for name,length in (("current",27),("week",6)):
        periods=[p for p in data["periods"].values() if p["end"]==data["final_through"]
                 and (final-date.fromisoformat(p["start"])).days==length]
        valid(len(periods)<=1 and (name!="current" or len(periods)==1),"ambiguous localized finalized window")
        if periods:
            period=periods[0]
            valid(type(period["at_limit"]) is bool and isinstance(period["rows"],list),
                  "invalid localized finalized window")
            windows[name]=period
    by_country={}
    for (market,language),(country,code) in OWNER_PRIORITY_LOCALES.items():
        by_country.setdefault(country,{})[language]=(market,code)
    if evidence is None:
        evidence={lang:(catalog_evidence(root,language=lang),archive_evidence(root,language=lang))
                  for lang in ("fr","en")}
    facts={}
    for lang,(stock,archive) in evidence.items():
        facts[lang]={}
        for source,label in ((stock,"available_regular_snapshot"),(archive,"photo_pinned_archive")):
            for fact in source:
                url=fact["reference_route"]
                if landing(url,language=lang):
                    valid(url not in facts[lang],"duplicate localized evidence owner")
                    facts[lang][url]=(fact["record"],label,set(terms(fact["title"])))
    grouped={}
    for window,period in windows.items():
        seen=set()
        for row in period["rows"]:
            q,url,country,device=row["keys"]
            if not isinstance(q,str) or not isinstance(url,str) or country not in by_country:
                continue
            if not url.startswith("https://cookandcollect.eu/"):
                continue
            lang=urlsplit(url).path.split("/")[1:2]
            if not lang or lang[0] not in by_country[country] or not landing(url,language=lang[0]):
                continue
            lang=lang[0]
            supported=facts.get(lang,{}).get(url)
            if supported is None:
                continue
            record,kind,title=supported
            q=" ".join(q.casefold().split())
            intent,identity=priority_intent(q,lang)
            if intent is None or not identity<=title or (kind=="available_regular_snapshot")!=(intent=="buy"):
                continue
            imp,clk=row["impressions"],row["clicks"]
            valid(type(imp) in (float,int) and math.isfinite(imp) and type(clk) in (float,int) and math.isfinite(clk)
                  and 0<=clk<=imp and device in ("DESKTOP","MOBILE","TABLET"),"invalid localized metrics")
            market,code=by_country[country][lang]
            key=(market,lang,q,url)
            # If whitespace/case folding would combine ambiguous same-device
            # records, exclude the duplicate rather than inflate the counts.
            if imp==0 or (key,device) in seen:
                continue
            seen.add((key,device))
            item=grouped.setdefault(key,{"market":market,"language":lang,"location_code":code,"phrase":q,
                "canonical":url,"intent":intent,"record":record,"evidence_kind":kind,"_windows":defaultdict(lambda:[0,0]),
                "_identity":identity})
            item["_windows"][window][0]+=imp
            item["_windows"][window][1]+=clk
    by_locale={}
    for item in grouped.values():
        observed=item.pop("_windows")
        window="current" if "current" in observed else "week"
        imp,clk=observed[window]
        evidence_period=windows[window]
        item.update({"gsc_period":window,"observed_impressions":imp,"observed_clicks":clk,
                     "at_row_limit":evidence_period["at_limit"]})
        by_locale.setdefault((item["market"],item["language"]),[]).append(item)
    markets=[]
    for (market,lang),items in sorted(by_locale.items()):
        # Do not sum overlapping time windows. Sample evidence below the
        # default French cut is useful for review, not a market-demand estimate.
        items.sort(key=lambda i:(-i["observed_impressions"],-i["observed_clicks"],i["phrase"],i["canonical"]))
        unique=[]; known=set()
        for item in items:
            identity=item.pop("_identity")
            if identity in known:
                continue
            known.add(identity); unique.append(item)
            if len(unique)==4:
                break
        markets.append({"market":market,"language":lang,"ranked_seeds":unique})
    coverage=[]
    ranked={(m["market"],m["language"]):len(m["ranked_seeds"]) for m in markets}
    observed={code:dict() for code in COOK_RESEARCH_COUNTRIES.values()}
    for name,p in windows.items():
        by_country={code:{"rows":0,"impressions":0,"clicks":0,"site_locale_prefix_rows":defaultdict(int),
                          "at_row_limit":p["at_limit"]} for code in observed}
        for row in p["rows"]:
            _,url,country,_=row["keys"]
            if country not in by_country:
                continue
            imp,clk=row["impressions"],row["clicks"]
            valid(type(imp) in (float,int) and math.isfinite(imp) and type(clk) in (float,int) and math.isfinite(clk)
                  and 0<=clk<=imp,"invalid localized coverage metrics")
            agg=by_country[country]
            agg["rows"]+=1
            agg["impressions"]+=imp
            agg["clicks"]+=clk
            if isinstance(url,str) and url.startswith("https://cookandcollect.eu/"):
                code=urlsplit(url).path.split("/")[1:2]
                if code and code[0] in ("fr","en","nl","de","es","pt","it","ro","pl","cs","sk","hu"):
                    agg["site_locale_prefix_rows"][code[0]]+=1
        for country,facts in by_country.items():
            facts["site_locale_prefix_rows"]=dict(facts["site_locale_prefix_rows"])
            observed[country][name]=facts
    for market,country in sorted(COOK_RESEARCH_COUNTRIES.items()):
        supported=sorted(lang for index,lang in OWNER_PRIORITY_LOCALES if index==market)
        pairs={lang:ranked[market,lang] for lang in supported if (market,lang) in ranked}
        counts=observed[country]
        row_status=("review_candidate_available" if pairs else "observed_without_eligible_target"
                    if any(w["rows"] for w in counts.values()) else "not_observed_in_export")
        coverage.append({"market":market,"gsc_country":country,"windows":counts,"status":row_status,
                         "supported_exact_review_languages":supported,
                         "supported_research_languages":sorted(lang for index,lang in RESEARCH_LOCALES if index==market),
                         "eligible_candidates_by_language":pairs})
    return {"schema":"cook-private-localized-observation/1","markets":markets,"market_coverage":coverage,
            "paid_dispatch_enabled":False,"publication_authorized":False}
