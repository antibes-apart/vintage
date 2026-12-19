import datetime as dt
import unittest

import scheduled_gsc_once as one

class OneShotTest(unittest.TestCase):
    def setUp(self):
        self.env=dict(one.REQUIRED)
        self.calls=[]

    def fake_probe(self,env,when):
        self.calls.append(when)
        self.assertEqual(env,self.env)
        return {"provider":"search_console","status":"PASS","scope":"read_only","rows_returned":1}

    def test_secret_free_guard_and_single_scoped_probe(self):
        guard=one.execute("guard",self.env,one.AFTER,self.fake_probe)
        self.assertEqual(guard["phase"],"secret_free_guard")
        self.assertEqual(self.calls,[])
        result=one.execute("gsc",self.env,one.AFTER,self.fake_probe)
        self.assertEqual(self.calls,[dt.date(2026,12,19)])
        self.assertEqual(result["paid_requests"],0)
        self.assertFalse(result["dataforseo_called"])
        self.assertFalse(result["dispatch_enabled"])
        self.assertFalse(result["publish_enabled"])

    def test_late_early_wrong_event_branch_expression_duplicate_and_rerun_fail_closed(self):
        delta=dt.timedelta(seconds=1)
        for now in (one.AFTER-delta,one.BEFORE,one.AFTER.replace(year=2027),one.AFTER.replace(tzinfo=None)):
            with self.assertRaises(ValueError):
                one.execute("gsc",self.env,now,self.fake_probe)
        for name,value in (("GITHUB_RUN_ATTEMPT","2"),("GITHUB_RUN_NUMBER","2"),("GITHUB_REF","refs/heads/dev"),
                           ("GITHUB_EVENT_NAME","workflow_dispatch"),("COOK_GSC_CRON","0 0 * * *"),
                           ("GITHUB_REPOSITORY","fork/vintage")):
            with self.assertRaises(ValueError):
                one.execute("gsc",{**self.env,name:value},one.AFTER,self.fake_probe)
        self.assertEqual(self.calls,[])

if __name__=="__main__":
    unittest.main()
