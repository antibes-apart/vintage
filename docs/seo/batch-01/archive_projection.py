import argparse,json,re,sqlite3,unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit
BRANDS=set('le-creuset cousances staub mauviel e-dehillerin le-cellier cuivralec nomar fontignac christofle alessi bouillet-bourdelle veuve-clicquot taittinger laurent-perrier moet-chandon ruinart letang-remy'.split())
ALIASES={'coussances':'cousances','lecreuset':'le-creuset','moet-and-chandon':'moet-chandon'}
TYPES={}
for label,values in [('cocotte','cocotte|dutch-oven'),('casserole-dish','casserole|casserole-dish'),('saucepan','saucepan|casserole-a-manche'),('pan','pan|frying-pan|skillet|poele'),('baking-dish','baking-dish|oven-dish|plat-a-four'),('serving-dish','serving-dish'),('fondue-set','fondue|fondue-set|service-a-fondue'),('terrine','terrine'),('ice-bucket','ice-bucket|seau-a-glace'),('champagne-cooler','champagne-bucket|champagne-cooler|seau-a-champagne'),('wine-cooler','wine-cooler|wine-bucket'),('candle-warmer','candle-warmer|chauffe-plat-a-bougie'),('tea-light-holder','tea-light-holder|tealight-holder'),('plate','plate|assiette'),('kettle','kettle|bouilloire'),('cutlery','cutlery'),('coffee-service','coffee-service|coffee-set'),('cooking-pot','cooking-pot'),('trivet','trivet|dessous-de-plat')]:
 for value in values.split('|'): TYPES[value]=label

def slug(x):
 return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',x or '').encode('ascii','ignore').decode().lower()).strip('-')

def normalize(b,t):
 b=slug(b);b=ALIASES.get(b,b)
 return (b if b in BRANDS else None,TYPES.get(slug(re.sub(r'\s*\(\d+\)\s*$','',t or ''))))

def trusted_url(v,media=False):
 if not isinstance(v,str):return None
 u=urlsplit(v)
 domains={'images.cookandcollect.eu'} if media else {'cookandcollect.eu','www.cookandcollect.eu'}
 return v if u.scheme=='https' and u.netloc in domains and u.path.startswith('/') and not(u.query or u.fragment) else None

def read_rows(db):
 q='''SELECT o.id,o.source_url,o.brand,o.category,COUNT(DISTINCT p.path) FROM objects o LEFT JOIN photos p ON p.object_id=o.id WHERE o.source='catawiki' GROUP BY o.id ORDER BY o.id'''
 rows=[]
 for oid,url,b,t,photos in db.execute(q):
  b,t=normalize(b,t)
  rows.append(dict(id=oid,source_url=url,brand=b,type=t,confidence='catalogue_label' if b and t else 'unresolved',distinct_images=photos,status='archived'))
 return rows

def choose(rows,rules):
 groups=defaultdict(list)
 for r in rows:
  if r['confidence']=='catalogue_label':groups[(r['brand'],r['type'])].append(r)
 output=[]
 for (b,t),objs in sorted(groups.items()):
  key=f'brand-type/{b}/{t}'; f=rules.get('intents',{}).get(key,{})
  existing=trusted_url(f.get('existing'))
  if f.get('existing') and not existing:raise ValueError('invalid route owner')
  auth=f.get('authoritative_evidence') is True
  gallery=[u for r in objs for u in f.get('cleared_assets',{}).get(r['id'],[]) if trusted_url(u,True)]
  status='improve-existing' if existing else 'preview' if len(objs)>=2 or auth else 'needs-evidence'
  output.append(dict(intent=key,brand=b,type=t,existing=existing,status=status,catalogue_records=len(objs),distinct_image_refs_sum=sum(r['distinct_images'] for r in objs),cleared_gallery=gallery,demand_verified=f.get('demand')=='verified',authority_reviewed=auth,objects=[r['id'] for r in objs]))
 return output

def build_projection(db,rules):
 rows=read_rows(db)
 return dict(version='CC-PSEO/1',mode='private-preview-input',specimens=[],archiveProfile={'records':len(rows),'unresolved':sum(r['confidence']=='unresolved' for r in rows)},archiveCandidates=choose(rows,rules))

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('archive',type=Path);p.add_argument('--rules',type=Path);a=p.parse_args()
 rules=json.loads(a.rules.read_text()) if a.rules else {}
 with sqlite3.connect(a.archive.resolve().as_uri()+'?mode=ro',uri=True) as db:
  print(json.dumps(build_projection(db,rules),ensure_ascii=False,indent=2))
