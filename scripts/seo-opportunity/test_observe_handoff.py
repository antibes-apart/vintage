import copy
import hashlib
import pathlib
import tempfile
import unittest

import handoff_rehearsal as handoff
import observe_handoff as observer

class Observer(unittest.TestCase):
    def setUp(self):
        self.head="a"*40
        self.run={"id":123,"head_sha":self.head,"path":observer.PATH,"status":"completed",
                  "conclusion":"success","run_attempt":3,
                  "repository":{"full_name":observer.REPO},"event":"pull_request"}
        self.row={"id":421,"name":observer.NAME,"expired":False,"digest":"sha256:"+"b"*64,
                  "size_in_bytes":864,"workflow_run":{"id":123,"head_sha":self.head,
                                    "repository_id":observer.REPO_ID,"head_repository_id":observer.REPO_ID}}
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.ready=pathlib.Path(self.temp.name)/"ready.json"
        self.data={"run_id":"handoff-123-3","ready_at":"2026-12-19T02:17:00+01:00",
                   "candidate_ids":["FR:fr:bord-compare-reviewed"],
                   "canonical_format":"cook-fixture-ready/1","paid_requests":0,
                   "publish_enabled":False,"dispatch_enabled":False}

    def selection(self,row=None,run=None):
        return observer.select("123","421",self.head,run or self.run,
                               {"artifacts":[row or self.row]})

    def test_exact_selection_and_shape_rejects_live_or_unsafe_inputs(self):
        self.assertEqual(self.selection()["fixture_id"],"handoff-123-3")
        for patch in ({"path":".github/workflows/live.yml"},{"conclusion":"failure"},{"id":124},
                      {"head_sha":"c"*40},{"event":"schedule"},{"run_attempt":True}):
            with self.assertRaises(ValueError):
                self.selection(run={**self.run,**patch})
        for patch in ({"name":"live-query-export"},{"expired":True},{"size_in_bytes":129*1024},
                      {"id":423},{"digest":"bad"},{"workflow_run":{**self.row["workflow_run"],"head_repository_id":111}}):
            with self.assertRaises(ValueError):
                self.selection(row={**self.row,**patch})

    def write(self,doc):
        raw=handoff.packed(doc)
        self.ready.write_bytes(raw)
        return hashlib.sha256(raw).hexdigest()

    def test_observes_ready_only_and_never_uses_sqlite(self):
        digest=self.write(self.data)
        (self.ready.parent/"state.sqlite").write_text("cannot be opened by observer")
        outcome=observer.inspect(self.selection(),digest,self.ready)
        self.assertEqual(outcome["candidate_count"],1)
        self.assertEqual(outcome["status"],"PASS")
        self.assertFalse(outcome["publish_enabled"])
        self.assertFalse(outcome["dispatch_enabled"])
        self.assertNotIn("bord-compare-reviewed",str(outcome))

    def test_rejects_digest_wrong_attempt_and_unreviewed_shape(self):
        with self.assertRaises(ValueError):
            observer.inspect(self.selection(),"1"*64,self.ready if self.write(self.data) else None)
        for patch in ({"run_id":"handoff-123-2"},{"paid_requests":1},{"publish_enabled":True},
                      {"raw_query":"DONT_EXPORT"},{"candidate_ids":["unapproved"]}):
            with self.assertRaises(ValueError):
                observer.inspect(self.selection(),self.write({**self.data,**patch}),self.ready)

if __name__=="__main__":
    unittest.main()
