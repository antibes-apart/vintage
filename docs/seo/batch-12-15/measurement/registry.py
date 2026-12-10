#!/usr/bin/env python3
"""Read-only public sitemap and localized entity — URL association report."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
import xml.etree.ElementTree as ET

BASE = "https://cookandcollect.eu"
SITEMAPS = ("sitemap.xml", "sitemap-archive.xml")
LOCALES = ("fr", "en", "nl", "de", "it", "es", "pt")
MARKETS = {"fr":["FR", "BE/fr"], "en":["international_support"], "nl":["NL", "BE/nl"],
           "de":["DE"], "it":["IT"], "es":["ES"], "pt":["PT"]}
# Different approaches stay siblings, never alternates merely for sharing a subject.
ENTITIES = {
 "champagne-maker-identification": {"fr":"vintage-french-champagne-buckets", "en":"vintage-french-champagne-buckets", "de":"champagnerkuehler-vintage-stempel", "it":"secchiello-champagne-vintage-marchi"},
 "copper-tinning-identification": {"fr":"vintage-french-copper-cookware", "en":"vintage-french-copper-cookware", "nl":"vintage-koperen-pannen-vertind-of-onvertind", "de":"alte-kupferpfanne-verzinnt-oder-unverzinnt", "it":"casseruola-rame-vintage-stagnata-o-non-stagnata", "es":"cazo-cobre-antiguo-estanado-o-sin-estanar", "pt":"tacho-cobre-antigo-estanhado-ou-sem-estanho"},
 "cousances-doufeu-buying": {"fr":"shop:vintage-cousances", "en":"shop:vintage-cousances", "nl":"cousances-doufeu"},
 "le-creuset-dating": {"fr":"le-creuset-dating-guide", "en":"le-creuset-dating-guide"},
 "le-creuset-number-25-dimensions": {"en":"vintage-le-creuset-25-dimensions"},
 "cousances-number-24-dimensions": {"fr":"cocotte-cousances-24-dimensions"},
 "nomar-identification": {"fr":"cocotte-nomar-identification"},
 "staub-tealight-identification": {"fr":"chauffe-plat-staub-bougies-identification"},
 "le-creuset-fondue": {"fr":"pieces-service-fondue-le-creuset-vintage", "en":"vintage-le-creuset-fondue-sets"},
}
LOCAL_INTENT = {
 "nl":{"copper-tinning-identification":"vertind/onvertind via de binnenkant; inhoud en conditie; NL en Vlaanderen gebruiken samen dezelfde route", "cousances-doufeu-buying":"braadpan en gietijzeren kookpot; beoordeel deksel en voorraad; geen afzonderlijke BE/nl-route"},
 "de":{"copper-tinning-identification":"alte Kupferpfanne: verzinnt oder unverzinnt; Innenfläche prüfen, keine Aussage zum Material nur anhand der Farbe", "champagne-maker-identification":"Herstellerstempel am Boden getrennt vom Champagnerhaus-Logo"},
 "it":{"copper-tinning-identification":"casseruola di rame stagnata: distinguere la superficie interna dalla firma del fabbricante", "champagne-maker-identification":"secchiello: separare logo della maison e punzone sul fondo"},
 "es":{"copper-tinning-identification":"cazo de cobre antiguo estañado: el interior y el sello no demuestran la misma cosa"},
 "pt":{"copper-tinning-identification":"tacho de cobre antigo: estanhagem, leitura do interior e limitações da fotografia"},
}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None

def exact(u):
    p = urlsplit(u)
    if p.scheme != "https" or p.netloc != "cookandcollect.eu" or not p.path.startswith("/") or p.query or p.fragment:
        raise ValueError("not an exact site URL")
    return p.path

def get(url, max_bytes=4_000_000):
    exact(url)
    req = Request(url, headers={"User-Agent":"CookCollect-RegistryReadOnly/1.0", "Cache-Control":"no-cache"})
    with build_opener(NoRedirect()).open(req, timeout=16) as resp:
        if resp.status != 200 or resp.geturl() != url:
            raise ValueError("URL not directly 200")
        raw = resp.read(max_bytes + 1)
        if len(raw) > max_bytes: raise ValueError("response too large")
        return raw, resp.headers.get("X-Robots-Tag", "")

def sitemap(body):
    tree = ET.fromstring(body)
    if not tree.tag.endswith("}urlset"): raise ValueError("bad sitemap")
    locs = [x.findtext("{*}loc") for x in tree.findall("{*}url")]
    for u in locs: exact(u)
    if len(set(locs)) != len(locs): raise ValueError("duplicate same-sitemap routes")
    return locs

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.lang=""; self.canonical=[]; self.alternates={}; self.robots=[]; self.photos=set()
        self.image_links=set(); self.facts=[]; self.event_tags=[]; self.title=""; self._title=False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html": self.lang = a.get("lang", "")
        if tag == "title": self._title = True
        if tag == "link" and a.get("href"):
            if a.get("rel") == "canonical": self.canonical.append(a["href"])
            if a.get("rel") == "alternate" and a.get("hreflang"):
                self.alternates.setdefault(a["hreflang"], []).append(a["href"])
        if tag == "meta" and a.get("name", "").lower() in ("robots", "googlebot"):
            self.robots.append(a.get("content", ""))
        if tag in ("img", "source") and a.get("src"): self.photos.add(a["src"])
        if tag == "a" and a.get("href"): self.image_links.add(a["href"])
        if a.get("data-fact-id"): self.facts.append(a["data-fact-id"])
        if tag == "script" and a.get("src","").split("?")[0].endswith("/track.js"):
            self.event_tags.append(bool(a.get("data-api")))
    def handle_endtag(self, tag):
        if tag == "title": self._title = False
    def handle_data(self, data):
        if self._title: self.title += data

def photos(url, files):
    out=[]
    for f in files:
        abs_url = urljoin(url, f)
        p = urlsplit(abs_url)
        if p.netloc == "cookandcollect.eu" and p.path.startswith(("/items/","/selection/","/img/archive/","/archive/")) and re.search(r"\.(avif|gif|jpe?g|png|webp)$", p.path, re.I):
            out.append(BASE+p.path)
    return sorted(set(out))

def presentation(url, body, header_robots=""):
    parser=PageParser(); parser.feed(body.decode("utf-8"))
    robots=" ".join([*parser.robots,header_robots]).lower()
    return {"http":"observed_200", "sha256":hashlib.sha256(body).hexdigest(),
            "canonical":parser.canonical, "alternates":parser.alternates, "html_lang":parser.lang,
            "noindex_observed":bool(re.search(r"\b(?:noindex|none)\b",robots)),
            "image_paths":photos(url,parser.photos | parser.image_links),
            "fact_ids":sorted(set(parser.facts)), "title":" ".join(parser.title.split()),
            "tracking_present":bool(parser.event_tags), "tracking_sink_present":any(parser.event_tags)}

def locale(url):
    m=re.match(r"^/([a-z]{2})(?:/|$)",exact(url))
    return m.group(1) if m and m.group(1) in LOCALES else "root"

def intent_url(lang, slug):
    category, sep, path = slug.partition(":")
    if not sep: category,path = "guides",category
    return f"{BASE}/{lang}/{category}/{path}.html"

def checked(rec, lang, url):
    return bool(rec and rec["http"] == "observed_200" and rec["html_lang"] == lang and
                rec["canonical"] == [url] and not rec["noindex_observed"])

def equivalents(records, verified):
    output=[]
    for u,rec in sorted(records.items()):
        lang=locale(u)
        if lang not in LOCALES or not checked(rec,lang,u): continue
        for other, dests in sorted(rec["alternates"].items()):
            if other not in LOCALES or lang == other or len(dests)!=1: continue
            v=dests[0]
            if u>=v or v not in verified or locale(v)!=other: continue
            back=records.get(v)
            if checked(back,other,v) and back["alternates"].get(lang)==[u]:
                output.append({"a":u,"b":v,"relationship":"reciprocal_public_alternate",
                               "shared_image_refs":sorted(set(rec["image_paths"]) & set(back["image_paths"])),
                               "same_fact_ids":None if not rec["fact_ids"] or not back["fact_ids"] else rec["fact_ids"]==back["fact_ids"]})
    return output

def fr_en_policy(edges, records):
    result=[]
    for edge in edges:
        if set((locale(edge["a"]), locale(edge["b"]))) != {"fr","en"}: continue
        left,right=records[edge["a"]],records[edge["b"]]
        a,b=set(left["image_paths"]),set(right["image_paths"])
        result.append({"a":edge["a"],"b":edge["b"],"asset_link_comparison":"none_documented" if not a|b else "same_image_refs" if a==b else "localized_image_ref_difference_review",
                       "same_image_refs":None if not a|b else a==b,"shared_count":len(a&b),
                       "only_a_count":len(a-b),"only_b_count":len(b-a),
                       "fact_parity":"pending_claim_alignment" if edge["same_fact_ids"] is None else "same_fact_ids_text_manual_review" if edge["same_fact_ids"] else "disagreement_review"})
    return result

def localized_readiness(entity, rows, records):
    keywords={"nl":r"koperen|vertind|cousances", "de":r"kupfer|verzinnt|stempel|champagner",
              "it":r"rame|stagnat|secchiell|marchi", "es":r"cobre|estañ|cazo", "pt":r"cobre|estanh|tacho"}
    out={}
    for lang, tokens in keywords.items():
        row=rows[lang]
        if not row["native_decision_brief"]:
            continue
        r=records.get(row["url"],{})
        title=r.get("title","")
        other_titles=[records.get(other["url"],{}).get("title","") for l,other in rows.items() if l!=lang]
        distinct=bool(title) and title not in other_titles and bool(re.search(tokens,title,re.I))
        out[lang]={"local_title_observed":distinct if title else None,"markets":row["markets"],
                   "publish_readiness":"live_preexisting_not_measured" if row["state"]=="observed_live_self_canonical" and distinct else "hold",
                   "title_check_is_heuristic":True,"independent_factual_review":"not_inferred"}
    return out

def graph(sites, records, current_manifest, at):
    if set(sites) != set(SITEMAPS): raise ValueError("both sitemaps required")
    if set(sites[SITEMAPS[0]]) & set(sites[SITEMAPS[1]]):raise ValueError("URL belongs to both sitemap owners")
    seen=set(sum((list(v) for v in sites.values()),[]))
    edges=equivalents(records,seen)
    associations=[]
    for entity, mapping in sorted(ENTITIES.items()):
        langs={}
        for lang,families in MARKETS.items():
            slug=mapping.get(lang)
            u=intent_url(lang,slug) if slug else None
            if u is None: state="missing_curated_entity_intent_url"
            elif u not in seen: state="not_listed_in_sitemap"
            elif checked(records.get(u),lang,u): state="observed_live_self_canonical"
            else: state="listed_not_directly_verified"
            langs[lang]={"url":u,"state":state,"markets":families,"native_decision_brief":LOCAL_INTENT.get(lang,{}).get(entity),
                         "equivalent_urls":[e["a"] if e["a"]!=u else e["b"] for e in edges if u in (e["a"],e["b"])] if u else []}
        associations.append({"entity_intent_id":entity,"locales":langs,
                             "locale_checks":localized_readiness(entity,langs,records)})
    counts={n:len(v) for n,v in sites.items()}
    manifest_groups={}
    for group in ("items","categories","selection"):
        rows=current_manifest.get(group)
        if not isinstance(rows,(list,dict)): raise ValueError("unexpected live manifest")
        manifest_groups[group]=len(rows)
    # Long tail navigation uses stable public IDs, not inferred matches or private IDs.
    id_map={}
    for item in current_manifest["items"]:
        ident=item.get("id")
        if not isinstance(ident,str) or not re.fullmatch(r"[a-z0-9-]+",ident) or ident in id_map:
            raise ValueError("invalid or duplicate public catalog id")
        id_map[ident]={lang:(u if (u:=f"{BASE}/{lang}/collection/{ident}.html") in seen else None) for lang in ("fr","en")}
    archive_map={}
    for u in sites["sitemap-archive.xml"]:
        match=re.fullmatch(r"/(fr|en)/archive/([a-z0-9-]+)\.html",exact(u))
        if not match: continue
        lang,ident=match.groups()
        archive_map.setdefault(ident,{"fr":None,"en":None})[lang]=u
    return {"schema_version":1,"checked_at":at,"sitemap_counts":counts,"live_catalog_manifest_counts":manifest_groups,
            "sitemap_routes":[{"url":u,"manifest":name,"locale":locale(u),"index_status":"not_checked",
                              "http":records.get(u,{}).get("http","not_sampled")} for name,urls in sorted(sites.items()) for u in sorted(urls)],
            "verified_samples":records,"reciprocal_localization_edges":edges,"fr_en_parity":fr_en_policy(edges,records),
            "entity_localization_graph":associations,
            "public_catalog_listing_ids_to_sitemap_urls":id_map,
            "archive_public_slugs_to_sitemap_urls_not_hreflang":archive_map,
            "limitations":["Sitemap presence, HTTP 200, self-canonical and no observed noindex do not establish Google indexing.",
              "Shared entities are grouped by editorial role, not automatically hreflang equivalents.",
              "A missing entry is a scoped inventory gap, not proven demand, publishing authorization or a required translation.",
              "DOM image href/src parity is not claim, translation, legal rights, or byte parity."]}

def payloads(folder):
    sites={name:sitemap((folder/name).read_bytes()) for name in SITEMAPS}
    manifest=json.loads((folder/"manifest.json").read_bytes())
    return sites,manifest

def sample(sites):
    urls=set()
    for routes in sites.values():
        urls.update(u for u in routes if "/guides/" in u or exact(u).endswith("/archive/"))
    catalog=set(sites[SITEMAPS[0]])
    urls.update(u for m in ENTITIES.values() for l,p in m.items() if (u:=intent_url(l,p)) in catalog)
    return sorted(urls)

def collect(out):
    out.mkdir(parents=True,exist_ok=True)
    for name in (*SITEMAPS,"manifest.json","robots.txt"):
        data,_=get(BASE+"/"+name)
        with (out/name).open("wb") as file:file.write(data)
    sites,manifest=payloads(out)
    def fetch(u):
        try:
            b,r=get(u)
            return u,presentation(u,b,r)
        except (OSError,ValueError) as e:
            return u,{"http":"not_verified","reason":type(e).__name__}
    with ThreadPoolExecutor(max_workers=5) as pool:
        records=dict(pool.map(fetch,sample(sites)))
    at=datetime.now(timezone.utc).isoformat()
    (out/"observed.json").write_text(json.dumps({"captured_at":at,"records":records},ensure_ascii=False,indent=2)+"\n")
    return graph(sites,records,manifest,at)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--private",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--fetch-public",action="store_true")
    args=parser.parse_args()
    if args.fetch_public:
        report=collect(args.private)
    else:
        sites,manifest=payloads(args.private)
        snapshot=json.loads((args.private/"observed.json").read_text())
        report=graph(sites,snapshot["records"],manifest,snapshot["captured_at"])
    with args.out.open("x", encoding="utf-8") as file:
        json.dump(report,file,indent=2,ensure_ascii=False);file.write("\n")

if __name__=="__main__":main()
