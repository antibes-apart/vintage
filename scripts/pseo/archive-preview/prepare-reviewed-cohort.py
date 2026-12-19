"""Generate a closed, owner-reviewed archive-only release capsule locally."""
import argparse, datetime, hashlib, json, sqlite3, subprocess, runpy
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

LANG=('en','fr')
def sha(data): return hashlib.sha256(data).hexdigest()
def require(value,error):
    if not value: raise ValueError(error)
def closed(obj,keys):
    require(isinstance(obj,dict) and set(obj)==set(keys.split()),'Unexpected private input fields')
def make(repo, db_path, package_path, review_path, reconcile_path, out):
    tools=runpy.run_path(str(repo/'docs/seo/batch-11/promote.py'))
    read=lambda p:json.loads(p.read_bytes())
    require(not out.exists() and not out.resolve().is_relative_to(repo.resolve()),'Use a fresh destination outside the repository')
    review=read(review_path)
    closed(review,'schema baseline catalogue_sha256 package_sha256 reconciliation_sha256 release_date receipts records')
    base=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
    require(review['schema']=='cc.reviewed-cohort/1' and base==review['baseline'],'Wrong pinned repository base')
    for p,k in ((db_path,'catalogue_sha256'),(package_path,'package_sha256'),(reconcile_path,'reconciliation_sha256')):
        require(sha(p.read_bytes())==review[k],'Wrong pinned private input')
    rec=read(reconcile_path)
    require(rec['sha']==review['catalogue_sha256'],'Reconciliation for another source snapshot')
    receipts=review['receipts']; rows=review['records']; day=review['release_date']
    require(datetime.date.fromisoformat(day).isoformat()==day,'Invalid release date')
    require(isinstance(receipts,dict) and all(v=='owner-approved-first-party' for v in receipts.values()),'Invalid rights receipt')
    require(isinstance(rows,list) and 1<=len(rows)<=20,'Invalid reviewed cohort size')
    pins=read(repo/'archive/public-photo-release.json')
    old={a['sha256'] for obj in pins['objects'].values() for a in obj['assets']}
    positions=set(); slugs=set(); picked=set(); ready=[]
    with sqlite3.connect(db_path.resolve().as_uri()+'?mode=ro',uri=True) as db, ZipFile(package_path) as package:
        members=Counter(package.namelist())
        for row in rows:
            closed(row,'position slug category brand receipt disposition title meta observations photos')
            pos,slug=row['position'],row['slug']
            require(isinstance(pos,int) and pos>0 and pos not in positions,'Invalid or reused source position')
            require(str(pos) not in rec['exact_match'],'Source already maps to an existing public owner')
            verified_seqs=rec.get('verified_present',{}).get(str(pos),[])
            require(isinstance(verified_seqs,list) and verified_seqs,'Source position is outside exact reconciliation')
            positions.add(pos)
            require(isinstance(slug,str) and len(slug)<=96 and tools['SAFE'].fullmatch(slug) and slug not in slugs and slug not in pins['objects'] and not (repo/'archive'/slug).exists(),'Invalid or occupied public slug')
            slugs.add(slug)
            require(row['disposition']=='distinct-visual-peers-reviewed' and row['receipt'] in receipts,'Visual or rights gate not cleared')
            require(row['brand'] in tools['BRANDS'] and row['category'] in tools['CATEGORIES'],'Invalid archive category or brand')
            title,meta=(tools['bi'](row[k]) for k in ('title','meta'))
            ids=db.execute('SELECT object_id FROM import_progress WHERE position=? AND object_id IS NOT NULL',(pos,)).fetchall()
            require(len(ids)==1,'Expected one authoritative source row')
            refs={seq:(p,h) for seq,p,h in db.execute('SELECT seq,path,sha256 FROM photos WHERE object_id=?',ids[0])}
            pictures=[]; seqs=set(); roles=set()
            require(1<=len(row['photos'])<=5,'Invalid count of approved useful views')
            for i,photo in enumerate(row['photos']):
                closed(photo,'seq sha256 role alt')
                seq,role=photo['seq'],photo['role']
                require(type(seq) is int and seq in verified_seqs,'Source view is outside exact reconciliation')
                require(seq not in seqs and role not in roles and role in tools['ROLES'] and (i or role=='overview'),'Unexpected or duplicate view')
                seqs.add(seq); roles.add(role)
                member,key=refs.get(seq,(None,None))
                require(member and member.startswith('photos/') and '..' not in Path(member).parts and members[member]==1 and key and key==photo['sha256'] and key not in picked and key not in old,'Missing, shared, ambiguous or stale photo')
                content=package.read(member)
                require(sha(content)==key,'Photo bytes do not match exact provenance')
                picked.add(key);pictures.append((content,tools['bi'](photo['alt'])))
            obs=[]
            for note in row['observations']:
                closed(note,'seqs text')
                require(note['seqs'] and set(note['seqs'])<=seqs,'No selected photo binding')
                obs.append(tools['bi'](note['text']))
            require(len(obs)>=2 and all(len({note[l] for note in obs})==len(obs) for l in LANG),'Need distinct supported observations')
            ready.append((row,title,meta,pictures,obs))
    out.mkdir(mode=0o700,parents=True)
    for row,title,meta,pictures,obs in ready:
        slug=row['slug']
        photos=[{**tools['render_image'](raw,out,slug,i),'alt':alt} for i,(raw,alt) in enumerate(pictures,1)]
        record={'schema_version':'1','slug':slug,'brand':row['brand'],'category':row['category'],'date_published':day,'date_modified':day,'dimensions':[],'markings':[],'archive_findings':obs,'photos':photos}
        for l in LANG:
            record[l]={'title':title[l],'meta_description':meta[l],
             'intro':['Cook & Collect archive reference. Not available for purchase.' if l=='en' else 'Exemplaire des archives Cook & Collect, non disponible à la vente.'],
             'condition':'The photographs document the appearance at the time they were taken; no current condition or suitability claim is made.' if l=='en' else 'Les photographies documentent l’aspect au moment de la prise de vue ; elles ne certifient ni l’état actuel ni l’aptitude à l’usage.'}
        dest=out/'archive'/slug/'info.json'; tools['dump'](dest,record)
        visible=sorted({key for p in photos for key in (p['key'],p['small']['key'])})
        pins['objects'][slug]={'record_sha256':sha(dest.read_bytes()),'assets':[{'path':'/'+key,'sha256':sha((out/key).read_bytes())} for key in visible]}
    tools['dump'](out/'archive/public-photo-release.json',pins)
    return {'records':len(ready),'photos':len(picked),'derivatives':2*len(picked)}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for key in ('repo','db','package','review','reconcile','out'):
        p.add_argument('--'+key,type=Path,required=True)
    a=p.parse_args()
    print(json.dumps(make(a.repo,a.db,a.package,a.review,a.reconcile,a.out)))
