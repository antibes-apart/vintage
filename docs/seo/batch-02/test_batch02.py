import json,sqlite3,tempfile,unittest
from pathlib import Path
from extract_attributes import extract,qmatches,ATTRS
from build_enriched import build,visual_rows

class TextTests(unittest.TestCase):
 def check(self, title='',desc=''):
  return extract('private-record',title,desc)[0]
 def test_models_designer_require_roles(self):
  r=self.check('La Mama by Enzo Mari and related to Paul Bocuse')
  self.assertIn('La Mama',[x['value'] for x in r if x['attribute']=='model_collection'])
  d={x['value']['name']:x['value']['relation'] for x in r if x['attribute']=='designer'}
  self.assertEqual(d,{'Enzo Mari':'seller_attribution','Paul Bocuse':'association_only'})
  _,n=extract('x','','Un vase, Modèle Oiseau de Paradis par Gien.')
  self.assertIn(('Oiseau de Paradis','description',0),n)
 def test_typed_measurements(self):
  self.assertEqual(list(qmatches('31 x 25,5 cm'))[0][1]['values'],[31,25.5])
  for raw,attr,axis in [('Hauteur 13 cm','dimension','height'),('Diameter 26 cm','dimension','diameter'),('Lid seat 25.2 cm','dimension','lid_seat_width'),('Capacity 2.5 l','capacity',None),('2,4 kg','weight',None)]:
   k,v=list(qmatches(raw))[0];self.assertEqual((k,v['axis']),(attr,axis))
  self.assertFalse(list(qmatches('Weight of package 4 kg')))
  self.assertEqual(list(qmatches('longueur environ 33 cm avec les poignées'))[0][1]['extent'],'including_handles')
 def test_size_not_measurement_and_scope(self):
  x=self.check('Cocotte taille 26','Couvercle marqué 24. Diamètre 24 cm.')
  self.assertIn({'token':'26','surface':'unknown','kind':'size_or_model_label'},[a['value'] for a in x if a['attribute']=='mark_token'])
  self.assertIn({'token':'24','surface':'lid','kind':'mark_claim'},[a['value'] for a in x if a['attribute']=='mark_token'])
  self.assertFalse([x for x in self.check('Size 26,5 cm') if x['attribute']=='mark_token'])
 def test_colour_name_not_official(self):
  h=self.check('Cocotte émaillée orange Volcanique avec couvercle en verre')
  self.assertTrue(any(x['value']=={'label':'Flame / Volcanique','official_name_verified':False} for x in h))
  self.assertTrue(any(x['attribute']=='lid_type' and x['value']=='Glass lid' for x in h))
 def test_origins_are_separate_and_no_provenance_copy(self):
  a=self.check('Made in France','Inscription Made in France sous le couvercle.')
  self.assertIn('origin_claim',{x['attribute'] for x in a});self.assertIn('origin_mark',{x['attribute'] for x in a})
  self.assertTrue(all('field' in x['provenance'] and 'fragment_index' in x['provenance'] for x in a))
  a=self.check('','Le Creuset, Staub, Invicta. Please see my other listings.')
  self.assertEqual(a,[])
class DatabaseTests(unittest.TestCase):
 def test_unknown_review_and_no_raw_ocr(self):
  with tempfile.TemporaryDirectory() as p:
   root=Path(p)
   def save(name,value):
    q=root/name;q.write_text(json.dumps(value)+'\n');return q
   lot='lot-test';image='a'*64
   a=save('normal',{'lot_id':lot,'brand':{'status':'unknown'},'category':{'status':'unknown'},'units':{'kind':'unknown','physical_objects':[]},'publication':'private-only','has_description':True,'gallery':[{'seq':1,'image_id':image,'path':f'photos/{image}.webp','role':'primary'}]})
   t=save('txt',{'lot_id':lot,'claims':extract(lot,'Cocotte ronde','')[0]})
   v={'schema':'CC-VISUAL/1','publication':'private-only','lot_id':lot,'assets':[{'image_id':image,'raw_ocr':'not retained','status':'analyzed','cue_candidates':[{'kind':'wordmark_text','id':'le-creuset','confidence':89},{'kind':'length_unit_text','id':'26:cm','confidence':90}],'view_candidates':[{'view':'maker_mark_detail','confidence':'candidate'}]}]}
   z=save('vis',v)
   w=save('review',{'lot_id':lot,'image_id':image,'source':'direct-private-photo-review','roles':['overview','interior']})
   out=root/'out.sqlite3';report=build(a,t,z,out,w)
   self.assertEqual(report['lots'],1)
   db=sqlite3.connect(out); sql=db.execute
   self.assertEqual(sql("select coverage from attributes where attribute='manufacturer'").fetchone()[0],'unknown')
   self.assertEqual(sql("select coverage from attributes where attribute='photographic_view'").fetchone()[0],'lead_present')
   self.assertEqual(sql("select count(*) from observations where confidence='image_view_reviewed'").fetchone()[0],2)
   self.assertEqual(sql("select count(*) from observations where confidence='visual_lead'").fetchone()[0],2)
   self.assertEqual(sql("select count(*) from observations where confidence='heuristic_candidate'").fetchone()[0],1)
   self.assertNotIn('not retained',sql('select data_json from vision_records').fetchone()[0])
   self.assertEqual(sql('select count(*) from attributes').fetchone()[0],len(ATTRS)+3)
   v['assets'][0]['image_id']='b'*64
   with self.assertRaisesRegex(ValueError,'cross-lot'):build(a,t,save('bad',v),out,w)
   self.assertEqual(sql('select count(*) from lots').fetchone()[0],1)
if __name__=='__main__':unittest.main()
