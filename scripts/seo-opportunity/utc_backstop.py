"""Hypothetical daily cap arithmetic only. Never authorizes or changes a limit."""
from datetime import datetime, timedelta
from account_gateway import MONTH, PARIS
from labs_reconciliation import UTC, require


def exposure(year, month, daily_micros, *, effective, uninterrupted, prior=None,
             remaining=None, unsettled=None, authoritative=False):
    start = datetime(year, month, 1, tzinfo=PARIS).astimezone(UTC)
    end = datetime(year + month//12, month%12 + 1, 1, tzinfo=PARIS).astimezone(UTC)
    require(effective.tzinfo is UTC and effective < end and uninterrupted is True)
    require(type(daily_micros) is int and daily_micros > 0)
    # A partial UTC day can expose the entire cap. Never prorate hours.
    first = max(start, effective).date()
    last = (end - timedelta(microseconds=1)).date()
    dates = (last-first).days + 1
    if effective > start:
        require(authoritative is True and type(prior) is int and prior >= 0 and
                type(remaining) is int and remaining >= 0 and prior + remaining == MONTH)
    else:
        require(prior is None and remaining is None)
        prior = 0
    require(type(unsettled) is int and unsettled >= 0)
    upper = prior + unsettled + dates * daily_micros
    return dict(utc_dates=dates, upper_micros=upper, arithmetic_within_limit=upper <= MONTH,
                paid_enabled=False)
