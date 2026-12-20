"""Offline fixture contract. No transport, credentials, raw output or live approval."""
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import json
import re
from zoneinfo import ZoneInfo

UTC = timezone.utc
PARIS = ZoneInfo("Europe/Paris")
FORMAT = "%Y-%m-%d %H:%M:%S +00:00"
ACCOUNT = "synthetic-only"
LABS = "dataforseo_labs"
PATH = "v3/dataforseo_labs/google/keyword_ideas/live"
MAX_PAGES = 5  # Two passes. No unbounded retries.
LIMIT = 2  # Deliberately tiny to exercise pagination.
FIXTURE_IDS = frozenset(f"00000000-0000-0000-0000-{i:012d}" for i in (1, 2))


class Gap(ValueError):
    pass


def require(ok):
    if not ok:
        raise Gap("Incomplete synthetic reconciliation")


def micros(value):
    """Parse an exact JSON decimal. No floating point or rounding of fractions."""
    require(type(value) in (int, Decimal))
    amount = Decimal(value)
    require(amount.is_finite() and not amount.is_signed() and amount <= 1_000_000)
    require(-24 <= amount.as_tuple().exponent <= 12 and len(amount.as_tuple().digits) <= 30)
    numerator, denominator = amount.as_integer_ratio()
    result, remainder = divmod(numerator * 1_000_000, denominator)
    require(not remainder)
    return result


def timestamp(text):
    value = datetime.strptime(text, FORMAT).replace(tzinfo=UTC)
    require(value.strftime(FORMAT) == text)
    return value


def month_start(now):
    return now.astimezone(PARIS).replace(day=1, hour=0, minute=0, second=0,
                                         microsecond=0).astimezone(UTC)


def unique(pairs):
    require(len(pairs) == len(dict(pairs)))
    return dict(pairs)


def parse_tasks(raw, count):
    require(type(raw) is bytes and 0 < len(raw) <= 256_000)
    obj = json.loads(raw.decode("utf8"), parse_float=Decimal, object_pairs_hook=unique,
                     parse_constant=lambda _: require(False))
    require(type(obj["tasks_count"]) is int and obj["tasks_count"] == count and
            type(obj["tasks_error"]) is int and obj["tasks_error"] == 0 and
            isinstance(obj["tasks"], list) and len(obj["tasks"]) == count)
    common = {"status_code", "status_message", "cost", "time"}
    require(set(obj) <= common | {"version","tasks_count","tasks_error","tasks"})
    for task in obj["tasks"]:
        require(set(task) <= common | {"id","path","data","result_count","result"})
    for envelope in (obj, *obj["tasks"]):
        require(type(envelope["status_code"]) is int and envelope["status_code"] == 20000
                and micros(envelope["cost"]) == 0)
    return obj["tasks"]


def parse_page(raw, expected):
    task, = parse_tasks(raw, 1)
    return task_rows(task, expected)


def task_rows(task, expected):
    require(task["path"] == ["v3", LABS, "id_list"])
    data = task["data"]
    require(set(data) == set(expected) and all(type(data[k]) is type(v) and data[k] == v
                                               for k, v in expected.items()))
    rows = task["result"]
    require(type(rows) is list and type(task["result_count"]) is int and
            len(rows) == task["result_count"] <= LIMIT)
    return rows


@dataclass(frozen=True)
class Record:
    task: str
    posted: datetime
    done: datetime
    amount: int


def record(row, start, cutoff):
    require(set(row) == {"id","url","datetime_posted","datetime_done","cost","status","metadata"})
    require(re.fullmatch(r"00000000-0000-0000-0000-[0-9]{12}", row["id"]))
    require(row["url"] == PATH and row["status"] == "20000")
    # Only a sanitized projection is accepted. No keyword, tag or provider echo.
    require(row["metadata"] == dict(api=LABS, function="keyword_ideas", se_type="google"))
    posted, done = timestamp(row["datetime_posted"]), timestamp(row["datetime_done"])
    require(start <= posted <= done < cutoff)
    return Record(row["id"], posted, done, micros(row["cost"]))


