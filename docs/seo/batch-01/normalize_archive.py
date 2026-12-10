"""Private deterministic classification projection from the existing read-only archive."""
import argparse, collections, json, re, sqlite3, unicodedata
from pathlib import Path
import archive_projection as old
import archive_vocabulary as vocab

HERE=Path(__file__).resolve().parent
RULES=json.loads((HERE/'normalization_rules.json').read_text())
COUNT=re.compile(r'\(([1-9][0-9]?)\)\s*$')
PAIRS=r'(?:lot (?:de|of|van)|set (?:of|de|van)|ensemble de|paar(?: van)?|pair of|paire de|par de|satz (?:von|aus))'
DECLARED=re.compile(r'\b'+PAIRS+r'\s+(\d{1,2}|two|three|four|deux|trois|quatre|twee|drie|vier|zwei|drei|due|tre|dos|tres|dois|quatro)\b')
NUM={word:n for n, words in [(2,'two deux twee zwei due dos dois'),(3,'three trois drie drei tre tres'),(4,'four quatre vier quatro')] for word in words.split()}
UNITS=r'cocottes?|pots?|dutch ovens?|poeles?|pans?|saucepans?|casseroles?|plats?|dishes|bowls?|plates?|assiettes?|ramequins?|couvercles?|lids?|braadpannen?|bakpannen?|seaux?|buckets?|secchielli|ollas?|panelas?'
QUANTITY_TYPE=re.compile(r'^([2-9]|1\d|two|three|four|deux|trois|quatre|twee|drie|vier|zwei|drei|due|tre|dos|tres|dois|quatro)\s+(?:identical\s+|vintage\s+|petits?\s+|small\s+)?(?:'+UNITS+r')\b')
BOILER=re.compile('|'.join(RULES['boilerplate']))
COMPARE=re.compile(RULES['comparison'])
COMPARISON_WORDS=re.compile(r'\b(?:style|similar|inspired|like|dans le gout|a la maniere|im stil|estilo|in de stijl)\b')
SET=re.compile(r'\b(?:set|lot|service|batterie|ensemble|collection|satz)\s+(?:of|de|van|a|aus)\b')
MIX=re.compile(r'(?:\+|\b(?:and|et|en|und|e|y|com)\b)\s+(?:[a-z]+\s+){0,2}(?:'+UNITS+r')\b')
def norm(v):
 u=unicodedata.normalize('NFKD',v or '').casefold().replace('œ','oe').replace('æ','ae').replace('ß','ss')
 u=''.join(x for x in u if not unicodedata.combining(x))
 return ' '.join(re.sub(r"[^\w&+()]+"," ",u).split())
def ident(v): return old.slug(v)
ALIASES={norm(x):ident(key) for key,vals in RULES['category_aliases'].items() for x in vals}
TYPE_REGEX={ident(key):v for key,v in vocab.types.items()}
for key,rgx in RULES['foreign_aliases'].items():
 k=ident(key); prev=TYPE_REGEX.get(k)
 TYPE_REGEX[k]=re.compile(r'(?<!\w)(?:'+rgx+('|' + prev.pattern if prev else '')+r')(?!\w)')
MAKERS={**vocab.brand}
# The loose profiler treated a town as a brand; a Villedieu mention alone is not a maker.
MAKERS.pop('Villedieu',None)
MAKERS['Morso']=MAKERS.pop('Morsø')
UNCERTAIN=re.compile(r'\b(?:possibly|probably|attributed to|likely|uncertain|probablement|peut etre|attribue a|semble|waarschijnlijk|mogelijk|vermutlich|vermutet|attribuito a|probabilmente|posiblemente|probablemente)\b')

def mentions(text,vocabulary):
 return [(ident(k),m.start(),m.end()) for k,p in vocabulary.items() for m in p.finditer(text)]
def matched(text,vocabulary):
 return {a for a,_,_ in mentions(text,vocabulary)}
def safe_fragments(desc):
 cuts=collections.Counter()
 for bit in re.split(r'[\r\n•;]+|(?<=[.!?])\s+',desc or ''):
  t=norm(bit)
  if not t: continue
  if len(matched(t,MAKERS))>=3:
   cuts['brand_list']+=1; continue
  if BOILER.search(t):
   cuts['boilerplate']+=1; continue
  if len(t.split())>62:
   cuts['long_unscoped']+=1;continue
  yield t,None
 for k,n in cuts.items(): yield None,(k,n)

