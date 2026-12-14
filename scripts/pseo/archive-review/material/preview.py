"""Preview a material evidence bridge on an existing archive owner only."""
import argparse, hashlib, html, json, re, tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

HOST = "https://cookandcollect.eu"
LOCALES = ("fr", "en")
VALUES = {
    "ceramic-stoneware": {"fr": "Céramique", "en": "Ceramic"},
    "cast-iron": {"fr": "Fonte", "en": "Cast iron"},
}
POLICY = {
    "archive-baking-serving-dishes": {
        "category": "Baking & Serving Dishes",
        "specimens": ("baking-dish-round-98d35c86a8",
                      "le-creuset-baking-dish-listed-ref-18-round-orange-concentric-u-469444550a"),
        "fr": ("Deux plats ronds, deux matières", "La forme ronde ne suffit pas à reconnaître la matière. Pour comparer une pièce, demandez la matière indiquée et une photo du dessous."),
        "en": ("Two round dishes, two materials", "A round shape does not identify the material. When comparing a piece, ask what material is recorded and request an underside photo."),
    }
}
def digest(data):
    return hashlib.sha256(data).hexdigest()

def validate(graph, records, pin, sitemap, sources, owner):
    cfg = POLICY[owner]
    definitions = [x for x in graph["owners"] if x.get("id") == owner]
    if len(definitions) != 1 or definitions[0]["match"] != {"category": cfg["category"]}:
        raise ValueError("unverified archive owner")
    material = {}
    counts = {}
    for edge in graph["typedEdges"]:
        if edge["kind"] not in ("material", "finish"):
            continue
        signature = (edge["kind"], edge["value"])
        counts[signature] = counts.get(signature, 0) + 1
        slug = edge["specimen"]
        if slug not in cfg["specimens"] or edge["kind"] != "material":
            continue
        if slug in material or edge["basis"] != "public-specimen-description-scoped" or edge["value"] not in VALUES:
            raise ValueError("unverified or ambiguous material")
        material[slug] = edge["value"]
    rows = []
    for slug in cfg["specimens"]:
        if not re.fullmatch(r"[a-z0-9-]+", slug) or slug in graph["galleryOnly"]:
            raise ValueError("not a direct specimen")
        b = (records / slug / "info.json").read_bytes()
        record = json.loads(b)
        proof = pin["objects"][slug]
        factual = {x["en"] for x in record["archive_findings"]}
        declared = [v for k,v in (("ceramic","ceramic-stoneware"),("cast iron","cast-iron"))
                    if "Material stated in the archive: "+k+"." in factual]
        if len(declared)!=1 or (slug in material and material[slug]!=declared[0]):
            raise ValueError("unverified or contradictory material statement")
        evidence = declared[0]
        if digest(b) != proof["record_sha256"] or record["slug"] != slug or record.get("shop_item") or record["category"] != cfg["category"]:
            raise ValueError("record pin or evidence mismatch")
        if not any(x["en"]=="The archive describes a round shape." or "round light basin" in x["en"]
                   for x in record["archive_findings"]):
            raise ValueError("shape pair must be supported independently of material")
        small = record["photos"][0]["small"]
        picture = "/" + small["key"]
        picture_hashes = {x["sha256"] for x in proof["assets"] if x["path"] == picture}
        picture_bytes = (sources / (slug+".webp")).read_bytes()
        if not (picture_bytes[:4] == b"RIFF" and picture_bytes[8:12] == b"WEBP"
                and picture_hashes == {digest(picture_bytes)}):
            raise ValueError("unverified public photo")
        for lang in LOCALES:
            u = f"{HOST}/{lang}/archive/{slug}.html"
            page = (sources / lang / (slug+".html")).read_text()
            if u not in sitemap or f'rel="canonical" href="{u}"' not in page or "archive-not-for-sale" not in page:
                raise ValueError("unverified localized archive destination")
        rows.append((slug,evidence))
    if {kind for _,kind in rows} != set(VALUES):
        raise ValueError("no sufficiently differentiated material pair")
    return rows, counts

