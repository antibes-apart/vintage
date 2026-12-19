"""Small synthetic compiler gates; no operational archive data."""
import hashlib
import io
import json
from pathlib import Path
import runpy
import shutil
import sqlite3
import subprocess
import tempfile
import unittest
from zipfile import ZipFile
from PIL import Image

HERE=Path(__file__).resolve().parent
MAKE=runpy.run_path(str(HERE/'prepare-reviewed-cohort.py'))['make']
SHA=lambda b:hashlib.sha256(b).hexdigest()
LANG=lambda s:{'en':s,'fr':s}

class CompilerTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.repo=self.root/'repo'; self.repo.mkdir()
        (self.repo/'archive').mkdir()
        (self.repo/'archive/public-photo-release.json').write_text('{"objects":{}}')
        helper=self.repo/'docs/seo/batch-11/promote.py';helper.parent.mkdir(parents=True)
        shutil.copyfile(HERE.parents[2]/'docs/seo/batch-11/promote.py',helper)
        subprocess.run(['git','init','-q',self.repo],check=True)
        subprocess.run(['git','-C',self.repo,'-c','user.name=Synthetic','-c','user.email=synthetic@example.test','commit','-qm','Fixture','--allow-empty'],check=True)
        self.base=subprocess.check_output(['git','-C',self.repo,'rev-parse','HEAD'],text=True).strip()
        self.db=self.root/'catalogue.sqlite3'
        self.zip=self.root/'photo.zip'
        self.reconciliation=self.root/'reconciliation.json'
        self.review=self.root/'review.json'
        self.out=self.root/'out'
        out=io.BytesIO();Image.new('RGB',(480,256),'red').save(out,format='WEBP')
        photo=out.getvalue(); self.photo=SHA(photo)
        with sqlite3.connect(self.db) as c:
            c.executescript('CREATE TABLE import_progress(position int,object_id text); CREATE TABLE photos(object_id text,seq int,path text,sha256 text);')
            c.execute('INSERT INTO import_progress VALUES(?,?)',(1,'fixture'))
            c.execute('INSERT INTO photos VALUES(?,?,?,?)',('fixture',1,'photos/example.webp',self.photo))
        with ZipFile(self.zip,'w') as z:z.writestr('photos/example.webp',photo)

    def inputs(self,verified,exact=None):
        d=SHA(self.db.read_bytes())
        self.reconciliation.write_text(json.dumps({'sha':d,'verified_present':verified,'exact_match':exact or {}}))
        self.review.write_text(json.dumps(dict(schema='cc.reviewed-cohort/1',baseline=self.base,catalogue_sha256=d,
            package_sha256=SHA(self.zip.read_bytes()),reconciliation_sha256=SHA(self.reconciliation.read_bytes()),
            release_date='2026-01-01',receipts={'test':'owner-approved-first-party'},
            records=[dict(position=1,slug='fixture',category='Other',brand='other',receipt='test',
                disposition='distinct-visual-peers-reviewed',title=LANG('Synthetic piece'),meta=LANG('Synthetic specimen view'),
                observations=[dict(seqs=[1],text=LANG('The surface is red.')),dict(seqs=[1],text=LANG('The image is wider than tall.'))],
                photos=[dict(seq=1,sha256=self.photo,role='overview',alt=LANG('Red test image'))])])))
        return [self.repo,self.db,self.zip,self.review,self.reconciliation,self.out]

    def test_exact_published_owner_blocks_new_archive_record(self):
        with self.assertRaisesRegex(ValueError,'existing public owner'):
            MAKE(*self.inputs({'1':[1]},{'1':['already-public']}))
        self.assertFalse(self.out.exists())

    def test_position_and_each_view_must_be_verified_in_exact_reconciliation(self):
        for evidence,msg in [({},'position is outside'),({'1':[2]},'view is outside')]:
            with self.assertRaisesRegex(ValueError,msg):MAKE(*self.inputs(evidence))
            self.assertFalse(self.out.exists())

    def test_verified_synthetic_record_produces_one_closed_record_and_two_derivatives(self):
        self.assertEqual(MAKE(*self.inputs({'1':[1]})),dict(records=1,photos=1,derivatives=2))
        r=json.loads((self.out/'archive/fixture/info.json').read_text())
        self.assertNotIn('position',r)
        self.assertNotIn('source',r)
        self.assertEqual(len(list((self.out/'img/archive-specimens/fixture').glob('*.webp'))),2)

if __name__=='__main__':unittest.main()
