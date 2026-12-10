import collections,json,os,sqlite3,tempfile,unittest
from pathlib import Path
from opportunities import build,discovered,parse_sitemaps,rank,route,scope_kind,slug,strength
from join_market import remap
HERE=Path(__file__).resolve().parent
class OpportunitiesTests(unittest.TestCase):
 def test_locale_and_alias_normalization(self):
  self.assertEqual(slug('Émile Henry'),'emile-henry')
  self.assertEqual(slug('Moët & Chandon'),'moet-chandon')
 def test_strict_sets_and_no_artificial_pairs(self):
  a={'a':collections.defaultdict(set,{'maker':{'cousances'},'type':{'cocotte-dutch-oven'},'model':{'doufeu'},'listed_size':{'24'}}),
     'b':collections.defaultdict(set,{'maker':{'le-creuset'},'type':{'cocotte-dutch-oven'},'listed_size':{'26'}}),
     'c':collections.defaultdict(set,{'type':{'saucepan'},'material':{'copper'}})}
  d,c=discovered(a)
  self.assertEqual(len(d['maker-type']),2)
  self.assertEqual(d['model-size-label'][('doufeu','24')],{'a'})
  self.assertFalse(d['model-explicit-seller-mark'])
  self.assertEqual(d['cross-maker-same-type'][('cousances','le-creuset','cocotte-dutch-oven')],{'a','b'})
  self.assertFalse(d['lid-seat-measurement'])
 def test_route_filter_and_sitemap_scope(self):
  config={'parents':{'maker':['/fr/guide']},'exact':{'maker-type/fontignac/cocotte-dutch-oven':{'decision':'new_candidate','proposed':'/fr/next.html','related':['/fr/guide']}}}
  k='maker-type/fontignac/cocotte-dutch-oven'; p=('fontignac','cocotte-dutch-oven')
  self.assertEqual(route(k,'maker-type',p,config,{'/fr/guide':''})['decision'],'new_candidate')
  self.assertEqual(route(k,'maker-type',p,config,{})['decision'],'hold_for_owner_verification')
  self.assertEqual(route(k,'maker-type',p,config,{'/fr/guide':'','/fr/next.html':''})['decision'],'improve_existing')
  with tempfile.TemporaryDirectory() as root:
   x=Path(root)/'s.xml';x.write_text('<urlset><url><loc>https://cookandcollect.eu/fr/x.html</loc></url><url><loc>https://not-cookandcollect.eu/rogue</loc></url><url><loc>https://cookandcollect.eu/a?track=x</loc></url></urlset>')
   self.assertEqual(set(parse_sitemaps([x])),{'/fr/x.html'})
 def test_missing_demand_not_zero_and_scope_precedence(self):
  proxy={'source':'gsc','impressions':5000,'candidate_key':'x','force_scope':'family_proxy'}
  q=scope_kind(proxy,'x');self.assertEqual(q,'family_proxy')
  self.assertLess(strength([dict(proxy,scope=q)]),strength([{'source':'gsc','scope':'intent_direct','impressions':1}]))
  self.assertEqual(strength([{'scope':'not_observed','source':'gsc'}]),0)
  self.assertGreater(rank(3,3,2,'new_candidate',[],1,'moderate'),rank(3,3,2,'hold_for_intent_review',[],1,'moderate'))
 def test_market_dates_no_volume_mix(self):
  d=remap({'as_of':'2026-12-10','provenance':{'plan':'plan'},'clusters':[{'id':'champagne-house-vessel','qualitative_competition':'','public_sources':[],'action':'','signals':[{'source':'dataforseo','market':'IT/it','query':'secchiello champagne vintage','monthly_estimate':170,'scope':'family'}]}]})
  r=d['signals'][0];self.assertEqual(r['monthly_estimate'],170);self.assertNotIn('impressions',r)
  self.assertNotIn('candidate_key',r)
 def test_aggregate_results_boundary(self):
  path=os.environ.get('CC_MATRIX')
  if not path:self.skipTest('aggregate output not supplied')
  d=json.loads(Path(path).read_text()); self.assertEqual((d['lot_count'],d['sitemap_public_paths']),(1218,254))
  rows=d['rows'];self.assertEqual(len({r['key'] for r in rows}),len(rows))
  self.assertTrue(all(not r['ready_to_publish'] and r['support']['archive_media_cleared']==0 for r in rows))
  self.assertTrue(all('source_url' not in r and 'lot_ids' not in r for r in rows))
  f=next(r for r in rows if r['key']=='maker-type/fontignac/cocotte-dutch-oven')
  self.assertEqual(f['support']['lots'],0)
  self.assertEqual(f['route']['decision'],'new_candidate')
  r=next(r for r in rows if r['key']=='maker-type-size-label/le-creuset/cocotte-dutch-oven/26')
  self.assertNotEqual(r['route']['decision'],'new_candidate')
if __name__=='__main__':unittest.main()
