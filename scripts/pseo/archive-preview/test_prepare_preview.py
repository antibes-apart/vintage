import os,json,sqlite3,unittest
from pathlib import Path
from prepare_preview import archive_admission
HERE=Path(__file__).resolve().parent
class ArchiveAdmissionTest(unittest.TestCase):
 def test_intersection_not_any_mention(self):
  db=sqlite3.connect(':memory:')
  db.execute('create table observations(lot_id,attribute,value_json,confidence)')
  f=[{'id':'g','archiveRule':{'groupBy':'manufacturer','where':{'category':['cocotte-dutch-oven']}}}]
  db.executemany('insert into observations values (?,?,?,?)',[
   ('a','manufacturer','{"id":"nomar"}','catalogue_lead'),('a','category','{"id":"baking-dish"}','catalogue_lead'),
   ('b','category','{"id":"cocotte-dutch-oven"}','catalogue_lead'),('b','manufacturer','{"id":"nomar"}','ambiguous')])
  self.assertEqual(archive_admission(db,f),{'g':{}})
  db.execute("update observations set confidence='catalogue_lead' where lot_id='b' and attribute='manufacturer'")
  self.assertEqual(archive_admission(db,f),{'g':{'nomar':1}})
 @unittest.skipUnless(os.environ.get('CC_ENRICHED_DB'),'exact private snapshot not supplied')
 def test_real_archived_coverage_changes_without_touching_original(self):
  source=Path(os.environ['CC_ENRICHED_DB'])
  with sqlite3.connect(source.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db:
   copy=sqlite3.connect(':memory:');db.backup(copy)
  f=json.loads((HERE/'families.json').read_text())
  a=archive_admission(copy,f)
  self.assertEqual(a['identify-cast-iron']['nomar'],3)
  self.assertNotIn('fontignac',a['identify-cast-iron'])
  copy.execute("delete from observations where attribute='category' and lot_id in (select lot_id from observations where attribute='manufacturer' and json_extract(value_json,'$.id')='nomar')")
  b=archive_admission(copy,f)
  self.assertNotIn('nomar',b['identify-cast-iron'])
  self.assertEqual(b['champagne-house-module'],a['champagne-house-module'])
  self.assertEqual(b['lining-module'],a['lining-module'])
if __name__=='__main__':unittest.main()
