import copy
from pathlib import Path
import tempfile
import unittest
from xml.sax.saxutils import escape
from zipfile import ZipFile

import registry as r
import measurement as m

EN=r.BASE+"/en/guides/test-entity.html"
FR=r.BASE+"/fr/guides/test-entity.html"
NL=r.BASE+"/nl/guides/test-entity.html"
ARC=r.BASE+"/en/archive/"
SITEMAPS={r.SITEMAPS[0]:[EN,FR,NL],r.SITEMAPS[1]:[ARC]}
PAYLOAD={"items":[{"id":"fixture-item"}],"categories":["a"],"selection":[]}
NOW="2026-12-10T00:00:00+00:00"

def page(lang,u,alts="",other="",header=""):
    return r.presentation(u,f'<html lang="{lang}"><head><title>Distinct {lang}</title><link rel="canonical" href="{u}">{alts}<script src="/js/track.js" data-api="fixture"></script></head><body><img src="/items/fixture/a.jpg">{other}</body></html>'.encode(),header)
def alt(lang,u):
    return f'<link rel="alternate" hreflang="{lang}" href="{u}">'
ROWS={EN:page("en",EN,alt("fr",FR)),FR:page("fr",FR,alt("en",EN)),NL:page("nl",NL)}

class TestRegistry(unittest.TestCase):
    def test_graph_distinguishes_sitemap_discovery_from_index(self):
        g=r.graph(SITEMAPS,ROWS,PAYLOAD,NOW)
        self.assertEqual(len(g["sitemap_routes"]),4)
        self.assertTrue(all(x["index_status"]=="not_checked" for x in g["sitemap_routes"]))
        self.assertEqual(len(g["reciprocal_localization_edges"]),1)
        self.assertEqual(g["fr_en_parity"][0]["asset_link_comparison"],"same_image_refs")
        self.assertEqual(g["fr_en_parity"][0]["fact_parity"],"pending_claim_alignment")
    def test_only_reciprocal_hreflang_self_canonical_indexable_targets(self):
        synthetic=dict(ROWS)
        for fr in (page("fr",FR),page("fr",FR,alt("en",EN),header="noindex"),
                   page("en",FR,alt("en",EN)),page("fr",FR,alt("en",EN)*2)):
            synthetic[FR]=fr
            self.assertEqual(r.equivalents(synthetic,set(synthetic)),[])
    def test_sitemap_owner_and_url_constraints(self):
        self.assertRaises(ValueError,r.graph,{r.SITEMAPS[0]:[EN],r.SITEMAPS[1]:[EN]},ROWS,PAYLOAD,NOW)
        for wrong in ("https://cookandcollect.eu.bad.test/test","https://cookandcollect.eu/en/x?q=y"):
            self.assertRaises(ValueError,r.exact,wrong)
    def test_market_inventory_does_not_duplicate_belgium(self):
        g=r.graph(SITEMAPS,ROWS,PAYLOAD,NOW)
        entity=next(x for x in g["entity_localization_graph"] if x["entity_intent_id"]=="cousances-doufeu-buying")
        self.assertEqual(entity["locales"]["nl"]["markets"],["NL","BE/nl"])
        self.assertEqual(entity["locales"]["nl"]["state"],"not_listed_in_sitemap")
        self.assertEqual(entity["locale_checks"]["nl"]["publish_readiness"],"hold")

NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
def build_fixture(path):
    tabs={
        "Chart":[["Date","Clicks","Impressions","CTR","Position"],["2026-09-30",1,10,0.1,11],["2026-10-01",2,10,0.2,5]],
        "Pages":[["Top pages","Clicks","Impressions","CTR","Position"],[EN,0,10,0,9],[FR,3,10,0.3,5]],
        "Countries":[["Country","Clicks","Impressions","CTR","Position"],["France",3,16,0.1875,6]],
        "Filters":[["Filter","Value"],["Search type","Web (text-based)"],["Date","Custom"]]}
    with ZipFile(path,"w") as z:
        sheets=''.join(f'<sheet name="{k}" sheetId="{i}" r:id="rId{i}"/>' for i,k in enumerate(tabs,1))
        z.writestr('xl/workbook.xml',f'<workbook xmlns="{NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>{sheets}</sheets></workbook>')
        rel=''.join(f'<Relationship Id="rId{i}" Target="worksheets/sheet{i}.xml"/>' for i in range(1,len(tabs)+1))
        z.writestr('xl/_rels/workbook.xml.rels',f'<Relationships>{rel}</Relationships>')
        for i, table in enumerate(tabs.values(),1):
            rows=[]
            for n, row in enumerate(table,1):
                cells=[]
                for l,v in zip("ABCDE",row):
                    if isinstance(v,str): cells.append(f'<c r="{l}{n}" t="inlineStr"><is><t>{escape(v)}</t></is></c>')
                    else: cells.append(f'<c r="{l}{n}"><v>{v}</v></c>')
                rows.append(f'<row r="{n}">{"".join(cells)}</row>')
            z.writestr(f'xl/worksheets/sheet{i}.xml',f'<worksheet xmlns="{NS}"><sheetData>{"".join(rows)}</sheetData></worksheet>')

def events(rows):
    return {"schema_version":1,"source":"synthetic_events_fixture_sandbox","receipt":"test","time_zone":"UTC",
            "window":["2026-12-01","2026-12-04"],"rows":rows}
def ev(e, lang, n):
    return {"date":"2026-12-01","event":e,"lang":lang,"count":n,"list":"guide:test-entity"}

class TestMeasures(unittest.TestCase):
    def test_gsc_preserves_rows_columns_and_no_index_assertion(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"test.xlsx"
            build_fixture(p)
            g=r.graph(SITEMAPS,ROWS,PAYLOAD,NOW)
            x=m.xlsx_baseline(p,g,"reviewed-example",["2026-09-30","2026-10-01"])
            self.assertEqual(x["site_chart_totals"], {"clicks":3, "impressions":20})
            self.assertEqual(x["country_totals_property_only"]["France"]["impressions"], 16)
            self.assertEqual(x["page_history"][EN]["metrics"]["clicks"],0)
            self.assertEqual(x["page_history"][EN]["index_status"],"not_checked")
            self.assertEqual(x["page_history"][EN]["period_eligibility"],"unknown_release_date")
            self.assertIsNone(x["page_history"][NL]["metrics"])
            self.assertRaises(m.BadInput,m.xlsx_baseline,p,g,"reviewed-example",["2026-09-30","2026-10-03"])
            self.assertRaises(m.BadInput,m.xlsx_baseline,p,g,"reviewed-example",["2026-09-30","2026-10-01"],{EN:"2026-10-03"})
    def test_event_ambiguity_and_privacy_floor(self):
        g=r.graph(SITEMAPS,ROWS,PAYLOAD,NOW)
        e=m.engagement(g,events([ev("select_item","en",8),ev("select_item","fr",5),
                                  ev("view_item","fr",4),ev("submit_purchase_enquiry","fr",8)]))
        self.assertTrue(all(e["per_guide"][u]["guide_product_card_clicks"] is None for u in (EN,NL)))
        self.assertEqual(e["per_guide"][FR]["guide_product_card_clicks"],5)
        self.assertIsNone(e["per_guide"][FR]["linked_product_views"])
        self.assertIsNone(e["per_guide"][FR]["qualified_enquiries"])
        self.assertIsNone(e["per_guide"][FR]["paid_direct_orders"])
        self.assertEqual(e["ambiguous_or_uninstrumented_rows_held"],1)
        self.assertEqual(e["non_route_attributable_rows_excluded"],1)
    def test_events_rejects_raw_data_and_joins(self):
        g=r.graph(SITEMAPS,ROWS,PAYLOAD,NOW)
        d=events([ev("select_item","fr",12)])
        d["rows"][0]["email"]="not-allowed@example.test"
        self.assertRaises(m.BadInput,m.engagement,g,d)
        self.assertIsNone(m.engagement(g)["per_guide"][FR]["guide_product_card_clicks"])

if __name__=="__main__":unittest.main()
