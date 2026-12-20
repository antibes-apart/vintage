"""Invented receipts and provider-shaped projections. No input files or network."""
from datetime import datetime
from decimal import Decimal
import json

from labs_reconciliation import ACCOUNT, FIXTURE_IDS, LABS, LIMIT, PATH, UTC, audit

NOW = datetime(2026, 12, 21, 1, 15, tzinfo=UTC)
START = "2026-11-29 23:00:00 +00:00"
CUTOFF = "2026-12-21 01:14:40 +00:00"


def sample(task, stamp):
    return dict(id=task, url=PATH, status="20000", datetime_posted=stamp, datetime_done=stamp,
                cost=0.01440, metadata=dict(api=LABS, function="keyword_ideas", se_type="google"))


def page(rows, offset):
    query = dict(api=LABS, function="id_list", include_metadata=True, sort="asc",
                 datetime_from=START, datetime_to=CUTOFF, offset=offset, limit=LIMIT)
    task = dict(status_code=20000, cost=0, path=["v3",LABS,"id_list"], data=query,
                result_count=len(rows), result=rows)
    return json.dumps(dict(status_code=20000, cost=0, tasks_count=1, tasks_error=0,
                           tasks=[task])).encode()


def fixture():
    rows = [sample(task, f"2026-12-20 0{i}:15:00 +00:00")
            for i,task in enumerate(sorted(FIXTURE_IDS),1)]
    passes = [dict(account=ACCOUNT, observed=f"2026-12-21 01:14:{sec} +00:00",
                   pages=[page(rows,0),page([],2)]) for sec in (45,55)]
    charges = [dict(id=row["id"], receipt=f"fixture-{i}", project="cook", kind=LABS,
                    cost=Decimal("0.01440"), billed=row["datetime_done"], settled=True)
               for i,row in enumerate(rows,1)]
    statement = dict(source="synthetic-all-charges", account=ACCOUNT, currency="USD",
                     complete=True, final=True, unresolved=0, through=CUTOFF,
                     total=Decimal("0.02880"), charges=charges)
    statement["from"] = "2026-11-30 23:00:00 +00:00"
    return dict(source="synthetic_fixture", account=ACCOUNT, passes=passes,
                statement=statement, cutoff=CUTOFF)


if __name__ == "__main__":
    case = fixture()
    proof = audit(case, NOW)
    print(json.dumps({key:proof[key] for key in ("source","queryStable","matched",
                                               "knownMicros","accountComplete","paidEnabled")}))
