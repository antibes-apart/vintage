import unittest
from promote import authorized,pick
class Scope(unittest.TestCase):
 def setUp(self):
  self.p={'schema':'cc.archive-rights/1','decision':'first-party-only','receipt':'fixture','catalogue_sha256':'test','positions':[51,52],'permissions':['original-photos','original-descriptions'],'excluded_classes':['third-party','unknown-origin','buyer-data']}
 def test_explicit_interval(self):
  self.assertTrue(authorized(self.p,'test',52,51));self.assertFalse(authorized(self.p,'test',52));self.assertFalse(authorized(self.p,'different',52,51))
 def test_revocation(self):
  self.p['decision']='revoked';self.assertFalse(authorized(self.p,'test',52,51))
 def test_preview_not_production(self):
  g=[{'seq':1,'image_id':'example'}]
  p=[{'seq':1,'role':'overview','origin':'private-evidence-preview','alt':{'fr':'Vue de l’objet','en':'Object view'}}]
  self.assertFalse(pick(g,p,set()));self.assertTrue(pick(g,p,set(),preview=True))
  self.assertFalse(pick(g,p,{'example'},preview=True))
if __name__=='__main__':unittest.main()
