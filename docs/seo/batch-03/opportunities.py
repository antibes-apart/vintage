"""Private archive-driven SEO planning; exports aggregate leads, never pages."""
import argparse,collections,hashlib,itertools,json,math,re,sqlite3,unicodedata
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET

# name: source grouping, recipe, commercial fit (0–3), implementation effort (1–3)
FAMILIES={
 'maker-type':(('maker','type'),'existing_collection_or_buying_guide',3,1),
 'maker-model':(('maker','model'),'model_identification',3,2),
 'model':(('model',),'model_identification',3,2),
 'model-size-label':(('model','listed_size'),'model_measurement',2,2),
 'maker-type-size-label':(('maker','type','listed_size'),'model_measurement',2,2),
 'model-explicit-seller-mark':(('model','seller_mark'),'mark_identification',2,2),
 'maker-seller-mark':(('maker','seller_mark'),'mark_identification',2,2),
 'maker-colour':(('maker','colour'),'colour_reference',2,2),
 'model-colour':(('model','colour'),'colour_reference',2,2),
 'maker-type-shape':(('maker','type','shape'),'choose_form',3,2),
 'type-material':(('type','material'),'choose_material_or_construction',3,1),
 'type-finish':(('type','finish'),'choose_material_or_construction',2,2),
 'designer':(('designer',),'designer_reference',2,2),
 'designer-model':(('designer','model'),'designer_reference',2,2),
 'maker-origin-mark':(('maker','origin_mark'),'mark_identification',1,3),
 'maker-mark-evidence':(('maker_mark',),'mark_identification',2,2),
 'historical-feature':(('maker','construction'),'construction_identification',2,3),
 'cross-maker-same-type':((),'compare_makers_same_item_type',3,3),
 'lid-type':(('maker','lid_type'),'identify_lid_style',2,2),
 'lid-seat-measurement':(('maker','lid_seat'),'replacement_lid_measurement',3,3),
 'model-variation':(('model','type','shape'),'distinguish_form_or_component',2,2),
 'champagne-house-vessel':(('house','champagne_vessel'),'house_vs_maker_or_fit',3,2),
 'copper-maker-type':(('copper_maker','type'),'identify_copper_construction',3,2),
 'copper-type-finish':(('copper_type','finish'),'lining_or_condition',3,2),
 'ceramics-maker-type':(('ceramics_maker','type'),'identify_or_buy_ceramics',2,2),
 'tableware-maker-type':(('tableware_maker','type'),'identify_or_buy_tableware',2,2),
 'special-type':(('special_type',),'specialized_buying_guide',3,2),
}
DEFAULT_OWNER={
 'maker-type':'maker', 'maker-model':'maker','model-size-label':'size','maker-type-size-label':'size','model-explicit-seller-mark':'size','maker-seller-mark':'size',
 'maker-colour':'le-creuset','model-colour':'le-creuset','maker-type-shape':'maker','type-material':'materials','type-finish':'materials','designer':'designer','designer-model':'designer',
 'maker-origin-mark':'mark','maker-mark-evidence':'mark','historical-feature':'mark','cross-maker-same-type':'maker','lid-type':'size','lid-seat-measurement':'size','model-variation':'model',
 'champagne-house-vessel':'champagne','copper-maker-type':'copper','copper-type-finish':'copper','ceramics-maker-type':'ceramics','tableware-maker-type':'ceramics','special-type':'special',
 'model':'model',
}
def slug(x):
 x=unicodedata.normalize('NFKD',str(x)).casefold().replace('ø','o').replace('œ','oe').replace('æ','ae')
 return re.sub(r'[^a-z0-9]+','-',x.encode('ascii','ignore').decode()).strip('-')
def value_id(v):
 if isinstance(v,str):return slug(v)
 return slug(v.get('name','')) if isinstance(v,dict) else ''
def stable_dict(counts):return dict(sorted(counts.items(),key=lambda x:(-x[1],x[0])))

