import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import Mock, patch

import labs_trial_check as trial
from labs_reconciliation import Gap
from utc_backstop import exposure

IDS = ("11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222")
ENV = dict(GITHUB_EVENT_NAME="workflow_dispatch", GITHUB_REPOSITORY=trial.REPO,
           GITHUB_REF="refs/heads/main", GITHUB_RUN_ATTEMPT="1",
           GITHUB_WORKFLOW_REF=trial.WORKFLOW, GITHUB_SHA="a"*40, APPROVED_SHA="a"*40,
           ACK="CHECK_TWO_TRIALS", DATAFORSEO_LOGIN="fake-login", DATAFORSEO_PASSWORD="fake-secret")
ECHO = "fake-secret\n::warning::untrusted\n::set-output name=x::never"


def response():
    tasks = []
    for ident, query, window in zip(IDS,trial.queries(),trial.WINDOWS):
        row = dict(id=ident, url=trial.PATH, status="20000", cost=0.01440,
                   datetime_posted=trial.instant(window[0]).strftime(trial.FORMAT),
                   datetime_done=trial.instant(window[1]).strftime(trial.FORMAT),
                   metadata=dict(api=trial.LABS, function="keyword_ideas", se_type="google",
                                 keywords=[ECHO]))
        tasks.append(dict(cost=0, status_code=20000, result_count=1, result=[row],
                          path=["v3",trial.LABS,"id_list"], status_message=ECHO,
                          data=dict(query, api=trial.LABS,function="id_list")))
    return dict(cost=0,status_code=20000,tasks_count=2,tasks_error=0,tasks=tasks,status_message=ECHO)


