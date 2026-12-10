import copy,json,subprocess,tempfile,unittest
from pathlib import Path
from graph import graph,candidates,matrix,cleared_thumb
BASE=Path(__file__).resolve().parents[1]
SITE=BASE/'batch11/workspace'
MAT=BASE/'batch03/private/ranked-opportunities.csv'
class ArchiveGraph(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.g,cls.main=graph(SITE);cls.m=matrix(MAT)
 def test_18_public_objects_are_non_sale_and_keep_36_canonicals(self):
  cards=self.g['specimens']; self.assertEqual(len(cards),18)
  self.assertEqual(len({p for c in cards for p in c['paths'].values()}),36)
  self.assertTrue(all(c['state']=='archived' and c['forSale'] is False for c in cards))
  self.assertTrue(all('/archive/' in p for c in cards for p in c['paths'].values()))
  self.assertEqual(sum(bool(c['photo']) for c in cards),9)
 def test_photo_requires_both_record_and_manifest_digest(self):
  slug='pommery-blue-bucket-gold-vine-pattern'
  raw=(SITE/'archive'/slug/'info.json').read_bytes();r=json.loads(raw)
  pins=json.loads((SITE/'archive'/'public-photo-release.json').read_text())['objects']
  self.assertIsNotNone(cleared_thumb(SITE,r,raw,pins))
  bad=copy.deepcopy(pins)
  for a in bad[slug]['assets']:a['sha256']='0'*64
  self.assertIsNone(cleared_thumb(SITE,r,raw,bad));self.assertIsNone(cleared_thumb(SITE,r,raw+b' ',pins))
 def test_archive_taxonomy_house_and_maker_are_not_equivalent(self):
  edges=self.g['edges']
  p=next(x for x in edges if x['entity']=='champagne-house:pommery')
  self.assertFalse(any(x['specimen']==p['specimen'] and x['predicate']=='maker-wordmark' for x in edges))
  nomar=[e for e in edges if 'automijoteur-cocotte' in e['specimen']]
  self.assertIn('editorial-bucket:staub',[e['entity'] for e in nomar])
  self.assertNotIn('maker-wordmark:staub',[e['entity'] for e in nomar])
  saucepan=[x['entity'] for x in edges if 'set-of-five' in x['specimen']]
  self.assertIn('type:saucepan-set',saucepan);self.assertNotIn('type:cocotte',saucepan)
 def test_private_archive_counts_never_upgrade_public_candidate(self):
  d=candidates(self.g,self.main,self.m);self.assertEqual(d['matrixKeysRead'],405)
  self.assertEqual(d['publicReady'],0);self.assertTrue(all(c['privateOnly'] and not c['publicReady'] for c in d['candidates']))
  for f in ('copper','ceramics','tableware'):
   c=next(x for x in d['candidates'] if x['family']==f)
   self.assertEqual(c['reviewAction'],'hold');self.assertEqual(c['reviewedPublicSpecimens'],[])
   self.assertIn(c['existingOwner'],self.main)
  self.assertNotIn('catawiki.com',json.dumps(d).lower())
 def test_cli_is_deterministic_writes_only_preview(self):
  with tempfile.TemporaryDirectory() as d:
   out=Path(d)/'one';again=Path(d)/'two'
   for x in (out,again):
    subprocess.run(['python3',str(Path(__file__).with_name('graph.py')),str(SITE),str(MAT),str(x)],
                   check=True,capture_output=True,text=True)
   self.assertEqual(sorted(x.name for x in out.iterdir()),['graph.json','index.html','private-candidates.json'])
   for f in out.iterdir():self.assertEqual(f.read_bytes(),(again/f.name).read_bytes())
   s=(out/'index.html').read_text();self.assertIn('noindex,nofollow',s)
   self.assertEqual(s.count('Archive · pas en vente'),18)
   self.assertNotRegex(s,r'catawiki|<script|Offer|\bDisponible\b')
if __name__=='__main__':unittest.main()
