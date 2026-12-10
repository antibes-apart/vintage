import copy,json,tempfile,unittest,subprocess
from pathlib import Path
from unittest.mock import Mock
from bridge import *
from catalogue import intake

class TestBridge(unittest.TestCase):
 def setUp(self):
    self.root=next((BASE/"release-build").glob("evidence-next.*"))
    self.reviewed=load(self.root/"reviewed.json");self.approvals=load(self.root/"approvals.json")
 def test_fresh_old_contract(self):
    snap=fresh_snapshot(self.root/"export.py",self.reviewed,self.approvals)
    out=bridge(snap)
    self.assertEqual(len(out["records"]),6)
    pick={x["property"]:x for x in out["records"]}
    self.assertEqual(pick["lid-mark"]["value"],{"value":"31","unit":None})
    self.assertEqual(pick["body-length"]["value"]["unit"],"cm")
    self.assertEqual(pick["documented-year"]["scope"],"archive-document")
    self.assertEqual(pick["hands-free-knob"]["scope"],"manufacturer-variant")
    self.assertEqual(bridge(snap),out)
 def test_tamper_and_revocation(self):
    source=copy.deepcopy(self.reviewed);source[0]["claim_value"]["value"]="32"
    with self.assertRaises(ValueError):fresh_snapshot(self.root/"export.py",source,self.approvals)
    approvals=dict(self.approvals);approvals.pop(source[0]["claim"]["id"])
    with self.assertRaises(ValueError):fresh_snapshot(self.root/"export.py",self.reviewed,approvals)
 def test_reviewed_association_target(self):
    image="a"*64
    lots=[{"lot_id":"a","gallery":[{"image_id":image}]}]
    leads=[{"lot_id":"a","claims":[{"attribute":"mark_token"},{"attribute":"dimension"}]}]
    view=[{"lot_id":"a","image_id":image,"source":"direct-private-photo-review","roles":["underside"]}]
    selected,counts=target(leads,view,lots)
    self.assertEqual(selected[0]["attributes"],["mark_token"])
    self.assertEqual(counts,{"mark_token":1,"dimension":1})
    view[0]["image_id"]="b"*64
    with self.assertRaises(ValueError):target(leads,view,lots)
 def test_cache_scope_reuses_no_recompute(self):
    sample={"status":"analyzed","ocr_status":"completed","cue_candidates":[],"quality":None}
    callback=Mock(return_value=sample)
    with tempfile.TemporaryDirectory() as d:
      p=Path(d)
      self.assertEqual(cache_get(p,"a"*64,"v1",callback),(sample,False))
      self.assertEqual(cache_get(p,"a"*64,"v1",callback),(sample,True))
      self.assertEqual(callback.call_count,1)
      self.assertEqual(cache_get(p,"a"*64,"v2",callback),(sample,False))
      self.assertEqual(cache_get(p,"b"*64,"v2",callback),(sample,False))
 def test_tampered_cache_is_rejected(self):
    sample={"status":"analyzed","ocr_status":"completed","cue_candidates":[],"quality":None}
    with tempfile.TemporaryDirectory() as d:
      p=Path(d);cache_get(p,"a"*64,"v1",lambda:sample)
      f=next(p.glob("*.json"));j=load(f);j["result"]["status"]="unknown";save(f,j)
      with self.assertRaises(ValueError):cache_get(p,"a"*64,"v1",Mock())
 def test_baseline_requires_exact_independent_approval_and_new_claim(self):
    prior=[{"key":"catalogue/size","claimIds":["existing"]}]
    evidence={"records":[{"claimId":"new"}]}
    self.assertEqual(compare_keys(prior,{"catalogue/size":{"verifiedExact":False,"claimIds":["new"]}},evidence)["upgradedKeys"],0)
    self.assertEqual(compare_keys(prior,{"catalogue/size":{"verifiedExact":True,"claimIds":["new"]}},evidence)["upgradedKeys"],1)
    self.assertEqual(compare_keys([{"key":"catalogue/size"}],{"catalogue/size":{"verifiedExact":True,"claimIds":["new"]}},evidence)["upgradedKeys"],0)
    self.assertEqual(compare_keys(prior,{"catalogue/size":{"verifiedExact":True,"claimIds":["new"]}},{"records":[{"claimId":"new"}]})["proof"][0]["key"],"catalogue/size")
    self.assertEqual(compare_keys([{"key":"catalogue/size","claimIds":["new"]}],{"catalogue/size":{"verifiedExact":True,"claimIds":["new"]}},evidence)["upgradedKeys"],0)
 def test_catalogue_byte_pin_and_ocr_authorization(self):
    with tempfile.TemporaryDirectory() as d:
      root=Path(d);data=b"synthetic pdf fixture; actual PDF subprocess is mocked";(root/"a.pdf").write_bytes(data)
      entry={"id":"a","relativePath":"a.pdf","sha256":sha(data),"pageNumber":5,"scope":"private-only","ocrAuthorized":False,"locator":"p.5","kind":"catalogue"}
      r=Mock(return_value=subprocess.CompletedProcess([],0,b"not stored",b""))
      self.assertEqual(intake(root,[entry],True,r)[0]["status"],"verified-local-bytes-only")
      r.assert_not_called()
      entry["ocrAuthorized"]=True
      row=intake(root,[entry],True,r)[0]
      self.assertEqual(row["status"],"ocr-lead-not-reviewed")
      self.assertNotIn("not stored",str(row))
      self.assertEqual(r.call_args.args[0],["pdftotext","-f","5","-l","5","-","-"])
      entry["sha256"]="a"*64
      with self.assertRaises(ValueError):intake(root,[entry],True,r)
      entry["relativePath"]="../a.pdf"
      with self.assertRaises(ValueError):intake(root,[entry],True,r)

if __name__=="__main__":unittest.main()
