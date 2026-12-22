"""Rehearse the Cook private two-run boundary; no provider transport exists here."""
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
import hashlib
import json
import math
import os
import re
import sys
import urllib.request
from zoneinfo import ZoneInfo

from cook_private_report import Storage, directory, identity, valid
from cook_dynamic_discovery import DIMS, INTENT_WORDS, archive_evidence, catalog_evidence, landing, terms, valid_query
from cook_research_cycles import cycle_day
from cook_keyword_ideas_offline import OWNER_PRIORITY_LOCALES, RESEARCH_LOCALES, OfflineKeywordIdeaPlan, compile_reviewed_keyword_ideas
from smoke import NoRedirect, REPO

PARIS=ZoneInfo("Europe/Paris")
SHA=lambda s: isinstance(s,str) and re.fullmatch(r"[a-f0-9]{40}",s)
DIGEST=lambda s: isinstance(s,str) and re.fullmatch(r"[a-f0-9]{64}",s)
RUN=lambda s: isinstance(s,str) and re.fullmatch(r"[1-9][0-9]{0,19}",s)
WORKFLOW=".github/workflows/cook-monday-research.yml"

def strict_json(data, *, decimal=False):
    """Reject ambiguous objects and unsupported JSON values before binding."""
    def object_pairs(pairs):
        out={}
        for key,value in pairs:
            valid(key not in out,"ambiguous duplicate JSON key")
            out[key]=value
        return out
    def reject_constant(_):
        raise ValueError("invalid nonfinite JSON token")
    return json.loads(data,object_pairs_hook=object_pairs,parse_constant=reject_constant,
                      parse_float=Decimal if decimal else float)

class ReviewReadOnly:
    """The observer's private storage capability exposes only immutable reads."""
    def __init__(self, storage):
        self._storage=storage
    def read(self,path,commit):
        return self._storage.read(path,commit)

def private_json(store,path,commit,digest):
    valid(SHA(commit) and DIGEST(digest),"invalid immutable report pin")
    body=store.read(path,commit)
    valid(hashlib.sha256(body).hexdigest()==digest,"private artifact digest mismatch")
    result=strict_json(body)
    valid(isinstance(result,dict),"private artifact must be an object")
    return result

def source_event(run, jobs, source):
    valid(str(run.get("id"))==source["run_id"] and run.get("run_attempt")==1
          and run.get("event") in ("workflow_dispatch","issue_comment") and run.get("head_branch")=="main"
          and run.get("head_sha")==source["workflow_commit"] and run.get("path") in (WORKFLOW,WORKFLOW+"@main",WORKFLOW+"@refs/heads/main")
          and run.get("repository",{}).get("full_name")==REPO
          and run.get("actor",{}).get("login")=="antibes-apart"
          and run.get("status")=="completed" and run.get("conclusion")=="success","bad source run")
    if run["event"]=="issue_comment":
        from cook_operator_command import owner, REPO_ID
        valid(owner(run.get("actor")) and owner(run.get("triggering_actor"))
              and run["repository"].get("id")==REPO_ID,"unverified operator source")
    states={}
    for job in jobs:
        valid(isinstance(job,dict) and job.get("name") not in states,"bad source jobs")
        states[job.get("name")]=job.get("conclusion")
    valid(all(states.get(k)=="success" for k in ("test","gsc","select"))
          and states.get("research")=="skipped","source not proposals-only")

@dataclass(frozen=True)
class VerifiedReviewedKeywordInputs:
    source_run: str
    source_workflow_commit: str
    cycle: str
    review_commit: str
    review_sha256: str
    private_owner_urls: tuple[str|None,...]=field(repr=False)
    offline: OfflineKeywordIdeaPlan=field(repr=False)
    locales: tuple[tuple[str,str],...]=field(repr=False)
    owner_languages: tuple[str|None,...]=field(default=(),repr=False)
    discovery_flags: tuple[bool,...]=field(default=(),repr=False)

