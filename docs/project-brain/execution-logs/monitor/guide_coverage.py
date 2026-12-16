"""One cohort rollup using the existing checked page-observations output; no network."""
from collections import defaultdict
from datetime import date
import json
from pathlib import Path
import sys

def summarize(registry, observations, *, allow_synthetic=False):
    if (observations.get('property'), observations.get('cohort_id')) != (registry['property'], registry['cohort_id']):
        raise ValueError('Observation registry does not match')
    source = observations.get('source')
    if source != 'gsc-ui-performance-csv-zip' and not (allow_synthetic and source=='synthetic-gsc-export-fixture'):
        raise ValueError('Existing authorized exports only; synthetic results are test-only')
    window=observations['period']
    start,end=map(date.fromisoformat,(window['from'],window['through']))
    if start>end: raise ValueError('Inverted date window')
    live = {p['url']:p for p in registry['pages'] if p['status']=='live_indexable'}
    seen=set()
    by=defaultdict(list)
    for row in observations['page_observations']:
        url=row['url']
        if url not in live or url in seen or row.get('period')!=window: raise ValueError('Unexpected URL or window')
        seen.add(url)
        p=live[url]
        if (row.get('family'), row.get('locale'))!=(p['family'],p['locale']): raise ValueError('Family/locale mismatch')
        if start<=date.fromisoformat(p['released_on']):
            raise ValueError('Use a window starting the day after release or later (GSC Pacific dates)')
        status=row['status']
        if status not in ('observed','not_in_export'): raise ValueError('Incomplete reporting window')
        m=row.get('metrics')
        if status=='observed':
            if not isinstance(m,dict) or any(type(m.get(k)) is not int or m[k]<0 for k in ('clicks','impressions')) or m['clicks']>m['impressions']:
                raise ValueError('Invalid observed counts')
        elif m is not None: raise ValueError('Unobserved rows cannot carry counts')
        by[(p['family'],p['locale'])].append(m)
    if seen!=set(live): raise ValueError('Missing expected cohort URL')
    groups=[]
    for (family,locale), rows in sorted(by.items()):
        observed=[m for m in rows if m is not None]
        totals={k:sum(m[k] for m in observed) for k in ('clicks','impressions')} if len(observed)==len(rows) else None
        groups.append({'family':family,'locale':locale,'expected':len(rows),'observed':len(observed),
                       'unobserved':len(rows)-len(observed),'complete_metrics':totals})
    return {'cohort_id':registry['cohort_id'],'source':source,'period':window,'groups':groups,
            'indexation_inferred':False,'conversions_inferred':False}

if __name__=='__main__':
    registry, data = (json.loads(Path(arg).read_text()) for arg in sys.argv[1:])
    print(json.dumps(summarize(registry,data),indent=2,ensure_ascii=False))