def compose(source, rows, owner, lang):
    route = f"{HOST}/{lang}/archive/reference-{owner}.html"
    if f'rel="canonical" href="{route}"' not in source or "cc-terrine-lid-rim-compare" not in source:
        raise ValueError("wrong archive category or missing legacy anchor")
    marker = '<p><a href="#le-creuset-baking-dishes">'
    if source.count(marker) != 1 or "cc-material-evidence" in source:
        raise ValueError("ambiguous section or duplicate insert")
    title,description = POLICY[owner][lang]
    label = "Comparaison de deux fiches d’archive, non disponibles à la vente." if lang=="fr" else "Two documented archive examples, not for sale."
    links = "".join(f'<li><a href="{HOST}/{lang}/archive/{slug}.html">{html.escape(VALUES[material][lang])}</a></li>' for slug,material in rows)
    insertion=(f'<section id="cc-material-evidence" aria-labelledby="cc-material-title"><h3 id="cc-material-title">{html.escape(title)}</h3>'
               f'<p>{html.escape(description)}</p><ul>{links}</ul><p>{html.escape(label)}</p></section>\n      ')
    guard='<meta name="robots" content="noindex,nofollow"><meta name="cc-shared-placement-preview" content="1">'
    candidate = source.replace(marker,insertion+marker).replace("</head>",guard+"</head>")
    assert candidate.replace(insertion,"").replace(guard,"")==source
    return candidate

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("archive",type=Path,help="read-only source directory from a built release")
    ap.add_argument("sitemap",type=Path)
    ap.add_argument("sources",type=Path,help="captured same-locale owner/specimen HTML and pinned thumbnails")
    ap.add_argument("output",type=Path,help="new isolated preview directory")
    args=ap.parse_args()
    graph=json.loads((args.archive/"relationship-graph.json").read_text())
    pin=json.loads((args.archive/"public-photo-release.json").read_text())
    sitemap={e.text for e in ET.parse(args.sitemap).findall("./{*}url/{*}loc")}
    owner="archive-baking-serving-dishes"
    assert all(f"{HOST}/{l}/archive/reference-{owner}.html" in sitemap for l in LOCALES)
    rows, counts=validate(graph,args.archive,pin,sitemap,args.sources,owner)
    reversed_graph={**graph,"typedEdges":list(reversed(graph["typedEdges"]))}
    assert validate(reversed_graph,args.archive,pin,sitemap,args.sources,owner)==(rows,counts)
    row0=rows[0][0]
    reject=[
        ({**graph,"typedEdges":[{**e,"value":"cast-iron"} if e["specimen"]==row0 and e["kind"]=="material" else e for e in graph["typedEdges"]]},sitemap),
        ({**graph,"typedEdges":[*graph["typedEdges"],next(e for e in graph["typedEdges"] if e["specimen"]==row0)]},sitemap),
        (graph,sitemap-{f"{HOST}/fr/archive/{row0}.html"}),
        ({**graph,"galleryOnly":{**graph["galleryOnly"],row0:owner}},sitemap),
    ]
    for bad_graph,bad_map in reject:
        try:validate(bad_graph,args.archive,pin,bad_map,args.sources,owner)
        except ValueError:pass
        else:raise AssertionError("invalid evidence accepted")
    with tempfile.TemporaryDirectory() as temp:
        temp = Path(temp)
        for slug,_ in rows:
            (temp/(slug+".webp")).write_bytes((args.sources/(slug+".webp")).read_bytes())
        for lang in LOCALES:
            (temp/lang).symlink_to((args.sources/lang).resolve(),target_is_directory=True)
        with (temp/(row0+".webp")).open("ab") as file:
            file.write(b"x")
        try:validate(graph,args.archive,pin,sitemap,temp,owner)
        except ValueError:pass
        else:raise AssertionError("altered public image accepted")
    args.output.mkdir()
    for lang in LOCALES:
        source=(args.sources/lang/f"reference-{owner}.html").read_text()
        candidate=compose(source,rows,owner,lang)
        assert candidate.count('id="cc-material-evidence"')==1
        for anchor in ("cc-terrine-lid-rim-compare","cc-baking-compare"):
            assert source.count('id="'+anchor+'"')==candidate.count('id="'+anchor+'"')==1
        for slug,_ in rows:assert candidate.count(f'{HOST}/{lang}/archive/{slug}.html')==source.count(f'{HOST}/{lang}/archive/{slug}.html')+1
        (args.output/f"baking-material.{lang}.html").write_text(candidate)
    print("2 bilingual owner previews, 2 pinned specimen/asset pairs, 5 invalid inputs rejected, order parity, HTML and legacy anchors preserved", counts)
if __name__=="__main__":
    main()