PRIORITY_DISPOSITION="owner_priority_existing_target"
# Recipe/instruction intent cannot become shopping just because a maker is named.
FOOD_INSTRUCTION=frozenset("recette recettes ingredient ingredients recette-etape cuisiner preparer preparation temps thermomix calories recipe recipes ingredient ingredients preparation cooking homemade howto".split())
# Broad descriptors do not by themselves establish product or maker identity.
PRIORITY_GENERIC=frozenset("service services set appareil ensemble kit complet complete lot piece morceaux vintage fonte emaille emaillee".split())
PRIORITY_INTENTS_EN={
    "buy":frozenset("buy buying price sale used vintage purchase".split()),
    "identify_date":frozenset("identify identification dating date age".split()),
    "fit":frozenset("fit fits compatible compatibility replacement replace".split()),
    "compare":frozenset("compare compares comparison difference differences vs versus".split()),
}
PRIORITY_MODIFIERS={language:frozenset().union(*vocab.values()) for language,vocab in
                    (("fr",INTENT_WORDS),("en",PRIORITY_INTENTS_EN))}
DEFAULT_LOCALE=("FR","fr")
MAX_PRIORITY_LOCALES=2

def priority_identity(phrase,language):
    return frozenset(terms(phrase))-PRIORITY_MODIFIERS[language]

def priority_intent(phrase,language):
    if not valid_query(phrase):
        return None,frozenset()
    words=frozenset(terms(phrase))
    dictionary=INTENT_WORDS if language=="fr" else PRIORITY_INTENTS_EN
    classes={name for name,vocab in dictionary.items() if words & vocab}
    identifying=priority_identity(phrase,language)
    if len(identifying-PRIORITY_GENERIC)<2 or bool(words&FOOD_INSTRUCTION) or len(classes)!=1:
        return None,identifying
    return next(iter(classes)),identifying

def priority_owner(store,root,entry,source,today,service_day,proposal,evidence_root,website_commit,locale):
    """Independently verify one privately reviewed out-of-rank existing owner."""
    url=entry["canonical"]
    phrase=entry["phrase"]
    record=entry["stock_or_archive_record"]
    kind=entry["intent"]
    language=locale[1]
    country,_=OWNER_PRIORITY_LOCALES[locale]
    valid(evidence_root is not None and SHA(website_commit) and entry["website_commit"]==website_commit
          and today==service_day==date.fromisoformat(source["date_paris"])
          and landing(url,language=language) and valid_query(phrase)
          and phrase==" ".join(phrase.casefold().split()),"invalid owner-priority scope or checkout")
    matched_intent,identifying=priority_intent(phrase,language)
    valid(matched_intent is not None and matched_intent==kind
          and isinstance(record,str),"generic or unsupported owner-priority intent")
    if kind=="buy":
        valid(url.startswith(f"https://cookandcollect.eu/{language}/collection/")
              and record=="catalog:"+url.rsplit("/",1)[1].removesuffix(".html"),
              "owner-priority purchase lacks exact catalogue scope")
        facts=catalog_evidence(evidence_root,language=language)
    elif kind in {"identify_date","fit","compare"}:
        valid(url.startswith(f"https://cookandcollect.eu/{language}/archive/")
              and record=="archive/"+url.rsplit("/",1)[1].removesuffix(".html")+"/info.json",
              "owner-priority research lacks exact archive scope")
        facts=archive_evidence(evidence_root,language=language)
    else:
        raise ValueError("unsupported owner-priority intent")
    matches=[f for f in facts if f.get("record")==record and f.get("reference_route")==url
             and identifying<=set(terms(f["title"]))]
    valid(len(matches)==1,"owner-priority catalog or archive evidence is absent or mismatched")

    report=private_json(store,root+"/search-console.json",proposal["gsc_commit"],entry["gsc_sha256"])
    valid(report.get("identity")==source and report.get("data_kind")=="live-finalized"
          and report.get("provider")=="search-console" and report.get("property")=="sc-domain:cookandcollect.eu",
          "owner-priority report is not this finalized Cook source")
    captured=datetime.fromisoformat(report["captured_at_utc"])
    valid(captured.utcoffset() is not None and captured.astimezone(PARIS).date()==today,
          "owner-priority report is not freshly captured")
    data=report["data"]
    period_name=entry["gsc_period"]
    valid(data["dimensions"]==DIMS and period_name in ("week","current"),"invalid owner-priority report scope")
    period=data["periods"][period_name]
    final=date.fromisoformat(data["final_through"])
    valid(period["end"]==data["final_through"] and 0<=(today-final).days<=4
          and (final-date.fromisoformat(period["start"])).days==(6 if period_name=="week" else 27)
          and type(period["at_limit"]) is bool,"owner-priority finalized window is stale or malformed")
    matching=[r for r in period["rows"] if isinstance(r,dict) and isinstance(r.get("keys"),list)
              and len(r["keys"])==4 and isinstance(r["keys"][0],str)
              and " ".join(r["keys"][0].casefold().split())==phrase
              and r["keys"][1:3]==[url,country] and r["keys"][3] in ("DESKTOP","MOBILE","TABLET")]
    devices={r["keys"][3] for r in matching}
    valid(matching and len(matching)==len(devices)
          and all(type(r.get("impressions")) in (int,float) and math.isfinite(r["impressions"])
                  and r["impressions"]>0 for r in matching),
          "owner-priority term has no unique positive exact localized query/page observation")
    return url

