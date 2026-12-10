import hashlib,json,unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from cache_visual import seal,reuse
class CacheTest(unittest.TestCase):
 def test_cache_integrity_stale_scope_and_no_reprocessing(self):
  with TemporaryDirectory() as d:
   l,i,a,c,k,o,r=[Path(d)/x for x in 'l i a c k o r'.split()]
   l.write_text(json.dumps({'lot_id':'fake','publication':'private-only','gallery':[{'image_id':'h','path':'p','seq':1}]})+'\n')
   i.write_text('{"p":{}}')
   raw=json.dumps({'lot_id':'fake','schema':'CC-VISUAL/1','publication':'private-only','assets':[{'image_id':'h','seq':1,'role':'primary','status':'analyzed'}]})+'\n'
   a.write_text(raw)
   c.write_text(json.dumps({'schema':'CC-VISUAL/1','publication':'private-only','lots':1,'public_claims':0,'assets_analyzed':1,'primary_analyzed':1,'supplementary_analyzed':0,'output_sha256':hashlib.sha256(raw.encode()).hexdigest()}))
   seal(l,i,a,c,k)
   reused=reuse(l,i,a,c,k,o,r)
   self.assertEqual(reused['cache_reuse']['new_ocr_calls'],0)
   self.assertEqual(a.read_bytes(),o.read_bytes())
   i.write_text('{"p":{"different":1}}')
   with self.assertRaisesRegex(ValueError,'stale'):reuse(l,i,a,c,k,o,r)
   i.write_text('{"p":{}}');a.write_text(raw+'\n')
   with self.assertRaisesRegex(ValueError,'mismatch'):reuse(l,i,a,c,k,o,r)
if __name__=='__main__':unittest.main()
