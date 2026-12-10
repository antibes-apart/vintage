#!/usr/bin/env python3
"""Offline private gallery sampling, without image uploads or source-text release."""
import argparse,csv,hashlib,io,json,math,os,re,subprocess,threading,zipfile
from collections import Counter,defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image,ImageStat,ImageOps,ImageFilter
VERSION='CC-VISUAL/1'
BRANDS={
 'LE CREUSET':'le-creuset','COUSANCES':'cousances','STAUB':'staub','FONTIGNAC':'fontignac','NOMAR':'nomar',
 'MAUVIEL':'mauviel','DEHILLERIN':'e-dehillerin','CUIVRALEC':'cuivralec','LE CELLIER':'le-cellier',
 'CHRISTOFLE':'christofle','ALESSI':'alessi','VILLEROY BOCH':'villeroy-boch',
 'VEUVE CLICQUOT':'veuve-clicquot','MOET CHANDON':'moet-chandon','TAITTINGER':'taittinger',
 'LAURENT PERRIER':'laurent-perrier','RUINART':'ruinart','POMMERY':'pommery',
 'PERRIER JOUET':'perrier-jouet','G H MUMM':'mumm','NICOLAS FEUILLATTE':'nicolas-feuillatte'
}
REQUESTED_VIEWS={
 'overview':'no offline whole-object scope classifier',
 'top_or_interior':'anatomical view or orientation needs independent review',
 'side_profile':'anatomical view or orientation needs independent review',
 'underside_or_base':'component and viewpoint need independent review',
 'lid_or_knob':'component and viewpoint need independent review',
 'handle_or_attachment':'component and viewpoint need independent review',
 'maker_mark_detail':'exact allowed OCR wordmark indicates text only, not a physical stamp',
 'measurement_overlay_or_scale':'high-confidence compact number+unit OCR paired on one line; no measured axis or overlay claim',
 'condition_detail':'defect and material not inferred by these pixel signals'
}
MEASURE=re.compile(r'(?i)^(\d{1,3}(?:[.,]\d{1,2})?)\s*(mm|cm|inches|inch|in)$')

SHA=re.compile(r'^[a-f0-9]{64}$')
local=threading.local()
def normative(s):
 import unicodedata
 s=unicodedata.normalize("NFKD",s.upper()).encode("ascii","ignore").decode()
 return re.sub(r"[^A-Z0-9]+"," ",s).strip()
def captures(tsv):
 found={}
 lines=defaultdict(list)
 for row in csv.DictReader(io.StringIO(tsv),delimiter='\t',quoting=csv.QUOTE_NONE):
  try:
   if row.get('level')!='5':continue
   q=float(row['conf']); word=normative(row['text'])
   if word and math.isfinite(q):lines[tuple(row[k] for k in ('page_num','block_num','par_num','line_num'))].append((word,q,row['text'].strip()[:40]))
  except (ValueError,TypeError,KeyError):continue
 for line in lines.values():
  # Match contiguous exact normalized words; never bridge over unknown OCR tokens or retain non-allowlisted text.
  for i in range(len(line)):
   for n in range(1,min(4,len(line)-i)+1):
    part=line[i:i+n]; phrase=' '.join(x[0] for x in part).replace(' AND ',' ').replace(' ET ',' ')
    q=min(x[1] for x in part)
    if q<65:continue
    targets=[]
    if phrase in BRANDS:targets.append(('wordmark_text',BRANDS[phrase]))
    if phrase in ('MADE IN FRANCE','FABRIQUE EN FRANCE'):targets.append(('origin_phrase','france'))
    for k in targets:found[k]=max(found.get(k,0),q)
  # A high OCR score and adjacent unit makes a review cue, not a measurement.
  for i,(_,q,raw) in enumerate(line):
   candidates=[(raw,q)]
   if i+1<len(line):candidates.append((raw+' '+line[i+1][2],min(q,line[i+1][1])))
   for compact,score in candidates:
    m=MEASURE.fullmatch(compact)
    if m and score>=82:
     val=float(m.group(1).replace(',','.'));unit=m.group(2).lower()
     unit='in' if unit in ('in','inch','inches') else unit
     val_cm=val*({'in':2.54,'cm':1,'mm':0.1}[unit])
     if 1<=val_cm<=100:
      k=('length_unit_text',f'{val:g}:{unit}');found[k]=max(found.get(k,0),score)
  # A number on the same line as an exact recognizable wordmark is only an OCR lead, never a mark/lid-size claim.
  if any(k[0]=='wordmark_text' and any(v==k[1] and re.search(r'(?<!\w)'+re.escape(src)+r'(?!\w)',' '.join(x[0] for x in line)) for src,v in BRANDS.items()) for k in found):
   for word,q,_ in line:
    if re.fullmatch(r'[1-9][0-9]{0,2}',word) and q>=78:
     k=('near_wordmark_number',word);found[k]=max(found.get(k,0),q)
 return [{'kind':k,'id':v,'confidence':round(q,1),'source':'tesseract-eng','assertion_status':'unverified-image-text'} for (k,v),q in sorted(found.items())]
