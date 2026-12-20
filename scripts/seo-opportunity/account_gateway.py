"""Offline account service model. No HTTP, environment access or live tariff."""
import hashlib
import json
import sqlite3
from contextlib import contextmanager, closing
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo

from providers import LABS_SUGGESTIONS, suggestion_request

PARIS = ZoneInfo("Europe/Paris")
PROJECT = {"cook": 6_000_000, "apart": 2_000_000}
CYCLE = {0: 1_000_000, 3: 600_000}
MONTH = 10_000_000
# Synthetic single-task prices in micro-USD. No reserve grant mechanism.
FIXTURE_RATES = {LABS_SUGGESTIONS: (date(2026, 12, 1), date(2027, 2, 1), 10_000, 220)}


class Blocked(Exception):
    pass


def require(condition):
    if not condition:
        raise Blocked("Account policy blocked request")


def money(value):
    return type(value) is int and 0 <= value < 2**63


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


@dataclass(frozen=True)
class Snapshot:
    observed: datetime
    balance: int
    month: str
    spent: int  # complete provider total, including manual transactions
    freshness: date


class FixtureGateway:
    """One service-controlled DB, clock and fake provider across all callers."""

    def __init__(self, path, clock, provider):
        self.path, self.clock, self.provider = path, clock, provider
        with self.transaction() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS ledger(
                id TEXT PRIMARY KEY, project TEXT NOT NULL, day TEXT NOT NULL,
                fingerprint TEXT, version TEXT, maximum INTEGER NOT NULL,
                actual INTEGER, retrieved TEXT)""")

    @contextmanager
    def transaction(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            yield db

    def import_manual(self, receipt, project, day, amount):
        """Trusted export ingestion only. Use immutable provider transaction IDs."""
        require(receipt and project in PROJECT and money(amount) and type(day) is date)
        values = ("manual/" + receipt, project, day.isoformat(), amount)
        with self.transaction() as db:
            db.execute("""INSERT OR IGNORE INTO ledger(id, project, day, maximum, actual)
                          VALUES(?,?,?,?,?)""", (*values, amount))
            require(db.execute("SELECT id,project,day,actual FROM ledger WHERE id=?",
                               values[:1]).fetchone() == values)

    def reconcile(self, ident, actual):
        """Also used after evidence-based investigation of an interrupted call."""
        require(money(actual))
        with self.transaction() as db:
            changed = db.execute("""UPDATE ledger SET actual=?, retrieved=coalesce(retrieved,?)
                WHERE id=? AND fingerprint IS NOT NULL AND (actual IS NULL OR actual=?)""",
                (actual, self.clock().astimezone(PARIS).isoformat(), ident, actual))
            require(changed.rowcount == 1)
            maximum, = db.execute("SELECT maximum FROM ledger WHERE id=?", (ident,)).fetchone()
        require(actual <= maximum)  # persist overruns before halting

    def research(self, project, cycle, request_id, keyword, country, language):
        require(project in PROJECT and isinstance(request_id, str) and request_id.strip())
        request = suggestion_request(" ".join(keyword.casefold().split()), country, language)
        endpoint, (task,) = request
        fingerprint = digest([project, request])
        ident = digest([project, request_id])
        with self.transaction() as db:
            now = self.clock().astimezone(PARIS)
            day = now.date()
            month = day.isoformat()[:7]
            require(cycle == day.isoformat() and day.weekday() in CYCLE)
            old = db.execute("SELECT fingerprint,actual FROM ledger WHERE id=?", (ident,)).fetchone()
            if old:
                require(old[0] == fingerprint and old[1] is not None)
                return "duplicate"
            # One outstanding call account-wide. A crash leaves the same durable hold.
            require(not db.execute("SELECT 1 FROM ledger WHERE actual IS NULL OR actual>maximum").fetchone())
            snap = self.provider.snapshot()
            require(isinstance(snap, Snapshot) and snap.month == month and
                    money(snap.balance) and money(snap.spent) and
                    type(snap.freshness) is date and snap.freshness <= day and
                    snap.observed.tzinfo and snap.observed.astimezone(PARIS).date() == day and
                    0 <= now.timestamp() - snap.observed.timestamp() <= 60)
            cached = db.execute("""SELECT retrieved,version FROM ledger WHERE fingerprint=?
                                  ORDER BY day DESC LIMIT 1""", (fingerprint,)).fetchone()
            if cached and (now.timestamp() - datetime.fromisoformat(cached[0]).timestamp() < 30*86400
                           or snap.freshness.isoformat() <= cached[1]):
                return "reuse"
            require(endpoint in FIXTURE_RATES)
            start, end, base, unit = FIXTURE_RATES[endpoint]
            require(start <= day < end and task["limit"] == 20 and
                    not task["include_clickstream_data"] and not task["include_serp_info"])
            # Allow for an additional seed row and round 10% headroom up.
            maximum = ((base + unit * (task["limit"] + 1)) * 11 + 9) // 10
            total, allocated, daily = db.execute("""
                SELECT coalesce(sum(actual),0),
                       coalesce(sum(actual) FILTER (WHERE project=?),0),
                       coalesce(sum(actual) FILTER (WHERE day=?),0)
                FROM ledger WHERE substr(day,1,7)=?""", (project, cycle, month)).fetchone()
            require(total == snap.spent and maximum <= snap.balance and
                    total + maximum <= MONTH and allocated + maximum <= PROJECT[project] and
                    daily + maximum <= CYCLE[day.weekday()])
            db.execute("INSERT INTO ledger VALUES(?,?,?,?,?,?,NULL,NULL)",
                       (ident, project, cycle, fingerprint, snap.freshness.isoformat(), maximum))

        # Commit before sending. Never automatically release or retry on any exception.
        sent = self.clock().astimezone(PARIS)
        require(sent.date() == day and 0 <= sent.timestamp() - snap.observed.timestamp() <= 60)
        actual = self.provider.simulate(ident, request)
        self.reconcile(ident, actual)
        return "settled"
