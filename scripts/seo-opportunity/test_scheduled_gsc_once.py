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

    def vendor_response(self,cost=0.01224):
        return {"status_code":20000,"cost":cost,"tasks":[{"status_code":20000,"cost":cost,
            "result":[{"items":[{"keyword":one.PUBLIC_SEED,"private_metric":99},
                                       {"keyword":"RAW_TERM_DO_NOT_STORE"}]}]}]}

    def test_one_live_post_bounded_report_and_no_unreviewed_terms(self):
        calls=[]
        env=dict(self.env,DATAFORSEO_LOGIN="fixture",DATAFORSEO_PASSWORD="private")
        def fake_post(url,raw,headers):
            calls.append(url)
            self.assertEqual(headers["Authorization"].split()[0],"Basic")
            self.assertEqual(json.loads(raw),[{"keywords":[one.PUBLIC_SEED],"location_code":2250,
                "language_code":"fr","limit":20,"include_serp_info":False,"include_clickstream_data":False}])
            return self.vendor_response()
        data=one.execute("dataforseo",env,one.AFTER,self.fake_probe,
                         lambda profile:one.live_keyword_ideas(profile,fake_post))
        self.assertEqual(calls,["https://api.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live"])
        self.assertEqual(self.calls,[])
        self.assertTrue(data["public_seed_exact_match"])
        self.assertEqual(data["cost_micro_usd"],12240)
        self.assertEqual(data["max_estimate_micro_usd"],14400)
        self.assertNotIn("RAW_TERM",str(data))
        self.assertNotIn("private_metric",str(data))
        report_env=dict(self.env,GITHUB_RUN_ID="42",
            SAFE_DATAFORSEO_SUMMARY=json.dumps(data),
            SAFE_GSC_SUMMARY=json.dumps({"provider":"search_console","status":"PASS",
                 "scope":"read_only","rows_returned":1,"window_date":"2026-12-12"}))
        result=one.execute("report",report_env,one.AFTER,self.fake_probe)
        self.assertEqual(set(result["archive_probe"]["fixture_reviewed"]),
                         {"FR:fr:plat-marque-32","FR:fr:bord-compare-reviewed"})
        self.assertEqual(result["archive_probe"]["public_seed_context"]["scope"],
                         "cousances_maker_context_only_no_doufeu_model_claim")
        self.assertEqual(result["paid_requests"],1)
        self.assertFalse(result["dispatch_enabled"])
        self.assertFalse(result["publish_enabled"])
        self.assertEqual(self.calls,[])
        report_env["SAFE_DATAFORSEO_SUMMARY"]=json.dumps(dict(data,raw_query="DO NOT STORE"))
        with self.assertRaises(ValueError):
            one.execute("report",report_env,one.AFTER,self.fake_probe)

    def test_preflight_cap_postflight_cap_and_uncertain_failure_are_not_retried(self):
        from unittest.mock import patch
        env=dict(self.env,DATAFORSEO_LOGIN="fixture",DATAFORSEO_PASSWORD="private")
        calls=[]
        def over_cap(url,raw,headers):
            calls.append(url)
            return self.vendor_response(cost=0.02001)
        with patch.object(one,"LIMIT",21):
            with self.assertRaises(ValueError):
                one.live_keyword_ideas(env,over_cap)
        with patch.object(one,"TASK_PRICE_MICRO_USD",20000):
            with self.assertRaises(ValueError):
                one.live_keyword_ideas(env,over_cap)
        self.assertEqual(calls,[])
        with self.assertRaises(ValueError):
            one.live_keyword_ideas(env,over_cap)
        self.assertEqual(len(calls),1)
        def timed_out(url,raw,headers):
            calls.append(url)
            raise TimeoutError("Do not retry uncertain cost")
        with self.assertRaises(TimeoutError):
            one.live_keyword_ideas(env,timed_out)
        self.assertEqual(len(calls),2)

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
