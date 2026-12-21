from unittest import TestCase

from cook_localized_observation import localized_observation

BASE="https://cookandcollect.eu"
FR=BASE+"/fr/collection/aramis-factice.html"
EN=BASE+"/en/collection/aramis-factice.html"
ARCHIVE=BASE+"/en/archive/aramis-reference.html"
evidence={
    "fr":([{"record":"catalog:aramis-factice","reference_route":FR,"title":"Service Aramis thé en fonte"}],[]),
    "en":([{"record":"catalog:aramis-factice","reference_route":EN,"title":"Aramis cast iron tea service"}],
          [{"record":"archive/aramis-reference/info.json","reference_route":ARCHIVE,"title":"Aramis tea service"}]),
}

def row(q,p,c,imp,device="MOBILE"):
    return {"keys":[q,p,c,device],"impressions":imp,"clicks":0}

def report(rows,week=()):
    return {"provider":"search-console","data_kind":"live-finalized","property":"sc-domain:cookandcollect.eu",
            "data":{"dimensions":["query","page","country","device"],"final_through":"2026-12-19","periods":{
            "current":{"start":"2026-11-22","end":"2026-12-19","at_limit":True,"rows":rows},
            "week":{"start":"2026-12-13","end":"2026-12-19","at_limit":False,"rows":list(week)}}}}

class AutomaticLocales(TestCase):
    def test_ranks_only_corroborated_geographies_and_does_not_double_count_week(self):
        fr="service thé aramis vintage"
        en="aramis tea service vintage"
        payload=report([row(fr,FR,"fra",3),row(en,EN,"gbr",4),
                        row(en,FR,"gbr",100),row(fr,FR,"nld",40),
                        row(en,ARCHIVE,"gbr",20),row(fr+" recette",FR,"fra",100)],
                       [row(fr,FR,"bel",2),row(en,EN,"gbr",1),
                        row("identify aramis tea service",ARCHIVE,"irl",2)])
        result=localized_observation(payload,None,evidence=evidence)
        self.assertFalse(result["paid_dispatch_enabled"])
        self.assertFalse(result["publication_authorized"])
        markets={(r["market"],r["language"]):r["ranked_seeds"] for r in result["markets"]}
        self.assertEqual(set(markets),{("FR","fr"),("BE","fr"),("GB","en"),("IE","en")})
        self.assertEqual(markets[("GB","en")][0]["observed_impressions"],4)
        self.assertEqual(markets[("BE","fr")][0]["gsc_period"],"week")
        self.assertEqual(markets[("IE","en")][0]["evidence_kind"],"photo_pinned_archive")
        self.assertEqual(markets[("BE","fr")][0]["location_code"],2056)

    def test_automatic_observer_never_adds_unseen_or_invented_targets(self):
        payload=report([row("aramis tea service vintage",EN,"fra",15),
                        row("aramis tea service vintage",EN+"?other","gbr",6),
                        row("verona tea service vintage",EN,"gbr",6),
                        row("aramis tea service vintage",EN,"can",6),
                        row("aramis tea service vintage",EN,"usa",6),
                        row("aramis tea service vintage",EN,"rou",6)])
        self.assertEqual(localized_observation(payload,None,evidence=evidence)["markets"],[])

    def test_scoped_gsc_coverage_is_not_confused_with_paid_eligibility(self):
        rows=[row("an observed phrase",BASE+"/ro/guides/fictive.html","rou",2),
              row("another observed phrase",BASE+"/nl/guides/fictive.html","nld",1),
              row("aramis tea service vintage",EN,"can",20),
              row("aramis tea service vintage",EN,"usa",30)]
        result=localized_observation(report(rows),None,evidence=evidence)
        coverage={r["market"]:r for r in result["market_coverage"]}
        self.assertEqual(set(coverage),set("GB IE FR BE NL LU DE AT CH PL CZ SK HU RO ES PT IT".split()))
        self.assertEqual(result["markets"],[])
        self.assertEqual(coverage["RO"]["status"],"observed_without_eligible_target")
        self.assertEqual(coverage["RO"]["windows"]["current"]["site_locale_prefix_rows"],{"ro":1})
        self.assertEqual(coverage["NL"]["windows"]["current"]["impressions"],1)
        self.assertEqual(coverage["LU"]["status"],"not_observed_in_export")
        self.assertTrue(coverage["LU"]["windows"]["current"]["at_row_limit"])
