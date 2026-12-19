"""Private exact source-media concordance; never send detailed output outside this workspace."""
import argparse, collections, hashlib, io, json, sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
from PIL import Image,ImageOps

def digest(b):return hashlib.sha256(b).hexdigest()
def decode(raw):
    with Image.open(io.BytesIO(raw)) as opened:
        rgb=ImageOps.exif_transpose(opened).convert("RGB")
        mini=rgb.copy()
        mini.thumbnail((840,840)); out=io.BytesIO()
        mini.save(out,format="WEBP",quality=78,method=4)
        return digest(out.getvalue())

def run(dbfile, packages, repo, pinsdir, first,last):
    if not 1<=first<=last:raise ValueError("Invalid source interval")
    con=sqlite3.connect(dbfile.resolve().as_uri()+'?mode=ro',uri=True)
    records=con.execute("SELECT list_name, position FROM import_progress WHERE object_id IS NOT NULL").fetchall()
    if len({r[0] for r in records})!=1 or sorted(r[1] for r in records)!=list(range(1,len(records)+1)) or last>len(records):
        raise ValueError("Unpinned or incomplete source sequence")
    rows=con.execute("SELECT i.position,p.seq,p.path,p.sha256 FROM photos p JOIN import_progress i ON p.object_id=i.object_id").fetchall()
    con.close()
    reverse=collections.defaultdict(set)
    for pos,_,member,sha in rows:
        if sha:reverse[sha].add(pos)
    pin_defs=json.loads((pinsdir/'archive/public-photo-release.json').read_text())['objects']
    public=collections.defaultdict(set)
    for slug,pinned in pin_defs.items():
        ini=pinsdir/'archive'/slug/'info.json'
        if not ini.is_file():ini=repo/'archive'/slug/'info.json'
        if digest(ini.read_bytes())!=pinned['record_sha256']:raise ValueError("Public record pin mismatch")
        for a in pinned['assets']:
            key=a['path'].lstrip('/')
            asset=pinsdir/key
            if not asset.is_file():asset=repo/key
            if digest(asset.read_bytes())!=a['sha256']:raise ValueError("Public photo pin mismatch")
            public[a['sha256']].add(slug)
    sets=[]
    for p in packages:
        z=ZipFile(p); counts=collections.Counter(z.namelist()); sets.append((z,counts))
    pairs=collections.defaultdict(list)
    for pos,seq,member,sha in rows:
        if not first<=pos<=last or not sha or not member:continue
        if not member.startswith('photos/') or Path(member).name!=member[7:] or not member.endswith('.webp'):continue
        pairs[(member,sha)].append((pos,seq))
    def match(item):
        (member,sha),hits=item
        saw=False
        for z,counts in sets:
            if counts[member]!=1:continue
            saw=True; raw=z.read(member)
            if digest(raw)!=sha:continue
            owners=public.get(sha,set())|public.get(decode(raw),set())
            return member,sha,hits,owners,True,False
        return member,sha,hits,set(),False,saw
    concordance=collections.defaultdict(set); exact=collections.defaultdict(set); all_exact=collections.defaultdict(set); available=collections.defaultdict(set); raw_rows=set();bad=0; raw_count=0; shared_count=0
    with ThreadPoolExecutor(max_workers=5) as pool:
        for member,sha,hits,matches,ok,mismatch in pool.map(match,pairs.items()):
            if mismatch:bad+=1
            if not ok:continue
            raw_count+=1
            for pos,seq in hits:
                available[pos].add(seq);raw_rows.add((pos,seq));all_exact[pos].update(matches)
                if len(reverse[sha])==1:
                    if matches:exact[pos].update(matches)
                else: shared_count+=1
            for slug in matches:concordance[slug].update(reverse[sha])
    for z,_ in sets:z.close()
    confirmed={p:next(iter(v)) for p,v in exact.items() if len(v)==1 and len(concordance[next(iter(v))])==1}
    prior_hold={p:sorted(v) for p,v in all_exact.items() if v}
    info=dict(received=len(records), range_positions=last-first+1,source_positions_available=len(available),
        source_photo_rows=len(raw_rows),unique_member_digest_pairs=raw_count,hash_mismatch_without_valid_copy=bad,
        shared_source_photo_rows=shared_count,one_to_one_confirmed=len(confirmed),exact_seen_positions=len(prior_hold),
        public_pinned_records=len(pin_defs))
    return dict(sha=digest(dbfile.read_bytes()),verified_present={p:sorted(v) for p,v in available.items()},
        exact_match=prior_hold,one_to_one=confirmed,summary=info)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for a in ('db','repo','pins','private_output'):p.add_argument('--'+a.replace('_','-'),type=Path,required=True)
    p.add_argument('--zip',type=Path,action='append',required=True)
    p.add_argument('--first',type=int,required=True);p.add_argument('--last',type=int,required=True)
    a=p.parse_args()
    if a.private_output.exists() or a.private_output.resolve().is_relative_to(a.repo.resolve()):
        raise ValueError('Use a fresh private destination outside the site repository')
    rs=run(a.db,a.zip,a.repo,a.pins,a.first,a.last)
    import os
    fd=os.open(a.private_output,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w') as f:json.dump(rs,f)
    print(json.dumps(rs['summary'],sort_keys=True))

