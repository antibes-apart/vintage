"""One-way bridge: private archive coverage + reviewed first-party entity/object data."""
import argparse,collections,concurrent.futures,hashlib,io,json,re,sqlite3
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlparse
import xml.etree.ElementTree as ET
from PIL import Image
ORIGIN='https://cookandcollect.eu'
CDN='https://images.cookandcollect.eu'
SAFE=re.compile(r'^/(en|fr|nl)/(collection|archive|guides|shop)/[a-z0-9][a-z0-9-]*\.html$')
MEDIA=re.compile(r'^/(selection|items)/[a-z0-9][a-z0-9-]*/(?:cover|[1-9][0-9]{0,2})\.jpg$')
ARCHIVE_MEDIA=re.compile(r'^https://images\.cookandcollect\.eu/archive/[a-z0-9][a-z0-9-]*/[1-9][0-9]?-\w{8}-(?:800|1600)\.jpg$')
HERE=Path(__file__).resolve().parent
def read(p):return json.loads(p.read_text())
def get(url,lim=2_000_000):
 with urlopen(Request(url,headers={'User-Agent':'CookCollect-Private-Preview/1.0'}),timeout=10) as r:
  if r.geturl()!=url or r.status!=200:raise ValueError('canonical resource changed')
  b=r.read(lim+1)
  if len(b)>lim:raise ValueError('resource exceeded preview bound')
  return b
def sitemap(checked):
 owners=set()
 for p in checked:
  for x in ET.parse(p).getroot().findall('.//{*}url/{*}loc'):
   u=urlparse(x.text)
   if (u.scheme,u.netloc)==('https','cookandcollect.eu') and SAFE.fullmatch(u.path) and not(u.query or u.fragment):
    owners.add(u.path)
 return owners
def covers(db,entities):
 # Match normalized claims by canonical slug, never marketplace object IDs or raw descriptions.
 vals=collections.defaultdict(set)
 groups={
  'nomar':('manufacturer','nomar'),'fontignac':('manufacturer','fontignac'),
  'automijoteur':('model_collection','automijoteur'),
  'copper':('material','copper'),'tinned':('finish','tin-lined')
 }
 for eid,(k,value) in groups.items():
  for lot,p in db.execute("select lot_id,value_json from observations where attribute=? and confidence='catalogue_lead'",(k,)):
   a=json.loads(p); s=a.get('id') if isinstance(a,dict) else a.lower().replace(' ','-')
   if s==value:vals[eid].add(lot)
 return {k:len(v) for k,v in sorted(vals.items()) if k in entities}
def archive_admission(db,families):
 allowed={'manufacturer','category','material','model_collection','finish','shape'}
 position=collections.defaultdict(lambda: collections.defaultdict(set))
 for lot,kind,val in db.execute("select lot_id,attribute,value_json from observations where confidence='catalogue_lead'"):
  if kind not in allowed:continue
  obj=json.loads(val)
  value=obj if isinstance(obj,str) else obj.get('id')
  if value:
   tag=re.sub(r'[^a-z0-9]+','-',value.lower()).strip('-')
   position[kind][tag].add(lot)
 out={}
 for f in families:
  rule=f.get('archiveRule')
  if rule is None:continue
  where=rule.get('where',{})
  group=rule.get('groupBy')
  if not where or where.keys()-allowed or group and group not in allowed:raise ValueError('unsupported archive admission condition')
  matched=None
  for k,options in where.items():
   if not isinstance(options,list) or not options:raise ValueError('invalid archive admission labels')
   seen=set.union(*(position[k][x] for x in options))
   matched=seen if matched is None else matched&seen
  if group:
   out[f['id']]={k:len(v&matched) for k,v in sorted(position[group].items()) if v&matched}
  else:out[f['id']]={'-'.join(sorted(f['requiredEntityIds'])):len(matched)}
 return out