def raw_image(asset,index,paths):
 sha=asset['image_id']; member=asset['path']
 if not SHA.fullmatch(sha) or member!='photos/'+sha+'.webp':raise ValueError('image identity')
 rec=index[member]
 if rec['member']!=member or not (0<rec['size']<=12_000_000):raise ValueError('checked photo reference')
 p=paths[rec['zip']]
 if not hasattr(local,'zips'):local.zips={}
 z=local.zips.get(p)
 if z is None:z=local.zips[p]=zipfile.ZipFile(p)
 info=z.getinfo(member)
 if info.file_size!=rec['size']:raise ValueError('checked photo size')
 raw=z.read(info)
 if hashlib.sha256(raw).hexdigest()!=sha:raise ValueError('checked photo digest')
 return raw
def visual_features(img):
 small=img.copy();small.thumbnail((176,176));w,h=small.size
 l=small.convert('L')
 stat=ImageStat.Stat(l);lap=l.filter(ImageFilter.FIND_EDGES).crop((1,1,w-1,h-1)) if w>3 and h>3 else l
 edge=ImageStat.Stat(lap).stddev[0]
 center=small.crop((w//4,h//4,max(w//4+1,3*w//4),max(h//4+1,3*h//4))).convert('HSV')
 bins=Counter()
 for hue,s,v in (center.get_flattened_data() if hasattr(center,'get_flattened_data') else center.getdata()):
  if v<45:bin='dark'
  elif s<52:bin='neutral'
  else:bin=['red','orange','yellow','green','cyan','blue','violet','magenta'][int((hue+15)%256/32)]
  bins[bin]+=1
 n=center.width*center.height
 return {'width':img.width,'height':img.height,'gray_mean':round(stat.mean[0],1),'gray_stddev':round(stat.stddev[0],1),
  'edge_stddev':round(edge,1),'review_blur_proxy':edge<10,'review_low_contrast_proxy':stat.stddev[0]<22,
  'central_pixel_palette':[{'bin':k,'fraction':round(v/n,3)} for k,v in sorted(bins.items(),key=lambda z:(-z[1],z[0]))[:3]],
  'palette_scope':'image-pixels-not-object-color'}
def analyze(asset,index,paths,role,tesseract):
 row={k:asset[k] for k in ('image_id','seq')}
 row.update(role=role,status='analyzed',view={'status':'unknown','reason':'anatomical-view-not-verified'},cue_candidates=[],view_candidates=[])
 try:
  raw=raw_image(asset,index,paths)
  with Image.open(io.BytesIO(raw)) as im:
   if im.width*im.height>16_000_000 or min(im.width,im.height)<3:raise ValueError('visual input dimensions')
   img=ImageOps.exif_transpose(im).convert('RGB')
  row['quality']=visual_features(img)
 except (ValueError,KeyError,OSError,zipfile.BadZipFile):
  row.update(status='unreadable',ocr_status='not-run')
  return row
 g=ImageOps.autocontrast(img.convert('L'),cutoff=1)
 g.thumbnail((720,720))
 b=io.BytesIO();g.save(b,format='PNG',compress_level=1)
 try:
  o=subprocess.run([tesseract,'stdin','stdout','-l','eng','--psm','11','tsv'],input=b.getvalue(),
       capture_output=True,check=True,timeout=8,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
  row['cue_candidates']=captures(o.stdout.decode('utf-8','replace'));row['ocr_status']='completed'
  for kind, cue in (('maker_mark_detail','wordmark_text'),('measurement_overlay_or_scale','length_unit_text')):
   hits=[c for c in row['cue_candidates'] if c['kind']==cue and c['confidence']>=82]
   if hits:row['view_candidates'].append({'view':kind,'status':'candidate','basis':REQUESTED_VIEWS[kind],'cue_count':len(hits)})
 except (subprocess.TimeoutExpired,subprocess.CalledProcessError):
  row['ocr_status']='unavailable'
 return row
def lots_from(p):
 lots=[json.loads(line) for line in p.read_text().splitlines() if line.strip()]
 if len({r['lot_id'] for r in lots})!=len(lots) or any(r.get('publication')!='private-only' for r in lots):
  raise ValueError('ambiguous lot identities or scope')
 return lots
def emit(r,assets):
 marks=sorted({c['id'] for a in assets for c in a['cue_candidates'] if c['kind']=='wordmark_text'})
 return {'schema':VERSION,'lot_id':r['lot_id'],'publication':'private-only','assets':assets,
  'summary':{'cue_conflict':len(marks)>1,'visual_wordmarks':marks,
             'anatomical_views_verified':0,'unverified_cue_count':sum(len(a['cue_candidates']) for a in assets)}}
def main():
 p=argparse.ArgumentParser(description=__doc__)
 for name in ('normalized','photo_index','packages','final_patch','out'):p.add_argument(name,type=Path)
 p.add_argument('--workers',type=int,default=8);p.add_argument('--supplement',type=int,default=24)
 args=p.parse_args()
 if not 1<=args.workers<=12 or not 0<=args.supplement<=80:raise ValueError('bounded run controls')
 import shutil
 tesseract=shutil.which('tesseract')
 if tesseract is None:raise FileNotFoundError('tesseract required')
 lots=lots_from(args.normalized);index=json.loads(args.photo_index.read_text())
 paths={p.name:p for p in args.packages.glob('*.zip')};paths[args.final_patch.name]=args.final_patch
 if any(r['zip'] not in paths for r in index.values()):raise ValueError('package set incomplete')
 if not args.out.parent.is_dir() or args.out.exists():raise ValueError('choose fresh private output path')
 base=[sorted(r['gallery'],key=lambda x:x['seq']) for r in lots]
 if any(not a for a in base):raise ValueError('missing representative')
 work=Path(str(args.out)+'.checkpoint');work.touch(mode=0o600,exist_ok=False)
 first=[]
 with ThreadPoolExecutor(max_workers=args.workers) as pool,work.open('w') as chk:
  f=lambda a:analyze(a,index,paths,'primary',tesseract)
  for i,a in enumerate(pool.map(f,[v[0] for v in base])):
   first.append(a)
   chk.write(json.dumps(emit(lots[i],[a]),ensure_ascii=False,separators=(',',':'))+'\n')
   if (i+1)%100==0:chk.flush()
  # Sample across archive, preferring lots whose first image had no allowed cues.
  eligible=[i for i,(group,a) in enumerate(zip(base,first)) if len(group)>2 and not a['cue_candidates']]
  edge=[eligible[(2*j+1)*len(eligible)//(2*min(args.supplement,len(eligible)))] for j in range(min(args.supplement,len(eligible)))]
  f=lambda i: analyze(base[i][2*len(base[i])//3],index,paths,'supplementary',tesseract)
  extras=dict(zip(edge,pool.map(f,edge)))
 final=[emit(r,[first[i],extras[i]] if i in extras else [first[i]]) for i,r in enumerate(lots)]
 output=io.StringIO()
 with args.out.open('x') as out:
  os.chmod(args.out,0o600)
  for row in final:
   line=json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n'
   out.write(line);output.write(line)
 rows=[a for r in final for a in r['assets']]
 summary={'schema':VERSION,'publication':'private-only','lots':len(final),'primary_analyzed':sum(a['role']=='primary' and a['status']=='analyzed' for a in rows),
  'assets_analyzed':sum(a['status']=='analyzed' for a in rows),'supplementary_analyzed':sum(a['role']=='supplementary' and a['status']=='analyzed' for a in rows),
  'asset_statuses':dict(Counter(a['status'] for a in rows)),'ocr_statuses':dict(Counter(a['ocr_status'] for a in rows)),
  'lots_with_allowed_cues':sum(r['summary']['unverified_cue_count']>0 for r in final),
  'lots_with_wordmark_text':sum(bool(r['summary']['visual_wordmarks']) for r in final),
  'lots_with_multiple_wordmarks':sum(r['summary']['cue_conflict'] for r in final),
  'cues_by_kind':dict(Counter(c['kind'] for a in rows for c in a['cue_candidates'])),
  'view_status_default':'unknown','requested_view_allowlist':REQUESTED_VIEWS,
  'candidate_views_by_kind':dict(Counter(v['view'] for a in rows for v in a['view_candidates'])),
  'anatomical_views_verified':0,'public_claims':0,'output_sha256':hashlib.sha256(output.getvalue().encode()).hexdigest()}
 sp=args.out.with_name('visual-coverage.json')
 with sp.open('x') as s:os.chmod(sp,0o600);s.write(json.dumps(summary,indent=2)+'\n')
 print(json.dumps(summary))
if __name__=='__main__': main()
