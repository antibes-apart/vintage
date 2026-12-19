"""Offline-first Cook & Collect opportunity discovery. No network, credentials or publishing."""
import argparse
import contextlib
import datetime as dt
import fcntl
import json
import os
import pathlib
import tempfile
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
PROJECT = "cook-and-collect"
PROJECT_MONTHLY_MICRO_USD = 5_000_000  # Separate, non-transferable $5 partition of $10 combined.
PHASES = {"RUNNING", "READY", "PROCESSING", "COMPLETED", "FAILED", "BUDGET_EXCEEDED"}
OPPORTUNITY_ACTIONS = {"IMPROVE_EXISTING", "EXPAND_FAMILY", "CANDIDATE_NEW_PAGE", "HOLD"}

def norm(value):
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())

def read(path):
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))

def instant(value):
    out = dt.datetime.fromisoformat(value)
    if out.utcoffset() is None:
        raise ValueError("Timezone-aware timestamp required")
    return out.astimezone(dt.timezone.utc)

def key(row):
    return (row["market"], row["language"], norm(row["query"]))

def valid_metric(value, field, maximum=None):
    if type(value) not in (int, float) or not 0 <= value or (maximum is not None and value > maximum):
        raise ValueError(f"Bad {field}")
    if value == float("inf"):
        raise ValueError(f"Bad {field}")
    return value

def empty_state():
    return dict(schema=1, project=PROJECT, runs=[], queue={}, budget={}, missions={})

def save_atomic(path, data):
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=".opp-", text=True)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, sort_keys=True, allow_nan=False)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)