def image_metadata(path,repo):
 if MEDIA.fullmatch(path):
  candidates=(repo/path[1:]); raw=candidates.read_bytes() if candidates.is_file() else get(ORIGIN+path)
 elif ARCHIVE_MEDIA.fullmatch(path):raw=get(path)
 else:raise ValueError('outside approved photo surface')
 with Image.open(io.BytesIO(raw)) as im:
  if im.format!='JPEG' or im.width<=0 or im.height<=0 or im.width*im.height>16_000_000:raise ValueError('image format/dimensions')
  im.verify()
  return {'path':path,'width':im.width,'height':im.height,'sha256':hashlib.sha256(raw).hexdigest(),'verified':True}
def safe_photo(photo,repo):
 if not photo:return None
 base=image_metadata(photo['path'],repo)
 variant=photo.get('variant')
 if variant:
  x=image_metadata(variant,repo)
  if not (x['width']<base['width'] and abs(x['height']-base['height']*x['width']/base['width'])<=1):
   raise ValueError('bad variant geometry')
  base['variants']=[x]
 else:base['variants']=[]
 return base
def build(repo,db_path,sitemaps,evidence,families):
 registry=read(evidence)
 entities={e['id'] for e in registry['entities']}
 if len(entities)!=len(registry['entities']):raise ValueError('duplicate entity')
 occupied=sitemap(sitemaps)
 for f in families:
  if 'ownerPath' in f and f['ownerPath'] not in occupied:raise ValueError('owner missing from public sitemap')
 rows=[];pol={'routes':{},'assets':{}}
 unresolved_media=[]
 def vet(o):
  p=o['sourcePath']
  if not SAFE.fullmatch(p) or p not in occupied:raise ValueError(f'not a verified public source route: {p}')
  try:img=safe_photo(o.get('photo'),repo)
  except (OSError,ValueError) as err:img=None
  return o,p,img
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
  for o,p,img in pool.map(vet,registry['objects']):
   arch='/archive/' in p
   row={k:o[k] for k in ('id','label','entityIds')}
   if set(row['entityIds'])-entities:raise ValueError('unknown entity')
   row.update(sourcePath=p,state='archive' if arch else 'unverified',photos=[],
    observations=[{'label':k,'value':v,'sourcePath':p} for k,v in o['facts']])
   pol['routes'][p]={'kind':'archive' if arch else 'product','ownerId':o['id'],'verified':True,'verifiedStock':False}
   if img:
    q=dict(o['photo']);q.pop('variant',None);row['photos'].append(q)
    pol['assets'][img['path']]={**img,'rights':'cleared','scope':'existing-first-party-photo-private-preview-only','ownerId':o['id'],'purposes':[q['purpose']]}
   elif o.get('photo'):unresolved_media.append(o['id'])
   rows.append(row)
 with sqlite3.connect(db_path.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
  support=covers(db,entities); admission=archive_admission(db,families); total=db.execute('select count(*) from lots').fetchone()[0]
 return {'payload':{'version':'CC-ARCHIVE-PREVIEW/1','entities':registry['entities'],'objects':rows,'families':families,'archiveSupport':admission},
         'occupied':sorted(occupied),'policy':pol,
         'input_summary':{'private_lot_count':total,'aggregate_claim_support':support,'reviewed_first_party_objects':len(rows),'unresolved_photo_objects':unresolved_media,
          'archive_photos_from_marketplace':0,'stock_feed':'not-reservation-verified','mode':'private-review-only'}}
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for arg in ('site','db','output'):p.add_argument(arg,type=Path)
 p.add_argument('--sitemap',type=Path,action='append',required=True)
 p.add_argument('--evidence',type=Path,default=HERE/'reviewed-evidence.json')
 p.add_argument('--families',type=Path,default=HERE/'families.json')
 a=p.parse_args()
 data=build(a.site,a.db,a.sitemap,a.evidence,read(a.families))
 a.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
 print(data['input_summary'])
