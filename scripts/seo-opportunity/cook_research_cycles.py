"""Cook research cycles are independent Paris calendar slots."""
import re
from datetime import date

WEEKDAYS={0:"monday",3:"thursday"}
CYCLE=re.compile(r"cook-(monday|thursday)-(\d{4}-\d{2}-\d{2})",re.ASCII)

def cycle_id_for(day):
    weekday=WEEKDAYS.get(day.weekday())
    return f"cook-{weekday}-{day.isoformat()}" if weekday else None

def cycle_day(cycle):
    if not isinstance(cycle,str):
        raise ValueError("invalid Cook research cycle")
    matched=CYCLE.fullmatch(cycle)
    if matched is None:
        raise ValueError("invalid Cook research cycle")
    day=date.fromisoformat(matched.group(2))
    if cycle_id_for(day)!=cycle:
        raise ValueError("Cook research cycle weekday mismatch")
    return day
