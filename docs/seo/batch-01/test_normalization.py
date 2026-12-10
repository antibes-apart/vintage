import os, json, sqlite3, unittest
from pathlib import Path
import normalize_archive as n
from assemble_archive import sha_file
ROOT=Path(os.environ.get('CC_PRIVATE_ARCHIVE','batch01/private'))
class RulesTests(unittest.TestCase):
 def test_accent_and_multilingual_matching(self):
  self.assertEqual(n.norm('ÉMAIL MÖRSØ ŒUF'), 'email morsø oeuf')
  for title,cat in [('Cocotte en fonte','cocotte-dutch-oven'),('Gusseisen Schmortopf','cocotte-dutch-oven'),('Grüne Auflaufform','baking-dish'),('Vintage pirofila','baking-dish'),('Traditionele koekenpan','frying-pan-skillet'),('Balde de champanhe','champagne-wine-cooler'),('Cazo vintage','saucepan')]:
   self.assertEqual(n.category_of('Enamel','',n.norm(title),[])['id'],cat,title)
 def test_avoid_boilerplate_and_lists(self):
  rows=list(n.safe_fragments('Enamelled cocotte. Please see my other listings. Le Creuset, Staub, Invicta. Carefully packed.'))
  self.assertEqual([x for x,v in rows if x],['enamelled cocotte'])
  self.assertEqual(dict(v for x,v in rows if v),{'boilerplate':2,'brand_list':1})
 def test_brand_roles(self):
  br, rel=n.classify_brand('style le creuset|staub','staub cocotte',[])
  self.assertEqual(br['id'],'staub'); self.assertIn('comparison_brand',{x['role'] for x in rel if x['id']=='le-creuset'})
  br,rel=n.classify_brand('',n.norm('Cocotte probablement Cousances'),[])
  self.assertEqual(br['status'],'uncertain_attribution');self.assertIsNone(br['id'])
  br,rel=n.classify_brand('',n.norm('Veuve Clicquot champagne cooler'),[])
  self.assertIsNone(br['id']);self.assertIn('champagne_house_lead',{x['role'] for x in rel})
  br,rel=n.classify_brand('',n.norm('Sans marque, plat à four'),[]);self.assertEqual(br['status'],'explicitly_unbranded')
  br,rel=n.classify_brand('le creuset|cousances','oval pot',[]);self.assertEqual(br['status'],'ambiguous')
  br,rel=n.classify_brand('le creuset','plat la mama enzo mari',[])
  self.assertEqual({x['role'] for x in rel},{'manufacturer_lead','designer_lead','collection_lead'})
 def test_category_material_designer_dont_pass(self):
  for junk in ('Enzo Mari','Enamel','Style Le Creuset'):
   self.assertIsNone(n.category_of(junk,'','',[])['id'])
  self.assertEqual(n.category_of('Enzo Mari','','plat a four',[])['id'],'baking-dish')
 def test_lot_and_object_scope(self):
  spec={'id':'baking-dish'}
  one=n.units('lot-test','Cooking pot set (3)','set of three bowls',spec)
  self.assertEqual([i['id'] for i in one['physical_objects']],['lot-test:1','lot-test:2','lot-test:3'])
  self.assertTrue(all(i['category_id'] is None for i in one['physical_objects']))
  only=n.units('lot-test','Cooking pot set (3)','cookware set',spec)
  self.assertEqual((only['marketplace_count_hint'],only['physical_objects']),(3,[]))
  both=n.units('lot-test','Casserole','cocotte with lid',spec)
  self.assertEqual(both['kind'],'main_item_with_components');self.assertEqual(both['physical_objects'],[])
  clash=n.units('lot-test','Casserole (2)','set of three bowls',spec)
  self.assertEqual(clash['kind'],'quantity_conflict');self.assertIsNone(clash['declared_count'])
  desc=n.units('lot-test','Casserole','cocotte',spec,['lot de deux plats'])
  self.assertEqual((desc['declared_count'], desc['declared_count_basis']),(2,'description_opening'))
class FinalSnapshotTests(unittest.TestCase):
 @unittest.skipUnless((ROOT/'catalogue.sqlite3').exists(),'private archive not present')
 def test_inventory_and_private_boundary(self):
  with sqlite3.connect((ROOT/'catalogue.sqlite3').resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
   rows,rep=n.build(db)
  self.assertEqual(tuple(rep[k] for k in ('lots','descriptions','gallery_associations','distinct_image_hashes','strict_adapter_resolved')),(1218,1198,22358,21602,533))
  self.assertEqual(len({r['lot_id'] for r in rows}),1218)
  self.assertEqual(sum(rep['brand_status'].values()),1218)
  self.assertEqual(sum(rep['category_status'].values()),1218)
  keys={'lot_id','source_ref','brand','category','relationships','units','gallery','has_description','strict_adapter','publication'}
  for r in rows:
   self.assertEqual(set(r),keys)
   self.assertEqual(r['publication'],'private-only')
   self.assertNotIn('source_url',r['source_ref'])
   self.assertGreaterEqual(len(r['gallery']),2)
   self.assertTrue(all(x['publication']=='not-cleared' for x in r['gallery']))
 @unittest.skipUnless((ROOT/'dataset-manifest.json').exists(),'archive manifest not present')
 def test_canonical_pair_and_index_members(self):
  m=json.loads((ROOT/'dataset-manifest.json').read_text())
  for label,e in m['sources'].items():self.assertEqual(sha_file(ROOT/label),e['sha256'])
  i=json.loads((ROOT/'photo-index.json').read_text())
  self.assertEqual(len(i),21602)
  self.assertEqual(len({x['zip'] for x in i.values()}),9)
  self.assertEqual(m['verified_referenced_image_hashes'],len(i))
  self.assertEqual(sum(p['photo_members'] for p in m['archive_packages']),len(i)+m['unreferenced_members_unique'])
if __name__=='__main__':unittest.main()
