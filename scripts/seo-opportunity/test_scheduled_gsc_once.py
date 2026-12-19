import datetime as dt
import json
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
        self.assertEqual(result["scope"],"read_only")
        self.assertEqual(set(result),{"provider","status","scope","rows_returned"})

    def test_isolated_sandbox_and_secret_free_archive_report(self):
        def fake_sandbox(env):
            self.assertEqual(env,self.env)
            return {"provider":"dataforseo_sandbox","status":"PASS","tasks":1,
                    "result_sets":1,"cost_usd":0,"data":"dummy"}
        data=one.execute("dataforseo",self.env,one.AFTER,self.fake_probe,fake_sandbox)
        self.assertEqual(self.calls,[])
        report_env=dict(self.env,GITHUB_RUN_ID="42",
            SAFE_DATAFORSEO_SUMMARY=json.dumps(data),
            SAFE_GSC_SUMMARY=json.dumps({"provider":"search_console","status":"PASS",
                 "scope":"read_only","rows_returned":1,"window_date":"2026-12-12"}))
        result=one.execute("report",report_env,one.AFTER,self.fake_probe,fake_sandbox)
        self.assertEqual(set(result["archive_probe"]["fixture_reviewed"]),
                         {"FR:fr:plat-marque-32","FR:fr:bord-compare-reviewed"})
        self.assertEqual(result["archive_probe"]["provider_keyword_matched_ids"],[])
        self.assertEqual(result["paid_requests"],0)
        self.assertFalse(result["dispatch_enabled"])
        self.assertFalse(result["publish_enabled"])
        self.assertEqual(self.calls,[])
        report_env["SAFE_DATAFORSEO_SUMMARY"]=json.dumps(dict(data,raw_query="DO NOT STORE"))
        with self.assertRaises(ValueError):
            one.execute("report",report_env,one.AFTER,self.fake_probe,fake_sandbox)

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
