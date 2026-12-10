"""Translate saved evidence scope into candidate-key join rules without fabricating metrics."""
import argparse,json
from pathlib import Path
C='maker-type/cousances/cocotte-dutch-oven'
C24='maker-type-size-label/cousances/cocotte-dutch-oven/24'
N='maker-type/nomar/cocotte-dutch-oven'
F='maker-type/fontignac/cocotte-dutch-oven'
LC='maker-type/le-creuset/cocotte-dutch-oven'
LC26='maker-type-size-label/le-creuset/cocotte-dutch-oven/26'
V='champagne-house-vessel/veuve-clicquot/champagne-wine-cooler'
TIN='copper-type-finish/saucepan/tin-lined'
DC='model/doufeu'
def remap(source):
 out=[];public={}
 for g in source['clusters']:
  gid=g['id'];public[gid]={'competition_description':g['qualitative_competition'],'source_samples':g['public_sources'],'action':g['action']}
  for x in g['signals']:
   q=x.get('query','');r=dict(x,source_scope=x['scope'],group=gid,source_record=source['provenance']['plan'])
   r.pop('scope',None)
   if r['source']=='dataforseo':r['as_of']='2026-12-06'
   if gid=='cousances-doufeu':
    r.update(candidate_key=C24 if ' 24' in q else C if 'braadpan' in q else DC)
    if not q:r.update(candidate_key=[C,DC],force_scope='family_proxy')
   elif gid=='le-creuset-size-model':
    r.update(candidate_key=LC26 if 'standalone 26' in q else ['model/automijoteur','model/coquelle','model/la-mama'] if 'regex' in r['source_scope'] else LC)
    if r.get('status')=='no_data_returned':r.update(force_scope='not_observed')
   elif gid=='nomar-fontignac':
    r.update(candidate_key=F if 'fontignac' in q.lower() else N if 'nomar' in q.lower() else 'model/automijoteur')
    if 'exact_subtype' not in r['source_scope']:r.update(force_scope='family_proxy')
    if q=='cocotte en fonte fontignac':r.update(force_scope='family_proxy',note='Exact phrase for the product category, not explicitly the proposed identification-intent guide.')
    if r.get('status')=='no_data_returned':r.update(force_scope='not_observed')
   elif gid=='champagne-house-vessel':
    if 'veuve' in q.lower():
     r.update(candidate_key=V,force_scope='family_proxy',note='House-level demand; not necessarily vintage, a specific variant, or an identification intent.')
    else:r.update(families=['champagne-house-vessel'])
   elif gid=='copper-material-form':
    if 'tin-lining' in q:r.update(candidate_key=TIN)
    else:r.update(families=['copper-maker-type','copper-type-finish'])
    if 'Mauviel' in q:r.update(keys=['mauviel'])
   else:continue
   out.append(r)
 # Verified growth-plan checkpoints, not new exports or calls.
 for key,q,im,click in [('special-type/fondue','fondue cluster',130,1),('model/la-mama','La Mama/Enzo cluster',86,2),('model/coquelle','Coquelle/Loewy cluster',13,0)]:
  out.append({'source':'gsc','query':q,'impressions':im,'clicks':click,'window':'2026-09-30/2026-12-07','market':'all','candidate_key':key,'force_scope':'family_proxy','source_record':source['provenance']['plan'],'source_scope':'broader_cluster'})
 # Distinguish report scopes; never silently add them.
 return {'schema':'cc.market-join/1','as_of':source['as_of'],'provenance':source['provenance'],'signals':out,'qualitative':public,'market_cautions':{
   'FR':'First candidate locale; use verified French product and guide owners.',
   'NL/BE-nl':'Dutch Doufeu tests existing owner. General vintage barware evidence is a proxy.',
   'BE-fr':'Share FR content only if fulfilment and intent align. No automatic BE duplicate.',
   'DE/IT':'Existing vintage champagne seeds for localization validation. No exact variant demand inferred.',
   'ES':'Brand-level barware estimate is a proxy; validate intent before localization.',
   'PT':'Copper search may be ornamental or scrap; validate cookware intent.',
   'EN':'Existing owner routes and English guide source evidence; no local English vendor volumes in saved batch.'
 }}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('market',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
 a.out.write_text(json.dumps(remap(json.loads(a.market.read_text())),indent=2,ensure_ascii=False)+'\n')