DISCOVERY_DISPOSITION="localized_discovery_research_only"
# Obvious recipe/instruction words are not useful cookware discovery seeds.
# Translation relevance is reviewed in the private handoff; the runtime does
# not claim it can infer semantic identity across arbitrary languages.
NATIVE_FOOD=frozenset("rezept rezepte zutaten recept recepten ingredienten ricetta ricette ingredienti receta recetas ingredientes receita receitas receitas reteta retete ingrediente przepis przepisy skladniki recepty ingredience receptura suroviny hozzavalok".split())

def discovery_owner(store,root,entry,source,today,service_day,proposal,evidence_root,website_commit,locale):
    """Review-only cross-locale exploration without an exact existing query requirement.

    Binds a native research phrase and reviewed translation to a real existing
    FR/EN owner. The owner is evidence, not a new page or target for publication.
    Market observations describe returned rows only, not market demand.
    """
    language=entry["evidence_language"]
    url=entry["canonical"]
    phrase=entry["phrase"]
    evidence_phrase=entry["evidence_phrase"]
    country,_=RESEARCH_LOCALES[locale]
    record=entry["stock_or_archive_record"]
    kind=entry["intent"]
    valid(evidence_root is not None and SHA(website_commit) and entry["website_commit"]==website_commit
          and today==service_day==date.fromisoformat(source["date_paris"])
          and language in ("fr","en") and landing(url,language=language),
          "invalid discovery evidence owner or checkout")
    valid(valid_query(phrase) and phrase==" ".join(phrase.lower().split())
          and valid_query(evidence_phrase) and evidence_phrase==" ".join(evidence_phrase.casefold().split())
          and entry["native_review"]=="agent_reviewed_native_intent"
          and isinstance(entry["distinct_question"],str) and 15<=len(entry["distinct_question"].strip())<=500
          and not (set(terms(phrase)) & (FOOD_INSTRUCTION|NATIVE_FOOD)),
          "invalid native discovery phrase or review")
    matched_intent,identifying=priority_intent(evidence_phrase,language)
    valid(matched_intent==kind and isinstance(record,str),"unsupported translated evidence intent")
    if kind=="buy" and record.startswith("catalog:"):
        valid(url.startswith(f"https://cookandcollect.eu/{language}/collection/")
              and record=="catalog:"+url.rsplit("/",1)[1].removesuffix(".html"),
              "discovery purchase lacks current regular catalogue evidence")
        facts=catalog_evidence(evidence_root,language=language)
    elif kind in {"buy","identify_date","fit","compare"} and record.startswith("archive/"):
        # A sold archive specimen can support market-demand exploration, never
        # current availability or a commercial recommendation.
        valid(url.startswith(f"https://cookandcollect.eu/{language}/archive/")
              and record=="archive/"+url.rsplit("/",1)[1].removesuffix(".html")+"/info.json",
              "discovery identification lacks exact archive evidence")
        facts=archive_evidence(evidence_root,language=language)
    else:
        raise ValueError("unsupported discovery intent")
    matches=[f for f in facts if f.get("record")==record and f.get("reference_route")==url
             and identifying<=set(terms(f["title"]))]
    valid(len(matches)==1,"discovery evidence photo/record or translated identity missing")

    # Each explicitly reviewed semantic anchor must occur in the native phrase
    # and in the translated identifying tokens; the source itself was checked above.
    # This permits native generic material/shape intent and brand-specific words
    # without using the provider to send unrelated or private source descriptions.
    anchors=entry["semantic_anchors"]
    valid(isinstance(anchors,list) and 1<=len(anchors)<=3,"missing semantic anchor review")
    bound=set()
    for anchor in anchors:
        valid(isinstance(anchor,dict) and set(anchor)=={"native","evidence"}
              and all(isinstance(v,str) and 1<=len(v)<=100 for v in anchor.values()),
              "bad reviewed semantic anchor")
        native=set(terms(anchor["native"]))
        evidence=set(terms(anchor["evidence"]))
        valid(native and evidence and native<=set(terms(phrase)) and evidence<=identifying
              and not (bound & evidence),"unbound or repeated reviewed semantic anchor")
        bound.update(evidence)
    valid(len(bound)>=2,"discovery needs two source identifying terms")

    report=private_json(store,root+"/search-console.json",proposal["gsc_commit"],entry["gsc_sha256"])
    valid(report.get("identity")==source and report.get("data_kind")=="live-finalized"
          and report.get("provider")=="search-console" and report.get("property")=="sc-domain:cookandcollect.eu",
          "wrong discovery GSC source")
    captured=datetime.fromisoformat(report["captured_at_utc"])
    valid(captured.utcoffset() is not None and captured.astimezone(PARIS).date()==today,"stale discovery collection")
    data=report["data"]
    period_name=entry["gsc_period"]
    valid(data["dimensions"]==DIMS and period_name in ("week","current"),"invalid discovery GSC scope")
    period=data["periods"][period_name]
    final=date.fromisoformat(data["final_through"])
    valid(period["end"]==data["final_through"] and 0<=(today-final).days<=4
          and (final-date.fromisoformat(period["start"])).days==(6 if period_name=="week" else 27)
          and type(period["at_limit"]) is bool and isinstance(period["rows"],list),
          "invalid discovery finalized window")
    observed=any(isinstance(r,dict) and isinstance(r.get("keys"),list) and len(r["keys"])==4
                 and r["keys"][2]==country and type(r.get("impressions")) in (int,float)
                 and math.isfinite(r["impressions"]) and r["impressions"]>0 for r in period["rows"])
    expected="observed_in_returned_market_rows" if observed else "not_observed_in_returned_market_rows"
    valid(entry["market_observation"]==expected,"incorrect discovery market observation; no demand inference")
    return url,language

