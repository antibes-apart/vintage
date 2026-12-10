"""Build private SQLite snapshot. Unknown is explicit; marketplace and OCR leads are never verified."""
import argparse,collections,hashlib,json,os,re,sqlite3
from pathlib import Path
from extract_attributes import ATTRS
ATTRS=(*ATTRS,'manufacturer','category','object_composition')
SCHEMA="""
pragma foreign_keys=on;
create table lots(lot_id text primary key, source_ref_json text not null, has_description integer not null check(has_description in (0,1)), visibility text not null check(visibility='private-only'));
create table components(component_id text primary key, lot_id text not null references lots, kind text not null, category_id text);
create table images(image_id text primary key, hash_path text not null, reuse_status text not null check(reuse_status='not-cleared'));
create table views(lot_id text references lots, image_id text references images, sequence integer, source_role text, primary key(lot_id,sequence));
create table attributes(lot_id text references lots, attribute text, coverage text check(coverage in ('unknown','lead_present','ambiguous')), primary key(lot_id,attribute));
create table observations(id integer primary key, lot_id text not null, attribute text not null, value_json text not null,
 confidence text not null check(confidence in ('catalogue_lead','unresolved_label','visual_lead','heuristic_candidate','image_view_reviewed','ambiguous')),
 provenance_json text not null, foreign key(lot_id,attribute) references attributes);
create index observations_attribute on observations(attribute,confidence);
create table vision_records(lot_id text not null references lots, image_id text not null references images, data_json text not null,
 primary key(lot_id,image_id));
create table snapshot_metadata(key text primary key,value_json text not null);
"""
def dump(o):return json.dumps(o,sort_keys=True,ensure_ascii=False,separators=(',',':'),allow_nan=False)
def lines(p):
 with p.open(encoding='utf-8') as f:
  for line in f:
   if line.strip():yield json.loads(line)
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def load_text(path):
 out={}
 for r in lines(path):
  if r['lot_id'] in out:raise ValueError('duplicate text lot')
  out[r['lot_id']]=r['claims']
 return out
VIEWS={'overview','interior','underside','lid','marking_detail','measurements','condition_detail','side_profile','handle_detail'}
VIEW_MAP={'top_or_interior':'interior','underside_or_base':'underside','lid_or_knob':'lid','handle_or_attachment':'handle_detail','maker_mark_detail':'marking_detail','measurement_overlay_or_scale':'measurements'}
def visual_rows(path):
 # Private schema with allowlisted signals; never copy raw OCR text.
 if path is None:return
 for v in lines(path):
  if v.get('schema')!='CC-VISUAL/1' or v.get('publication')!='private-only':
   raise ValueError('unexpected visual input contract')
  for asset in v['assets']:
   allowed_quality={k:a for k,a in asset.get('quality',{}).items() if isinstance(a,(int,float,bool))}
   safe={'reviewed_roles':[],'cue_candidates':[],'machine_roles':[],'method':'cc-local-visual/1','status':asset['status'],'quality':allowed_quality,'view_status':'unknown'}
   palette=asset.get('quality',{}).get('central_pixel_palette',[])
   if palette:
    allowed={'dark','neutral','red','orange','yellow','green','cyan','blue','violet','magenta'}
    safe['pixel_palette']=[{'bin':p['bin'],'fraction':p['fraction']} for p in palette if p['bin'] in allowed and isinstance(p['fraction'],(int,float)) and 0<=p['fraction']<=1]
   for cue in asset.get('cue_candidates',[]):
    kind=cue['kind']
    if kind not in {'wordmark_text','origin_phrase','near_wordmark_number','length_unit_text'}:continue
    pattern=r'[0-9]{1,3}(?:\.[0-9]+)?:(?:mm|cm|in)' if kind=='length_unit_text' else r'[a-z0-9_-]{1,48}'
    if not isinstance(cue.get('id'),str) or not re.fullmatch(pattern,cue['id']):continue
    if not isinstance(cue.get('confidence'),(int,float)) or not 0<=cue['confidence']<=100:continue
    safe['cue_candidates'].append({k:cue[k] for k in ('kind','id','confidence')})
   view=asset.get('view',{})
   raw=view.get('candidates',asset.get('view_candidates',[]))
   for row in raw:
    if isinstance(row,str):role=row;grade='candidate'
    else:role=row.get('role',row.get('id',row.get('view')));grade=row.get('confidence','candidate')
    role=VIEW_MAP.get(role,role)
    if role in VIEWS:safe['machine_roles'].append({'role':role,'confidence':'candidate'})
   if safe['machine_roles']:safe['view_status']='candidate'
   yield v['lot_id'],asset['image_id'],safe
