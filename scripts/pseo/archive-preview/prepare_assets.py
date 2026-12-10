"""Generate private preview WebPs only from the reviewed, pinned own-site originals."""
import argparse,hashlib,importlib.util,json
from pathlib import Path
from prepare_preview import ARCHIVE_MEDIA, ORIGIN, get
H=Path(__file__).resolve().parent
S=importlib.util.spec_from_file_location('offline_opt',H/'optimize-archive-asset.py')
helper=importlib.util.module_from_spec(S);S.loader.exec_module(helper)

def emit(input_path,repo,out):
 data=json.loads(input_path.read_text()); report={}
 for src,row in data['policy']['assets'].items():
  if src.startswith('/'):
   r=helper.optimize(repo,out,data['policy'],src,row['ownerId'])
   variants=[{'path':x['path'].lstrip('/'),'width':x['width'],'bytes':x['bytes']} for x in r['variants']]
   if variants:report[ORIGIN+src]=variants
  elif ARCHIVE_MEDIA.fullmatch(src) and row.get('variants'):
   v=min(row['variants'],key=lambda t:t['width']);bits=get(v['path'])
   if hashlib.sha256(bits).hexdigest()!=v['sha256']:raise ValueError('published archive thumb changed during export')
   rel=Path('archive-thumbnails')/Path(v['path']).name
   root=out.resolve();target=root/rel
   target.parent.mkdir(parents=True,exist_ok=True)
   if target.resolve()!=target:raise ValueError('archive media destination symlink')
   if target.exists() and target.read_bytes()!=bits:raise ValueError('duplicate media name')
   target.write_bytes(bits)
   r=[{'path':str(rel),'width':v['width'],'bytes':len(bits)}]
   report[src]=r;report[v['path']]=r
 data['local_variants']=report
 return data
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('input','site','assets','output'):p.add_argument(k,type=Path)
 a=p.parse_args()
 d=emit(a.input,a.site,a.assets)
 a.output.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 print('Private responsive assets:',len(d['local_variants']),'URL references;',len({v['path'] for group in d['local_variants'].values() for v in group}),'files')
