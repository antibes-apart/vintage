import base64
import datetime as dt
import json
import unittest

import smoke
import state_cas as cas

class ProtectedSmoke(unittest.TestCase):
    def test_sandbox_pins_hostname_and_drops_raw_output(self):
        def fake(url,data,headers):
            self.assertEqual(url,smoke.SANDBOX_PATH)
            self.assertTrue(headers["Authorization"].startswith("Basic "))
            self.assertEqual(len(json.loads(data)),1)
            return {"status_code":20000,"cost":0,"tasks":[{"status_code":20000,"cost":0,"result":[{"sensitive":"RAW"}]}]}
        r=smoke.sandbox({"DATAFORSEO_LOGIN":"mock","DATAFORSEO_PASSWORD":"secret"},fake)
        self.assertEqual(r["cost_usd"],0)
        self.assertNotIn("RAW",json.dumps(r))
        with self.assertRaises(ValueError):
            smoke.sandbox({"DATAFORSEO_LOGIN":"mock","DATAFORSEO_PASSWORD":"secret"},
                          lambda *_: {"status_code":20000,"cost":0.1,"tasks":[]})

    def test_gsc_requires_exact_readonly_scope(self):
        env={"GSC_OAUTH_CLIENT_ID":"id","GSC_OAUTH_CLIENT_SECRET":"secret","GSC_OAUTH_REFRESH_TOKEN":"refresh"}
        calls=[]
        def fake(url,data,headers):
            calls.append(url)
            if url == smoke.TOKEN_URL:
                self.assertIn(b"grant_type=refresh_token",data)
                return {"scope":smoke.READONLY_SCOPE,"access_token":"fake","token_type":"Bearer"}
            self.assertEqual(headers["Authorization"],"Bearer fake")
            self.assertEqual(json.loads(data)["dimensions"],[])
            return {"rows":[{"private":"not exported"}]}
        outcome=smoke.gsc(env,dt.date(2026,12,19),fake)
        self.assertEqual(len(calls),2)
        self.assertIn("sc-domain%3Acookandcollect.eu",calls[1])
        self.assertNotIn("not exported",json.dumps(outcome))
        with self.assertRaises(ValueError):
            smoke.gsc(env,dt.date(2026,12,19),lambda *_: {"scope":smoke.READONLY_SCOPE+" broad","access_token":"fake","token_type":"Bearer"})

class DurableCAS(unittest.TestCase):
    def test_race_restart_idempotency_and_sanitize(self):
        state={"schema":1,"project":"cook-and-collect","runs":{}}
        version=1
        interfering_write=True
        def fake(method,url,payload=None):
            nonlocal state,version,interfering_write
            if method=="GET":
                self.assertTrue(url.endswith("ref=seo-opportunity-state"))
                return {"sha":f"{version:040x}","encoding":"base64",
                        "content":base64.b64encode(json.dumps(state).encode()).decode()}
            self.assertEqual(payload["branch"],cas.BRANCH)
            if interfering_write:
                state["runs"]["other"]={"status":"READY","operation_id":"b","attempt":1}
                interfering_write=False
                version+=1
                raise cas.Conflict()
            if payload["sha"] != f"{version:040x}":
                raise cas.Conflict()
            state=json.loads(base64.b64decode(payload["content"]))
            version+=1
        self.assertEqual(cas.Store(fake).transition("one",None,"READY","one-ready"),"APPLIED")
        self.assertIn("other",state["runs"])
        self.assertEqual(cas.Store(fake).transition("one",None,"READY","one-ready"),"IDEMPOTENT")
        self.assertEqual(cas.Store(fake).transition("one","READY","PROCESSING","worker-one"),"APPLIED")
        self.assertEqual(cas.Store(fake).transition("one","READY","PROCESSING","worker-two"),"STATE_MOVED")
        self.assertEqual(cas.Store(fake).transition("one","PROCESSING","FAILED","worker-fail"),"APPLIED")
        self.assertEqual(cas.Store(fake).transition("one","FAILED","READY","retry-ready"),"APPLIED")
        self.assertEqual(state["runs"]["one"]["attempt"],2)
        state["runs"]["one"]["raw_payload"]="SECRET"
        with self.assertRaises(ValueError):
            cas.Store(fake).snapshot()
        with self.assertRaises(ValueError):
            cas.Store(fake).transition("customer@example.com",None,"READY","refuse")

if __name__=="__main__":
    unittest.main()
