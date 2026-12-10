"""Private archive-first graph; no publication, network, or archive input writes."""
import argparse,csv,hashlib,html,json,re,subprocess
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET
BASE='https://cookandcollect.eu'
VERSION='CC-ARCHIVE-GRAPH/1'
TYPES={
 'Cocottes':'cocotte','Skillets & Pans':'pan','Saucepans & Casseroles':'saucepan',
 'Baking & Serving Dishes':'baking-dish','Terrines':'terrine','Grill Pans':'grill-pan',
 'Fondues':'fondue-set','Tea Light Holders':'candle-warmer','Copper':'copper-vessel',
 'Spare Parts':'part','Ice Buckets':'champagne-bucket',
}
# Audited explicit roles and axes, scoped to existing specimen records. Overrides are
# not derived from lot titles, generic catalogue buckets, or visual similarities.
REVIEW={
 'cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f':{'type':'saucepan-set'},
 'nomar-paul-bocuse-oval-automijoteur-cocotte-in-matte-black-157cad':{'model-reference':'automijoteur','shape':'oval'},
 'lever-corkscrew-fluted-bell-open-loop':{'type':'lever-corkscrew'},
 'rectangular-grill-plate-diagonal-ribs':{'type':'grill-plate','shape':'rectangular'},
 'brown-rectangular-baking-dish-loop-handles':{'shape':'rectangular'},
 'orange-round-ribbed-pan-twin-pouring-lips':{'shape':'round'},
 'red-round-frying-pan-wooden-handle':{'shape':'round'},
 'round-chartreuse-cocotte-flat-ended-handles':{'shape':'round'},
 'moet-black-cartouche-bucket-ring-handles':{'champagne-house':'moet-chandon'},
 'pommery-blue-bucket-gold-vine-pattern':{'champagne-house':'pommery'},
 'veuve-clicquot-ponsardin-bucket-shield-ring-handles':{'champagne-house':'veuve-clicquot'},
}
# Role exact: on-object wordmark is an observation, not an assertion of manufacture of every component.
WORDMARK={
 'cousances':re.compile(r'(?<![A-Z])COUSANCES(?![A-Z])'),
 'le-creuset':re.compile(r'(?<![A-Z])LE CREUSET(?![A-Z])'),
 'staub':re.compile(r'(?<![A-Z])STAUB(?![A-Z])'),
}
OWNER={
 'maker-type':'/fr/guides/european-enamelled-cast-iron-makers.html',
 'model-reference':'/fr/guides/vintage-le-creuset.html',
 'specialist-fondue':'/fr/guides/pieces-service-fondue-le-creuset-vintage.html',
 'champagne-house':'/fr/guides/vintage-french-champagne-buckets.html',
 'copper':'/fr/guides/vintage-french-copper-cookware.html',
 'ceramics':'/fr/guides/french-design-decorative-objects.html',
 'tableware':'/fr/guides/french-design-decorative-objects.html'
}
def read(p):return json.loads(p.read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
def sitemap(p):
 return {e.text.removeprefix(BASE) for e in ET.parse(p).getroot().findall('.//{*}url/{*}loc') if e.text and e.text.startswith(BASE+'/') and not re.search(r'[?&#]',e.text)}
def verify_records(site,records):
 # Execute the existing authoritative archive validation entry point; no alternate builder.
 code="""const v=require(process.argv[1]).validateObject; const fs=require('node:fs');for(const r of JSON.parse(fs.readFileSync(0,'utf8')))v(r,r.slug);"""
 subprocess.run(['node','-e',code,str(site.resolve()/'build-archive.js')],input=json.dumps(records).encode(),check=True)
def cleared_thumb(site,record,raw,manifest):
 slug=record['slug'];r=manifest.get(slug)
 if not r:return None
 if r.get('record_sha256')!=sha(raw):return None
 keys={x['path']:x['sha256'] for x in r.get('assets',[])}
 prefix=f'img/archive-specimens/{slug}/'
 for p in record['photos']:
  a=p.get('small',p);key=a.get('key')
  if not key or not re.fullmatch(re.escape(prefix)+r'view-[1-5](-small)?\.webp',key):continue
  if '/'+key not in keys:continue
  root=site.resolve();local=root/key
  if local.resolve()!=local or not local.is_file() or sha(local.read_bytes())!=keys['/'+key]:continue
  return {'path':'/'+key,'width':a['width'],'height':a['height'],'alt':p['alt']['fr'],'rights':'public-pinned'}
 return None
def graph(site):
 archive=sitemap(site/'sitemap-archive.xml');main=sitemap(site/'sitemap.xml')
 pins=read(site/'archive'/'public-photo-release.json')['objects']
 entries=[]
 for p in sorted((site/'archive').glob('*/info.json')):
  raw=p.read_bytes();r=json.loads(raw)
  if p.parent.name!=r['slug']:raise ValueError('archive folder does not match slug')
  entries.append((r,raw))
 verify_records(site,[r for r,_ in entries])
 nodes={};edges=[];cards=[]
 def node(k,id,label=None):
  nodes.setdefault(k+':'+id,{'id':k+':'+id,'kind':k,'label':label or id})
  return k+':'+id
 for r,raw in entries:
  slug=r['slug'];fr='/fr/archive/'+slug+'.html';en='/en/archive/'+slug+'.html'
  if r.get('shop_item') or not {fr,en}<=archive:continue  # no guessed route or offer
  s=node('specimen',slug,r['fr']['title'])
  card={'id':slug,'state':'archived','forSale':False,'label':r['fr']['title'],
   'paths':{'fr':fr,'en':en},'photo':cleared_thumb(site,r,raw,pins)}
  cards.append(card)
  def connect(kind,id,reason):
   target=node(kind,id)
   edges.append({'specimen':s,'entity':target,'predicate':kind,'basis':reason,'source':BASE+fr})
  ov=REVIEW.get(slug,{})
  type_=ov.get('type') or TYPES.get(r['category'])
  if type_:connect('type',type_,'reviewed-category-exception' if ov.get('type') else 'public-archive-category')
  if r['brand']!='other':connect('editorial-bucket',r['brand'],'archive-taxonomy-not-confirmed-maker')
  for key,pattern in WORDMARK.items():
   # No brand assignment from a title; explicit wordmark may qualify as evidence for one component.
   if key==r['brand'] and any(pattern.search(v['text'].upper()) for v in r['markings']):
    connect('maker-wordmark',key,'visible-public-mark-transcription')
  for kind,val in sorted(ov.items()):
   if kind!='type':connect(kind,val,'public-specimen-description-scoped')
 return {'schema':VERSION,'specimens':cards,'entities':sorted(nodes.values(),key=lambda x:x['id']),
         'edges':sorted(edges,key=lambda x:(x['specimen'],x['entity'])),
         'archiveRoutes':len(archive),'verifiedCommerceRoutes':sorted(main)}, main
def matrix(p):
 with p.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
 if len({r.get('key') for r in rows})!=len(rows):raise ValueError('duplicate private matrix key')
 return {r['key']:{'archiveLots':int(r['archive_lots']),'demandScope':r['demand_scope']} for r in rows}
def candidates(g,main,source):
 by={}
 for e in g['edges']:by.setdefault(e['specimen'].split(':',1)[1],set()).add(e['entity'])
 def find(*expr):return sorted(k for k,v in by.items() if set(expr)<=v)
 checks=[]
 def add(family,key,ids,keys,owner=None,rule='requires-distinct-intent-and-evidence-review'):
  if len(set(ids))!=len(ids):raise ValueError('duplicate specimen group')
  owner=OWNER.get(family) if owner is None else owner
  checks.append({'family':family,'intent':key,'privateOnly':True,'publicReady':False,
    'existingOwner':owner if owner in main else None,
    'reviewAction':'owner-module-review' if owner in main and ids else 'hold',
    'reviewedPublicSpecimens':ids,'privateArchiveSignals':[dict(key=k,**source[k]) for k in keys if k in source],
    'releaseHold':rule})
 for mark in ('cousances','le-creuset','staub'):
  for t,key in [('cocotte','cocotte-dutch-oven'),('saucepan-set','saucepan')]:
   ids=find('maker-wordmark:'+mark,'type:'+t)
   if ids or ('maker-type/'+mark+'/'+key) in source:add('maker-type',mark+'/'+t,ids,['maker-type/'+mark+'/'+key])
 for model in ('automijoteur','la-mama','coquelle','futura'):
  owner='/fr/guides/cocotte-nomar-identification.html' if model=='automijoteur' else None
  add('model-reference',model,find('model-reference:'+model),['model/'+model],owner,
      'model-reference-is-not-confirmed-maker-or-manual-stock')
 add('specialist-fondue','fondue-parts',find('type:fondue-set'),['special-type/fondue'])
 add('specialist-grill','grill-plate-vs-pan',sorted(set(find('type:grill-plate')+find('type:grill-pan'))),
     ['special-type/grill-grill-plate'],False,'exact-use-case-and-first-party-placement-needed')
 add('specialist-barware','lever-corkscrew',find('type:lever-corkscrew'),['special-type/corkscrew'],False,'single-specimen-and-unmeasured-distinct-intent')
 for house in ('moet-chandon','pommery','veuve-clicquot'):
  add('champagne-house',house+'/bucket',find('type:champagne-bucket','champagne-house:'+house),
      ['champagne-house-vessel/'+house+'/'+t for t in ('ice-bucket','champagne-wine-cooler')],
      rule='house-is-not-maker; compare-existing-owner-before-new-url')
 for f,ids,keys in [
   ('copper',find('type:copper-vessel'),['copper-maker-type/mauviel/saucepan','copper-type-finish/saucepan/tin-lined']),
   ('ceramics',[],['ceramics-maker-type/longwy/plate-tableware']),
   ('tableware',[],['tableware-maker-type/longwy/plate-tableware'])]:
  add(f,f+'-identification',ids,keys,rule='no-material-or-maker-proven-from-appearance; retain_existing-guide')
 return {'schema':'CC-ARCHIVE-CANDIDATES/1','privateOnly':True,'matrixKeysRead':len(source),
         'publicReady':0,'archiveDemandIsMeasured':False,'candidates':checks}
def main():
 p=argparse.ArgumentParser(description=__doc__)
 for field in ('site','matrix','out'):p.add_argument(field,type=Path)
 a=p.parse_args();g,m=graph(a.site);v=candidates(g,m,matrix(a.matrix))
 # Reuse known home/shop destinations, not claimed stock. Leave those verified route references in private code only.
 del g['verifiedCommerceRoutes']
 a.out.mkdir(mode=0o700,parents=True,exist_ok=False)
 for name,d in [('graph.json',g),('private-candidates.json',v)]:
  (a.out/name).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 def esc(x):return html.escape(str(x),quote=True)
 items=[]
 for c in g['specimens']:
  pic=c.get('photo'); image='' if pic is None else '<img src="'+BASE+esc(pic['path'])+'" loading="lazy" alt="'+esc(pic['alt'])+'" width="'+str(pic['width'])+'" height="'+str(pic['height'])+'">'
  items.append('<article><a href="'+BASE+esc(c['paths']['fr'])+'">'+image+'<strong>'+esc(c['label'])+'</strong></a><p>Archive · pas en vente</p></article>')
 (a.out/'index.html').write_text('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex,nofollow"><title>Archives Cook &amp; Collect · Aperçu privé</title><style>body{font:1rem/1.5 system-ui;max-width:70rem;margin:auto;padding:1rem}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:1rem}article{border:1px solid #ccc;padding:1rem}img{width:100%;height:9rem;object-fit:contain;display:block}</style><h1>Archives Cook &amp; Collect · aperçu privé</h1><p>Fiches déjà publiques; aucune page de famille n’est publiée ici.</p><main>'+''.join(items)+'</main></html>\n')
 print(json.dumps({'specimens':len(g['specimens']),'referenced_archive_urls':len(g['specimens'])*2,
   'graphEntities':len(g['entities']),'edges':len(g['edges']),'pinned_cards':sum(bool(x['photo']) for x in g['specimens']),
   'privateCandidates':len(v['candidates']),'candidateFamilies':len(set(x['family'] for x in v['candidates'])),
   'reviewableExistingOwners':sum(x['reviewAction']=='owner-module-review' for x in v['candidates']),'publicReady':0}))
if __name__=='__main__':main()