LOCALIZED_DISPOSITION="localized_existing_target"

def match_automatic_evidence(supplement,entry):
    valid(isinstance(supplement,dict) and supplement.get("schema")=="cook-private-localized-observation/1"
          and supplement.get("paid_dispatch_enabled") is False
          and supplement.get("publication_authorized") is False,"missing sealed localized observations")
    matches=[]
    for group in supplement["markets"]:
        if (group["market"],group["language"])!=(entry["market"],entry["language"]):
            continue
        for item in group["ranked_seeds"]:
            if all(item.get(k)==entry[k] for k in ("phrase","canonical","intent","market","language","gsc_period")) \
                    and item.get("record")==entry["stock_or_archive_record"]:
                matches.append(item)
    valid(len(matches)==1,"localized review does not match exactly one sealed candidate")

def prepare_review(store, source, cycle, proposal_pin, review_pin, today, *, evidence_root=None, website_commit=None, round_no=None):
    day=source["date_paris"]
    valid(RUN(source["run_id"]) and SHA(source["workflow_commit"]) and source["attempt"]==1
          and source["source_repo"]==REPO and source["project"]=="cook-and-collect"
          and re.fullmatch(r"\d{4}-\d{2}-\d{2}",day) and 0<=(today-date.fromisoformat(day)).days<=7,
          "bad source or cycle")
    service_day=cycle_day(cycle)
    valid(0<=(service_day-today).days<=7
          and 0<=(service_day-date.fromisoformat(day)).days<=7,"cycle outside review window")
    root=directory(source)
    proposal=private_json(store,root+"/proposal-receipt.json",*proposal_pin)
    valid(proposal.get("schema")=="cook-private-proposal-receipt/1" and proposal.get("identity")==source
          and proposal.get("paid_requests")==0 and SHA(proposal.get("gsc_commit")),"bad proposal receipt")
    disc=private_json(store,root+"/discovery.json",proposal["discovery_commit"],proposal["discovery_sha256"])
    valid(disc.get("identity")==source and disc["selection"].get("paid_requests")==0,"bad proposal report")
    plan=disc["selection"]["primary_seed_plan"]
    valid(plan.get("schema")=="cook-private-seed-plan/1" and plan.get("paid_dispatch_enabled") is False
          and plan.get("mode")=="review_only_no_spend" and plan.get("endpoint")=="keyword_ideas/live"
          and (plan.get("market"),plan.get("language"),plan.get("location_code"))==("FR","fr",2250),"bad seed plan")
    allowed={}
    for item in plan["ranked_seeds"]:
        phrase=item["phrase"]
        valid(isinstance(phrase,str) and 2<=len(phrase)<=100 and phrase not in allowed
              and item.get("market")=="FR" and item.get("language")=="fr"
              and isinstance(item.get("evidence"),list) and item["evidence"],"bad proposal seed")
        allowed[phrase]=item
    valid(len(allowed)<=4,"proposal seed bound")
    valid(round_no in (None,1,2,3),"invalid review round")
    suffix=f"-r{round_no}" if round_no else ""
    reviewed=private_json(store,root+"/reviews/"+cycle+suffix+".json",*review_pin)
    if round_no:
        valid(type(reviewed.get("round")) is int and reviewed["round"]==round_no,"wrong round review")
    valid(reviewed.get("schema")=="cook-private-reviewed-seeds/1" and reviewed.get("purpose")=="dot_review_no_spend"
          and reviewed.get("source_identity")==source and reviewed.get("cycle")==cycle
          and reviewed.get("proposal_commit")==proposal_pin[0] and reviewed.get("proposal_sha256")==proposal_pin[1]
          and reviewed.get("market")=="FR" and reviewed.get("language")=="fr"
          and reviewed.get("paid_dispatch_authorized") is False,"bad review binding")
    chosen=reviewed["approved_seeds"]
    valid(isinstance(chosen,list) and 0<len(chosen)<=4,"review seed count")
    seen=set()
    owners=[]
    priority_locales=set()
    locales=[]
    owner_languages=[]
    discovery_flags=[]
    ranked_count=0
    for number,entry in enumerate(chosen):
        valid(isinstance(entry,dict),"bad reviewed seed entry")
        fields={"phrase","review_reason"} | ({"disposition"} if "disposition" in entry else set())
        if entry.get("disposition")=="new_intent_research_only":
            fields|={"distinct_question","new_intent_evidence","overlap_review"}
        priority=entry.get("disposition")==PRIORITY_DISPOSITION
        localized=entry.get("disposition")==LOCALIZED_DISPOSITION
        discovery_only=entry.get("disposition")==DISCOVERY_DISPOSITION
        locale=DEFAULT_LOCALE
        if priority or localized or discovery_only:
            fields|={"canonical","intent","stock_or_archive_record","website_commit","gsc_period","gsc_sha256","market","language"}
            locale=(entry.get("market"),entry.get("language"))
            valid(all(isinstance(x,str) for x in locale) and locale in (RESEARCH_LOCALES if discovery_only else OWNER_PRIORITY_LOCALES),
                  "unsupported reviewed market and language")
        if discovery_only:
            fields|={"evidence_language","evidence_phrase","native_review","distinct_question","semantic_anchors","market_observation"}
        valid(set(entry)==fields and isinstance(entry["phrase"],str) and (priority or localized or discovery_only or entry["phrase"] in allowed)
              and (locale,entry["phrase"]) not in seen and isinstance(entry["review_reason"],str)
              and 10<=len(entry["review_reason"].strip())<=500,"unreviewed or duplicate seed")
        seen.add((locale,entry["phrase"]))
        locales.append(locale)
        discovery_flags.append(discovery_only)
        if discovery_only:
            owner,language=discovery_owner(store,root,entry,source,today,service_day,proposal,evidence_root,website_commit,locale)
            owners.append(owner)
            owner_languages.append(language)
            continue
        owner_languages.append(locale[1])
        if priority:
            language=locale[1]
            valid(number==len(priority_locales)<MAX_PRIORITY_LOCALES and locale not in priority_locales
                  and (locale!=DEFAULT_LOCALE or all(priority_identity(p,language)!=priority_identity(entry["phrase"],language)
                                                    for p in allowed)),
                  "owner-priority locale entries must be distinct and first")
            owners.append(priority_owner(store,root,entry,source,today,service_day,proposal,evidence_root,website_commit,locale))
            priority_locales.add(locale)
            continue
        if localized:
            match_automatic_evidence(disc["selection"].get("localized_automatic_observations"),entry)
            owners.append(priority_owner(store,root,entry,source,today,service_day,proposal,evidence_root,website_commit,locale))
            continue
        ranked_count+=1
        item=allowed[entry["phrase"]]
        disposition=entry.get("disposition","existing_target")
        valid(disposition in ("existing_target","new_intent_research_only"),"unreviewed target disposition")
        if disposition=="new_intent_research_only":
            refs=entry["new_intent_evidence"]
            seen_refs={ref.get("record") for ref in item["evidence"] if isinstance(ref,dict)}
            question=entry["distinct_question"]
            valid(item.get("intent_disposition")=="review_possible_distinct_intent_no_new_url_approved"
                  and entry["overlap_review"]=="distinct_question_no_existing_owner_not_an_access_fallback"
                  and isinstance(question,str) and 15<=len(question.strip())<=500
                  and isinstance(refs,list) and 1<=len(refs)<=4
                  and all(isinstance(ref,str) and ref in seen_refs for ref in refs)
                  and len(set(refs))==len(refs),"new intent lacks an independent distinct-owner review")
            owners.append(None)
        else:
            url=item.get("observed_landing_page")
            valid(landing(url),"review lacks an exact public canonical candidate")
            owners.append(url)
    valid(ranked_count<=len(allowed),"ranked review seed count")
    phrases=tuple(entry["phrase"] for entry in chosen)
    offline=(compile_reviewed_keyword_ideas(phrases,locales=tuple(locales)) if any(i!=DEFAULT_LOCALE for i in locales)
             else compile_reviewed_keyword_ideas(phrases))
    valid(offline.provider_dispatch_enabled is False and len(offline.request_bodies)==len(seen),"unexpected offline request count")
    return VerifiedReviewedKeywordInputs(source["run_id"],source["workflow_commit"],cycle,*review_pin,tuple(owners),offline,tuple(locales),tuple(owner_languages),tuple(discovery_flags))

