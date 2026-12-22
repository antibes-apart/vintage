import copy
import unittest

import gsc_research as g
import cook_private_report as p
from gsc_page_link_sop import select, select_from_receipt


def sample():
    fake={"GSC_OAUTH_"+k:"fixture" for k in ("CLIENT_ID","CLIENT_SECRET","REFRESH_TOKEN")}
    return g.collect("cook-gsc-2026-12-21",fake,g.synthetic)


class FakeStore:
    def __init__(self, fail=False):
        self.fail=fail
        self.saved=[]
    def put(self,path,obj):
        if self.fail and path.endswith("search-console-pages.json"):
            raise OSError("private body")
        self.saved.append((path,obj))
        return p.receipt(path.rsplit("/",1)[1],"a"*40,p.encode(obj))


class PageReportTests(unittest.TestCase):
    def test_split_receipt_preserves_primary_payload(self):
        for fail in (True,False):
            collection=sample()
            raw={k:copy.deepcopy(v) for k,v in collection.items() if k!="page_report"}
            store=FakeStore(fail)
            result=p.store_gsc_reports(store,"private/cycle",{"run":"1"},"now",collection)
            path,main=store.saved[-1]
            self.assertEqual(main["data"],raw)
            self.assertTrue(path.endswith("search-console.json"))
            self.assertEqual(result["file"],"search-console.json")
            if fail:
                self.assertEqual(len(store.saved),1)
                self.assertEqual(main["page_report"],{"status":"unavailable"})
            else:
                self.assertEqual(len(store.saved),2)
                self.assertEqual(main["page_report"]["status"],"stored")
                supplemental=store.saved[0][1]
                self.assertEqual(supplemental["data"],collection["page_report"])
                self.assertEqual(supplemental["identity"],main["identity"])
                self.assertEqual(main["page_report"]["sha256"],p.receipt("x","a"*40,p.encode(supplemental))["sha256"])

    def test_rank_and_missing_previous(self):
        data=sample()["page_report"]
        data["row_limit"]=3
        a,b,c=[f"https://cookandcollect.eu/{n}" for n in "abc"]
        def row(url,clicks,impressions,position):
            return dict(keys=[url],clicks=clicks,impressions=impressions,ctr=clicks/impressions,position=position)
        data["page_periods"]["current"].update(rows=[row(a,1,300,9),row(b,9,100,20),
                                                       row("https://example.invalid/x",100,500,1)],at_limit=True)
        data["page_periods"]["previous"].update(rows=[row(a,0,9,10)],at_limit=False)
        out=select(data,[a,b,c])
        self.assertEqual(out["coverage"]["current"],dict(status="partial_at_limit",returned=3,matched=2,unmatched=1))
        self.assertEqual([x["url"] for x in out["authority"]],[b,a])
        self.assertEqual([x["url"] for x in out["weak"]],[a,b])
        self.assertIsNone(out["authority"][0]["previous"])
        self.assertEqual(out["authority"][1]["previous"]["clicks"],0)
        data["page_periods"]["previous"].update(rows=[],at_limit=None,status="unavailable")
        self.assertEqual(select(data,[a,b,c])["coverage"]["previous"]["returned"],None)
        data["page_periods"]["current"]["rows"][1]["keys"]=[a]
        with self.assertRaises(ValueError):
            select(data,[a,b,c])

    def test_select_from_immutable_receipt(self):
        collection=sample()
        store=FakeStore()
        p.store_gsc_reports(store,"private/cycle",{"run":"1"},"now",collection)
        supplemental=store.saved[0][1]
        main=store.saved[1][1]
        body=p.encode(supplemental)
        selected=select_from_receipt(main,body,[])
        self.assertEqual(selected["coverage"]["current"]["returned"],1)
        for changes in ({"identity":{"run":"2"}},{"captured_at_utc":"later"},
                        {"property":"sc-domain:example.invalid"},{"data_kind":"fabricated"}):
            different=p.encode({**supplemental,**changes})
            ref={**main["page_report"],**p.receipt("search-console-pages.json","a"*40,different)}
            with self.assertRaises(ValueError):
                select_from_receipt({**main,"page_report":ref},different,[])
        with self.assertRaises(ValueError):
            select_from_receipt(main,body+b" ",[])
        with self.assertRaises(ValueError):
            select_from_receipt({**main,"page_report":{"status":"unavailable"}},body,[])