def classify_brand(brand,title,fragments):
 origin=[('archive_brand',brand),('title',title)]
 found=collections.defaultdict(set)
 cmp=set(); uncertain=set()
 for scope,segment in origin+ [('description',f) for f in fragments]:
  for txt in segment.split('|'):
   for label,start,end in mentions(txt,MAKERS):
    pre=txt[max(0,start-42):start]
    # Comparison scope extends across a list joined by common conjunctions.
    before=next((m for m in reversed(list(COMPARISON_WORDS.finditer(pre))) if len(pre[m.end():].split())<=4),None)
    if COMPARE.search(pre) or (before is not None and not re.search(r'\b(?:by|par|made|fabrique)\b',pre[before.end():])):
     cmp.add(label);continue
    if any(len(pre[u.end():].split())<=4 for u in UNCERTAIN.finditer(pre)) or UNCERTAIN.match(txt[end:].strip()):
     uncertain.add(label);continue
    found[label].add(scope)
 core={a for a,src in found.items() if src & {'archive_brand','title'}}
 relationships=[]
 for label in sorted(cmp):relationships.append(dict(role='comparison_brand',id=label,confidence='catalogue_lead'))
 for label in sorted(uncertain):relationships.append(dict(role='uncertain_attribution',id=label,confidence='catalogue_lead'))
 if len(core)>1:
  primary={'status':'ambiguous','id':None,'candidate_ids':sorted(core)}
 elif len(core)==1:
  label=next(iter(core));primary={'status':'catalogue_lead','id':label,'basis':sorted(found[label])}
 elif not found and any(re.search(r'(?<!\w)'+re.escape(word)+r'(?!\w)',brand+' '+title) for word in RULES['unbranded']):
  primary={'status':'explicitly_unbranded','id':None}
 elif not found and uncertain:
  primary={'status':'uncertain_attribution','id':None,'candidate_ids':sorted(uncertain)}
 elif found:
  primary={'status':'description_only','id':None,'candidate_ids':sorted(found)}
 else:primary={'status':'unknown','id':None}
 for label,sources in sorted(found.items()):
  relationships.append({'role':'manufacturer_lead' if label==primary.get('id') else 'possible_brand','id':label,'basis':sorted(sources),'confidence':'catalogue_lead'})
 for role,lex in [('designer_lead',vocab.designers),('collection_lead',vocab.models),('champagne_house_lead',vocab.houses)]:
  hits=collections.defaultdict(set)
  for scope,txt in origin+[('description',f) for f in fragments]:
   for v in matched(txt,lex):hits[v].add(scope)
  for label,scopes in sorted(hits.items()):
   relationships.append({'role':role,'id':label,'basis':sorted(scopes),'confidence':'catalogue_lead'})
 return primary,relationships

def category_of(raw,brand,title,fragments):
 cat=norm(COUNT.sub('',raw or ''))
 t={k for k,p in TYPE_REGEX.items() if p.search(title)}
 ft={k for f in fragments for k,p in TYPE_REGEX.items() if p.search(f)}
 # A lid included with a vessel is not the vessel's category.
 accessory=ident('Cookware accessory')
 if accessory in t and len(t)>1:t.remove(accessory)
 lexical=ALIASES.get(cat)
 weak=not cat or cat in RULES['category_skip'] or cat in RULES['brand_noise'] or bool(matched(cat,MAKERS)|matched(cat,vocab.designers)|matched(cat,vocab.houses))
 # Most marketplace “casserole” labels are coarse; allow a single more specific title type.
 if lexical and lexical==ident('Cocotte / Dutch oven') and len(t)==1 and lexical not in t:
  return {'status':'title_lead','id':next(iter(t)),'marketplace_conflict':True}
 if lexical:return {'status':'marketplace_label','id':lexical,'marketplace_conflict':bool(t and lexical not in t)}
 if len(t)==1:return {'status':'title_lead','id':next(iter(t))}
 if len(t)>1:return {'status':'ambiguous','id':None,'candidate_ids':sorted(t)}
 matches={k for k,p in TYPE_REGEX.items() if cat and p.search(cat)}
 if len(matches)==1 and not weak:return {'status':'marketplace_text_lead','id':next(iter(matches))}
 if len(ft)==1:return {'status':'description_only','id':None,'candidate_ids':sorted(ft)}
 return {'status':'unknown','id':None,'candidate_ids':sorted(ft)}