def source(db,normalized):
 lots={lid:collections.defaultdict(set) for lid, in db.execute('select lot_id from lots order by lot_id')}
 meta={lid:{'photo':0,'reviewed':False,'licensed':False} for lid in lots}
 for lid,num in db.execute('select lot_id,count(*) from views group by lot_id'):meta[lid]['photo']=num
 for lid, in db.execute("select distinct lot_id from observations where confidence='image_view_reviewed'"):meta[lid]['reviewed']=True
 for lid,attr,value,confidence in db.execute('select lot_id,attribute,value_json,confidence from observations'):
  p=lots[lid];o=json.loads(value)
  if confidence in ('ambiguous','unresolved_label','heuristic_candidate','visual_lead','image_view_reviewed'):continue
  if attr in ('manufacturer','category'):
   if o.get('id'):p['maker' if attr=='manufacturer' else 'type'].add(o['id'])
  elif attr in ('model_collection','colour_family','shape','material','finish','lid_type','construction'):
   t={'model_collection':'model','colour_family':'colour'}.get(attr,attr)
   if q:=value_id(o):p[t].add(q)
  elif attr=='designer' and isinstance(o,dict):
   if slug(o['name'])=='paul-bocuse' and o['relation']!='seller_attribution':p['associated_person'].add('paul-bocuse')
   else:p['designer'].add(slug(o['name']))
  elif attr=='mark_token':
   token=o['token'].lower()
   if o['kind']=='mark_claim':p['seller_mark'].add(token)
   elif token not in {'n','a'}:p['listed_size'].add(token) # Unsafe generic number/article tokens stay in the source only.
  elif attr=='origin_mark':p['origin_mark'].add(o['country'])
  elif attr=='maker_mark':p['maker_mark'].add(o['maker_lead'])
  elif attr=='dimension' and o['axis']=='lid_seat_width' and len(o['values'])==1:p['lid_seat'].add('typed-seat-width')
  elif attr=='dimension' and o['axis']=='diameter' and len(o['values'])==1:p['diameter'].add('typed-diameter')
 for ln in normalized.open(encoding='utf-8'):
  n=json.loads(ln); p=lots[n['lot_id']]
  for x in n['relationships']:
   if x['role']=='champagne_house_lead' and set(x.get('basis',[]))&{'archive_brand','title','description'}:
    p['house'].add(x['id'])
  if len(p['house'])!=1:p['house'].clear() # no pooled multiple labels
  p['champagne_vessel']=p['type']&{'champagne-wine-cooler','ice-bucket'}
  p['special_type']=p['type']&{'fondue','grill-grill-plate','food-warmer','trivet','kettle-teapot','coffee-tea-service','terrine','bar-accessory'}
  if 'copper' in p['material']:p['copper_maker']=p['maker'];p['copper_type']=p['type']
  if p['material']&{'ceramic-stoneware','porcelain'}:p['ceramics_maker']=p['maker']
  if p['type']&{'plate-tableware','serving-dish-tray','seasoning-cutlery','coffee-tea-service'}:p['tableware_maker']=p['maker']
 return lots,meta

def discovered(lots):
 staged={key:collections.defaultdict(set) for key in FAMILIES}
 counts=collections.defaultdict(collections.Counter)
 for lid,attrs in lots.items():
  for k,v in attrs.items():counts[k].update(v)
  for fam,(axes,*_) in FAMILIES.items():
   if not axes:continue
   for parts in itertools.product(*(sorted(attrs[x]) for x in axes)):staged[fam][parts].add(lid)
 # Comparisons chosen by a useful named decision, not a Cartesian cross join of makers.
 for a,b,kind in [('cousances','le-creuset','cocotte-dutch-oven'),('fontignac','staub','cocotte-dutch-oven'),
                  ('nomar','staub','cocotte-dutch-oven'),('e-dehillerin','mauviel','saucepan'),('le-cellier','mauviel','saucepan')]:
  mids=[staged['maker-type'].get((x,kind),set()) for x in (a,b)]
  if kind=='saucepan':mids=[staged['copper-maker-type'].get((x,kind),set()) for x in (a,b)]
  if all(mids):staged['cross-maker-same-type'][(a,b,kind)]=set.union(*mids)
 return staged,counts

def parse_sitemaps(paths):
 live={}
 for path in paths:
  root=ET.parse(path).getroot()
  for node in root.findall('.//{*}url/{*}loc'):
   u=urlparse(node.text or '')
   if (u.scheme,u.netloc)==('https','cookandcollect.eu') and not (u.query or u.fragment):
    live[u.path or '/']=node.text
 return live

