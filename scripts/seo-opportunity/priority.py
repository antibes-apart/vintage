"""Cook CI only. Rank reviewed synthetic intent groups without writing the mission queue."""
import hashlib
import math
import re

import engine
import gsc_research as g
from handoff_rehearsal import packed

FIXTURES = engine.HERE / "fixtures"
REVIEW = FIXTURES / "priority-review.json"
SIGNALS = FIXTURES / "priority-signals.json"
AS_OF = engine.instant("2026-12-21T02:20:00+01:00")  # fixed scenario clock
WEIGHTS = dict(demand=25, readiness=25, commercial=20, organic=15, scale=10, timing=5)
GATES = ("intent", "factual", "unique", "private_safe", "visitor_value")
EMPTY_REVIEW = dict.fromkeys(("readiness", "commercial", "scale", "timing"))


def inputs_digest():
    files = [SIGNALS, REVIEW, engine.HERE / "seeds.json", FIXTURES / "demand.json"]
    return hashlib.sha256(packed([engine.read(path) for path in files])).hexdigest()


def validate_periods(doc, cycle):
    end = g.cycle_date(cycle) - 4*g.DAY
    expected = {k: list(v) for k, v in g.windows(end).items()}
    g.check(doc["source"] == "synthetic_fixture" and doc["cycle"] == cycle and
            doc["windows"] == expected and set(doc) == {"source", "cycle", "windows", "signals"})
    for signal in doc["signals"].values():
        g.check(set(signal) == {"volume", "impressions", "organic_difficulty", "paid_competition"})
        counts = signal["impressions"]
        g.check(set(counts) == set(expected))
        for value in [*counts.values(), signal["volume"]]:
            g.check(value is None or (type(value) is int and 0 <= value <= 10**10))
        week, cur, prev, quarter = (counts[k] for k in expected)
        if week is not None and cur is not None:
            g.check(week <= cur)
        if quarter is not None:
            g.check(sum(n for n in (cur, prev) if n is not None) <= quarter)
        for key in ("organic_difficulty", "paid_competition"):
            if signal[key] is not None:
                engine.valid_metric(signal[key], key, 100)


def score(signal, review):
    # Keep unknown contributions as intervals. No reweighting onto known factors.
    volume = signal["volume"]
    counts = signal["impressions"]
    cur, prev = counts["current"], counts["previous"]
    trend = None
    if cur is not None and prev is not None:
        trend = 100 * cur / (cur + prev) if cur + prev else 0
    level = None if volume is None else 100 * min(1, math.log1p(volume) / math.log1p(1000))
    difficulty = signal["organic_difficulty"]
    factors = {k: review[k] for k in EMPTY_REVIEW}
    factors["organic"] = None if difficulty is None else 100 - difficulty
    factors.update(volume=level, trend=trend)
    weights = {**WEIGHTS, "volume":15, "trend":10}
    g.check(weights.pop("demand") == weights["volume"] + weights["trend"])
    known = {k: engine.valid_metric(v, k, 100) for k, v in factors.items() if v is not None}
    coverage = sum(weights[k] for k in known)
    floor = sum(weights[k]*v for k, v in known.items()) / 100
    return dict(minimum=round(floor, 2), maximum=round(floor + 100 - coverage, 2),
                coverage=coverage, unknown=sorted(set(factors) - set(known)))


def enrich(group, signal, review):
    reasons = []
    owner = None
    evidence = set(group["evidence"])
    if review is None:
        reasons.append("missing_or_stale_review")
        review = EMPTY_REVIEW
    else:
        owner = review["owner"]
        if group["canonical_owner"] and owner != group["canonical_owner"]:
            reasons.append("owner_conflict")
        if not review["remaining_intent_gap"]:
            reasons.append("duplicate_intent")
        for key in GATES:
            if review.get(key) is not True:
                reasons.append(key)
        evidence.update(review["additional_archive"])
    if not review["commercial"]:
        reasons.append("commercial_relevance")
    if not review["readiness"] or not evidence:
        reasons.append("insufficient_evidence")
    for item in evidence:
        g.check(re.fullmatch(r"archive/[a-z0-9-]+/info\.json", item) and
                engine.public_evidence_exists(item, engine.ROOT))
    if not owner and not group["family"]:
        reasons.append("no_reviewed_target")
    action = "HOLD" if reasons else ("IMPROVE_EXISTING" if owner else "EXPAND_FAMILY")
    return dict(id=group["id"], action=action, reasons=reasons, owner=owner,
                proposed_review=review["evidence"] if not reasons else None,
                family=group["family"], historical_evidence=sorted(evidence),
                score=score(signal, review), volume=signal["volume"],
                impressions=signal["impressions"], organic_difficulty=signal["organic_difficulty"],
                paid_competition=signal["paid_competition"])


def checked_backlog(cycle):
    """Match the versioned synthetic output before returning any public summary."""
    result = _rank(cycle)
    g.check(result == engine.read(FIXTURES / "priority-expected.json"))
    return result


def _rank(cycle):
    signals = engine.read(SIGNALS)
    validate_periods(signals, cycle)
    index = engine.read(REVIEW)
    g.check(index["cycle"] == cycle and index["provenance"] == "synthetic_canonical_review")
    groups = engine.opportunities(engine.read(engine.HERE / "seeds.json"),
                                  engine.read(FIXTURES / "demand.json"), engine.ROOT)
    ids = {row["id"] for row in groups}
    g.check(len(ids) == len(groups) and ids == set(signals["signals"]) and
            set(index["intents"]) <= ids)
    rows = []
    for group in groups:
        ident = group["id"]
        g.check(re.fullmatch(r"FR:fr:[a-z0-9-]{1,60}", ident) and
                group["family"] in (None, "baking-serving"))
        review = engine.current_ownership(REVIEW, AS_OF, ident)
        rows.append(enrich(group, signals["signals"][ident], review))
    rows.sort(key=lambda row: (row["action"] == "HOLD", -row["score"]["minimum"],
                               -row["score"]["coverage"], row["id"]))
    return dict(source="synthetic_fixture", cycle=cycle, weights=WEIGHTS,
                dispatch_enabled=False, publish_enabled=False, paid_requests=0, backlog=rows)
