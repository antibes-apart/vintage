"""Rank evidence-reviewed next work from the existing 405-row opportunity matrix."""
import argparse,json
from pathlib import Path
KEYS=[
 ('P0','maker-type/nomar/cocotte-dutch-oven','FR identification: release the new guide first only after route and live integration checks.','1 preview; 1 candidate','Distinct guide vs sale listing; report Google-selected canonical.'),
 ('P0','maker-type/fontignac/cocotte-dutch-oven','FR identification: test commercial click-through separately from the Nomar launch.','1 preview; 1 candidate','Product query is proxy only; no implied manufacturer or fit.'),
 ('P0','maker-type/cousances/cocotte-dutch-oven','Insert the reusable #24 measuring module in its existing French owner; maintain the two cards.','1 existing owner','Do not change its canonical or treat n°24 as fit.'),
 ('P1','model/doufeu','Integrate the NL/BE buying module into the existing Dutch guide; confirm regional enquiry flow.','1 existing owner','No estimated rates added; source/checkout languages explicit.'),
 ('P1','model/la-mama','Attach the shared side-by-side La Mama / La Coquelle comparison to the French model owner.','1 shared existing owner with Coquelle','No designer assertion beyond documented page evidence.'),
 ('P1','model/coquelle','Use the same comparison module for Coquelle; then qualify an EN adaptation separately.','same existing owner; not another URL','No universal sizes, fit or compatibility.'),
 ('P1','champagne-house-vessel/veuve-clicquot/champagne-wine-cooler','Preserve FR/EN owners; test DE/IT first and ES/PT as a second cohort only if demand and purchasing path justify it.','up to 4 private locale routes','Generic DE/IT estimates are proxies, no PT query evidence reported.'),
 ('P1','copper-type-finish/saucepan/tin-lined','Integrate an owner module with lining and re-tinning purchase checks.','existing guide modules','Verify the specific lining; no claim about cooking safety of unlined items.'),
 ('P2','maker-type/staub/food-warmer','If the existing makers owner accepts the insert, test warmers as its own measurable subcluster.','1 existing module; distinct route unmeasured','Do not confuse warmer with fondue burner.'),
 ('P2','special-type/fondue','Use current product facts to expand the existing fondue owner; avoid a competing URL.','existing English owner','Compare construction and missing components; no universal completeness.'),
 ('P2','ceramics-maker-type/longwy/plate-tableware','Review original maker’s marks and collect non-overlapping buying decisions before proposing a page.','held','4 archive leads are not 4 confirmed makers.'),
 ('P3','maker-type/le-creuset/baking-dish','Find sub-intents using GSC and existing product rows before building an archived-vs-available commercial family.','held','195 leads are broad archive coverage, not demand or stock.')]
def build(matrix):
 by={x['key']:x for x in matrix['rows']}
 result=[]
 for priority,key,task,capacity,gate in KEYS:
  r=by[key]
  result.append({'priority':priority,'key':key,'task':task,'archive_lots':r['support']['lots'],
   'demand_status':r['demand_status'],'demand':r['demand'],'prior_score':r['score'],
   'commercial_fit':r['commercial_fit'],'effort_1_to_3':r['implementation_effort'],
   'confidence':'high_same_intent' if r['demand_status']=='measured_direct' else 'medium_proxy' if r['demand_status']=='measured_proxy_only' else 'unmeasured',
   'owners':r['route']['owners'],'capacity':capacity,'release_gate':gate,'expected_impact':'unquantified; monitor indexed canonicals, clicks and direct enquiries before expansion'})
 return {'schema':'cc.execution-backlog/1','source_archive_lots':matrix['lot_count'],'source_opportunities':len(by),'items':result,
   'guardrail':'Production release and commercial results are not inferred from private previews.'}
if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('matrix',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
 a.output.write_text(json.dumps(build(json.loads(a.matrix.read_text())),ensure_ascii=False,indent=2)+'\n')