FRSET={'fr','be-fr'}; NLSET={'nl','be-nl'}
def lexical_routes(parts,live):
 # Sitemap-only title fallback; never makes an ownership decision.
 ignore={'cookware','type','dish','cocotte','oven','dutch','cast','iron','item','le','french','vintage','cookware','cooking','mark','maker','ceramic','stoneware'}
 alias={'cocotte-dutch-oven':('cocotte','dutch oven'),'champagne-wine-cooler':('champagne','seau'),'plate-tableware':('plate','assiette'),
        'ice-bucket':('ice bucket','seau a glace'),'ceramic-stoneware':('ceramic','gres'),'baking-dish':('baking dish','plat a four'),
        'tin-lined':('tin','etame'),'round':('round','ronde'),'oval':('oval','ovale')}
 checks=[alias.get(t,(t.replace('-',' '),)) for t in parts if t not in ignore and (len(t)>1 or t.isdigit())]
 if not checks:return []
 matches=[]
 for path in live:
  scope=path.split('/')[2] if len(path.split('/'))>2 else ''
  if scope not in ('guides','shop','collection','archive'):continue
  label=' '+path.rsplit('/',1)[-1].removesuffix('.html').replace('-',' ')+' '
  hits=sum(any((' '+term+' ') in label for term in options) for options in checks)
  if not hits:continue
  matches.append((hits,int(hits==len(checks)),int(scope in ('guides','shop')),path))
 return [p for _,_,_,p in sorted(matches,key=lambda z:(-z[1],-z[0],-z[2],z[3]))[:6]]
def route(k,f,parts,conf,live):
 exact=conf['exact'].get(k)
 parent_types=conf.get('parents',{})
 if exact:
  exact=dict(exact)
  verified=[p for p in exact.get('owners',[]) if p in live]
  related=[p for p in exact.get('related',[]) if p in live]
  missing=[p for p in exact.get('owners',[])+exact.get('related',[]) if p not in live]
  if exact['decision']=='improve_existing' and not verified:
   exact['decision']='hold_for_owner_verification'
  elif exact['decision']=='new_candidate' and not related:
   exact['decision']='hold_for_owner_verification'
  if exact.get('proposed') in live:
   verified.append(exact.pop('proposed'));exact['decision']='improve_existing'
  exact.update(owners=sorted(set(verified)),related=related,unverified_paths=missing,lexical_matches=lexical_routes(parts,live))
  return exact
 token=parts[0]
 if 'cousances' in parts or 'doufeu' in parts:group='cousances'
 elif 'copper' in parts or f.startswith('copper-') or token in ('mauviel','e-dehillerin','le-cellier','lecellier','cuivralec'):group='copper'
 elif f=='champagne-house-vessel' or {'champagne-wine-cooler','ice-bucket'}&set(parts):group='champagne'
 elif f in ('ceramics-maker-type','tableware-maker-type') or {'ceramic-stoneware','porcelain'}&set(parts):group='ceramics'
 elif token in ('le-creuset','la-mama','coquelle','harmonic','futura'):group='le-creuset'
 else:group=DEFAULT_OWNER[f]
 # Automatic parent suggestions are not proof that an existing page answers exact intent.
 parents=[p for p in parent_types.get(group,[]) if p in live]
 return {'decision':'hold_for_intent_review','owners':[],'related':parents,'lexical_matches':lexical_routes(parts,live),'reason':'No reviewer-confirmed distinct query/route ownership for this key.'}

def scope_kind(row,k):
 candidate=row.get('candidate_key')
 if signal_scope:=row.get('force_scope'):return signal_scope
 if candidate==k:return 'intent_direct'
 if isinstance(candidate,list) and k in candidate:return 'intent_direct'
 return 'family_proxy'
def rank(count,commercial,effort,decision,measured,evidence,competition):
 # All terms visible in the output; no values are traffic forecasts.
 traction=strength(measured)
 return int((18 if decision=='improve_existing' else 16 if decision=='new_candidate' else 0)+
            min(15,round(5*math.log2(1+count)))+5*commercial-3*effort+traction+3*evidence-(3 if competition=='high' else 0))
def strength(sig):
 return max([0]+[11 if x['source']=='gsc' and x['scope']=='intent_direct' and x.get('impressions',0)>0 else
    8 if x['source']=='dataforseo' and x['scope']=='intent_direct' and x.get('monthly_estimate',0)>0 else
    4 if x['source']=='gsc' and x['scope']=='family_proxy' and x.get('impressions',0)>0 else
    3 if x['source']=='dataforseo' and x['scope']=='family_proxy' and x.get('monthly_estimate',0)>0 else 0 for x in sig])

