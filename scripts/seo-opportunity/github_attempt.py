"""Validate trusted, bounded GitHub Actions REST responses before receipt lookup.

This module performs no network, collection, or deployment. The caller obtains
the exact run and attempt pages directly from the official GitHub REST API.
"""
from datetime import datetime, timezone
import re


REPOSITORY = "antibes-apart/vintage"
PER_PAGE = 100
MAX_PAGES = 4


def _check(condition):
    if not condition:
        raise ValueError("GH_ATTEMPT_EVIDENCE_REJECTED")


def _positive_id(value):
    return type(value) is int and value > 0


def verify_attempt(run, pages, *, run_id, head, workflow, collector, collector_id):
    """Return original run and complete job list; never infer fields from a receipt."""
    try:
        _check(_positive_id(run_id) and _positive_id(collector_id))
        _check(type(head) is str and re.fullmatch(r"[a-f0-9]{40}", head))
        _check(type(workflow) is str and re.fullmatch(r"\.github/workflows/[a-z0-9-]+\.yml", workflow))
        _check(type(collector) is str and bool(collector))
        _check(run["id"] == run_id and type(run["run_attempt"]) is int and run["run_attempt"] == 1)
        _check(run["head_sha"] == head and run["head_branch"] == "main")
        _check(run["path"] == workflow and run["event"] == "workflow_dispatch")
        _check(run["status"] == "completed" and run["conclusion"] == "success")
        _check(run["repository"]["full_name"] == run["head_repository"]["full_name"] == REPOSITORY)
        stamp = run["created_at"]
        _check(type(stamp) is str and re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z", stamp))
        _check(datetime.fromisoformat(stamp).tzinfo == timezone.utc)
        _check(type(pages) is list and 1 <= len(pages) <= MAX_PAGES)
        total = pages[0]["total_count"]
        _check(type(total) is int and 1 <= total <= MAX_PAGES * PER_PAGE)
        _check(len(pages) == (total + PER_PAGE - 1) // PER_PAGE)
        ids, jobs = set(), []
        for ordinal, page in enumerate(pages):
            _check(type(page["total_count"]) is int and page["total_count"] == total)
            batch = page["jobs"]
            _check(type(batch) is list and len(batch) == min(PER_PAGE, total - ordinal * PER_PAGE))
            for job in batch:
                identifier = job["id"]
                _check(_positive_id(identifier) and identifier not in ids)
                ids.add(identifier)
                _check(job["run_id"] == run_id and type(job["run_attempt"]) is int and job["run_attempt"] == 1)
                _check(job["head_sha"] == head and job["head_branch"] == "main" and job["status"] == "completed")
                jobs.append(job)
        selected = [j for j in jobs if j["name"] == collector]
        _check(len(selected) == 1 and selected[0]["id"] == collector_id and selected[0]["conclusion"] == "success")
        return run, jobs
    except (TypeError, KeyError, ValueError):
        raise ValueError("GH_ATTEMPT_EVIDENCE_REJECTED") from None
