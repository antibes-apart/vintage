"""Verify the Pages workflow still fails closed with a parallel build."""
from itertools import product
from pathlib import Path
import re
from unittest import TestCase

ROOT=Path(__file__).resolve().parents[2]

def job(text,name):
    return re.search(r"^  "+name+r":\n((?:^(?:    .*|)\n)+)",text,re.M)[1]

class PagesParallelDeployment(TestCase):
    def setUp(self):
        self.workflow=(ROOT/".github/workflows/deploy.yml").read_text()
        self.tests=job(self.workflow,"tests")
        self.build=job(self.workflow,"build")
        self.deploy=job(self.workflow,"deploy")

    def test_build_parallel_and_main_only_without_publication_permission(self):
        self.assertIn("uses: ./.github/workflows/tests.yml",self.tests)
        self.assertNotRegex(self.tests,r"(?m)^    needs:")
        self.assertNotRegex(self.build,r"(?m)^    needs:")
        self.assertIn("    if: github.ref == 'refs/heads/main'\n",self.build)
        self.assertIn("      deployment: false\n",self.build)
        self.assertNotIn("pages: write",self.build)
        self.assertNotIn("actions/deploy-pages@",self.build)
        self.assertIn('    branches: ["main"]',self.workflow)

    def test_exact_conjunction_blocks_every_non_success_or_non_main(self):
        self.assertIn("    needs: [tests, build]\n",self.deploy)
        cond=re.search(r"(?ms)^    if: >-\n(.*?)^    permissions:",self.deploy)[1]
        cond=" ".join(cond.split())
        self.assertEqual(cond,
            "${{ github.ref == 'refs/heads/main' && needs.tests.result == 'success' && needs.build.result == 'success' }}")
        clauses=cond[3:-2].strip().split(" && ")
        states=("success","failure","cancelled","skipped","")
        refs=("refs/heads/main","refs/heads/preview")
        cases=[]
        for ref,tests,build in product(refs,states,states):
            ctx={"github.ref":ref,"needs.tests.result":tests,"needs.build.result":build}
            evaluated=all(ctx[key]==value.strip("'") for key,value in
                          (clause.split(" == ") for clause in clauses))
            with self.subTest(ref=ref,tests=tests,build=build):
                self.assertEqual(evaluated,(ref,tests,build)==("refs/heads/main","success","success"))
            cases.append(evaluated)
        self.assertEqual(sum(cases),1)

    def test_existing_aggregate_and_artifact_consumer_identifiers_stay(self):
        reusable=(ROOT/".github/workflows/tests.yml").read_text()
        aggregate=job(reusable,"test")
        self.assertIn("    needs: [unit, e2e-desktop, e2e-mobile]\n",aggregate)
        self.assertIn('test "$UNIT_RESULT" = success && test "$DESKTOP_RESULT" = success && test "$MOBILE_RESULT" = success',aggregate)
        self.assertIn("uses: actions/upload-pages-artifact@v5",self.build)
        self.assertIn("${{ steps.package.outputs.name }}",self.build)
        self.assertIn("cook-pages-content-${{ github.run_id }}-${{ github.run_attempt }}",self.build)
        self.assertEqual(self.workflow.count("uses: actions/deploy-pages@v5"),1)
        self.assertIn("artifact_name: ${{ needs.build.outputs.artifact_name }}",self.deploy)
