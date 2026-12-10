"""Regenerate the archive admission envelope from an approved private snapshot.

No media re-fetch, no site build, no external database. The source pair must
come from the same authorized ingest snapshot.
"""
import argparse,json,sqlite3,subprocess,sys
from pathlib import Path
EMPTY={'production_writes':0, 'publication':'private-only'}

def refresh(conn, prior, plan, admission):
 if plan.get('schema')!='cc.private.archive-ingest-plan/1' or plan.get('scope')!='private-only' or plan.get('production_writes')!=0:
  raise ValueError('invalid private plan')
 private_count=conn.execute('select count(*) from lots').fetchone()[0]
 if private_count != plan.get('after_lots'):
  raise ValueError('plan and paired full snapshot do not reconcile')
 if not plan['affected_keys']:
  return None,{**EMPTY,'action':'none','families_changed':[]}
 support=admission(conn,prior['payload']['families'])
 old=prior['payload']['archiveSupport']
 changes=sorted(k for k in set(support)|set(old) if support.get(k)!=old.get(k))
 # A gallery/evidence/normalization change with the same aggregate support
 # must still enter the private render queue. It grants no photo rights.
 after={**prior,'payload':{**prior['payload'],'archiveSupport':support},
  'input_summary':{**prior['input_summary'],'private_lot_count':private_count}}
 return after,{**EMPTY,'action':'regenerate-private-preview','families_changed':changes}

def main():
 p=argparse.ArgumentParser()
 for a in ('adapter_dir','database','normalized','previous','plan','next_preview_input','receipt'):
  p.add_argument(a,type=Path)
 p.add_argument('--render',nargs=3,metavar=('ENGINE','ASSETS','PREVIEW_WORKSPACE'),type=Path)
 a=p.parse_args()
 sys.path.insert(0,str(a.adapter_dir.resolve()))
 from prepare_preview import archive_admission
 sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'ingest'))
 from incremental import read_input,revision
 plan=json.loads(a.plan.read_text())
 if plan.get('affected_keys') and revision(read_input(a.database,a.normalized))!=plan['next_revision']:
  raise ValueError('full snapshot does not match planned revision')
 with sqlite3.connect(a.database.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
  out,receipt=refresh(db,json.loads(a.previous.read_text()),plan,archive_admission)
 if a.receipt.exists() or out is not None and a.next_preview_input.exists():
  raise FileExistsError('Refusing to overwrite previous preview assets')
 if out is not None:
  with a.next_preview_input.open('x') as f:json.dump(out,f,ensure_ascii=False)
  if a.render:
   eng,media,workspace=(p.resolve() for p in a.render)
   subprocess.run(['node',str(a.adapter_dir.resolve()/'run-private-preview.cjs'),
     str(eng),str(a.next_preview_input.resolve()),str(media)],cwd=workspace,check=True)
   receipt['private_render_executed']=True
 with a.receipt.open('x') as f:json.dump(receipt,f,ensure_ascii=False)
 print(receipt)
if __name__=='__main__':main()
