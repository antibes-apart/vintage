"""Private archive snapshot/delta ingestion: no network or publication authority."""
from __future__ import annotations

import argparse
from collections import defaultdict
from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path[0:0] = [str(x) for x in (ROOT / 'docs' / 'seo' / 'batch-03', ROOT / 'batch03' / 'src') if (x / 'opportunities.py').is_file()]
from opportunities import FAMILIES, discovered, source  # canonical family rules

SCHEMA = 'cc.private.archive-ingest/1'
LOT = re.compile(r'catawiki-[a-f0-9]{16}\Z')
HEX = re.compile(r'[a-f0-9]{64}\Z')
LABEL = re.compile(r'[a-z0-9][a-z0-9_:-]{0,109}\Z')
# Store only dimensions used to decide impacted families, not source observations/text/photos.
AXES = {a for f in FAMILIES.values() for a in f[0]}
SUBSET = ('lots', 'components', 'views', 'attributes', 'observations', 'vision_records')


def dumps(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


def digest(data):
    return sha256(dumps(data).encode()).hexdigest()


KEYSPACE = digest({'families':FAMILIES, 'rules':sha256(Path(sys.modules['opportunities'].__file__).read_bytes()).hexdigest()})


def assert_lot(key):
    if not isinstance(key, str) or not LOT.fullmatch(key):
        raise ValueError('Unrecognized archive identity')


def normal_rows(path):
    rows = {}
    with path.open(encoding='utf-8') as file:
        for line in file:
            item = json.loads(line)
            lid = item['lot_id']; assert_lot(lid)
            if lid in rows or item['publication'] != 'private-only' or item['source_ref'] != {'provider':'catawiki-object','record_id':lid}:
                raise ValueError('Unexpected or duplicate normalized archive identity')
            rows[lid] = item
    return rows


class CachedNormalized:
    # Batch 03 source() expects an open-able reader. Reuse the already validated
    # input without an unclosed second file handle or a file-edit race.
    def __init__(self, rows): self.rows = rows
    def open(self, *, encoding): return (dumps(row) for row in self.rows.values())


def read_input(dbpath, normalized_path):
    """Reuse the normalized/enriched DB and Batch 03 typed family grouper."""
    normal = normal_rows(normalized_path)
    payload = defaultdict(dict)
    select = {
        'components':'select lot_id,component_id,kind,category_id from components',
        'views':'select lot_id,image_id,sequence,source_role from views',
        'attributes':'select lot_id,attribute,coverage from attributes',
        'observations':'select lot_id,attribute,value_json,confidence,provenance_json from observations',
        'vision_records':'select lot_id,image_id,data_json from vision_records',
    }
    json_columns = {'observations':{1,3}, 'vision_records':{1}}
    with closing(sqlite3.connect(dbpath.resolve(strict=True).as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('pragma query_only=ON')
        db.execute('begin')
        if db.execute("select value_json from snapshot_metadata where key='schema'").fetchone() != ('"cc.private.enriched/1"',):
            raise ValueError('Invalid enriched snapshot schema')
        if db.execute('pragma quick_check').fetchone()!=('ok',) or db.execute('pragma foreign_key_check').fetchone():
            raise ValueError('Invalid enriched database')
        ids = {}
        for lid,sref,desc,visibility in db.execute('select lot_id,source_ref_json,has_description,visibility from lots'):
            assert_lot(lid)
            if visibility!='private-only' or json.loads(sref)!={'provider':'catawiki-object','record_id':lid}:
                raise ValueError('Mixed or public source identity')
            ids[lid] = bool(desc)
        if normal.keys()!=ids.keys(): raise ValueError('Source database and normalization IDs differ')
        for table, query in select.items():
            for lid, *row in db.execute(query):
                if lid not in ids: raise ValueError('Cross-lot data')
                for i in json_columns.get(table,()): row[i] = json.loads(row[i])
                payload[lid].setdefault(table,[]).append(row)
        kind, meta = source(db, CachedNormalized(normal))
    records = {}
    for lid in sorted(ids):
        row = normal[lid]
        if ids[lid]!=row['has_description']: raise ValueError('Description flag mismatch')
        given = [[g['image_id'],g['seq'],g['role']] for g in row['gallery']]
        stored = payload[lid].get('views',[])
        if sorted(given,key=dumps)!=sorted(stored,key=dumps): raise ValueError('Gallery associations differ')
        for g in row['gallery']:
            if not HEX.fullmatch(g['image_id']) or g['path']!=f"photos/{g['image_id']}.webp":
                raise ValueError('Unexpected private media path')
        attrs = {a:sorted(v) for a,v in kind[lid].items() if a in AXES and v}
        if any(not LABEL.fullmatch(x) for v in attrs.values() for x in v):
            raise ValueError('Unexpected family vocabulary')
        # Stable across SQLite rowid changes and ingestion ordering. Content is hashed and never emitted.
        fingerprint = digest({'normal':row, 'enriched':{k:sorted(payload[lid].get(k,[]),key=dumps) for k in SUBSET if k!='lots'}})
        records[lid] = {'fingerprint':fingerprint, 'attrs':attrs, 'gallery':meta[lid]['photo'], 'reviewed_view':meta[lid]['reviewed']}
    return records


def revision(records): return digest({'schema':SCHEMA,'keyspace':KEYSPACE,'lots':records})


def new_state(records):
    return {'schema':SCHEMA,'scope':'private-only','keyspace':KEYSPACE,'revision':revision(records),'lots':records}


def load_state(path):
    state = json.loads(path.read_text())
    if state.get('schema')!=SCHEMA or state.get('scope')!='private-only' or state.get('keyspace')!=KEYSPACE or state.get('revision')!=revision(state.get('lots')):
        raise ValueError('State checksum/contract failed; rebaseline privately before writes')
    validate_records(state['lots'])
    return state


def validate_records(records):
    for lid,r in records.items():
        assert_lot(lid)
        if set(r)!={'fingerprint','attrs','gallery','reviewed_view'} or not HEX.fullmatch(r['fingerprint']) or type(r['gallery']) is not int or r['gallery']<0 or type(r['reviewed_view']) is not bool:
            raise ValueError('Unexpected snapshot record')
        if any(k not in AXES or v != sorted(set(v)) or any(not LABEL.fullmatch(x) for x in v) for k,v in r['attrs'].items()):
            raise ValueError('Invalid snapshot family axes')


def grouped(records):
    # This is lightweight aggregation over cached axes, not a rescan of descriptions/GSC/visuals.
    index = {k:defaultdict(set,{a:set(v) for a,v in r['attrs'].items()}) for k,r in records.items()}
    keys,_ = discovered(index)
    return {'/'.join((fam,*axis)):members for fam,groups in keys.items() for axis,members in groups.items()}


def plan(before, incoming, mode, expected_base=None):
    """Apply validated upserts. Omissions in snapshots hard-stop; omission in a delta is no-op."""
    old = before['lots'] if before is not None else {}
    validate_records(incoming)
    if mode=='snapshot':
        if old.keys() - incoming.keys():
            raise ValueError('Snapshot missing existing lot IDs; removals require separately reviewed retirement')
        after = incoming
    elif mode=='delta':
        if before is None or expected_base!=before['revision']:
            raise ValueError('Delta does not name this exact base revision')
        after = old | incoming
    else: raise ValueError('Unknown ingest mode')
    added = set(after) - set(old)
    changed = {k for k in set(old)&set(after) if old[k]!=after[k]}
    changed_ids = added|changed
    impact = []
    if changed_ids:
        pre, post = grouped(old), grouped(after)
        for key in sorted(pre.keys()|post.keys()):
            x,y = pre.get(key,set()),post.get(key,set())
            if x!=y or (x|y)&changed:
                impact.append({'key':key,'before_lots':len(x),'after_lots':len(y),
                  'members_added':len(y-x),'members_removed':len(x-y),
                  'evidence_changed':len((x&y)&changed),'ready_to_publish':False})
    nxt = new_state(after)
    return nxt, {'schema':'cc.private.archive-ingest-plan/1','mode':mode,'scope':'private-only',
      'base_revision':before['revision'] if before else None,'next_revision':nxt['revision'],
      'before_lots':len(old),'after_lots':len(after),'added':len(added),'updated':len(changed),
      'unchanged':len(after)-len(changed_ids),'affected_keys':impact,'production_writes':0}


def write_new(path, data):
    path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    fd,tmp = tempfile.mkstemp(prefix='.'+path.name+'-',dir=path.parent)
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:
            f.write(dumps(data)+'\n')
            f.flush(); os.fsync(f.fileno())
        # Atomic create without overwriting an earlier checkpoint or another worker's output.
        os.link(tmp,path)
    finally:
        os.unlink(tmp)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('mode',choices=('snapshot','delta'))
    cli.add_argument('--db',type=Path,required=True)
    cli.add_argument('--normalized',type=Path,required=True)
    cli.add_argument('--base',type=Path)
    cli.add_argument('--expected-base')
    cli.add_argument('--next',type=Path,required=True)
    cli.add_argument('--plan',type=Path,required=True)
    a=cli.parse_args()
    outputs=[a.next,a.plan]
    source_paths={p.resolve() for p in (a.db,a.normalized,a.base) if p is not None}
    if len({p.resolve() for p in outputs}) !=2 or any(p.suffix!='.json' or p.resolve() in source_paths or p.exists() or p.is_symlink() for p in outputs):
        cli.error('Choose two new, distinct, private JSON output paths')
    before=load_state(a.base) if a.base else None
    nxt,report=plan(before,read_input(a.db,a.normalized),a.mode,a.expected_base)
    write_new(a.next,nxt)
    try:write_new(a.plan,report)
    except BaseException:
        a.next.unlink(missing_ok=True)
        raise
    print(dumps({**report,'affected_keys':len(report['affected_keys'])}))


if __name__=='__main__': main()
