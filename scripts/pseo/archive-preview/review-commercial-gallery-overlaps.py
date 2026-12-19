import argparse, collections, hashlib, io, json, sqlite3
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZipFile
from PIL import Image,ImageOps

class CommercialGallery(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.canonicals=[];self.images=[]
    def handle_starttag(self,tag,items):
        a=dict(items)
        if tag=='link' and a.get('rel')=='canonical':self.canonicals.append(a.get('href'))
        if tag=='img' and (a.get('id')=='mainImage' or (a.get('onclick') or '').startswith('switchImage(')):self.images.append(a.get('src') or '')

def sig(b):
    h=hashlib.sha256(b).hexdigest()
    with Image.open(io.BytesIO(b)) as f:
        img=ImageOps.exif_transpose(f)
        ratio=img.width/img.height
        im=img.convert('L')
        sample=list(im.resize((9,8),Image.Resampling.LANCZOS).getdata())
        dh=sum(int(sample[r*9+c]>sample[r*9+c+1])<<(r*8+c) for r in range(8) for c in range(8))
        l=bytes(im.resize((8,8),Image.Resampling.LANCZOS).getdata())
        rgb=tuple(img.convert('RGB').resize((2,2),Image.Resampling.LANCZOS).getdata())
    return h,ratio,dh,l,rgb

def d(a,b):return sum(abs(x-y) for x,y in zip(a,b))
def same_frame(a,b):
    if a[0]==b[0]:return 'same-bytes'
    if abs(a[1]/b[1]-1)<.035 and (a[2]^b[2]).bit_count()<=4 and d(a[3],b[3])<=640 and sum(d(x,y) for x,y in zip(a[4],b[4]))<=150:return 'similar-frame'
    return None

def catalog(repo):
    gallery=[]
    for page in sorted((repo/'en/collection').glob('*.html')):
        p=CommercialGallery();p.feed(page.read_text()); q='/en/collection/'+page.name
        if p.canonicals!=['https://cookandcollect.eu'+q]:continue
        assets=set()
        for u in p.images:
            for lane in ('items','selection'):
                pref='../../'+lane+'/'+page.stem+'/'
                if u.startswith(pref) and len(Path(u[len(pref):]).parts)==1:
                    owner=repo/lane/page.stem
                    f=owner/u[len(pref):]
                    if f.is_file() and f.resolve().is_relative_to(owner.resolve()):assets.add(f)
        if assets:gallery.append((q,sorted(assets)))
    return gallery

def scan(repo, catalog_path, pack_path, chosen, authorization):
    galleries=catalog(repo); owners=collections.defaultdict(set); refs={}
    for q,files in galleries:
        for f in files:
            fs=sig(f.read_bytes()); refs[f]=fs; owners[f].add(q)
    truth=json.loads(authorization.read_bytes())
    db_hash=hashlib.sha256(catalog_path.read_bytes()).hexdigest()
    if truth['sha']!=db_hash:raise ValueError('snapshot mismatch')
    calls={}; counts=collections.Counter(); files_reviewed=0
    with sqlite3.connect(catalog_path.resolve().as_uri()+'?mode=ro',uri=True) as db, ZipFile(pack_path) as z:
        members=collections.Counter(z.namelist())
        for p in chosen:
            if str(p) not in truth['verified_present'] or str(p) in truth['exact_match']:raise ValueError('Source not qualified for new overlap review')
            rows=db.execute('select p.path,p.sha256 from photos p join import_progress i on i.object_id=p.object_id where i.position=?',(p,)).fetchall()
            routes=collections.defaultdict(collections.Counter)
            for f,expected in rows:
                if members[f]!=1:continue
                b=z.read(f)
                if hashlib.sha256(b).hexdigest()!=expected:raise ValueError('exact media mismatch')
                files_reviewed+=1;s=sig(b)
                for q,v in refs.items():
                    kind=same_frame(s,v)
                    if kind:
                        for can in owners[q]:routes[can][kind]+=1
            if routes:calls[p]={q:dict(hits) for q,hits in routes.items()};counts.update(x for rs in routes.values() for x in rs)
    return dict(canonical_galleries=len(galleries),public_images=len(refs),reviewed_candidate_albums=len(chosen),original_photos_reviewed=files_reviewed,candidate_holds=len(calls),hits=counts,private_review_leads=calls)

if __name__=='__main__':
    p=argparse.ArgumentParser(description='Offline exact/similar-frame flags are review leads, not automatic same-object calls.')
    for x in ('repo','db','zip','reconciliation','private_output'):p.add_argument('--'+x.replace('_','-'),required=True,type=Path)
    p.add_argument('--position',required=True,type=int,action='append')
    a=p.parse_args()
    if a.private_output.exists() or a.private_output.resolve().is_relative_to(a.repo.resolve()) or len(set(a.position))!=len(a.position):raise ValueError('Use a fresh private destination and unique selections')
    r=scan(a.repo,a.db,a.zip,a.position,a.reconciliation)
    import os
    fd=os.open(a.private_output,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w') as f:json.dump(r,f)
    print(json.dumps({k:v for k,v in r.items() if k!='private_review_leads'}))

