"""No credentials or real requests; exercise the ordinary production route through fixtures."""
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import json
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch, MagicMock

import cook_regular_reviewed_research as engine
from cook_keyword_ideas_offline import compile_reviewed_keyword_ideas
from cook_reviewed_seed_handoff import VerifiedReviewedKeywordInputs

NOW=datetime(2026,12,24,2,34,tzinfo=timezone.utc)
CYCLE="cook-thursday-2026-12-24"
S="a"*40
PIN="a"*64
QUOTE=14_400

class Storage:
    def __init__(self):
        self.items={}
    def put(self,path,obj):
        if path in self.items:
            raise ValueError("duplicate create-only claim")
        self.items[path]=json.loads(json.dumps(obj))
        return {"storage_commit":S,"sha256":PIN}
    def read(self,*args):
        raise AssertionError("incorrectly read without fixture")

class Flow(TestCase):
    def setUp(self):
        self.store=Storage()
        self.now=NOW
        self.here={"date_paris":"2026-12-24","workflow_commit":S,"run_id":"1000"}
        self.source={**self.here,"run_id":"999"}
        self.env={"TARGET_CYCLE":CYCLE,"GITHUB_WORKFLOW_REF":engine.WORKFLOW,"GITHUB_WORKFLOW_SHA":S,
                  "PLAN_SHA256":PIN,"PLAN_COMMIT":S,"PROPOSAL_COMMIT":S,"PROPOSAL_SHA256":PIN,
                  "REVIEW_COMMIT":S,"REVIEW_SHA256":PIN,"GITHUB_TOKEN":"fixture token","GITHUB_SHA":S,"GITHUB_RUN_ID":"1000"}
        self.doc={"schema":"cook-regular-reviewed-plan/1","cycle":CYCLE,"runtime_commit":S,
                  "source_identity":self.source,"proposal_commit":S,"proposal_sha256":PIN,"review_commit":S,
                  "review_sha256":PIN,"website_commit":S,"deployment_run":"123","quote_commit":S,
                  "quote_sha256":PIN,"reviewed_at_utc":(NOW-timedelta(minutes=2)).isoformat(),
                  "expires_utc":(NOW+timedelta(minutes=13)).isoformat(),"max_cost_micro_usd":500_000}
        locales=(("BE","fr"),("GB","en"))
        plan=compile_reviewed_keyword_ideas(("fictional maker service","fictional maker set"),locales=locales)
        self.selection=VerifiedReviewedKeywordInputs("999",S,CYCLE,S,PIN,(
            "https://cookandcollect.eu/fr/collection/fixture-a.html",
            "https://cookandcollect.eu/en/collection/fixture-b.html"),plan,locales)
        self.authorize=MagicMock(return_value="Basic fixture")
        self.balance=MagicMock(return_value=4*QUOTE)
        self.money=Decimal("0.01440")
        self.transport=MagicMock(side_effect=self.reply)
        self.evidence=MagicMock(return_value={"deployment_attempt":2,"public_host_verified":False})
        self.root="paid-research/cook/"+CYCLE

    def reply(self,payload,authorization):
        self.assertIn(self.root+"/claim.json",self.store.items)
        body=json.loads(payload)[0]
        self.assertEqual(authorization,"Basic fixture")
        return {"status_code":20000,"cost":self.money,"tasks_count":1,"tasks_error":0,"tasks":[{
            "status_code":20000,"cost":self.money,"result_count":1,"result":[{
            "se_type":"google","seed_keywords":body["keywords"],"location_code":body["location_code"],
            "language_code":body["language_code"],"items_count":0,"offset":0,"items":None}]}]}

    def call(self,enabled=True):
        with patch.object(engine,"command",side_effect=None if enabled else ValueError("unverified Cook operator command"),
            return_value={"date":self.now.astimezone(engine.PARIS).date().isoformat(),"cycle":CYCLE,"plan_commit":S,"plan_sha256":PIN}), \
             patch.object(engine,"verify_source_for",return_value=(self.here,self.source)), \
             patch.object(engine,"private_json",return_value=self.doc),patch.object(engine,"prepare_review",return_value=self.selection), \
             patch.object(engine,"validate_quote"):
            return engine.run(self.env,clock=lambda:self.now,storage=lambda _:self.store,transport=self.transport,
                read_balance=self.balance,authorize=self.authorize,verify=self.evidence,checkout_sha=S)

    def test_exactly_once_coupled_transports_and_private_result(self):
        self.assertEqual(self.call(),{"paid_requests":2,"actual_cost_micro_usd":28_800})
        locations=[json.loads(c.args[0])[0]["location_code"] for c in self.transport.call_args_list]
        self.assertEqual(locations,[2056,2826])
        report,=[p for p in self.store.items if p.endswith("reviewed-keyword-ideas.json")]
        self.assertEqual([x["market"] for x in self.store.items[report]["research"]],["BE","GB"])
        outcome=self.store.items[self.root+"/outcome.json"]
        self.assertEqual((outcome["status"],outcome["actual_cost_micro_usd"]),("SETTLED",28_800))
        with self.assertRaisesRegex(ValueError,"duplicate"):
            self.call()
        self.assertEqual(self.transport.call_count,2)

    def test_readback_balance_reduces_the_batch_without_changing_review_order(self):
        self.balance.return_value=QUOTE+1
        self.assertEqual(self.call()["paid_requests"],1)
        self.assertEqual(json.loads(self.transport.call_args.args[0])[0]["location_code"],2056)
        claim=self.store.items[self.root+"/claim.json"]
        self.assertEqual((claim["planned_requests"],claim["reviewed_requests"]),(1,2))

    def test_disabled_gate_wrong_cycle_or_stale_content_holds_before_auth(self):
        with self.assertRaisesRegex(ValueError,"unverified Cook operator"):
            self.call(False)
        self.now=NOW+timedelta(days=1)
        with self.assertRaisesRegex(ValueError,"Paris cycle"):
            self.call()
        self.now=NOW
        self.evidence.side_effect=ValueError("deployment unverified")
        with self.assertRaisesRegex(ValueError,"deployment unverified"):
            self.call()
        self.authorize.assert_not_called()
        self.transport.assert_not_called()

    def test_uncertain_charge_prevents_another_paid_call(self):
        self.transport.side_effect=TimeoutError()
        with self.assertRaises(TimeoutError):
            self.call()
        with self.assertRaisesRegex(ValueError,"duplicate"):
            self.call()
        self.transport.assert_called_once()
        outcome=self.store.items[self.root+"/outcome.json"]
        self.assertEqual(outcome["status"],"UNCERTAIN")
        self.assertIsNone(outcome["actual_cost_micro_usd"])

    def test_workflow_uses_existing_environment_but_never_captures_pr_credentials(self):
        w=(Path(__file__).resolve().parents[2]/".github/workflows/cook-regular-reviewed-research.yml").read_text()
        test,paid=w.split("  private_research:",1)
        self.assertNotIn("secrets.",test)
        self.assertIn("github.event_name == 'issue_comment'",paid)
        self.assertIn("/cook-seo research ",paid)
        self.assertNotIn("workflow_run:",w)
        self.assertIn("environment: seo-opportunity-sandbox",paid)
        self.assertNotIn("schedule:",w)


