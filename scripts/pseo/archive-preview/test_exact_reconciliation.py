"""Private offline fixture tests; no operational archive or network required."""
import hashlib
import io
import json
from pathlib import Path
import runpy
import sqlite3
import tempfile
import unittest
from zipfile import ZipFile
from PIL import Image
here=Path(__file__).parent
exact=runpy.run_path(str(here/'reconcile-original-media.py'))
commercial=runpy.run_path(str(here/'review-commercial-gallery-overlaps.py'))
sha=lambda b:hashlib.sha256(b).hexdigest()

def picture(colour):
    out=io.BytesIO()
    Image.new('RGB',(480,256),colour).save(out,format='WEBP')
    return out.getvalue()

def fmt(pinroot, slug, media):
    record=pinroot/'archive'/slug/'info.json';record.parent.mkdir(parents=True)
    record.write_text('{}')
    path='img/'+slug+'.webp'; (pinroot/'img').mkdir(exist_ok=True)
    (pinroot/path).write_bytes(media)
    return dict(record_sha256=sha(record.read_bytes()),assets=[dict(path='/'+path,sha256=sha(media))])

class SourceMatch(unittest.TestCase):
    def test_exact_one_to_one_does_not_promote_shared_source_rows_or_wrong_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            d=Path(d); pin=d/'site';db=d/'source.sqlite3'; z=d/'original.zip'
            red,green,blue=map(picture,('red','green','blue'))
            p={key:fmt(pin,key,px) for key,px in [('shared',red),('unique',green)]}
            (pin/'archive/public-photo-release.json').write_text(json.dumps({'objects':p}))
            with sqlite3.connect(db) as c:
                c.executescript('CREATE TABLE import_progress(list_name text,position int,object_id text); CREATE TABLE photos(object_id text,seq int,path text,sha256 text);')
                c.executemany('INSERT INTO import_progress VALUES(?,?,?)',[('all',i,str(i)) for i in range(1,5)])
                c.executemany('INSERT INTO photos VALUES(?,?,?,?)',[(str(i),1,'photos/'+u+'.webp',sha(b)) for i,u,b in [(1,'red',red),(2,'red',red),(3,'green',green),(4,'wrong',blue)]])
            with ZipFile(z,'w') as package:
                for u,b in [('red',red),('green',green),('wrong',green)]:
                    package.writestr('photos/'+u+'.webp',b)
            r=exact['run'](db,[z],pin,pin,1,4)
            self.assertEqual(r['one_to_one'],{3:'unique'})
            self.assertEqual(r['exact_match'],{1:['shared'],2:['shared'],3:['unique']})
            self.assertEqual(r['summary']['shared_source_photo_rows'],2)
            self.assertEqual(r['summary']['hash_mismatch_without_valid_copy'],1)
            self.assertEqual(r['summary']['source_positions_available'],3)

    def test_gallery_index_uses_only_images_belonging_to_the_canonical_record(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d); pages=p/'en/collection'; pages.mkdir(parents=True)
            a=p/'items/a';a.mkdir(parents=True);(a/'cover.jpg').write_bytes(b'a');(a/'scene.jpg').write_bytes(b'b')
            (pages/'a.html').write_text('<link rel="canonical" href="https://cookandcollect.eu/en/collection/a.html"><img src="../../items/a/cover.jpg" id="mainImage"><img src="../../items/a/scene.jpg"><img src="../../items/b/cover.jpg" onclick="switchImage(1)">')
            other=p/'selection/b';other.mkdir(parents=True);(other/'cover.jpg').write_bytes(b'c')
            (pages/'b.html').write_text('<link rel="canonical" href="https://cookandcollect.eu/en/collection/b.html"><img src="../../selection/b/cover.jpg" id="mainImage"><img src="../../items/a/scene.jpg" onclick="switchImage(1)">')
            self.assertEqual(commercial['catalog'](p),[('/en/collection/a.html',[a/'cover.jpg']),('/en/collection/b.html',[other/'cover.jpg'])])
            self.assertEqual(commercial['same_frame'](commercial['sig'](picture('green')),commercial['sig'](picture('green'))),'same-bytes')
            self.assertIsNone(commercial['same_frame'](commercial['sig'](picture('green')),commercial['sig'](picture('red'))))

if __name__=='__main__':unittest.main()
