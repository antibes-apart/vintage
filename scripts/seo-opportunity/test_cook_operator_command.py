from copy import deepcopy
from datetime import datetime, timezone, timedelta
from pathlib import Path
from unittest import TestCase
import cook_operator_command as p

NOW=datetime(2026,12,24,2,34,tzinfo=timezone.utc)
CYCLE="cook-thursday-2026-12-24"

class Operator(TestCase):
    def setUp(self):
        self.who={"login":p.OWNER,"id":p.OWNER_ID}
        timestamp=(NOW-timedelta(seconds=10)).isoformat()
        self.event={"action":"created","repository":{"id":p.REPO_ID,"full_name":p.REPO},"sender":self.who,
                    "issue":{"number":p.ISSUE,"id":p.ISSUE_ID,"locked":True},
                    "comment":{"body":"/cook-seo gsc "+CYCLE,"user":self.who,"id":123,"created_at":timestamp,
                               "updated_at":timestamp,"author_association":"OWNER"}}
        self.env={"GITHUB_REPOSITORY":p.REPO,"GITHUB_REF":"refs/heads/main","GITHUB_EVENT_NAME":"issue_comment",
                  "GITHUB_ACTOR":p.OWNER,"GITHUB_RUN_ATTEMPT":"1","GITHUB_WORKFLOW_REF":p.GSC_REF,
                  "GITHUB_SHA":"a"*40,"GITHUB_WORKFLOW_SHA":"a"*40,"GITHUB_RUN_ID":"111"}

    def validate(self,stage="gsc",now=NOW):
        return p.command(self.env,stage,now=now,event=self.event)

    def test_dot_chooses_exactly_one_independent_stage(self):
        self.assertEqual(self.validate()["cycle"],CYCLE)
        self.env["GITHUB_WORKFLOW_REF"]=p.PAID_REF
        with self.assertRaises(ValueError): self.validate("research")
        self.event["comment"]["body"]="/cook-seo research "+CYCLE+" "+"b"*40+" "+"c"*64
        self.assertEqual(self.validate("research")["plan_commit"],"b"*40)
        self.env["GITHUB_WORKFLOW_REF"]=p.GSC_REF
        with self.assertRaises(ValueError): self.validate()

    def test_fails_closed_for_other_users_issues_events_and_payloads(self):
        wanted=deepcopy(self.event)
        for key,val,extra in [("action","edited",None),("locked",False,"issue"),("id",1,"issue"),
                              ("id",1,"repository"),("updated_at","2026-12-25T00:00:00+00:00","comment"),
                              ("author_association","COLLABORATOR","comment"),("body","/cook-seo gsc "+CYCLE+"\n$HOME","comment"),
                              ("sender",{"login":p.OWNER,"id":1},None)]:
            self.event=deepcopy(wanted)
            (self.event if extra is None else self.event[extra])[key]=val
            with self.assertRaises(ValueError): self.validate()
        self.event=wanted
        with self.assertRaises(ValueError): self.validate(now=NOW+timedelta(minutes=21))
        self.env["GITHUB_RUN_ATTEMPT"]="2"
        with self.assertRaises(ValueError): self.validate()

    def test_workflows_never_chain_or_schedule(self):
        root=Path(__file__).resolve().parents[2]/".github/workflows"
        gsc=(root/"cook-monday-research.yml").read_text()
        paid=(root/"cook-regular-reviewed-research.yml").read_text()
        for candidate in (gsc,paid):
            self.assertNotIn("workflow_run:",candidate)
            self.assertNotIn("schedule:",candidate)
            self.assertNotIn("actions: write",candidate)
        paid_body=paid.split("  private_research:")[1]
        gsc_body=gsc.split("  gsc:")[1].split("  select:")[0]
        self.assertIn("/cook-seo research ",paid_body)
        self.assertNotIn("/cook-seo gsc ",paid_body)
        self.assertIn("/cook-seo gsc ",gsc_body)
        self.assertNotIn("DATAFORSEO_",gsc_body)
