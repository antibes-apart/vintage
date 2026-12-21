from datetime import datetime, timezone
from unittest import TestCase
from unittest.mock import patch
from pathlib import Path
import base64
import json

import cook_fondue_proof as p

class Proof(TestCase):
    def setUp(self):
        self.parent="a"*40
        self.sha="b"*40
        self.blob="c"*40
        self.who={"login":p.OWNER,"id":p.OWNER_ID}
        self.event={"action":"completed","workflow_run":{"id":21},"repository":{"id":p.REPO_ID}}
        self.run={"id":21,"head_branch":p.BRANCH,"event":"push","run_attempt":1,"status":"completed",
                  "conclusion":"success","repository":{"id":p.REPO_ID},"head_repository":{"id":p.REPO_ID},
                  "path":p.REQUEST,"actor":self.who,"triggering_actor":self.who,"head_sha":self.sha}
        self.commit={"sha":self.sha,"parents":[{"sha":self.parent}],
                     "files":[{"filename":p.MARKER,"status":"added","sha":self.blob}]}
        self.pins={k:"d"*(40 if k.endswith("_COMMIT") else 64) for k in p.KEYS}
        data=json.dumps(self.pins).encode()
        self.marker={"type":"file","size":len(data),"encoding":"base64",
                     "content":base64.b64encode(data).decode(),"sha":self.blob}
        self.api=lambda _,path:{"/actions/runs/21":self.run,"/commits/"+self.sha:self.commit,
                          "/contents/"+p.MARKER+"?ref="+self.sha:self.marker}[path]

    def admit(self):
        return p.request_run(self.event,self.parent,"fixture",api=self.api)

    def test_exact_owner_event_and_opaque_marker(self):
        self.assertEqual(self.admit(),self.pins)

    def test_replay_wrong_actor_or_other_changed_files_do_not_pass(self):
        self.run["run_attempt"]=2
        with self.assertRaisesRegex(ValueError,"untrusted"): self.admit()
        self.run["run_attempt"]=1
        self.run["actor"]={"login":p.OWNER,"id":1}
        with self.assertRaisesRegex(ValueError,"untrusted"): self.admit()
        self.run["actor"]=self.who
        self.commit["files"].append({"filename":"index.html"})
        with self.assertRaisesRegex(ValueError,"more than"): self.admit()

    def test_time_is_only_this_one_day_and_not_the_expired_regular_window(self):
        valid=datetime(2026,12,21,6,0,tzinfo=timezone.utc)
        self.assertEqual(p.calendar(valid,p.CYCLE),valid)
        for day,hour in [(21,2),(21,17),(22,7)]:
            with self.assertRaisesRegex(ValueError,"expired"):
                p.calendar(datetime(2026,12,day,hour,0,tzinfo=timezone.utc),p.CYCLE)

    def test_last_deployment_is_reusable_only_when_public_content_unchanged(self):
        commit,current,run=p.KNOWN_SITE,self.parent,p.KNOWN_DEPLOY
        runpath="/actions/runs/"+run
        diff={"status":"ahead","merge_base_commit":{"sha":commit},"total_commits":2,
              "files":[{"filename":"scripts/seo-opportunity/cook_fondue_proof.py"}]}
        api={
            "/git/ref/heads/main":{"object":{"sha":current}},
            "/compare/"+commit+"..."+current+"?per_page=100":diff,
            runpath:{"id":int(run),"head_sha":commit,"head_branch":"main","path":p.DEPLOY_PATH,
                     "event":"push","status":"completed","conclusion":"success",
                     "repository":{"id":p.REPO_ID},"run_attempt":2},
            runpath+"/attempts/2/jobs?per_page=30":{"total_count":3,"jobs":[
                {"name":job,"conclusion":"success"} for job in ("tests / test","build","deploy")]}}
        args=("fixture",current,commit,run)
        self.assertEqual(p.deployed(*args,api=lambda _,k:api[k]),2)
        diff["files"].append({"filename":"catalog/lots/example.json"})
        with self.assertRaisesRegex(ValueError,"content changed"):
            p.deployed(*args,api=lambda _,k:api[k])

    def test_built_catalogue_supports_both_exact_available_owners(self):
        from cook_reviewed_seed_handoff import catalog_evidence, priority_intent
        from cook_dynamic_discovery import terms
        root=Path(__file__).resolve().parents[2]
        if not (root/"manifest.json").is_file():
            self.skipTest("local fixture checkout has no generated catalogue")
        phrase="service à fondue le creuset vintage"
        intent,words=priority_intent(phrase,"fr")
        self.assertEqual(intent,"buy")
        ids={"catalog:vintage-le-creuset-paon-fondue-set-made-in-france",
             "catalog:vintage-le-creuset-fondue-bourguignonne-set-6420-c"}
        found={r["record"] for r in catalog_evidence(root) if r["record"] in ids and words<=set(terms(r["title"]))}
        self.assertEqual(found,ids)

    def test_no_browser_or_secret_in_ingress(self):
        root=Path(__file__).resolve().parents[2]/".github/workflows"
        ingress=(root/"cook-fondue-proof-request.yml").read_text()
        relay=(root/"cook-fondue-proof.yml").read_text()
        self.assertIn("permissions: {}",ingress)
        self.assertNotIn("secrets.",ingress)
        self.assertNotIn("checkout",ingress)
        self.assertNotIn("schedule:",relay)
        self.assertNotIn("secrets.",relay.split("  proof:")[0])
        self.assertNotIn("workflow_run.head_sha",relay)
