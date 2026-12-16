"""Public archive coverage, not GSC indexation or shop availability.

Requires the exact same release's public manifest, relationship graph, and
archive sitemap plus read-only captured canonical gallery pages. Only prints
aggregate counts. Does not read the private source-lot ledger.
"""
from collections import Counter
from html.parser import HTMLParser
import argparse
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

BASE = 'https://cookandcollect.eu'
LANGS = ('en', 'fr')
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
SLUG = re.compile(r'^[a-z0-9][a-z0-9-]{0,160}$')


def check(condition, message):
    if not condition:
        raise ValueError(message)


class Gallery(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.lang = None
        self.noindex = False
        self.pairs = []

    def handle_starttag(self, tag, raw):
        attrs = dict(raw)
        if tag == 'html':
            self.lang = attrs.get('lang')
        elif tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonicals.append(attrs.get('href'))
        elif tag == 'meta' and attrs.get('name', '').lower() == 'robots':
            self.noindex |= bool(re.search(r'\bnoindex\b', attrs.get('content', ''), re.I))
        elif tag == 'figure' and 'data-archive-gallery-only' in attrs:
            self.pairs.append((attrs['data-archive-gallery-only'], attrs.get('data-archive-owner')))


def sitemap_urls(xml):
    root = ET.fromstring(xml)
    check(root.tag == NS + 'urlset', 'not an archive sitemap')
    locs = [x.findtext(NS + 'loc') for x in root.findall(NS + 'url')]
    check(len(locs) == len(set(locs)) and all(locs), 'missing or repeated page location')
    check(all(url.startswith(tuple(BASE + '/' + lng + '/archive/' for lng in LANGS))
               for url in locs), 'unexpected sitemap location')
    return set(locs)


def expected_pages(graph):
    owners = {node['id']: node for node in graph['owners']}
    check(len(owners) == len(graph['owners']), 'duplicate gallery owner')
    pages = set()
    for assignment in set(graph['galleryOnly'].values()):
        owner = owners[assignment]
        parent = owner.get('parent')
        if parent:
            owner = owners[parent]
            check(not owner.get('parent') and owner.get('landing'), 'unexpected gallery nesting')
        page = ('reference-' + owner['id'] + '.html'
                if owner.get('landing') and not owner.get('guides') else 'index.html')
        check(SLUG.fullmatch(page.removesuffix('.html')), 'unsafe gallery page')
        pages.add(page)
    return {(lng, page) for lng in LANGS for page in pages}


def coverage(pins, graph, xml, pages):
    urls = sitemap_urls(xml)
    manifest = set(pins['objects'])
    gallery = graph['galleryOnly']
    check(manifest and gallery and set(gallery) <= manifest, 'unknown gallery pin')
    check(all(SLUG.fullmatch(slug) for slug in manifest), 'invalid pinned slug')
    expected = expected_pages(graph)
    check(expected <= pages.keys(), 'missing gallery page capture')
    by_locale = {lng: set() for lng in LANGS}
    for (lng, page) in sorted(expected):
        url = f"{BASE}/{lng}/archive/" + ("" if page == "index.html" else page)
        parser = Gallery()
        parser.feed(pages[lng, page])
        check(url in urls and parser.canonicals == [url] and parser.lang == lng and not parser.noindex, 'gallery not public canonical')
        pairs = set(parser.pairs)
        check(len(pairs) == len(parser.pairs), 'duplicate gallery item on same page')
        check(all(slug in gallery and gallery[slug] == owner for slug, owner in pairs), 'unreviewed or wrong gallery owner')
        by_locale[lng].update(slug for slug, _ in pairs)
    standalone = manifest - set(gallery)
    by_routes = {lng: {slug for slug in standalone if f'{BASE}/{lng}/archive/{slug}.html' in urls}
                 for lng in LANGS}
    check(not any(f'{BASE}/{lng}/archive/{slug}.html' in urls for lng in LANGS for slug in gallery), 'gallery-only member has specimen route')
    return {
        'pinned_objects': len(manifest), 'standalone_candidates': len(standalone), 'gallery_candidates': len(gallery),
        'standalone_bilingual_sitemap_members': len(set.intersection(*by_routes.values())),
        'gallery_bilingual_figures': len(set.intersection(*by_locale.values())),
        'gallery_captures': len(expected), 'archive_sitemap_pages': len(urls),
        'gallery_by_owner': dict(sorted(Counter(gallery[k] for k in set.intersection(*by_locale.values())).items())),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture_dir', type=Path)
    args = parser.parse_args()
    base = args.capture_dir
    read_json = lambda f: json.loads((base / f).read_text(encoding='utf-8'))
    manifest, graph = read_json('exact-pins.json'), read_json('exact-graph.json')
    pages = {(lang, file): (base / f'{lang}-{file}').read_text(encoding='utf-8')
             for lang, file in expected_pages(graph)}
    print(json.dumps(coverage(manifest, graph, (base / 'sitemap-archive.xml').read_bytes(), pages), indent=2))


if __name__ == '__main__':
    main()