def qty(x):return int(x) if x.isdigit() else NUM[x]
def units(lot,raw,title,category,fragments=()):
 ct=COUNT.search(raw or '')
 raw_count=int(ct.group(1)) if ct else None
 tx=DECLARED.search(title) or QUANTITY_TYPE.search(title)
 # Use only explicit object counts at the start of descriptions, never measurements,
 # historical text or mentions of the number of people a dish serves.
 declaration = re.compile(r'^'+PAIRS+r'\s+(\d{1,2}|two|three|four|deux|trois|quatre|twee|drie|vier|zwei|drei|due|tre|dos|tres|dois|quatro)\s+(?:identical\s+|vintage\s+|small\s+|petits?\s+)?(?:'+UNITS+r')\b')
 openings={qty(m.group(1)) for t in fragments[:2] if (m:=declaration.search(t) or QUANTITY_TYPE.search(t))}
 n=qty(tx.group(1)) if tx else next(iter(openings)) if len(openings)==1 else None
 count_basis='title' if tx else 'description_opening' if n else None
 category_id=category.get('id')
 is_set=category_id==ident('Cookware set') or bool(SET.search(title))
 has_parts=bool(MIX.search(title)) or bool(re.search(r'\b(?:with|avec|mit|met|con|com)\s+(?:a |un |une |zijn |son )?(?:couvercle|lid|deksel|deckel|coperchio|tapa|tampa)\b',title))
 if n and raw_count and n!=raw_count:kind='quantity_conflict'; n=None
 elif n and n>=2:kind='declared_multi_object'
 elif raw_count and raw_count>=2:kind='marketplace_multi_quantity'
 elif is_set:kind='set_unspecified'
 elif has_parts:kind='main_item_with_components'
 elif n==1 or raw_count==1:kind='declared_single'
 else:kind='unknown'
 # Only explicitly quantified textual units receive child IDs. Include no inherited attributes for mixed lots.
 physical=[{'id':f'{lot}:{i}','kind':'listing_declared_component','category_id':category_id if kind=='declared_single' and not has_parts else None} for i in range(1,n+1)] if n and (kind in {'declared_multi_object','declared_single'}) else []
 return {'kind':kind,'declared_count':n,'declared_count_basis':count_basis if n else None,'marketplace_count_hint':raw_count,'has_component_lead':has_parts,'physical_objects':physical}

def source_rows(db):
 return db.execute("SELECT id,source_url,brand,category,title,description FROM objects WHERE source='catawiki' ORDER BY id")

def build(db):
 strict=old.read_rows(db)
 assert len(strict)==len({r['id'] for r in strict})
 strict_map={r['id']:r for r in strict}
 photos=collections.defaultdict(list)
 for lid,seq,sha,ref,role in db.execute('select object_id,seq,sha256,path,role from photos order by object_id,seq'):
  if not re.fullmatch(r'[0-9a-f]{64}',sha or '') or ref!=f'photos/{sha}.webp':raise ValueError('Noncanonical image path')
  photos[lid].append({'seq':seq,'image_id':sha,'path':ref,'role':'primary' if seq==1 else 'gallery','publication':'not-cleared'})
 filtered=collections.Counter()
 rows=[]
 for lid,url,brand,cat,title,desc in source_rows(db):
  title=norm(title);brand='|'.join(norm(x) for x in re.split(r'[,;/]+',brand or '')); fragments=[]
  for frag,flag in safe_fragments(desc):
   if flag:filtered[flag[0]]+=flag[1]
   if frag:fragments.append(frag)
  maker,rels=classify_brand(brand,title,fragments)
  spec=category_of(cat,brand,title,fragments)
  # Source reference is internal; no links, titles, seller paragraphs or private details in projection.
  rows.append({'lot_id':lid,'source_ref':{'provider':'catawiki-object','record_id':lid},'brand':maker,'category':spec,'relationships':rels,'units':units(lid,cat,title,spec,fragments),'gallery':photos[lid],'has_description':bool(desc and desc.strip()),'strict_adapter':{'brand_id':strict_map[lid]['brand'],'type_id':strict_map[lid]['type']},'publication':'private-only'})
 def count(xs):return dict(sorted(collections.Counter(xs).items(),key=lambda z:(-z[1],z[0])))
 report={'schema':RULES['version'],'counting_unit':'catalogue lot; not deduplicated physical objects; classifications are source leads','lots':len(rows),'descriptions':sum(r['has_description'] for r in rows),'gallery_associations':sum(len(r['gallery']) for r in rows),'distinct_image_hashes':len({p['image_id'] for r in rows for p in r['gallery']}),'reported_brand_distribution':count(r['brand']['id'] or '['+r['brand']['status']+']' for r in rows),'reported_category_distribution':count(r['category']['id'] or '['+r['category']['status']+']' for r in rows),'brand_status':count(r['brand']['status'] for r in rows),'category_status':count(r['category']['status'] for r in rows),'unit_kind':count(r['units']['kind'] for r in rows),'listing_declared_child_objects':sum(len(r['units']['physical_objects']) for r in rows),'role_counts':count(x['role'] for r in rows for x in r['relationships']),'manufacturer_category_keys':len({(r['brand']['id'],r['category']['id']) for r in rows if r['brand']['id'] and r['category']['id']}),'boilerplate_fragments_excluded':dict(filtered),'strict_adapter_resolved':sum(bool(r['strict_adapter']['brand_id'] and r['strict_adapter']['type_id']) for r in rows)}
 return rows,report

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
 uri=a.db.resolve().as_uri()+'?mode=ro&immutable=1'
 with sqlite3.connect(uri,uri=True) as db: rows,report=build(db)
 a.output.mkdir(mode=0o700,parents=True,exist_ok=True)
 a.output.joinpath('normalized-lots.jsonl').write_text(''.join(json.dumps(r,sort_keys=True,ensure_ascii=False)+'\n' for r in rows),encoding='utf-8')
 a.output.joinpath('coverage.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
