"""Single-host Cook reader custody. No provider, GitHub or storage transport here."""
from contextlib import closing, contextmanager
import fcntl
import hashlib
import json
import os
import secrets
import sqlite3
import stat
import time

from gsc_research import check

TTL = 6 * 3600_000
LEASE = 600_000
NAME = "cook-receipts.sqlite"


def now():
    return time.time_ns() // 1_000_000


def private_folder(folder):
    info = folder.lstat()
    check(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid() and info.st_mode & 0o077 == 0)


def initialize(folder):
    """Provision once, explicitly. Never create or repair a missing journal on resume."""
    private_folder(folder)
    check(not any(folder.iterdir()))
    path = folder / NAME
    os.close(os.open(path, os.O_CREAT | os.O_EXCL | os.O_RDWR, 0o600))
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE custody(
          cycle TEXT PRIMARY KEY, run TEXT UNIQUE NOT NULL, collector INTEGER UNIQUE NOT NULL,
          binding TEXT NOT NULL, digest TEXT UNIQUE NOT NULL, delivery TEXT UNIQUE NOT NULL,
          created INTEGER NOT NULL, expires INTEGER NOT NULL, updated INTEGER NOT NULL,
          phase TEXT NOT NULL CHECK(phase IN ('prepared','reading','stored','delivered','purging','clean')),
          attempts INTEGER NOT NULL DEFAULT 0, deadline INTEGER, payload BLOB)""")
        db.execute("PRAGMA user_version=1")
    fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


@contextmanager
def locked(folder):
    private_folder(folder)
    path = folder / NAME
    with open(path, "r+b", opener=lambda p, flags: os.open(p, flags | os.O_NOFOLLOW)) as handle:
        info = os.fstat(handle.fileno())
        check(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and
              info.st_uid == os.getuid() and info.st_mode & 0o077 == 0)
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=rw", uri=True)) as db:
            check(db.execute("PRAGMA user_version").fetchone() == (1,))
            check(db.execute("PRAGMA journal_mode").fetchone() == ("delete",))
            db.execute("PRAGMA synchronous=FULL")
            db.execute("PRAGMA secure_delete=ON")
            db.row_factory = sqlite3.Row
            yield db


def cleanup(folder):
    """Run separately at expiry and on startup. Unconfirmed purges block all reads."""
    with locked(folder) as db:
        stamp = now()
        with db:
            db.execute("""UPDATE custody SET phase='purging',payload=NULL,updated=?
                          WHERE expires<=? AND phase!='clean'""", (stamp, stamp))
        check(not db.execute("""SELECT 1 FROM custody WHERE (phase IN ('clean','purging')
                             OR expires<=?) AND payload IS NOT NULL""", (stamp,)).fetchone())
        check(db.execute("PRAGMA quick_check").fetchone()[0] == "ok")
        with db:
            db.execute("UPDATE custody SET phase='clean' WHERE phase='purging' AND expires<=?", (stamp,))


class Custody:
    def __init__(self, db, binding, collector, digest, created):
        self.db = db
        self.cycle = binding["cycle"]
        self.identity = dict(cycle=self.cycle, run=binding["run"], collector=collector,
                             binding=json.dumps(binding, sort_keys=True), digest=digest,
                             created=created, expires=created + TTL)

    def guard(self):
        stamp = now()
        check(self.identity["created"] <= stamp < self.identity["expires"])
        check(not self.db.execute("""SELECT 1 FROM custody WHERE updated>? OR phase='purging'
          OR (phase!='clean' AND expires<=?) OR (phase='clean' AND payload IS NOT NULL)""",
                                  (stamp, stamp)).fetchone())
        return stamp

    def prepare(self):
        stamp = self.guard()
        with self.db:
            self.db.execute("""INSERT INTO custody
              (cycle,run,collector,binding,digest,created,expires,delivery,updated,phase)
              VALUES(:cycle,:run,:collector,:binding,:digest,:created,:expires,:delivery,:updated,'prepared')""",
                            dict(self.identity, delivery=secrets.token_hex(32), updated=stamp))

    def current(self):
        self.guard()
        row = self.db.execute("SELECT * FROM custody WHERE cycle=?", (self.cycle,)).fetchone()
        check(row is not None and all(row[k] == v for k,v in self.identity.items()))
        check(len(row["delivery"]) == 64 and row["phase"] in ("prepared","reading","stored"))
        if row["phase"] == "prepared":
            check(row["deadline"] is None and row["attempts"] == 0)
        else:
            check(1 <= row["attempts"] <= 3 and now() < row["deadline"] <= row["expires"])
        if row["phase"] == "stored":
            check(isinstance(row["payload"], bytes) and hashlib.sha256(row["payload"]).hexdigest() == row["digest"])
        else:
            check(row["payload"] is None)
        return row

    def before_take(self):
        row = self.current()
        check(row["phase"] != "stored" and row["attempts"] < 3)
        stamp = self.guard()
        with self.db:
            self.db.execute("""UPDATE custody SET phase='reading',attempts=attempts+1,updated=?,
              deadline=coalesce(deadline,min(expires,?)) WHERE cycle=?""",
                            (stamp, stamp+LEASE, self.cycle))
        return self.current()

    def save(self, encrypted):
        row = self.current()
        check(row["phase"] == "reading" and hashlib.sha256(encrypted).hexdigest() == row["digest"])
        with self.db:
            self.db.execute("UPDATE custody SET phase='stored',payload=?,updated=? WHERE cycle=?",
                            (encrypted, self.guard(), self.cycle))
        return self.current()

    def finish(self):
        check(self.current()["phase"] == "stored")
        with self.db:
            self.db.execute("UPDATE custody SET phase='delivered',updated=? WHERE cycle=?",
                            (self.guard(), self.cycle))
