import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

import incremental as s

sys.path[0:0] = [str(x) for x in (s.ROOT/'docs'/'seo'/'batch-02', s.ROOT/'batch02'/'src') if (x/'build_enriched.py').is_file()]
from build_enriched import SCHEMA

A, B, C = ('catawiki-'+k*16 for k in 'abc')
def r(p, attrs, gallery=2, reviewed=False):
    return {'fingerprint':p*64,'attrs':attrs,'gallery':gallery,'reviewed_view':reviewed}
def attrs(maker, kind='cocotte-dutch-oven', **more):
    return {'maker':[maker],'type':[kind],**more}


class PlanTests(unittest.TestCase):
    def setUp(self):
        self.items = {A:r('a',attrs('cousances')), B:r('b',attrs('le-creuset'))}
        self.base,_ = s.plan(None,self.items,'snapshot')

    def test_exact_replay_is_idempotent(self):
        nxt,rep = s.plan(self.base,dict(reversed(list(self.items.items()))),'snapshot')
        self.assertEqual(self.base,nxt)
        self.assertEqual(rep['affected_keys'],[])
        self.assertEqual((rep['added'],rep['updated'],rep['unchanged']),(0,0,2))

    def test_same_lot_update_keeps_one_support_and_affects_evidence(self):
        update={A:r('c',self.items[A]['attrs'],gallery=3,reviewed=True)}
        nxt,rep=s.plan(self.base,update,'delta',self.base['revision'])
        self.assertEqual(rep['after_lots'],2)
        self.assertEqual((rep['added'],rep['updated']),(0,1))
        by={x['key']:x for x in rep['affected_keys']}
        key='maker-type/cousances/cocotte-dutch-oven'
        self.assertEqual((by[key]['before_lots'],by[key]['after_lots'],by[key]['evidence_changed']),(1,1,1))
        self.assertNotIn('maker-type/le-creuset/cocotte-dutch-oven',by)
        self.assertIn('cross-maker-same-type/cousances/le-creuset/cocotte-dutch-oven',by)
        self.assertTrue(all(not row['ready_to_publish'] for row in by.values()))
        replay,rep=s.plan(nxt,update,'delta',nxt['revision'])
        self.assertEqual(replay,nxt)
        self.assertEqual(rep['affected_keys'],[])

    def test_changed_maker_scope_returns_old_and_new_keys(self):
        update={A:r('c',attrs('cousances','saucepan')), C:r('b',attrs('staub'))}
        nxt,rep=s.plan(self.base,update,'delta',self.base['revision'])
        by={x['key']:x for x in rep['affected_keys']}
        self.assertEqual(rep['after_lots'],3)
        self.assertEqual((rep['added'],rep['updated']),(1,1))
        self.assertEqual(by['maker-type/cousances/cocotte-dutch-oven']['members_removed'],1)
        self.assertEqual(by['maker-type/cousances/saucepan']['members_added'],1)
        self.assertEqual(by['maker-type/staub/cocotte-dutch-oven']['members_added'],1)
        self.assertEqual(by['cross-maker-same-type/cousances/le-creuset/cocotte-dutch-oven']['after_lots'],0)
        self.assertEqual(rep['production_writes'],0)

    def test_stale_delta_and_destructive_snapshot_fail_closed(self):
        with self.assertRaisesRegex(ValueError,'exact base'):
            s.plan(self.base,{A:self.items[A]},'delta','wrong')
        with self.assertRaisesRegex(ValueError,'missing'):
            s.plan(self.base,{A:self.items[A]},'snapshot')

    def test_checksum_and_non_overwrite(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'state.json'
            s.write_new(p,self.base)
            self.assertEqual(s.load_state(p),self.base)
            with self.assertRaises(FileExistsError): s.write_new(p,{})
            with p.open('w') as f: json.dump({**self.base,'revision':'bad'},f)
            with self.assertRaises(ValueError):s.load_state(p)


class InputTests(unittest.TestCase):
    def setUp(self):
        self.root=tempfile.TemporaryDirectory();self.addCleanup(self.root.cleanup)
        self.p=Path(self.root.name)
        self.db=self.p/'archive.sqlite3'
        self.norm=self.p/'normal.jsonl'
        self.ref={'provider':'catawiki-object','record_id':A}
        self.im='2'*64
        self.row={'lot_id':A,'publication':'private-only','source_ref':self.ref,'has_description':True,
          'relationships':[], 'gallery':[{'image_id':self.im,'seq':1,'role':'primary','path':'photos/'+self.im+'.webp'}]}
        with sqlite3.connect(self.db) as c:
            c.executescript(SCHEMA)
            c.execute('insert into snapshot_metadata values (?,?)',('schema',json.dumps('cc.private.enriched/1')))
            c.execute('insert into lots values (?,?,?,?)',(A,json.dumps(self.ref),1,'private-only'))
            c.execute('insert into images values (?,?,?)',(self.im,'photos/'+self.im+'.webp','not-cleared'))
            c.execute('insert into views values (?,?,?,?)',(A,self.im,1,'primary'))
            c.executemany('insert into attributes values (?,?,?)',((A,a,'lead_present') for a in ('manufacturer','category')))
            c.executemany('insert into observations values (?,?,?,?,?,?)',
              ((uid,A,k,json.dumps({'id':v}),'catalogue_lead',json.dumps({'private_fixture':'sensitive text','record_id':A})) for uid,k,v in [(8,'manufacturer','cousances'),(9,'category','cocotte-dutch-oven')]))
        self.norm.write_text(json.dumps(self.row)+'\n')

    def test_rowid_mutation_and_json_order_are_not_evidence_changes(self):
        one=s.read_input(self.db,self.norm)
        with sqlite3.connect(self.db) as c:c.execute('update observations set id=id+100')
        self.norm.write_text(json.dumps(dict(reversed(list(self.row.items()))))+'\n')
        self.assertEqual(one,s.read_input(self.db,self.norm))
        enc=s.dumps(s.new_state(one))
        self.assertNotIn('sensitive text',enc)
        self.assertNotIn(self.im,enc)
        self.assertEqual(one[A]['attrs']['maker'],['cousances'])

    def test_unmatched_gallery_or_untrusted_public_input_fails(self):
        self.norm.write_text(json.dumps({**self.row,'gallery':[]})+'\n')
        with self.assertRaisesRegex(ValueError,'Gallery'):
            s.read_input(self.db,self.norm)
        self.norm.write_text(json.dumps({**self.row,'publication':'public'})+'\n')
        with self.assertRaisesRegex(ValueError,'private|identity'):
            s.read_input(self.db,self.norm)

if __name__=='__main__':unittest.main()
