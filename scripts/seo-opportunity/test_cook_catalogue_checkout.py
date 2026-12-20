"""Exercise the actual Monday selector with built inputs, never a provider."""
from datetime import datetime
import json
import os
from pathlib import Path
from unittest import TestCase, skipUnless
from unittest.mock import MagicMock, patch

from cook_research_cycle import PARIS, cli
from cook_dynamic_discovery import archive_evidence, catalog_evidence

@skipUnless(os.getenv("SEO_OPS_CHECKOUT_FIXTURE")=="1","requires a fresh workflow checkout and generated app catalogue")
class RealCheckoutProposals(TestCase):
    def test_select_proposals_with_actual_built_catalogue_and_archive(self):
        root=Path.cwd()
        archived=archive_evidence(root)
        catalogue=catalog_evidence(root)
        self.assertGreater(len(archived),0)
        self.assertGreater(len(catalogue),0)
        manifest=json.loads((root/"manifest.json").read_text())
        by_id={x["id"]:x for x in manifest["items"]}
        curated={x["id"] for x in manifest["selection"]}
        keys={x["record"].removeprefix("catalog:") for x in catalogue}
        self.assertTrue(keys.isdisjoint(curated))
        self.assertTrue(all(by_id[k]["directSale"] is True and by_id[k]["sold"] is False for k in keys))
        now=datetime(2026,12,20,18,0,tzinfo=PARIS)
        ident={"schema_version":1,"project":"cook-and-collect","date_paris":"2026-12-20",
            "source_repo":"antibes-apart/vintage","run_id":"100","attempt":1,"workflow_commit":"a"*40}
        fixture={"identity":ident,"data_kind":"live-finalized","provider":"search-console",
                 "property":"sc-domain:cookandcollect.eu","data":{"dimensions":["query","page","country","device"],
                 "final_through":"2026-12-17","periods":{"28d":{"start":"2026-11-20","end":"2026-12-17",
                 "at_limit":False,"rows":[{"keys":["cocotte cousances","https://cookandcollect.eu/fr/shop/vintage-cousances.html",
                                                  "fra","DESKTOP"],"impressions":10,"clicks":1,"position":8}]}}}}
        store=MagicMock()
        store.read.return_value=json.dumps(fixture).encode()
        store.put.return_value={"storage_commit":"d"*40,"sha256":"e"*64}
        env={"GITHUB_REPOSITORY":"antibes-apart/vintage","GITHUB_REF":"refs/heads/main","GITHUB_ACTOR":"antibes-apart",
             "GITHUB_EVENT_NAME":"workflow_dispatch","GITHUB_RUN_ATTEMPT":"1","GITHUB_RUN_ID":"100",
             "GITHUB_SHA":"a"*40,"REPORT_DATE":"2026-12-20","GSC_COMMIT":"f"*40,
             "CYCLE_MODE":"proposals","SEO_OPS_STORAGE_TOKEN":"fixture"}
        with patch.dict("cook_research_cycle.os.environ",env,clear=True), \
             patch("cook_research_cycle.datetime") as clock, \
             patch("cook_research_cycle.Storage",return_value=store), \
             patch("cook_research_cycle.canonical_status",side_effect=AssertionError("Actions must not probe origin")) as origin, \
             patch("cook_research_cycle.provider_status") as provider, \
             patch("cook_research_cycle.run_target") as paid, \
             patch("cook_research_cycle.output"), \
             patch("builtins.print") as msg:
            clock.now.return_value=now
            cli("select")
        provider.assert_not_called()
        paid.assert_not_called()
        origin.assert_not_called()
        discovery=store.put.call_args_list[0].args[1]["selection"]
        self.assertEqual(discovery["canonical_targets"],[])
        self.assertTrue(discovery["canonical_checks"])
        self.assertTrue(all(x["status"]=="pending_dot_editorial_review" for x in discovery["canonical_checks"]))
        self.assertEqual(discovery["paid_requests"],0)
        self.assertTrue(discovery["primary_seed_plan"]["ranked_seeds"])
        self.assertEqual(discovery["primary_seed_plan"]["ranked_seeds"][0]["phrase"],"cocotte cousances")
        self.assertNotIn("cocotte cousances",str(msg.call_args))
        self.assertTrue(store.put.call_args_list[1].args[0].endswith("/proposal-receipt.json"))
