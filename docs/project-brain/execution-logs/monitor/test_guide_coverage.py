from copy import deepcopy
from pathlib import Path
import json
import unittest
from guide_coverage import summarize

REG=json.loads(Path(__file__).with_name('public-guide-cohorts.json').read_text())
WINDOW={'from':'2026-12-17','through':'2026-12-19'}
BASE={'cohort_id':REG['cohort_id'],'property':REG['property'],
      'source':'synthetic-gsc-export-fixture','period':WINDOW,
      'page_observations':[{**p,'status':'not_in_export','metrics':None,'period':WINDOW} for p in REG['pages']]}

class Coverage(unittest.TestCase):
 def setUp(self): self.data=deepcopy(BASE)
 def report(self): return summarize(REG,self.data,allow_synthetic=True)
 def test_expected_coverage_absent_not_zero(self):
  r=self.report()
  self.assertEqual(len(r['groups']),5)
  self.assertTrue(all(g['expected']==1 and g['observed']==0 and g['complete_metrics'] is None for g in r['groups']))
  self.assertFalse(r['indexation_inferred'])
  self.assertFalse(r['conversions_inferred'])
 def test_observed_zero_separate_from_missing_translation(self):
  self.data['page_observations'][0].update(status='observed',metrics={'clicks':0,'impressions':13})
  g={(a['family'],a['locale']):a for a in self.report()['groups']}
  self.assertEqual(g[('cocotte-photo-checklist','en')]['complete_metrics'],{'clicks':0,'impressions':13})
  self.assertIsNone(g[('cocotte-photo-checklist','fr')]['complete_metrics'])
 def test_public_cli_rejects_synthetic_and_other_properties(self):
  with self.assertRaises(ValueError): summarize(REG,self.data)
  self.data['property']='sc-domain:apartantibes.com'
  with self.assertRaises(ValueError): self.report()
 def test_neither_duplicates_nor_missing_urls_are_allowed(self):
  original=self.data['page_observations'].pop()
  with self.assertRaises(ValueError): self.report()
  self.data['page_observations'] += [original,original]
  with self.assertRaises(ValueError): self.report()
 def test_partial_release_day_or_inconsistent_window_fails(self):
  self.data['period']={'from':'2026-12-16','through':'2026-12-19'}
  with self.assertRaises(ValueError): self.report()
  for row in self.data['page_observations']: row['period']=self.data['period']
  with self.assertRaises(ValueError): self.report()
 def test_metrics_and_source_are_validated(self):
  self.data['page_observations'][0]['metrics']={'clicks':0,'impressions':0}
  with self.assertRaises(ValueError): self.report()
  self.data['page_observations'][0].update(status='observed',metrics={'clicks':10,'impressions':9})
  with self.assertRaises(ValueError): self.report()

if __name__=='__main__': unittest.main()
