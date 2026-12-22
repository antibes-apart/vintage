"""Exact artifact metadata readiness, bounded retry and safe diagnostics."""
from copy import deepcopy
from unittest import TestCase
from unittest.mock import Mock

from cook_pages_content_index import IndexFailure, METADATA_DELAYS, named_artifact

RUN="123456"
HEAD="a"*40
NAME="github-pages-"+RUN+"-1"
ARTIFACT={
    "id":123,"name":NAME,"expired":False,"size_in_bytes":1234,
    "digest":"sha256:"+"b"*64,
    "workflow_run":{"id":int(RUN),"head_sha":HEAD,"head_branch":"main",
                    "repository_id":1173898307,"head_repository_id":1173898307},
}
OK={"total_count":1,"artifacts":[ARTIFACT]}
EMPTY={"total_count":0,"artifacts":[]}

def changed(path,value):
    item=deepcopy(ARTIFACT)
    current=item
    for component in path[:-1]:
        current=current[component]
    current[path[-1]]=value
    return {"total_count":1,"artifacts":[item]}

class ContentIndexMetadata(TestCase):
    def call(self,responses):
        api=Mock(side_effect=responses); sleep=Mock()
        value=named_artifact("fixture-token",RUN,HEAD,NAME,api=api,sleep=sleep)
        return value,api,sleep

    def fail(self,responses,code,expected_calls=1,delays=()):
        api=Mock(side_effect=responses); sleep=Mock()
        with self.assertRaisesRegex(IndexFailure,"^"+code+"$") as exc:
            named_artifact("fixture-token",RUN,HEAD,NAME,api=api,sleep=sleep)
        self.assertNotIn("fixture-token",str(exc.exception))
        self.assertEqual(api.call_count,expected_calls)
        self.assertEqual([x.args[0] for x in sleep.call_args_list],list(delays))

    def test_exact_ready_no_retry(self):
        value,api,sleep=self.call([OK])
        self.assertEqual(value,{k:ARTIFACT[k] for k in ("id","name","digest","size_in_bytes")})
        api.assert_called_once_with("fixture-token",f"/actions/runs/{RUN}/artifacts?name={NAME}&per_page=2")
        sleep.assert_not_called()

    def test_identity_verified_readiness_then_exact_result(self):
        value,api,sleep=self.call([EMPTY,changed(("digest",),None),
                                  changed(("size_in_bytes",),0),OK])
        self.assertEqual(value["digest"],ARTIFACT["digest"])
        self.assertEqual(api.call_count,4)
        self.assertEqual([x.args[0] for x in sleep.call_args_list],list(METADATA_DELAYS))

    def test_unavailable_exhausts_bounded_attempts(self):
        for response in (EMPTY,changed(("digest",),None),changed(("digest",),""),
                         changed(("size_in_bytes",),0),changed(("size_in_bytes",),None)):
            with self.subTest(response=response):
                self.fail([response]*4,"ARTIFACT_METADATA_NOT_READY",4,METADATA_DELAYS)

    def test_identity_mismatches_fail_closed_without_retry(self):
        for path,value in [(("id",),0),(("name",),"wrong"),(("expired",),True),
                           (("workflow_run","id"),456),(("workflow_run","head_sha"),"c"*40),
                           (("workflow_run","head_branch"),"preview"),
                           (("workflow_run","repository_id"),1),
                           (("workflow_run","head_repository_id"),1),
                           (("workflow_run",),None)]:
            with self.subTest(path=path):
                self.fail([changed(path,value)],"ARTIFACT_IDENTITY_MISMATCH")

    def test_wrong_identity_with_incomplete_digest_is_never_retried(self):
        wrong=changed(("workflow_run","head_sha"),"c"*40)
        wrong["artifacts"][0]["digest"]=None
        self.fail([wrong],"ARTIFACT_IDENTITY_MISMATCH")

    def test_invalid_nonempty_digest_and_invalid_size_fail_closed(self):
        for invalid in ("sha256:bad","md5:"+"d"*64,"sha256:"+"B"*64,7):
            self.fail([changed(("digest",),invalid)],"ARTIFACT_DIGEST_INVALID")
        for invalid in (-1,True,"123"):
            self.fail([changed(("size_in_bytes",),invalid)],"ARTIFACT_SIZE_INVALID")

    def test_duplicate_and_malformed_metadata_fail_closed(self):
        self.fail([{"total_count":2,"artifacts":[ARTIFACT,ARTIFACT]}],"ARTIFACT_METADATA_AMBIGUOUS")
        for malformed in (None,{"total_count":1,"artifacts":[]},
                          {"total_count":True,"artifacts":[ARTIFACT]},{}):
            self.fail([malformed],"ARTIFACT_METADATA_SHAPE")

    def test_api_failure_not_retried_and_never_logs_external_text(self):
        self.fail([RuntimeError("fixture-token or external body")],"ARTIFACT_METADATA_API")
