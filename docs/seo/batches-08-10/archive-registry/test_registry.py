import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import registry as r

ONE='catawiki-'+'1'*16
TWO='catawiki-'+'2'*16
PUBLIC='/fr/archive/existing-cocotte.html'
REVIEW='review:fixture'
S='existing-cocotte'
KEY='archive/'+S+'/1-aaaaaaaa-1600.jpg'
SMALL='archive/'+S+'/1-cccccccc-800.jpg'

def cat():
    ph=r.read_photo({'key':KEY,'width':1200,'height':1600,'alt':{'fr':'Fond de cocotte','en':'Cocotte base'},
        'small':{'key':SMALL,'width':600,'height':800}},S)
    return {S:{'routes':[PUBLIC],'photos':[ph],'fields':{'markings':1}}}

def link():
    return {'lot_id':ONE, 'archive_slug':S, 'basis':'owner-confirmed-object-identity','review_ref':REVIEW}

def candidate():
    return {'lot_id':ONE,'archive_slug':'new-cocotte','basis':'documented-exact-source-identifier','review_ref':REVIEW,
      'observations':[{'kind':'maker-mark','source':'direct-owner-observation','review_ref':REVIEW}],
      'rights_mode':'text-only-rights-cleared','route_distinct':True,'not_current_inventory':True}

def permit():
    return {'object_id':S,'primary':KEY,'scope':'first-party-web-image','decision':'allow','basis':'first-party-owner-grant',
      'review_ref':REVIEW,'assets':[{'key':KEY,'width':1200,'height':1600,'sha256':'a'*64,'verified_on_first_party':True},
      {'key':SMALL,'width':600,'height':800,'sha256':'c'*64,'verified_on_first_party':True}]}

def build(review=None,catalog=None,live=None):
    return r.build({ONE,TWO},{'d'*64:3},catalog if catalog is not None else cat(), live if live is not None else {PUBLIC},review or {})

class GateTests(unittest.TestCase):
    def test_sitemap_routes_and_distinct_gallery_do_not_authorize_any_lot_or_media(self):
        rows,reg,s=build()
        self.assertEqual(s['dispositions'],{'held-private-evidence-only':2})
        self.assertEqual(s['catalogue_gallery_references'],3)
        self.assertEqual(s['distinct_catalogue_image_hashes'],1)
        self.assertEqual(s['existing_responsive_pairs'],1)
        self.assertEqual(reg['assets'],{})
        self.assertEqual(reg['evidence'][S]['use'],'source-link-only')
        self.assertEqual(reg['routes'][PUBLIC]['kind'],'archive')

    def test_reviewed_link_reuses_route_and_never_leaks_private_identity(self):
        rows,reg,s=build({'exact_links':[link()]})
        self.assertEqual(rows[ONE]['disposition'],'reuse-existing-public-record')
        self.assertEqual(s['matches_by_reviewed_exact_id'],1)
        self.assertNotIn(ONE,json.dumps(reg))
        self.assertNotIn('d'*64,json.dumps(reg))
        self.assertEqual(s['released'],0)

    def test_fuzzy_or_many_to_one_is_rejected(self):
        with self.assertRaises(ValueError):build({'exact_links':[{**link(),'basis':'same-photo-or-fuzzy-title'}]})
        with self.assertRaises(ValueError):build({'exact_links':[link(),{**link(),'lot_id':TWO}]})
        with self.assertRaises(ValueError):build({'exact_links':[link()]},{S:{'routes':[],'photos':[]}})

    def test_novel_text_only_requires_exact_noncommercial_review(self):
        rows,reg,s=build({'new_candidates':[candidate()]})
        self.assertEqual(rows[ONE]['disposition'],'new-text-preview-review-only')
        self.assertEqual(s['released'],0)
        self.assertNotIn('new-cocotte',json.dumps(reg))
        for bad in [{'rights_mode':'unknown'}, {'observations':[]}, {'not_current_inventory':False},{'route_distinct':False}]:
            rows,_,_=build({'new_candidates':[{**candidate(),**bad}]})
            self.assertEqual(rows[ONE]['disposition'],'held-private-evidence-only')

    def test_live_route_collision_holds_novel_candidate(self):
        rows,_,stats=build({'new_candidates':[candidate()]},live={PUBLIC,'/en/archive/new-cocotte.html'})
        self.assertEqual(rows[ONE]['disposition'],'held-private-evidence-only')
        self.assertEqual(stats['held_reasons'],{'existing-route-or-object-record':1})

    def test_pins_and_variants_only_when_specifically_approved(self):
        _,out,stats=build({'image_rights':[permit()]})
        pic=out['assets'][r.CDN+'/'+KEY]
        self.assertEqual([x['width'] for x in pic['variants']],[600])
        self.assertEqual(stats['rights_cleared_embeds'],1)
        for modify in ({'basis':'marketplace-visible'}, {'review_ref':'unsafe'}, {'decision':'hold'}):
            with self.assertRaises(ValueError):build({'image_rights':[{**permit(), **modify}]})
        appr=permit();appr['assets'][1]['verified_on_first_party']=False
        with self.assertRaises(ValueError):build({'image_rights':[appr]})

    def test_duplicate_bytes_do_not_create_more_media_or_objects(self):
        second=cat();p={**second[S]['photos'][0],'primary':KEY.replace('/1-','/2-'),'n':'2'}
        p.pop('small')
        second[S]['photos'].append(p)
        appr=permit()
        new={**appr,'primary':p['primary'],'assets':[{**appr['assets'][0],'key':p['primary']}]}
        _,out,stats=build({'image_rights':[appr,new]},second)
        self.assertEqual(len(out['assets']),1)
        self.assertEqual(stats['matches_by_reviewed_exact_id'],0)

    def test_off_origin_traversal_wrong_object_and_crop_rejected(self):
        p={'key':KEY,'width':1200,'height':1600,'alt':{'fr':'Fond','en':'Base'}}
        for k in ('../'+KEY,'https://evil.example/'+KEY,KEY.replace(S,'other'),'photos/'+'a'*64+'.webp'):
            with self.assertRaises(ValueError):r.read_photo({**p,'key':k},S)
        with self.assertRaises(ValueError):r.read_photo({**p,'small':{'key':SMALL,'width':601,'height':500}},S)

    def test_site_listing_requires_matching_canonical_and_sitemap(self):
        with TemporaryDirectory() as td:
            root=Path(td); d=root/'archive'/S;d.mkdir(parents=True)
            (d/'info.json').write_text(json.dumps({'slug':S,'photos':[]}))
            page=root/PUBLIC.lstrip('/');page.parent.mkdir(parents=True)
            valid=f'<link rel="canonical" href="{r.SITE+PUBLIC}">'
            page.write_text(valid)
            self.assertEqual(r.site_registry(root,{PUBLIC})[S]['routes'],[PUBLIC])
            self.assertEqual(r.site_registry(root,set())[S]['routes'],[])
            page.write_text(valid+'<meta name="robots" content="noindex,nofollow">')
            self.assertEqual(r.site_registry(root,{PUBLIC})[S]['routes'],[])

if __name__=='__main__':unittest.main()
