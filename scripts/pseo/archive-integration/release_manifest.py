"""Merge private build decisions, with one execution winner per live owner."""
import json,sys
from pathlib import Path
if len(sys.argv)!=4:raise SystemExit('usage: release_manifest.py FR_MANIFEST LOCALE_MANIFEST OUTPUT')
fr,local=(json.loads(Path(p).read_text()) for p in sys.argv[1:3])
out={}
for m in (fr,local):
 if any(m[k] for k in ('productionWrites','productionSitemapRoutes','productionGuideIndexRoutes')):
  raise ValueError('input is not a private manifest')
for r in fr['archiveRoutes']:
 p=r['canonicalPath'];route=r['route']
 intent=r['intentId'];mode='archive-mirror-only' if '/archive/' in p else 'existing-module' if r['mode']=='reuse' else 'new-fr-candidate'
 if p in out:raise ValueError('Batch 05 duplicate canonical')
 out[p]={'path':p,'mode':mode,'preview':route,'intent':intent,'live_change':'none'}
for r in local['localized']:
 p=r['route']
 if p in out:
  if p!='/fr/guides/vintage-french-champagne-buckets.html':raise ValueError('Unresolved duplicate owner')
  out[p]['alternate_preview']='batch06/reference-only; keep Batch 05 single owner'
  continue
 out[p]={'path':p,'mode':'existing-localized-module' if r['mode']=='reuse' else 'new-localized-candidate',
  'preview':p,'intent':r['topic'],'live_change':'none','markets':r['countries']}
allowed=set(out)
first_release=[['/fr/guides/cocotte-cousances-24-dimensions.html','/fr/guides/vintage-le-creuset.html'],
 ['/fr/guides/cocotte-nomar-identification.html'],['/fr/guides/cocotte-fontignac-identification.html'],
 ['/nl/guides/cousances-doufeu.html'],
 ['/de/guides/champagnerkuehler-vintage-stempel.html','/it/guides/secchiello-champagne-vintage-marchi.html']]
assert all(set(g)<=allowed for g in first_release)
monitor={'schema_version':1,'cohort_id':'cc-archive-cohort-preview',
 'property':'sc-domain:cookandcollect.eu','pages':[{'url':'https://cookandcollect.eu'+p,'locale':p.split('/')[1],'family':r['mode'],
 'status':'preview'} for p,r in sorted(out.items())]}
data={'schema':'cc.release-manifest/1','review_artifacts':len(fr['archiveRoutes'])+len(local['localized']),
 'review_ownership_entries':len(out),'new_candidates':sum(r['mode'].startswith('new-') for r in out.values()),
 'production_pages_published':0,'production_pages_updated':0,'indexing_of_preview_urls':None,
 'owner_rows':list(out.values()),'suggested_release_groups':first_release,
 'blocked_by':['authoritative build integration with live owner parity and alias test',
 'independent production-scope evidence and media permissions', 'explicit owner production approval'],
 'preview_monitor_definition':monitor}
with Path(sys.argv[3]).open('w') as f:json.dump(data,f,ensure_ascii=False,indent=2);f.write('\n')
print(f"{data['review_artifacts']} preview views, {len(out)} owner entries, {data['new_candidates']} proposed new routes, zero live changes")