def read_review(store, source, cycle, proposal_pin, review_pin, today, *, evidence_root=None, website_commit=None):
    exact=prepare_review(store,source,cycle,proposal_pin,review_pin,today,evidence_root=evidence_root,website_commit=website_commit)
    return len(exact.offline.request_bodies) # no private bytes go to the observer

def github_json(token,path):
    valid(token and "\n" not in token and "\r" not in token,"missing source verifier")
    client=urllib.request.build_opener(NoRedirect())
    req=urllib.request.Request("https://api.github.com/repos/"+REPO+path,headers={
        "Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    with client.open(req,timeout=15) as result:
        valid(result.status==200,"GitHub source status")
        body=result.read(1000001)
    valid(len(body)<=1000000,"GitHub source response too large")
    return strict_json(body)

def source_context(env,today):
    here=identity(env,today)
    return verify_source_for(env,today,here)

def verify_source_for(env,today,here):
    source={**here,"run_id":env["SOURCE_RUN"],"workflow_commit":env["SOURCE_SHA"],"date_paris":env["SOURCE_DAY"]}
    valid(RUN(source["run_id"]) and SHA(source["workflow_commit"]) and source["run_id"]!=here["run_id"],"bad separate run")
    token=env["GITHUB_TOKEN"]
    base="/actions/runs/"+source["run_id"]
    run=github_json(token,base)
    jobs=github_json(token,base+"/attempts/1/jobs?per_page=30")
    valid(type(jobs.get("total_count")) is int and jobs["total_count"]==len(jobs["jobs"])<=30,"source job count")
    source_event(run,jobs["jobs"],source)
    return here,source

def main(env):
    today=datetime.now(PARIS).date()
    valid(env["REVIEW_ACK"]=="COOK_REVIEW_ONLY","review-only acknowledgement required")
    here,source=source_context(env,today)
    count=read_review(ReviewReadOnly(Storage(env.get("SEO_OPS_STORAGE_TOKEN"))),source,env["TARGET_CYCLE"],
         (env["PROPOSAL_COMMIT"],env["PROPOSAL_SHA256"]),(env["REVIEW_COMMIT"],env["REVIEW_SHA256"]),today,
         evidence_root=os.getcwd(),website_commit=here["workflow_commit"])
    print(f"PASS: privately validated {count} reviewed seed(s), paid_requests=0.")

if __name__=="__main__":
    try:
        main(os.environ)
    except Exception:
        sys.exit("Cook reviewed seed handoff rejected an unverified receipt. No seed data or paid calls.")