def scan(pages, start, cutoff):
    """Offset traversal over one fixed interval, with an explicit empty tail."""
    require(type(pages) is list and 1 <= len(pages) <= MAX_PAGES)
    seen, results = set(), []
    for index, raw in enumerate(pages):
        params = dict(api=LABS, function="id_list", include_metadata=True, sort="asc",
                      datetime_from=start.strftime(FORMAT), datetime_to=cutoff.strftime(FORMAT),
                      offset=len(results), limit=LIMIT)
        rows = parse_page(raw, params)
        require(bool(rows) == (index < len(pages) - 1))
        # A short nonterminal page is ambiguous. Only accept an empty confirmation next.
        require(len(rows) == LIMIT or index >= len(pages) - 2)
        for row in rows:
            item = record(row, start, cutoff)
            require(item.task not in seen and (not results or item.done >= results[-1].done))
            seen.add(item.task)
            results.append(item)
    return results


def stable_query(fixture, now):
    require(isinstance(now, datetime) and now.tzinfo is UTC and fixture["account"] == ACCOUNT)
    start = month_start(now) - timedelta(days=1)
    cutoff = timestamp(fixture["cutoff"])
    require(timedelta(0) <= now-cutoff <= timedelta(seconds=60) and
            month_start(cutoff) == month_start(now) and cutoff-start <= timedelta(days=28))
    passes = fixture["passes"]
    require(type(passes) is list and len(passes) == 2)
    first, second = passes
    observations = []
    for capture in passes:
        observed = timestamp(capture["observed"])
        require(capture["account"] == ACCOUNT and cutoff <= observed <= now)
        observations.append(observed)
    require(observations[0] < observations[1])
    rows = scan(first["pages"], start, cutoff)
    require(rows == scan(second["pages"], start, cutoff))
    return rows, cutoff


def complete_account(statement, rows, cutoff):
    """Independent fixture statement, never inferred from Labs or user_data."""
    start = month_start(cutoff)
    require(statement["source"] == "synthetic-all-charges" and statement["account"] == ACCOUNT and
            statement["currency"] == "USD" and statement["complete"] is True and
            statement["final"] is True and timestamp(statement["from"]) == start and
            timestamp(statement["through"]) == cutoff and statement["unresolved"] == 0 and
            type(statement["unresolved"]) is int)
    require(type(statement["charges"]) is list and len(statement["charges"]) <= 100)
    tasks = {row.task:row for row in rows}
    receipts = set()
    ledger = []
    total = 0
    for entry in statement["charges"]:
        receipt = entry["receipt"]
        require(re.fullmatch(r"fixture-[0-9]{1,5}", receipt) and receipt not in receipts)
        receipts.add(receipt)
        billed = timestamp(entry["billed"])
        amount = micros(entry["cost"])
        require(start <= billed < cutoff and entry["settled"] is True and entry["project"] == "cook")
        if entry["kind"] == LABS:
            item = tasks.pop(entry["id"])
            require(item.amount == amount and item.posted <= billed)
        else:
            require(entry["kind"] == "manual" and entry["id"] is None)
        # Existing one-shots are external manual debits only. They cannot
        # serve as proof for a managed claim or release an outstanding hold.
        ledger.append([receipt, entry["project"], billed.astimezone(PARIS).date().isoformat(),
                       amount, None, None])
        total += amount
    require(not tasks and total == micros(statement["total"]))
    return total, hashlib.sha256(json.dumps(sorted(ledger),separators=(",",":")).encode()).hexdigest()


def audit(fixture, now):
    """Return only safe aggregates. Any failure leaves account permission suspended."""
    result = dict(source="synthetic-audit-v1", queryStable=False, matched=0,
                  knownMicros=0, accountComplete=False, paidEnabled=False)
    try:
        require(fixture["source"] == "synthetic_fixture")
        rows, cutoff = stable_query(fixture, now)
        known = [r for r in rows if r.task in FIXTURE_IDS]
        require(len(known) == 2 and all(r.amount == 14_400 and
                r.posted.astimezone(PARIS).date().isoformat() == "2026-12-20" for r in known))
        result.update(queryStable=True, matched=2, knownMicros=28_800)
        total, ledger = complete_account(fixture["statement"], rows, cutoff)
        result.update(accountComplete=True, month=cutoff.astimezone(PARIS).strftime("%Y-%m"),
                      asOf=int(cutoff.timestamp())*1000, total=total, ledgerSha256=ledger)
    except (ValueError, TypeError, KeyError, OverflowError, InvalidOperation, RecursionError):
        pass
    return result
