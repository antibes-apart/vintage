#!/usr/bin/env python3
"""Offline shortlisting only. Never write into a site worktree or ship a source DB."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re
import sqlite3

_DIGEST = re.compile(r"[0-9a-f]{64}")


def screen(conn, list_name=None, start=1, end=1218):
    if not 1 <= start <= end:
        raise ValueError("Invalid position range")
    if list_name is None:
        lists = conn.execute("SELECT DISTINCT list_name FROM import_progress LIMIT 2").fetchall()
        if len(lists) != 1:
            raise ValueError("Select exactly one import sequence with --list-name")
        (list_name,) = lists[0]
    albums = {}
    incomplete = set()
    for pos, digest in conn.execute(
        """SELECT i.position, p.sha256 FROM import_progress i
        LEFT JOIN photos p ON p.object_id = i.object_id
        WHERE i.list_name = ? ORDER BY i.position""",
        (list_name,),
    ):
        if not isinstance(pos, int) or pos < 1:
            raise ValueError("Invalid import position")
        album = albums.setdefault(pos, set())
        if not isinstance(digest, str) or not _DIGEST.fullmatch(digest.lower()):
            incomplete.add(pos)
        else:
            album.add(digest.lower())
    if not albums:
        raise ValueError("Selected sequence contains no positions")
    if conn.execute(
        """SELECT 1 FROM import_progress WHERE list_name = ?
        GROUP BY position HAVING count(*) > 1 LIMIT 1""", (list_name,)
    ).fetchone():
        raise ValueError("Selected sequence contains duplicate positions")
    # Compare against the whole import sequence, not just the requested cohort.
    # Require >=2 distinct valid hashes and no missing hash for any photo row.
    by_set = defaultdict(list)
    for position, album in albums.items():
        if position not in incomplete and len(album) >= 2:
            by_set[frozenset(album)].append(position)
    groups = sorted(
        ({"positions": values, "distinct_photos": len(album)}
         for album, values in by_set.items()
         if len(values) >= 2 and any(start <= pos <= end for pos in values)),
        key=lambda group: group["positions"],
    )
    requested = {pos for pos in albums if start <= pos <= end}
    return {
        "range": [start, end],
        "positions_seen": len(requested),
        "positions_missing": end - start + 1 - len(requested),
        "sequence_positions_seen": len(albums),
        "incomplete_or_invalid_photo_hashes": sorted(requested & incomplete),
        "fewer_than_two_distinct_photos": sorted(
            pos for pos in requested - incomplete if len(albums[pos]) < 2
        ),
        "shared_complete_photo_sets": groups,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    parser.add_argument("--list-name", help="Required if the database has more than one sequence")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=1218)
    args = parser.parse_args()
    try:
        from contextlib import closing
        with closing(sqlite3.connect(args.database.resolve().as_uri() + "?mode=ro", uri=True)) as conn:
            result = screen(conn, args.list_name, args.start, args.end)
    except ValueError as exc:
        parser.exit(2, f"{exc}\n")
    except sqlite3.Error:
        parser.exit(2, "Could not read the required photo hashes and import positions from the database.\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