def build(db,normal,config,markets,sitemaps):
 lots,photo=source(db,normal); grouped,counts=discovered(lots); live=parse_sitemaps(sitemaps)
 discovered_keys={'/'.join([f,*p]) for f,groups in grouped.items() for p in groups}
 for k,entry in config['exact'].items():
  f,*p=k.split('/')
  if k not in discovered_keys and entry.get('site_anchor_only') and entry.get('public_evidence') and f in FAMILIES:
   grouped[f][tuple(p)]=set()
 keys_seen=set();rows=[];fam=[]
 for f,groups in grouped.items():
  for parts,ids in groups.items():
   k='/'.join([f,*parts]);keys_seen.add(k)
   rt=route(k,f,parts,config,live)
   entries=[]
   for signal in markets['signals']:
    key=signal.get('candidate_key')
    via=signal.get('families',[])
    targeted=signal.get('keys',[])
    if key==k or isinstance(key,list) and k in key or f in via and (not targeted or any(x in parts for x in targeted)):
     entries.append(dict(signal,scope=scope_kind(signal,k)))
   comp=rt.get('competition','unmeasured')
   c,eff=FAMILIES[f][2:]
   supporting=rt.get('public_evidence',[])
   evidence=len({u for u in supporting if urlparse(u).netloc=='cookandcollect.eu'})
   rows.append({'key':k,'family':f,'terms':list(parts),'recipe':FAMILIES[f][1],
      'support':{'lots':len(ids),'minimum_maker_group_lots':min([len(grouped['maker-type'].get((m,parts[-1]),set())) for m in parts[:2]]) if f=='cross-maker-same-type' else None,'lots_with_private_photos':sum(photo[x]['photo']>0 for x in ids),'private_gallery_associations':sum(photo[x]['photo'] for x in ids),'lots_with_reviewed_photo_views':sum(photo[x]['reviewed'] for x in ids),'archive_media_cleared':0},
      'demand':entries,'demand_status':'measured_direct' if strength(entries)>=8 else 'measured_proxy_only' if strength(entries)>0 else 'not_measured',
      'competition':comp,'commercial_fit':c,'implementation_effort':eff,
      'route':rt,'score':rank(len(ids),c,eff,rt['decision'],entries,min(evidence,3),comp),'ready_to_publish':False})
  fam.append({'family':f,'entity_keys':sum(bool(v) for v in groups.values()),'site_anchors_without_archive_lots':sum(not v for v in groups.values()),'lots':len(set.union(*groups.values())) if groups else 0,
    'keys_with_2_plus_lots':sum(len(v)>=2 for v in groups.values()),'keys_with_5_plus_lots':sum(len(v)>=5 for v in groups.values()),
    'recipe':FAMILIES[f][1],'commercial_fit':FAMILIES[f][2],'implementation_effort':FAMILIES[f][3]})
 # Selected market-backed decision opportunities can be scoped as a useful broad cohort
 # even when the seller taxonomy did not map the exact manufacturer × type key.
 absent=sorted(set(config['exact'])-keys_seen)
 rows.sort(key=lambda r:(r['route']['decision'] not in ('improve_existing','new_candidate'),-r['score'],r['key']))
 for frow in fam:
  group=[r for r in rows if r['family']==frow['family']]
  frow['potential_private_new_candidates']=sum(r['route']['decision']=='new_candidate' for r in group)
  frow['existing_module_candidates']=sum(r['route']['decision']=='improve_existing' for r in group)
  frow['existing_owner_paths']=sorted({p for r in group if r['route']['decision']=='improve_existing' for p in r['route']['owners']})
  frow['hold_count']=sum(r['route']['decision'].startswith('hold') for r in group)
 fam.sort(key=lambda r:r['family'])
 return {'schema':'cc.private.opportunities/1','lot_count':len(lots),'unique_gallery_hashes':db.execute('select count(*) from images').fetchone()[0],
   'attr_cardinality':{k:{'distinct':len(v),'counts':stable_dict(v)} for k,v in sorted(counts.items())},
   'sitemap_public_paths':len(live),'families':fam,'rows':rows,
   'manual_keys_without_archive_match':absent,'blocked_classes':{'replacement_fit':'No verified compatibility evidence. Typed lid-seat measurements, if any, are leads only.','dating':'No verified production-period coverage in Batch 02. Do not generate date facet routes.','valuation':'No prices collected. Do not offer valuations from this dataset.'},
   'note':'Keys are source-backed hypotheses; same-lot co-mentions are not same-object verification; counts across families overlap.'}
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for a in ('db','normalized','route_rules','market_signals','output'):p.add_argument(a,type=Path)
 p.add_argument('--sitemap',type=Path,action='append',default=[])
 a=p.parse_args()
 with sqlite3.connect(a.db.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
  out=build(db,a.normalized,json.loads(a.route_rules.read_text()),json.loads(a.market_signals.read_text()),a.sitemap)
 a.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
 print(json.dumps({'lots':out['lot_count'],'families':len(out['families']),'keys':len(out['rows']),'unmatched_manual':out['manual_keys_without_archive_match'],'routes':dict(collections.Counter(x['route']['decision'] for x in out['rows']))}))