def build(normal,text,vision,out,reviewed=None):
 claims=load_text(text); media=collections.defaultdict(dict)
 for lid,img,row in visual_rows(vision):
  if img in media[lid]:raise ValueError('duplicate visual record')
  media[lid][img]=row
 if reviewed:
  for row in lines(reviewed):
   lid,img=row['lot_id'],row['image_id']
   if row.get('source')!='direct-private-photo-review' or not row['roles'] or set(row['roles'])-VIEWS:raise ValueError('invalid review')
   hit=media[lid].setdefault(img,{'reviewed_roles':[],'cue_candidates':[],'method':'direct-private-photo-review','status':'reviewed-only','view_status':'unknown','machine_roles':[]})
   hit['reviewed_roles']=sorted(set(hit['reviewed_roles'])|set(row['roles']))
   hit['view_status']='reviewed'
 if out.suffix!='.sqlite3':raise ValueError('explicit SQLite output required')
 out.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
 temp=out.with_suffix('.next.sqlite3')
 if temp.exists():temp.unlink()
 coverage=collections.Counter(); processed=set()
 try:
  with sqlite3.connect(temp) as db:
   db.executescript(SCHEMA)
   for o in lines(normal):
    lid=o['lot_id']
    if lid not in claims or lid in processed or o['publication']!='private-only':raise ValueError('normalized input mismatch')
    processed.add(lid)
    src={'provider':'catawiki-object','record_id':lid}
    db.execute('insert into lots values (?,?,?,?)',(lid,dump(src),int(o['has_description']),'private-only'))
    db.executemany('insert into components values (?,?,?,?)',[(c['id'],lid,c['kind'],c['category_id']) for c in o['units']['physical_objects']])
    gallery=set()
    for im in o['gallery']:
     key=im['image_id'];gallery.add(key)
     if im['path']!=f'photos/{key}.webp':raise ValueError('unexpected image path')
     db.execute("insert or ignore into images values (?,?,?)",(key,im['path'],'not-cleared'))
     db.execute('insert into views values (?,?,?,?)',(lid,key,im['seq'],im['role']))
    values=collections.defaultdict(list)
    for x in claims[lid]:
     if x['provenance']['record_id']!=lid:raise ValueError('cross-lot text claim')
     values[x['attribute']].append((x['value'],x['confidence'],x['provenance']))
    for k,x in [('manufacturer',o['brand']),('category',o['category']),('object_composition',o['units'])]:
     status=x.get('status',x.get('kind'))
     if status=='unknown':continue
     value={a:b for a,b in x.items() if a!='physical_objects'}
     values[k].append((value,'ambiguous' if status in ('ambiguous','quantity_conflict') else 'catalogue_lead',dict(src,field=k,method='cc.archive.normalization/1')))
    for im,res in sorted(media.get(lid,{}).items()):
     if im not in gallery:raise ValueError('cross-lot visual observation')
     db.execute('insert into vision_records values (?,?,?)',(lid,im,dump(res)))
     for role in res['reviewed_roles']:
      values['photographic_view'].append(({'image_id':im,'role':role},'image_view_reviewed',{'provider':'archive-image','record_id':lid,'image_id':im,'method':'direct-private-photo-review'}))
     for cue in res['cue_candidates']:
      if cue['kind'] not in ('wordmark_text','origin_phrase','near_wordmark_number','length_unit_text'):continue
      values['identification_clue'].append(({'image_id':im,'cue':cue,'literal_verified':False},'visual_lead',{'provider':'archive-image','record_id':lid,'image_id':im,'method':res['method']}))
     for role in res['machine_roles']:
      if role['role'] not in res['reviewed_roles']:
       values['photographic_view'].append(({'image_id':im,'role':role['role'],'score_band':role['confidence']},'heuristic_candidate',{'provider':'archive-image','record_id':lid,'image_id':im,'method':res['method']}))
    if values.keys()-set(ATTRS):raise ValueError('unknown attribute key')
    for k in ATTRS:
     found=values[k]; c='unknown' if not found else 'ambiguous' if all(i[1]=='ambiguous' for i in found) else 'lead_present'
     coverage[(k,c)]+=1
     db.execute('insert into attributes values (?,?,?)',(lid,k,c))
     db.executemany('insert into observations(lot_id,attribute,value_json,confidence,provenance_json) values (?,?,?,?,?)',[(lid,k,dump(v),conf,dump(pv)) for v,conf,pv in found])
   if processed!=claims.keys() or media.keys()-processed:raise ValueError('data sets disagree')
   meta={'schema':'cc.private.enriched/1','sources':{'normalized_sha256':digest(normal),'text_sha256':digest(text),'visual_sha256':digest(vision) if vision else None,'reviewed_views_sha256':digest(reviewed) if reviewed else None},'policy':'Archive leads only; no external uploads, rights or publication inferred.'}
   db.executemany('insert into snapshot_metadata values (?,?)',[(k,dump(v)) for k,v in meta.items()])
   if db.execute('pragma foreign_key_check').fetchone() or db.execute('pragma integrity_check').fetchone()[0]!='ok':raise ValueError('SQLite integrity failure')
   report={key:db.execute(f'select count(*) from {key}').fetchone()[0] for key in ('lots','components','images','views','attributes','observations','vision_records')}
   report['lots_with_visual_records']=db.execute('select count(distinct lot_id) from vision_records').fetchone()[0]
   report['attribute_coverage']={a:{c:coverage[a,c] for c in ('unknown','lead_present','ambiguous')} for a in ATTRS}
  db.close()
  os.replace(temp,out)
 except BaseException:
  temp.unlink(missing_ok=True)
  raise
 out.with_suffix('.coverage.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 return report
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('normal',type=Path);p.add_argument('text',type=Path);p.add_argument('output',type=Path);p.add_argument('--visual',type=Path);p.add_argument('--reviewed',type=Path);a=p.parse_args()
 print(json.dumps(build(a.normal,a.text,a.visual,a.output,a.reviewed),indent=2))
