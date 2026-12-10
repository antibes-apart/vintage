import sqlite3,unittest
from refresh_preview import refresh

class Refresh(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:')
  self.addCleanup(self.db.close)
  self.db.execute('create table lots(id text primary key)')
  self.db.execute("insert into lots values ('synthetic')")
  self.plan={'schema':'cc.private.archive-ingest-plan/1','scope':'private-only','after_lots':1,'production_writes':0,'affected_keys':{}}
  self.prior={'payload':{'families':[{'id':'one'}],'archiveSupport':{'one':{'f':0}}},'input_summary':{},'policy':{'assets':{}}}
 def test_noop_does_not_invoke_admission(self):
  def never(*args):self.fail('nothing changed')
  out,r=refresh(self.db,self.prior,self.plan,never)
  self.assertIsNone(out);self.assertEqual(r['action'],'none')
 def test_support_update_retains_policy(self):
  self.plan['affected_keys']={'fake':1}
  out,r=refresh(self.db,self.prior,self.plan,lambda c,p:{'one':{'f':1}})
  self.assertEqual(r['families_changed'],['one'])
  self.assertEqual(out['policy'],self.prior['policy']);self.assertEqual(out['payload']['archiveSupport']['one']['f'],1)
 def test_invalid_pair_fails_closed(self):
  self.plan['after_lots']=0
  with self.assertRaises(ValueError):refresh(self.db,self.prior,self.plan,lambda c,p:{})
if __name__=='__main__':unittest.main()
