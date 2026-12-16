import copy
import unittest
from archive_coverage import BASE, LANGS, coverage

NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'


def fixture():
    urls = [f'{BASE}/{lang}/archive/{page}' for lang in LANGS
            for page in ['', 'reference-main-owner.html', 'specimen.html']]
    text = ''.join(f'<url><loc>{url}</loc></url>' for url in urls)
    manifest = {'objects': {'specimen': {}, 'gallery-a': {}, 'gallery-b': {}}}
    graph = {'galleryOnly': {'gallery-a':'nested-owner','gallery-b':'root-owner'},
             'owners': [{'id':'main-owner','landing':True},{'id':'nested-owner','parent':'main-owner'},
                        {'id':'root-owner'}]}
    pages = {}
    for lang in LANGS:
        for page, canonical, key, owner in [
            ('index.html','', 'gallery-b','root-owner'),
            ('reference-main-owner.html','reference-main-owner.html','gallery-a','nested-owner'),
        ]:
            pages[lang,page] = (f'<html lang="{lang}"><link rel="canonical" href="{BASE}/{lang}/archive/{canonical}">'
                                f'<figure data-archive-gallery-only="{key}" data-archive-owner="{owner}"></figure>')
    return manifest, graph, f'<urlset xmlns="{NS}">{text}</urlset>', pages


class CoverageTests(unittest.TestCase):
    def test_bilingual_two_shapes_and_nested_owner_not_a_new_route(self):
        outcome = coverage(*fixture())
        self.assertEqual(outcome['pinned_objects'], 3)
        self.assertEqual(outcome['standalone_bilingual_sitemap_members'], 1)
        self.assertEqual(outcome['gallery_bilingual_figures'], 2)
        self.assertEqual(outcome['gallery_captures'], 4)

    def test_missing_one_translation_is_not_bilingual_coverage(self):
        m, g, xml, pages = fixture()
        xml = xml.replace(f'<url><loc>{BASE}/fr/archive/specimen.html</loc></url>', '')
        pages['fr','index.html'] = pages['fr','index.html'].split('<figure')[0]
        result = coverage(m, g, xml, pages)
        self.assertEqual(result['standalone_bilingual_sitemap_members'], 0)
        self.assertEqual(result['gallery_bilingual_figures'], 1)

    def test_repeat_card_on_distinct_valid_owners_dedupes(self):
        m, g, xml, pages = fixture()
        extra = '<figure data-archive-gallery-only="gallery-a" data-archive-owner="nested-owner"></figure>'
        pages['en','index.html'] += extra
        self.assertEqual(coverage(m,g,xml,pages)['gallery_bilingual_figures'],2)

    def test_duplicate_gallery_card_on_same_page_fails(self):
        m, g, xml, pages = fixture()
        pages['en','index.html'] += '<figure data-archive-gallery-only="gallery-b" data-archive-owner="root-owner"></figure>'
        with self.assertRaisesRegex(ValueError, 'duplicate gallery'):
            coverage(m,g,xml,pages)

    def test_missing_preview_or_mixed_gallery_owner_fails(self):
        m, g, xml, pages = fixture()
        for change in ['missing','noindex','wrong owner','wrong language','wrong canonical']:
            p = copy.deepcopy(pages)
            key = ('en','index.html')
            if change == 'missing':
                del p[key]
            if change == 'noindex':
                p[key] += '<meta name="robots" content="noindex, nofollow">'
            if change == 'wrong owner':
                p[key] = p[key].replace('root-owner','main-owner')
            if change == 'wrong language':
                p[key] = p[key].replace('lang="en"','lang="fr"')
            if change == 'wrong canonical':
                p[key] = p[key].replace('/en/archive/"','/en/archive/index.html"')
            with self.subTest(change=change), self.assertRaises(ValueError):
                coverage(m,g,xml,p)

    def test_gallery_only_page_fails_and_image_locations_are_not_web_pages(self):
        m,g,xml,pages = fixture()
        leaked = f'<url><loc>{BASE}/en/archive/gallery-a.html</loc></url>'
        with self.assertRaisesRegex(ValueError,'gallery-only'):
            coverage(m,g,xml.replace('</urlset>',leaked+'</urlset>'),pages)
        image = f'<img:image xmlns:img="http://www.google.com/schemas/sitemap-image/1.1"><img:loc>{BASE}/x.webp</img:loc></img:image>'
        self.assertEqual(coverage(m,g,xml.replace('</loc></url>','</loc>'+image+'</url>'),pages)['archive_sitemap_pages'],6)


if __name__ == '__main__':
    unittest.main()
