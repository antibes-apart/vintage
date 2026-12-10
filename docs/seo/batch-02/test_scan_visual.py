import hashlib,io,unittest,zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image
from scan_visual import captures,raw_image,visual_features,REQUESTED_VIEWS
HDR="level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext"
def tsv(*inputs):
 return HDR+'\n'+'\n'.join(f'5\t1\t1\t1\t{line}\t{i}\t0\t0\t30\t20\t{c}\t{w}' for i,(line,w,c) in enumerate(inputs))
class VisualTests(unittest.TestCase):
 def test_only_allowlisted_strong_on_one_line(self):
  raw=tsv((1,'LE',91),(1,'CREUSET',95),(1,'26',90),(2,'SOME',92),(2,'PERSON',96),(3,'MADE',98),(3,'IN',85),(3,'FRANCE',90),(4,'20.5',95),(4,'cm',93),(5,'999',95),(5,'cm',95),(6,'STAUB',64))
  obs=captures(raw)
  got={(o['kind'],o['id']) for o in obs}
  self.assertEqual(got,{('wordmark_text','le-creuset'),('near_wordmark_number','26'),('origin_phrase','france'),('length_unit_text','20.5:cm')})
  self.assertNotIn('PERSON',str(obs))
  self.assertTrue(all(o['assertion_status']=='unverified-image-text' for o in obs))
 def test_no_phrase_join_or_measurement_without_unit(self):
  self.assertEqual(captures(tsv((1,'LE',92),(1,'STYLE',98),(1,'CREUSET',95),(2,'26',90),(3,'cm',90))),[])
 def test_quality_scope(self):
  img=Image.new('RGB',(800,600),(255,0,0))
  q=visual_features(img)
  self.assertEqual(q['central_pixel_palette'][0],{'bin':'red','fraction':1.0})
  self.assertEqual(q['palette_scope'],'image-pixels-not-object-color')
  self.assertEqual(len(REQUESTED_VIEWS),9)
 def test_hash_gate(self):
  with TemporaryDirectory() as d:
   p=Path(d)/'layer.zip';b=io.BytesIO()
   Image.new('RGB',(36,48),(10,100,30)).save(b,format='WEBP')
   raw=b.getvalue();sha=hashlib.sha256(raw).hexdigest();member='photos/'+sha+'.webp'
   with zipfile.ZipFile(p,'w') as z:z.writestr(member,raw)
   i={member:dict(zip=p.name,member=member,size=len(raw))}
   a={'image_id':sha,'path':member}
   self.assertEqual(raw_image(a,i,{p.name:p}),raw)
   with self.assertRaises(ValueError):raw_image({**a,'image_id':'f'*64},i,{p.name:p})
if __name__=='__main__':unittest.main()
