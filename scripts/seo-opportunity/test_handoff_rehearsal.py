import concurrent.futures
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

import engine
import handoff_rehearsal as handoff

class HandoffTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=pathlib.Path(self.temp.name)
        self.db=self.root/"state.sqlite"
        self.artifact=self.root/"ready.json"

    def run_child(self,command,run="r1",ok=True,**args):
        invocation=[sys.executable,str(engine.HERE/"handoff_rehearsal.py"),"--db",str(self.db),command,"--run-id",run]
        for k,v in args.items():
            invocation.append("--"+k.replace("_","-"))
            if v is not True:
                invocation.append(str(v))
        proc=subprocess.run(invocation,capture_output=True,text=True)
        if not ok:
            self.assertNotEqual(proc.returncode,0,proc.stdout)
            self.assertFalse(proc.stdout,proc.stdout)
            return proc
        self.assertEqual(proc.returncode,0,proc.stderr)
        return json.loads(proc.stdout)

    def start_ready(self,run="r1",path=None,at="2026-12-19T02:17:00+01:00"):
        path=self.artifact if path is None else path
        self.run_child("start",run,at=at,estimate=15000)
        return self.run_child("ready",run,at=at,artifact=path)

    def claim(self,receipt,run="r1",path=None,consumer="consumer-one",at="2026-12-19T02:19:00+01:00",ok=True):
        return self.run_child("claim",run,ok=ok,sha256=receipt["sha256"],
                              canonical_review=engine.HERE/"fixtures/canonical-review.json",
                              artifact=self.artifact if path is None else path,consumer=consumer,at=at)

    def test_independent_processes_digest_match_and_raw_never_persistent(self):
        r=self.start_ready()
        raw=self.artifact.read_bytes()
        self.assertNotIn(b"synthetic unknown phrase no export",raw.lower())
        self.run_child("start","different",at="2026-12-19T02:17:00+01:00",estimate=1)
        self.claim(r,run="different",ok=False)
        self.artifact.write_bytes(raw+b"\n")
        self.claim(r,ok=False)
        self.artifact.write_bytes(raw)
        got=self.claim(r)
        self.assertEqual(set(got["candidates"]),{"FR:fr:plat-marque-32","FR:fr:bord-compare-reviewed"})
        self.assertFalse(got["publish_enabled"])
        self.assertFalse(got["dispatch_enabled"])
        self.assertEqual(self.claim(r)["result"],"IDEMPOTENT")
        self.claim(r,consumer="other",ok=False)
        completed=self.run_child("complete",consumer="consumer-one")
        self.assertEqual(completed["status"],"COMPLETED")
        self.assertFalse(completed["publication_verified"])
        self.assertNotIn(b"synthetic unknown phrase no export",self.db.read_bytes().lower())

    def test_simultaneous_consumers_cas_first_writer_wins(self):
        r=self.start_ready()
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            outcomes=list(pool.map(lambda name:self._race(r,name),["first","second"]))
        self.assertEqual(sorted(outcomes),["CLAIMED","REJECTED"])

    def _race(self,r,name):
        try:
            return self.claim(r,consumer=name)["result"]
        except AssertionError:
            return "REJECTED"

    def test_uncertain_retry_keeps_cost_and_late_success_does_not_replace_failure(self):
        at="2026-12-19T02:17:00+01:00"
        self.run_child("start",at=at,estimate=5_000_000)
        self.assertTrue(self.run_child("fail",at=at,uncertain=True)["reservation_held"])
        self.assertEqual(self.run_child("start",at=at,estimate=5_000_000)["result"],"IDEMPOTENT")
        self.run_child("start","retry-new",at=at,estimate=1,ok=False)
        self.run_child("ready",at=at,artifact=self.artifact,ok=False)
        self.assertEqual(self.run_child("settle",confirmed=3)["status"],"SETTLED")
        self.assertEqual(self.run_child("start","retry-new",at=at,estimate=1)["result"],"RESERVED")

    def test_newer_receipt_and_expired_receipt_fail_closed(self):
        old=self.start_ready()
        self.claim(old,at="2026-12-19T02:33:00+01:00",ok=False)
        newer=self.root/"newer.json"
        new=self.start_ready("r2",newer,"2026-12-19T02:18:00+01:00")
        self.claim(old,ok=False)
        self.assertEqual(self.claim(new,"r2",newer)["result"],"CLAIMED")

    def test_restart_after_ready_cas_without_artifact_is_recoverable(self):
        receipt=self.start_ready()
        self.artifact.unlink()
        self.claim(receipt,ok=False)
        retry=self.run_child("ready",at="2026-12-19T02:17:00+01:00",artifact=self.artifact)
        self.assertEqual(retry,receipt)
        self.assertEqual(self.claim(retry)["result"],"CLAIMED")

if __name__=="__main__":
    unittest.main()