class Numbered(TestCase):
    """Exercise the actual locked issue command, immutable reads and paid parser."""
    def setUp(self):
        import cook_operator_command as op
        from test_cook_operator_command import Operator
        from cook_private_report import directory
        from cook_keyword_ideas_paid_adapter import QUOTE_FILE, ENDPOINT
        self.fixture=Flow()
        self.fixture.setUp()
        operator=Operator()
        operator.setUp()
        self.event=operator.event
        self.env={**self.fixture.env,**operator.env,"GITHUB_WORKFLOW_REF":op.PAID_REF}
        self.source=dict(self.fixture.source,attempt=1,schema_version=1,project="cook-and-collect",source_repo=op.REPO)
        self.root=directory(self.source)
        self.base=self.fixture.root
        self.items=self.fixture.store.items
        self.snapshots={}
        self.fixture.store.put=self.put
        self.fixture.store.read=lambda path,commit:self.snapshots[commit][path]
        self.previous=[]
        self.labels=["copper","enamel","porcelain","glass"]
        self.phrases=["fictional "+label+" service" for label in self.labels]
        ranked=[dict(phrase=p,market="FR",language="fr",evidence=[{"record":"fixture"}],
                     observed_landing_page="https://cookandcollect.eu/fr/guides/example.html") for p in self.phrases]
        plan=dict(schema="cook-private-seed-plan/1",endpoint="keyword_ideas/live",market="FR",language="fr",
                  location_code=2250,mode="review_only_no_spend",paid_dispatch_enabled=False,ranked_seeds=ranked)
        disc=self.put(self.root+"/discovery.json",dict(identity=self.source,selection=dict(
            paid_requests=0,primary_seed_plan=plan)))
        self.gsc=self.put(self.root+"/search-console.json",dict(identity=self.source,
            captured_at_utc=NOW.isoformat(),provider="search-console",data_kind="live-finalized",property="sc-domain:cookandcollect.eu",
            data=dict(dimensions=["query","page","country","device"],final_through="2026-12-22",
                      periods={"week":dict(start="2026-12-16",end="2026-12-22",at_limit=False,rows=[])})))
        prop=self.put(self.root+"/proposal-receipt.json",dict(schema="cook-private-proposal-receipt/1",
            identity=self.source,paid_requests=0,gsc_commit=self.gsc["storage_commit"],discovery_commit=disc["storage_commit"],
            discovery_sha256=disc["sha256"]))
        quote=self.put(QUOTE_FILE,dict(schema="cook-keyword-ideas-price/1",currency="USD",base_micro_usd=12000,
            endpoint=ENDPOINT,per_result_micro_usd=120,observed_at_utc=NOW.isoformat()))
        self.doc=dict(self.fixture.doc,source_identity=self.source,reviewed_at_utc=NOW.isoformat(),
            proposal_commit=prop["storage_commit"],proposal_sha256=prop["sha256"],
            quote_commit=quote["storage_commit"],quote_sha256=quote["sha256"])
        self.conclusion="success"

    def put(self,path,data):
        from cook_private_report import encode,receipt
        if path in self.items:
            raise ValueError("duplicate claim")
        self.items[path]=data
        commit=f"{len(self.items):040x}"
        self.snapshots[commit]={k:encode(v) for k,v in self.items.items()}
        return receipt(path.split("/")[-1],commit,self.snapshots[commit][path])

    def api(self,token,path):
        from cook_reviewed_seed_handoff import WORKFLOW
        who=self.event["sender"]
        run=path.split("/")[3]
        gsc=run=="999"
        if "/jobs?" in path:
            names=("test","gsc","select","research") if gsc else ("test","private_research")
            return dict(total_count=len(names),jobs=[dict(name=k,status="completed",head_sha=S,run_attempt=1,
                run_id=int(run),conclusion="skipped" if k=="research" else "success") for k in names])
        return dict(id=int(run),updated_at=NOW.isoformat(),run_attempt=1,event="issue_comment",head_branch="main",actor=who,triggering_actor=who,
            path=WORKFLOW if gsc else ".github/workflows/cook-regular-reviewed-research.yml",head_sha=S,
            repository=self.event["repository"],status="completed",conclusion="success" if gsc else self.conclusion)

    def launch(self,n,seed=None,intent=None,approved_seed=None):
        from copy import deepcopy
        idx=(n or 1)-1
        suffix=f"-r{n}" if n else ""
        root=self.base+(f"/round-{n}" if n else "")
        review=self.put(self.root+"/reviews/"+CYCLE+suffix+".json",dict(schema="cook-private-reviewed-seeds/1",
            purpose="dot_review_no_spend",source_identity=self.source,cycle=CYCLE,market="FR",language="fr",
            proposal_commit=self.doc["proposal_commit"],proposal_sha256=self.doc["proposal_sha256"],
            paid_dispatch_authorized=False,round=n,approved_seeds=[approved_seed or dict(phrase=seed or self.phrases[idx],
            review_reason="Current evidence supports the proposed question")]))
        doc=dict(self.doc,review_commit=review["storage_commit"],review_sha256=review["sha256"])
        if n:
            doc.update(schema="cook-regular-reviewed-plan/2",round=n,prior=deepcopy(self.previous),questions=[
                dict(intent=intent or self.labels[idx]+" identification",distinct_approved=True,
                     question="Which marks identify "+self.labels[idx]+" service?",
                     material_gain="Decide whether the archive needs identification guidance")])
        pin=self.put(root+"/plan.json",doc)
        number=f"{n} " if n else ""
        self.event["comment"]["body"]=f"/cook-seo research {CYCLE} {number}{pin['storage_commit']} {pin['sha256']}"
        self.env["GITHUB_RUN_ID"]=str(1000+(n or 0))
        result=self.execute()
        if n:
            import hashlib
            commit=f"{len(self.items):040x}"
            raw=self.snapshots[commit][root+"/outcome.json"]
            self.previous.append(dict(run_id=self.env["GITHUB_RUN_ID"],commit=commit,sha256=hashlib.sha256(raw).hexdigest()))
        return result

    def execute(self):
        f=self.fixture
        with patch("cook_reviewed_seed_handoff.github_json",self.api),patch.object(engine,"github_json",self.api):
            return engine.run(self.env,clock=lambda:NOW,storage=lambda _:f.store,transport=f.transport,
                read_balance=f.balance,authorize=f.authorize,verify=f.evidence,checkout_sha=S,event=self.event)

    def test_three_then_stop(self):
        for n in (1,2,3):
            self.assertEqual(self.launch(n)["actual_cost_micro_usd"],QUOTE)
            self.assertEqual(self.items[self.base+f"/round-{n}/outcome.json"]["cycle_micro_usd"],QUOTE*n)
        with self.assertRaisesRegex(ValueError,"duplicate"): self.execute()
        with self.assertRaisesRegex(ValueError,"operator"): self.launch(4)
        self.assertEqual(self.fixture.transport.call_count,3)

    def test_native_discovery_rounds_keep_receipt_scope_and_cumulative_budget(self):
        from cook_reviewed_seed_handoff import DISCOVERY_DISPOSITION
        url="https://cookandcollect.eu/en/archive/fictional-oval-cocotte.html"
        record="archive/fictional-oval-cocotte/info.json"
        fact={"title":"Fictional oval cocotte","record":record,"reference_route":url}
        def seed(market,language,phrase,anchor):
            return dict(phrase=phrase,disposition=DISCOVERY_DISPOSITION,
                review_reason="Review a materially distinct native-market identification question.",
                canonical=url,stock_or_archive_record=record,website_commit=S,intent="identify_date",gsc_period="week",
                gsc_sha256=self.gsc["sha256"],market=market,language=language,evidence_language="en",
                evidence_phrase="identify fictional oval cocotte",native_review="agent_reviewed_native_intent",
                distinct_question="Native identification question for "+market,
                semantic_anchors=[dict(native=anchor,evidence="fictional cocotte")],
                market_observation="not_observed_in_returned_market_rows")
        examples=(seed("DE","de","fictional bräter erkennen","fictional bräter"),
                  seed("NL","nl","fictional braadpan herkennen","fictional braadpan"),
                  seed("RO","ro","fictional oală identificare","fictional oală"))
        with patch("cook_reviewed_seed_handoff.archive_evidence",return_value=[fact]):
            for n,entry in enumerate(examples,1):
                self.assertEqual(self.launch(n,approved_seed=entry)["actual_cost_micro_usd"],QUOTE)
                self.assertEqual(self.items[self.base+f"/round-{n}/outcome.json"]["cycle_micro_usd"],n*QUOTE)
        reports=[v for k,v in self.items.items() if k.endswith("/reviewed-keyword-ideas.json")]
        self.assertEqual([x["research"][0]["market"] for x in reports],["DE","NL","RO"])
        self.assertTrue(all(x["research"][0]["research_only"] and x["research"][0]["canonical"] is None
                            and x["research"][0]["evidence_owner"]==url for x in reports))
        self.assertEqual(self.fixture.transport.call_count,3)

    def test_no_gap(self):
        with self.assertRaisesRegex(ValueError,"previous rounds"): self.launch(2)
        self.fixture.authorize.assert_not_called()

    def test_mixed_modes(self):
        for first,second in ((None,1),(1,None)):
            self.setUp()
            self.launch(first)
            with self.assertRaisesRegex(ValueError,"duplicate"): self.launch(second)
            self.assertEqual(self.fixture.transport.call_count,1)

    def test_duplicate_question_or_seed(self):
        for args in (dict(seed=self.phrases[0]),dict(intent="Identification CóPPER")):
            self.setUp()
            self.launch(1)
            with self.assertRaisesRegex(ValueError,"duplicate research"): self.launch(2,**args)
            self.assertEqual(self.fixture.authorize.call_count,1)

    def test_cumulative_reservation(self):
        self.launch(1)
        self.doc["max_cost_micro_usd"]=QUOTE
        with patch.object(engine,"CAP_MICRO_USD",2*QUOTE-1),self.assertRaisesRegex(ValueError,"budget"):
            self.launch(2)
        self.assertEqual(self.fixture.authorize.call_count,1)

    def test_unverified_history(self):
        for issue in ("job","digest","cost","status","report","pin"):
            self.setUp()
            self.launch(1)
            last=self.previous[0]
            if issue=="job": self.conclusion="failure"
            if issue=="digest": last["sha256"]="0"*64
            if issue=="pin": last["run_id"]="1234"
            if issue=="cost": self.items[self.base+"/round-1/outcome.json"]["actual_cost_micro_usd"]=0
            if issue=="status": self.items[self.base+"/round-1/outcome.json"]["status"]="UNCERTAIN"
            if issue=="report":
                path=next(k for k in self.items if k.endswith("reviewed-keyword-ideas.json"))
                self.items[path]["research"][0]["cost_micro_usd"]=0
            with self.subTest(issue=issue), self.assertRaises(ValueError): self.launch(2)
            self.assertEqual(self.fixture.authorize.call_count,1)

    def test_ambiguous_charge(self):
        self.fixture.transport.side_effect=TimeoutError()
        with self.assertRaises(TimeoutError): self.launch(1)
        self.assertEqual(self.items[self.base+"/round-1/outcome.json"]["status"],"UNCERTAIN")
        with self.assertRaisesRegex(ValueError,"duplicate"): self.execute()
        with self.assertRaises(ValueError): self.launch(2)
        self.assertEqual(self.fixture.transport.call_count,1)

    def test_competing_first_round_commands(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier, Lock
        f=self.fixture
        # Prepare a valid command without accepting any claim.
        with patch.object(self,"execute",side_effect=InterruptedError),self.assertRaises(InterruptedError):
            self.launch(1)
        barrier=Barrier(2,timeout=5)
        lock=Lock()
        def create(path,obj):
            if path.endswith("/claim.json"):
                barrier.wait()
            with lock:
                return self.put(path,obj)
        f.store.put=create
        def dispatch(run):
            try:
                engine.run(dict(self.env,GITHUB_RUN_ID=run),clock=lambda:NOW,storage=lambda _:f.store,
                    transport=f.transport,read_balance=f.balance,authorize=f.authorize,verify=f.evidence,
                    checkout_sha=S,event=self.event)
                return "settled"
            except ValueError as e:
                self.assertEqual(str(e),"duplicate claim")
                return "held"
        with patch("cook_reviewed_seed_handoff.github_json",self.api),ThreadPoolExecutor(2) as pool:
            self.assertCountEqual(pool.map(dispatch,["1010","1011"]),["settled","held"])
        f.transport.assert_called_once()


class CompactPagesProvenance(TestCase):
    def fixture(self, *, embedded=None, corrupt=False):
        from io import BytesIO
        from hashlib import sha256
        from zipfile import ZipFile
        from types import SimpleNamespace
        run, attempt = "123", 1
        pages = embedded if embedded is not None else {
            "id": 42, "name": "github-pages-123-1",
            "digest": "sha256:" + "b"*64, "size_in_bytes": 100}
        index = {"schema": "cook-pages-content-index/1", "repository": "antibes-apart/vintage",
                 "website_commit": S, "deployment_run": run, "deployment_attempt": attempt,
                 "pages_artifact": pages, "publication_authorized": False, "rows": {}}
        out = BytesIO()
        with ZipFile(out, "w") as archive:
            archive.writestr("cook-pages-content-index.json", json.dumps(index))
        blob = out.getvalue()
        meta = {"id": 43, "name": "cook-pages-content-123-1",
                "size_in_bytes": len(blob), "digest": "sha256:" + sha256(blob).hexdigest()}
        lookup = MagicMock(return_value=meta)
        selection = SimpleNamespace(private_owner_urls=(), locales=(), owner_languages=())
        def download(*_):
            return blob[:-1] + bytes([blob[-1] ^ 1]) if corrupt else blob
        def verify():
            return engine.verify_content({"website_commit": S, "deployment_run": run}, selection,
                "fixture", deploy=lambda *_: attempt, artifact=lookup, download=download)
        return verify, lookup, pages

    def test_compact_index_binds_transient_pages_artifact(self):
        verify, lookup, pages = self.fixture()
        result = verify()
        lookup.assert_called_once_with("fixture", "123", S, "cook-pages-content-123-1")
        self.assertEqual(result["pages"], pages)
        self.assertFalse(result["public_host_verified"])

    def test_rejects_wrong_embedded_pages_identity(self):
        verify, _, _ = self.fixture(embedded={"id": 42, "name": "github-pages-999-1",
            "digest": "sha256:" + "b"*64, "size_in_bytes": 100})
        with self.assertRaises(ValueError):
            verify()

    def test_rejects_corrupted_compact_archive(self):
        verify, _, _ = self.fixture(corrupt=True)
        with self.assertRaises(ValueError):
            verify()
