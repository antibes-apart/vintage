#!/usr/bin/env python3
"""Seal or reuse completed visual results after exact scope and provenance checking."""
import argparse,hashlib,io,json,os,subprocess
from pathlib import Path
from scan_visual import VERSION, lots_from
STAMP='CC-VISUAL-CACHE/1'
# Changed only if image-processing, threshold, branching or feature semantics change.
ANALYSIS_VERSION='offline-pillow-tesseract-english/1'
def sha(p):
 return hashlib.sha256(p.read_bytes()).hexdigest()
def versions():
 import PIL
 v=subprocess.check_output(['tesseract','--version'],text=True,timeout=3).splitlines()[0]
 return {'tesseract':v,'pillow':PIL.__version__}
def scope(normalized,photo_index):
 return {'schema':STAMP,'analysis_version':ANALYSIS_VERSION,'output_schema':VERSION,
  'normalized_sha256':sha(normalized),'photo_index_sha256':sha(photo_index),'runtime':versions()}
def assets_by_lot(lots,index):
 return {r['lot_id']:[a for a in sorted(r['gallery'],key=lambda x:x['seq']) if a['path'] in index] for r in lots}
def check(normalized,photo_index,result,coverage):
 lots=lots_from(normalized);a=assets_by_lot(lots,json.loads(photo_index.read_text()))
 raw=result.read_bytes()
 cov=json.loads(coverage.read_text()); n=len(lots)
 if cov.get('schema')!=VERSION or cov.get('publication')!='private-only' or cov.get('public_claims')!=0 or cov.get('lots')!=n or cov.get('output_sha256')!=hashlib.sha256(raw).hexdigest():raise ValueError('scope or result digest mismatch')
 rows=[json.loads(line) for line in raw.splitlines() if line.strip()]
 if [r.get('lot_id') for r in rows]!=[r['lot_id'] for r in lots]:raise ValueError('lot ordering or coverage mismatch')
 analyzed=primary=supplementary=0
 for r in rows:
  if r.get('schema')!=VERSION or r.get('publication')!='private-only':raise ValueError('incompatible record')
  l=a[r['lot_id']]
  assets=r['assets']
  if not (l and 1<=len(assets)<=2):raise ValueError('incomplete representative')
  for i,s in enumerate(assets):
   pick=l[0 if i==0 else 2*len(l)//3]
   if s.get('image_id')!=pick['image_id'] or s.get('seq')!=pick['seq'] or s.get('role')!=('primary' if i==0 else 'supplementary'):raise ValueError('unverified asset identity')
   if s.get('status')=='analyzed':
    analyzed+=1
    if i==0:primary+=1
    else:supplementary+=1
 for name,value in [('assets_analyzed',analyzed),('primary_analyzed',primary),('supplementary_analyzed',supplementary)]:
  if cov.get(name)!=value:raise ValueError('coverage count mismatch')
 return raw,cov
def write_new(p,data):
 fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
 with os.fdopen(fd,'wb') as f:f.write(data)
def encode(data):
 return (json.dumps(data,sort_keys=True,indent=2)+'\n').encode()
def seal(normalized,photo_index,result,coverage,sidecar):
 raw,cov=check(normalized,photo_index,result,coverage)
 proof={**scope(normalized,photo_index),'result_sha256':hashlib.sha256(raw).hexdigest(),'coverage_sha256':sha(coverage)}
 write_new(sidecar,encode(proof));return proof
def reuse(normalized,photo_index,result,coverage,sidecar,out,report):
 proof=json.loads(sidecar.read_text())
 if any(proof.get(k)!=v for k,v in scope(normalized,photo_index).items()):raise ValueError('stale or different scoped cache')
 raw,cov=check(normalized,photo_index,result,coverage)
 if proof.get('result_sha256')!=hashlib.sha256(raw).hexdigest() or proof.get('coverage_sha256')!=sha(coverage):raise ValueError('cache seal checksum mismatch')
 if out.exists() or report.exists() or out.resolve()==report.resolve():raise FileExistsError('cache output/report already exists')
 result_report={**cov,'cache_reuse':{'rows':cov['lots'],'new_ocr_calls':0,'result_sha256':proof['result_sha256']}}
 write_new(out,raw);write_new(report,encode(result_report));return result_report
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['seal','reuse'])
 for n in ('normalized','photo_index','result','coverage','sidecar'):p.add_argument(n,type=Path)
 p.add_argument('--out',type=Path);p.add_argument('--report',type=Path);a=p.parse_args()
 args=[getattr(a,n) for n in ('normalized','photo_index','result','coverage','sidecar')]
 if a.action=='seal':r=seal(*args)
 else:
  if not(a.out and a.report):p.error('reuse requires --out and --report')
  r=reuse(*args,a.out,a.report)
 print(json.dumps(r))
if __name__=='__main__':main()