@contextlib.contextmanager
def opened_state(path):
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.with_suffix(path.suffix + ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        state = read(path) if path.exists() else empty_state()
        if state.get("project") != PROJECT or state.get("schema") != 1:
            raise ValueError("Wrong project or state version")
        yield state

def reserve(current, upper_micro_usd):
    """Pure fail-closed budget primitive. Future live adapter must persist before requesting."""
    if type(current) is not int or type(upper_micro_usd) is not int or current < 0 or upper_micro_usd <= 0:
        raise ValueError("Known positive integer micro-USD upper bound required")
    if current + upper_micro_usd > PROJECT_MONTHLY_MICRO_USD:
        raise OverflowError("BUDGET_EXCEEDED")
    return current + upper_micro_usd

def reserve_request(path, now, request_id, upper_micro_usd):
    """Durably reserve before any future transport; same request ID never rebills."""
    with opened_state(path) as state:
        spent = 0
        ledger = state["budget"]
        month = now.astimezone(dt.timezone.utc).strftime("%Y-%m")
        for old_month, rows in ledger.items():
            if request_id in rows:
                old = rows[request_id]
                if upper_micro_usd != old["reserved_micro_usd"]:
                    raise ValueError("Idempotency key already used with a different estimate")
                return dict(old, outcome="ALREADY_RESERVED")
            if old_month == month:
                spent += sum(row.get("actual_micro_usd", row["reserved_micro_usd"]) for row in rows.values())
        if any(row["status"] == "OVER_ESTIMATE" for rows in ledger.values() for row in rows.values()):
            raise OverflowError("BUDGET_EXCEEDED: unresolved billing overage")
        reserve(spent, upper_micro_usd)
        entry = dict(status="RESERVED", reserved_micro_usd=upper_micro_usd)
        ledger.setdefault(month, {})[request_id] = entry
        save_atomic(path, state)
        return dict(entry, outcome="NEW_RESERVATION")

def settle_request(path, request_id, actual_micro_usd):
    """An uncertain request keeps its reservation, including after a retry."""
    if type(actual_micro_usd) is not int or actual_micro_usd < 0:
        raise ValueError("Confirmed non-negative integer micro-USD cost required")
    with opened_state(path) as state:
        row = next((rows[request_id] for rows in state["budget"].values() if request_id in rows), None)
        if row is None:
            raise ValueError("Unknown budget reservation")
        if "actual_micro_usd" in row:
            if row["actual_micro_usd"] != actual_micro_usd:
                raise ValueError("Conflicting provider settlement")
            return row
        row.update(status="SETTLED" if actual_micro_usd <= row["reserved_micro_usd"] else "OVER_ESTIMATE",
                   actual_micro_usd=actual_micro_usd)
        save_atomic(path, state)
        return row

def public_evidence_exists(relpath, repository):
    p = pathlib.PurePosixPath(relpath)
    if p.is_absolute() or ".." in p.parts or len(p.parts) < 3 or p.parts[0] != "archive" or p.suffix != ".json":
        return False
    f = (repository / p).resolve()
    return f.is_relative_to(repository.resolve()) and f.is_file()

def opportunities(seeds, fixture, repo):
    """Synthetic input is never mistaken for a verified demand report."""
    if fixture.get("provenance") != "synthetic_fixture":
        raise ValueError("Only labelled synthetic input is admitted by the pilot")
    by_key = {}
    for entry in fixture["rows"]:
        k = key(entry)
        if k in by_key:
            raise ValueError("Duplicate fixture key")
        by_key[k] = entry
    groups = {}
    for seed in seeds:
        k = key(seed)
        identity = ":".join((*k[:2], seed["intent_id"]))
        g = groups.setdefault(identity, {"variants": set(), "score": 0, "observed": [], "owner": seed["canonical_owner"], "evidence": set(), "checked": True, "family": seed["family"], "seen_demand": False})
        if g["owner"] != seed["canonical_owner"] or g["family"] != seed["family"]:
            raise ValueError("Conflicting canonical ownership for equivalent intent")
        g["variants"].add(k[2]) # approved seed text only; never export unapproved GSC queries.
        g["checked"] &= seed.get("canonical_reviewed") is True
        g["evidence"].update(p for p in seed["evidence"] if public_evidence_exists(p, repo))
        metrics = by_key.get(k)
        relevance = valid_metric(seed["commercial_relevance"], "relevance", 5)
        effort = valid_metric(seed["effort"], "effort", 5)
        scale = valid_metric(seed["scale"], "scale", 5)
        score = 4 * relevance + 3 * scale - 2 * effort
        if metrics is not None:
            v = valid_metric(metrics["volume"], "volume")
            imp = valid_metric(metrics["impressions"], "impressions")
            kd = valid_metric(metrics["difficulty"], "difficulty", 100)
            pos = valid_metric(metrics["position"], "position")
            if pos == 0:
                raise ValueError("Position must be positive")
            g["seen_demand"] |= v > 0 or imp > 0
            score += min(v / 10, 20) + min(imp / 10, 15) + (5 if 5 <= pos <= 25 else 0) - kd / 10
            g["observed"].append({"query": k[2], "volume": v, "impressions": imp, "difficulty": kd, "position": pos})
        g["score"] = max(g["score"], score)
    output = []
    for identity, g in groups.items():
        score = round(g["score"] + min(len(g["evidence"]), 3) * 5, 2)
        if not (g["evidence"] and g["checked"] and g["seen_demand"]):
            action = "HOLD"
        elif g["owner"]:
            action = "IMPROVE_EXISTING"
        elif g["family"]:
            action = "EXPAND_FAMILY"
        else:
            action = "CANDIDATE_NEW_PAGE"
        output.append(dict(id=identity, action=action, score=score,
                           seed_queries=sorted(g["variants"]), canonical_owner=g["owner"],
                           family=g["family"], evidence=sorted(g["evidence"]),
                           metrics=sorted(g["observed"], key=lambda row: row["query"]),
                           provenance="synthetic_fixture", publish_eligible=False))
    return sorted(output, key=lambda x: (-x["score"], x["id"]))

def collect(path, now, run_id, repo, fixture_path, seed_path):
    with opened_state(path) as state:
        old = next((r for r in state["runs"] if r["id"] == run_id), None)
        if old is not None and old["status"] in {"READY", "PROCESSING", "COMPLETED"}:
            return dict(id=run_id, outcome="IDEMPOTENT", status=old["status"], admitted=old["admitted"])
        previous = [instant(r["started_at"]) for r in state["runs"] if r["status"] in {"READY", "PROCESSING", "COMPLETED"}]
        if previous and now - max(previous) < dt.timedelta(hours=72):
            return dict(id=run_id, outcome="CADENCE_WAIT", next_at=(max(previous) + dt.timedelta(hours=72)).isoformat())
        state["runs"] = [r for r in state["runs"] if r["id"] != run_id]
        run = dict(id=run_id, status="RUNNING", source="synthetic_fixture", started_at=now.isoformat(),
                   cost_micro_usd=0, admitted=0, queue_ids=[])
        state["runs"].append(run)
        save_atomic(path, state)
        try:
            rows = opportunities(read(seed_path), read(fixture_path), repo)
            for row in rows:
                ident = row["id"]
                previous_row = state["queue"].get(ident)
                if previous_row is None or previous_row["status"] in {"READY", "FAILED"}:
                    state["queue"][ident] = dict(row, status="READY" if row["action"] != "HOLD" else "FAILED")
                if row["action"] != "HOLD":
                    run["admitted"] += 1
                    run["queue_ids"].append(ident)
            run["status"] = "READY"
            save_atomic(path, state)
            return dict(id=run_id, outcome="COLLECTED", status=run["status"], admitted=run["admitted"],
                        effects="fixture_only_no_external_requests")
        except Exception:
            run["status"] = "FAILED"
            save_atomic(path, state)
            raise

def take(path, run_id, mission_id):
    """Claims are visible but never start an external task in the pilot."""
    with opened_state(path) as state:
        if mission_id in state["missions"]:
            mission = state["missions"][mission_id]
            if mission["run_id"] != run_id:
                raise ValueError("Mission id already belongs to a different run")
            return mission
        run = next((r for r in state["runs"] if r["id"] == run_id), None)
        if run is None or run["status"] != "READY":
            raise ValueError("Run must actually be READY")
        ids = [ident for ident in run["queue_ids"] if state["queue"][ident]["status"] == "READY"]
        if not ids:
            raise ValueError("No READY opportunities")
        mission = dict(id=mission_id, run_id=run_id, status="PROCESSING", opportunities=ids,
                       fixture=True, codex_task=None, publication_verified=False, reviews_due=[])
        state["missions"][mission_id] = mission
        for ident in ids:
            state["queue"][ident]["status"] = "PROCESSING"
        run["status"] = "PROCESSING"
        save_atomic(path, state)
        return mission

def complete(path, mission_id):
    with opened_state(path) as state:
        m = state["missions"].get(mission_id)
        if m is None or m["status"] not in {"PROCESSING", "COMPLETED"} or not m.get("fixture"):
            raise ValueError("No in-progress fixture mission")
        if m["status"] == "COMPLETED":
            return m
        m["status"] = "COMPLETED"
        for ident in m["opportunities"]:
            state["queue"][ident]["status"] = "COMPLETED"
        next(r for r in state["runs"] if r["id"] == m["run_id"])["status"] = "COMPLETED"
        save_atomic(path, state)
        return m

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state", required=True, type=pathlib.Path)
    cmd = parser.add_subparsers(dest="command", required=True)
    add = cmd.add_parser("collect-fixture")
    add.add_argument("--run-id", required=True)
    add.add_argument("--at", required=True)
    claim = cmd.add_parser("claim-fixture")
    claim.add_argument("--run-id", required=True)
    claim.add_argument("--mission-id", required=True)
    finish = cmd.add_parser("complete-fixture")
    finish.add_argument("--mission-id", required=True)
    args = parser.parse_args()
    if args.command == "collect-fixture":
        obj = collect(args.state, instant(args.at), args.run_id, ROOT, HERE/"fixtures/demand.json", HERE/"seeds.json")
    elif args.command == "claim-fixture":
        obj = take(args.state, args.run_id, args.mission_id)
    else:
        obj = complete(args.state, args.mission_id)
    print(json.dumps(obj, ensure_ascii=False))

if __name__ == "__main__":
    main()
