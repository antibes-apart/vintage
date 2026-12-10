"""Reconcile the canonical private snapshot with its exact nine delivery ZIPs."""
from pathlib import Path
import argparse, collections, hashlib, json, re, sqlite3, zipfile

BASE='Cook-Collect-Arhiva-380-loturi.zip'
PATCH='Cook-Collect-1218-actualizare-galerii-66.zip'
DELTAS=((381,580),(581,700),(701,800),(801,900),(901,1050),(1051,1200),(1201,1218))
IMAGE=re.compile(r'photos/[0-9a-f]{64}\.webp\Z')
def sha(data): return hashlib.sha256(data).hexdigest()
def sha_file(p):
 with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def html_records(data):
 m=re.search(r'<script[^>]*id="data"[^>]*>(.*?)</script>',data.decode('utf-8'),re.S)
 if not m: raise ValueError('Missing HTML catalogue records')
 return json.loads(m.group(1))
def gallery(db):
 p=collections.defaultdict(list)
 for lid,path in db.execute('select object_id,path from photos order by object_id,seq'):
  if not IMAGE.fullmatch(path or ''):raise ValueError('invalid gallery path')
  p[lid].append(path)
 return p
def run(packages,patch,private,full_verify=True):
 private.mkdir(mode=0o700,parents=True,exist_ok=True)
 files=[packages/BASE,*[packages/f'Cook-Collect-Mise-a-jour-{i}-{j}.zip' for i,j in DELTAS],patch]
 for f in files:
  if not f.is_file(): raise FileNotFoundError(f.name)
 with zipfile.ZipFile(patch) as z:
  for name in ('Catalog.html','catalogue.sqlite3'):
   if (private/name).exists() and (private/name).read_bytes()!=z.read(name):raise ValueError('Canonical snapshot mismatch')
   if not (private/name).exists():(private/name).write_bytes(z.read(name))
 with sqlite3.connect((private/'catalogue.sqlite3').resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
  if db.execute('pragma quick_check').fetchone()[0]!='ok': raise ValueError('SQLite integrity check failed')
  if db.execute('pragma foreign_key_check').fetchone(): raise ValueError('Broken archive foreign key')
  rows=list(db.execute("select id,source_url,title,brand,category,description from objects where source='catawiki'"))
  photos=gallery(db)
 html=html_records((private/'Catalog.html').read_bytes())
 if len(html)!=len(rows): raise ValueError('HTML catalogue size mismatch')
 # The rendered catalogue carries the provider, not the lot URL. Reconcile
 # a multiset of record fields plus the ordered photo paths instead.
 html_keys=collections.Counter((x['title'],x['brand'] or '',x['category'] or '',x['desc'] or '',tuple(x['photos'])) for x in html)
 db_keys=collections.Counter((title,brand or '',cat or '',desc or '',tuple(photos[lid])) for lid,_,title,brand,cat,desc in rows)
 if html_keys!=db_keys:
  raise ValueError(f'HTML catalogue differs from SQLite content ({sum((html_keys-db_keys).values())} rendered records)')
 referenced={x for ps in photos.values() for x in ps}
 index={};duplicates=0;zips=[]
 for f in files:
  use=0
  with zipfile.ZipFile(f) as z:
   for item in z.infolist():
    if not IMAGE.fullmatch(item.filename):continue
    use+=1
    if item.filename in index: duplicates+=1
    if full_verify:
     data=z.read(item)
     if not (data.startswith(b'RIFF') and data[8:12]==b'WEBP' and sha(data)==Path(item.filename).stem):
      raise ValueError('Image bytes do not match referenced hash')
    index[item.filename]={'zip':f.name,'member':item.filename,'size':item.file_size}
  zips.append({'name':f.name,'size_bytes':f.stat().st_size,'sha256':sha_file(f),'photo_members':use})
 missing=referenced-index.keys()
 if missing: raise ValueError(f'{len(missing)} referenced images absent from supplied packages')
 manifest={'schema':'cc.private.archive-manifest/1','sources':{name:{'from':patch.name,'sha256':sha_file(private/name)} for name in ('Catalog.html','catalogue.sqlite3')},'archive_packages':zips,'total_packages':len(zips),'lots':len(rows),'descriptions':sum(bool(x[-1] and x[-1].strip()) for x in rows),'gallery_associations':sum(map(len,photos.values())),'distinct_referenced_image_hashes':len(referenced),'verified_referenced_image_hashes':len(referenced) if full_verify else 0,'gallery_min':min(map(len,photos.values())),'unreferenced_members_unique':len(index.keys()-referenced),'duplicate_photo_members':duplicates,'publication':'private-only'}
 (private/'dataset-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 (private/'photo-index.json').write_text(json.dumps({x:index[x] for x in sorted(referenced)},separators=(',',':'))+'\n')
 return manifest
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('packages',type=Path);p.add_argument('patch',type=Path);p.add_argument('private',type=Path);a=p.parse_args()
 print(json.dumps(run(a.packages,a.patch,a.private),indent=2))
