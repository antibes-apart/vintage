"""Repository-only reviews must not become origin or publication proof."""
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from io import BytesIO
import json
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import MagicMock, patch
from zipfile import ZipFile

from cook_dec21_single_keyword_pilot import repository_evidence as pilot_repository_evidence
from cook_pages_content_index import ContentSignals, named_artifact, pin_source
from cook_repository_evidence import FILE, author_checks, repository_evidence, validate_snapshot_index
from test_cook_budget_guard import MockStorage

URL="https://cookandcollect.eu/fr/archive/fixture.html"
NOW=datetime(2026,12,21,1,17,tzinfo=timezone.utc)
REL="fr/archive/fixture.html"

class RepositoryContent(TestCase):
    def setUp(self):
        self.store=MockStorage()
        self.source={"run_id":"100","workflow_commit":"a"*40,"attempt":1}
        self.inputs=SimpleNamespace(cycle="cook-monday-2026-12-21",review_commit="b"*40,review_sha256="b"*64,
                                   private_owner_urls=(URL,None),locales=(("FR","fr"),("FR","fr")))
        self.control={"site_evidence_commit":"c"*40,"website_commit":"d"*40,"deployment_run":"123"}
        self.pages={"id":1234,"name":"github-pages-123-1","digest":"sha256:"+"a"*64,"size_in_bytes":300000000}
        self.index={"schema":"cook-pages-content-index/1","repository":"antibes-apart/vintage","website_commit":"d"*40,
                    "deployment_run":"123","deployment_attempt":1,"pages_artifact":self.pages,"publication_authorized":False,
                    "rows":{REL:{"canonical":URL,"markup_indexable":True,"body_sha256":"e"*64,
                                 "tracked_inputs":["archive/fixture/info.json"],"title":"A fixture","headings":["Fixture"]}}}
        self.bytes=(json.dumps(self.index)+"\n").encode()
        raw=BytesIO()
        with ZipFile(raw,"w") as archive:
            archive.writestr(FILE,self.bytes)
        self.zip=raw.getvalue()
        self.artifact={"id":2345,"name":"cook-pages-content-123-1","digest":"sha256:"+sha256(self.zip).hexdigest(),
                       "size_in_bytes":len(self.zip)}
        self.doc={"schema":"cook-dot-repository-content/1","verifier":"dot_private_editorial_review",
              "purpose":"keyword_research_only","source_identity":self.source,"cycle":self.inputs.cycle,
              "review_commit":self.inputs.review_commit,"review_sha256":self.inputs.review_sha256,
              "website_commit":self.control["website_commit"],"deployment_run":self.control["deployment_run"],
              "verified_at_utc":NOW.isoformat(),"checks":author_checks(self.index,self.inputs.private_owner_urls),
              "publication_authorized":False,"public_host_verified":False,"pages_artifact":self.pages,
              "index_artifact":self.artifact,"index_content_sha256":sha256(self.bytes).hexdigest()}

    def test_exact_compact_zip_and_tracked_inputs_without_full_pages_tar(self):
        with patch("cook_repository_evidence.Path.open",return_value=BytesIO(self.zip)):
            index,digest=validate_snapshot_index("fixture.zip",self.artifact,"d"*40,"123")
        self.assertEqual(digest,sha256(self.bytes).hexdigest())
        self.assertEqual(index["pages_artifact"],self.pages)
        checks=author_checks(index,(URL,None))
        self.assertEqual(checks[0]["tracked_inputs"],["archive/fixture/info.json"])
        self.assertFalse(checks[0]["public_host_verified"])
        self.assertFalse(checks[0]["publication_authorized"])
        self.assertIsNone(checks[1]["url"])

    def test_localized_check_requires_exact_path_and_review_language(self):
        target=URL.replace("/fr/","/en/")
        rel=REL.replace("fr/","en/")
        self.index["rows"][rel]={**self.index["rows"][REL],"canonical":target}
        locales=(("BE","fr"),("GB","en"))
        self.inputs.private_owner_urls=(URL,target)
        self.inputs.locales=locales
        self.doc["checks"]=author_checks(self.index,(URL,target),locales=locales)
        self.assertEqual(self.verify()[0],{URL,target})
        self.inputs.locales=(("BE","fr"),("BE","fr"))
        with self.assertRaises(ValueError):
            self.verify()
        with self.assertRaises(ValueError):
            author_checks(self.index,(URL,target),locales=self.inputs.locales)
    def test_attempt_two_requires_both_packages_and_manifest_to_match(self):
        def validate(index, name="cook-pages-content-123-2", attempt=2):
            buf=BytesIO()
            with ZipFile(buf,"w") as archive:
                archive.writestr(FILE,json.dumps(index))
            blob=buf.getvalue()
            meta={**self.artifact,"name":name,"digest":"sha256:"+sha256(blob).hexdigest(),
                  "size_in_bytes":len(blob)}
            with patch("cook_repository_evidence.Path.open",return_value=BytesIO(blob)):
                return validate_snapshot_index("fixture.zip",meta,"d"*40,"123",attempt)
        pages={**self.pages,"name":"github-pages-123-2"}
        index={**self.index,"deployment_attempt":2,"pages_artifact":pages}
        self.assertEqual(validate(index)[0],index)
        with self.assertRaisesRegex(ValueError,"compact GitHub artifact"):
            validate(index,"cook-pages-content-123-1")
        with self.assertRaisesRegex(ValueError,"snapshot identity"):
            validate({**index,"deployment_attempt":1})
        with self.assertRaisesRegex(ValueError,"packaging identity"):
            validate({**index,"pages_artifact":self.pages})

    def test_paid_entrys_repository_check_uses_only_exact_attempt_two_artifacts(self):
        pages={**self.pages,"name":"github-pages-123-2"}
        index={**self.index,"deployment_attempt":2,"pages_artifact":pages}
        buf=BytesIO()
        with ZipFile(buf,"w") as archive:
            archive.writestr(FILE,json.dumps(index))
        blob=buf.getvalue()
        meta={**self.artifact,"name":"cook-pages-content-123-2",
              "digest":"sha256:"+sha256(blob).hexdigest(),"size_in_bytes":len(blob)}
        deploy=MagicMock(return_value=2)
        artifact=MagicMock(side_effect=[meta,pages])
        download=MagicMock(return_value=blob)
        storage=MagicMock()
        verified,_=pilot_repository_evidence(storage,"fixture",self.control,self.inputs,
                self.source,NOW,"fixture-reader",deploy=deploy,artifact=artifact,download=download)
        self.assertEqual(verified,{URL,None})
        self.assertEqual(storage.put.call_args.args[1]["deployment_attempt"],2)
        self.assertEqual([call.args[-1] for call in artifact.call_args_list],
                         ["cook-pages-content-123-2","github-pages-123-2"])
        download.assert_called_once_with("fixture-reader",meta["id"],len(blob))
        artifact=MagicMock(side_effect=[meta,{**pages,"id":8888}])
        with self.assertRaisesRegex(ValueError,"different deployment package"):
            pilot_repository_evidence(MagicMock(),"fixture",self.control,self.inputs,
                    self.source,NOW,"fixture-reader",deploy=deploy,artifact=artifact,download=download)

    def test_bad_zip_hash_or_excluded_built_markup_is_held(self):
        with patch("cook_repository_evidence.Path.open",return_value=BytesIO(self.zip+b"x")),self.assertRaises(ValueError):
            validate_snapshot_index("fixture.zip",self.artifact,"d"*40,"123")
        self.index["rows"][REL]["markup_indexable"]=False
        with self.assertRaises(ValueError):
            author_checks(self.index,(URL,))

    def verify(self,artifact=None):
        self.control["site_evidence_sha256"]=self.store.seed("budget/site-evidence/"+self.inputs.cycle+".json",
                     self.control["site_evidence_commit"],self.doc)["sha256"]
        self.deploy=MagicMock(return_value=1)
        self.metadata=MagicMock(side_effect=[self.pages,self.artifact if artifact is None else artifact])
        return repository_evidence(self.store,self.control,self.inputs,self.source,NOW,"fixture-reader",
                                   deployment=self.deploy,get_artifact=self.metadata)

    def test_protected_review_bound_and_publication_claims_rejected(self):
        targets,expires=self.verify()
        self.assertEqual(targets,{URL,None})
        self.assertEqual(expires,NOW+timedelta(minutes=15))
        self.deploy.assert_called_once_with("fixture-reader","d"*40,"123")
        self.assertEqual([call.args[-1] for call in self.metadata.call_args_list],
                         ["github-pages-123-1","cook-pages-content-123-1"])
        with self.assertRaises(ValueError):
            self.verify({**self.artifact,"id":8888})
        self.doc["checks"][0]["public_host_verified"]=True
        with self.assertRaises(ValueError):
            self.verify()

    def test_official_artifact_must_be_same_main_repository_and_attempt_name(self):
        fields={**self.artifact,"expired":False,"workflow_run":{"id":123,"head_sha":"d"*40,"head_branch":"main",
                 "repository_id":1173898307,"head_repository_id":1173898307}}
        api=MagicMock(return_value={"total_count":1,"artifacts":[fields]})
        self.assertEqual(named_artifact("fixture","123","d"*40,"cook-pages-content-123-1",api=api),self.artifact)
        fields["workflow_run"]["head_branch"]="branch"
        with self.assertRaises(ValueError):
            named_artifact("fixture","123","d"*40,"cook-pages-content-123-1",api=api)

    def test_content_index_checks_built_head_and_tracked_provenance(self):
        page=ContentSignals()
        page.feed(f'<html><head><title>Public caption</title><link rel="canonical" href="{URL}"></head>'
                  '<body><h1>Public h1</h1><h2>Public h2</h2></body></html>')
        self.assertEqual((page.canonicals,page.title,page.headings),([URL],"Public caption",["Public h1","Public h2"]))
        self.assertEqual(pin_source(REL,{REL,"archive/fixture/info.json","unknown-private.json"}),
                         [REL,"archive/fixture/info.json"])