class TrialTests(unittest.TestCase):
    def setUp(self):
        transport = patch.object(trial.http.client, "HTTPSConnection")
        self.https = transport.start()
        self.addCleanup(transport.stop)
        self.conn = self.https.return_value
        self.resp = self.conn.getresponse.return_value
        self.resp.status = 200

    def run_check(self, obj=None, *, env=ENV, raw=None, length=None):
        data = json.dumps(response() if obj is None else obj).encode() if raw is None else raw
        self.resp.getheader.side_effect = {"Content-Type":"application/json",
                                          "Content-Length":str(len(data) if length is None else length)}.get
        self.resp.read.return_value = data
        stdout, stderr = io.StringIO(), io.StringIO()
        with patch.object(trial,"ENABLED",True), patch.object(trial.os,"environ",env), \
                patch.object(trial,"datetime") as clock, contextlib.redirect_stdout(stdout), \
                contextlib.redirect_stderr(stderr):
            clock.now.return_value = trial.instant("13:00:00")
            code = trial.main()
        outcome = json.loads(stdout.getvalue())
        self.assertEqual(stderr.getvalue(),"")
        self.assertIn(outcome,[dict(outcome="HOLD",matched=0),dict(outcome="CORROBORATED",matched=2),
                               dict(outcome="ID_MATCH",matched=2)])
        self.assertEqual(code,int(outcome["outcome"]=="HOLD"))
        return outcome["outcome"]

    def test_manual_off_and_untrusted_contexts(self):
        self.assertFalse(trial.ENABLED)
        self.assertEqual(trial.check(ENV),trial.HOLD)
        workflow = (Path(trial.__file__).resolve().parents[2]/".github/workflows/cook-labs-trial-check.yml").read_text()
        self.assertIn("false &&",workflow)
        for forbidden in ("upload-artifact","pull_request","schedule:","workflow_call"):
            self.assertNotIn(forbidden,workflow)
        checked = []
        class Public(dict):
            def __getitem__(self, key):
                checked.append(key)
                return super().__getitem__(key)
            def get(self,key,*args):
                checked.append(key)
                return super().get(key,*args)
        for key, value in (("ACK","DISABLED"),("GITHUB_EVENT_NAME","push"),
                           ("GITHUB_REF","refs/heads/work"),("GITHUB_RUN_ATTEMPT","2"),
                           ("GITHUB_REPOSITORY","other/repo"),("GITHUB_WORKFLOW_REF","wrong"),
                           ("APPROVED_SHA","b"*40)):
            self.assertEqual(self.run_check(env=Public({**ENV,key:value})),"HOLD")
        with patch.object(trial, "ENABLED", True), patch.object(trial, "datetime") as clock:
            clock.now.return_value = trial.instant("12:02:06") + trial.timedelta(days=28)
            self.assertEqual(trial.check(Public(ENV)), trial.HOLD)
        self.assertFalse(any(k.startswith(("TRIAL_","DATAFORSEO_")) for k in checked))
        self.https.assert_not_called()
        process = subprocess.run([sys.executable,"-I","-S","-B",trial.__file__],
                                 capture_output=True,env=ENV)
        self.assertEqual((process.returncode,process.stderr),(1,b""))
        self.assertEqual(json.loads(process.stdout),dict(outcome="HOLD",matched=0))

    def test_fixed_post_no_echo_and_timing_only(self):
        self.assertEqual(self.run_check(),"CORROBORATED")
        self.https.assert_called_once_with("api.dataforseo.com",timeout=10)
        self.conn.request.assert_called_once()
        method,path,body,_ = self.conn.request.call_args.args
        self.assertEqual((method,path),("POST","/v3/dataforseo_labs/id_list"))
        queries=json.loads(body)
        self.assertEqual(queries,trial.queries())
        self.assertEqual([(q["datetime_from"][11:19],q["datetime_to"][11:19]) for q in queries],
                         [("12:02:05","12:02:09"),("12:34:18","12:34:22")])
        self.assertTrue(all(q["limit"]==2 and q["include_metadata"] for q in queries))
        self.conn.close.assert_called_once()

    def test_exact_or_hold_without_downgrade(self):
        self.assertEqual(self.run_check(env=dict(ENV,TRIAL_A=IDS[0],TRIAL_B=IDS[1])),"ID_MATCH")
        self.assertEqual(self.run_check(env=dict(ENV,TRIAL_A=IDS[1],TRIAL_B=IDS[0])),"HOLD")
        self.assertEqual(self.run_check(env=dict(ENV,TRIAL_A=IDS[0])),"HOLD")
        self.assertEqual(self.conn.request.call_count,2)

    def test_redirect_timeout_and_truncation(self):
        for status in (301,302,307,308,403,500):
            self.resp.status=status
            self.assertEqual(self.run_check(),"HOLD")
        self.resp.status=200
        self.assertEqual(self.run_check(length=20000),"HOLD")
        self.assertEqual(self.run_check(raw=b"{"*260000),"HOLD")
        self.assertEqual(self.run_check(raw=b'{"cost":0,"cost":1}'),"HOLD")
        self.resp.read.side_effect=TimeoutError(ECHO)
        self.assertEqual(self.run_check(),"HOLD")
        self.assertEqual(self.conn.request.call_count,10)
        self.assertEqual(self.conn.close.call_count,10)

    def test_ambiguous_provider_metadata_and_costs(self):
        for target,key,value in [
            ("root","cost",0.01),("root","status_code",50000),("root","tasks_error",1),("root","tasks_count",1),
            ("task","cost",0.01),("task","status_code",40000),("task","truncated",True),
            ("task","result_count",2),("row","cost",0),("row","cost",0.014401),
            ("row","id",IDS[0]),("row","url","wrong"),("row","status","pending"),
            ("row","datetime_posted","2026-12-20 12:34:18 +00:00"),
            ("row","datetime_done","2026-12-20 12:34:21 +00:00")]:
            obj=response()
            task=obj["tasks"][1]
            {"root":obj,"task":task,"row":task["result"][0]}[target][key]=value
            self.assertEqual(self.run_check(obj),"HOLD")
        for n in (0,2,3):
            obj=response()
            task=obj["tasks"][1]
            task["result"] *= n
            task["result_count"]=n
            self.assertEqual(self.run_check(obj),"HOLD")


class BackstopTests(unittest.TestCase):
    def test_full_month_boundary_and_dst(self):
        early=trial.datetime(2025,1,1,tzinfo=trial.UTC)
        for month,dates in ((2,29),(3,32),(4,31),(10,32),(12,32)):
            for cap in (310000,320000):
                r=exposure(2026,month,cap,effective=early,uninterrupted=True,unsettled=0)
                self.assertEqual(r["utc_dates"],dates)
                self.assertEqual(r["arithmetic_within_limit"],dates*cap<=10_000_000)
                self.assertFalse(r["paid_enabled"])
        self.assertEqual(exposure(2026,12,310000,effective=early,uninterrupted=True,
                                  unsettled=0)["upper_micros"],9_920_000)
        self.assertEqual(r["upper_micros"],10_240_000)

    def test_midmonth_requires_authoritative_opening(self):
        params=dict(effective=trial.instant("13:00:00"),uninterrupted=True,prior=6_200_000,
                    remaining=3_800_000,authoritative=True,unsettled=90_000)
        result=exposure(2026,12,310000,**params)
        self.assertEqual((result["utc_dates"],result["upper_micros"]),(12,10_010_000))
        self.assertFalse(result["arithmetic_within_limit"])
        for key,value in (("prior",None),("unsettled",None),("remaining",50_000_000),
                          ("authoritative",False),("uninterrupted",False)):
            with self.assertRaises(Gap):
                exposure(2026,12,310000,**{**params,key:value})
