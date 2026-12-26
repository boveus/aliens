"""Recheck Argentine observation clocks after modern.py has staged the source index."""
import argparse
from collections import defaultdict
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import re
from zoneinfo import ZoneInfo

from modern import CACHE, OUTPUT, REPORTS, incident

REVIEWS = Path(__file__).parent / "reviews" / "argentina.json"
# The detector deliberately casts a wide net. Durations, UTC and simulation
# clocks are also candidates. The review ledger is the only acceptance path.
CLOCK = re.compile(r"(?<![\d:])([01]?\d|2[0-3])\s*([:.])\s*([0-5]\d)(?!\d)")
BOUNDARY = re.compile(r"^\d* ?(?:CASO\b|CONCLUSIONES FINALES|INVESTIGACIÓN DE CAMPO|INFORME PRELIMINAR)")


def clocks(text):
    for match in CLOCK.finditer(text):
        hour, separator, minute = match.groups()
        if separator == "." and not re.match(r"\s*hs?\b", text[match.end():], re.I):
            continue  # decimal numbers, including measurements
        yield f"{int(hour):02d}:{minute}"


def scan(rows):
    """Return page numbers and candidate clocks only. Keep the source text private."""
    import pymupdf

    by_year = defaultdict(dict)
    for item in rows:
        _, year, page = item.split("-")
        by_year[int(year)][int(page)] = item
    hits = {}
    for year, starts in by_year.items():
        path = CACHE / f"{year}.pdf"
        if sha256(path.read_bytes()).hexdigest() != REPORTS[year]:
            raise ValueError(f"Review changed {year} report before republishing clocks")
        with pymupdf.open(path) as report:
            pages = [" ".join(p.get_text().split()) for p in report]
        for first, item in starts.items():
            if incident(pages[first - 1]) != rows[item]["date"]:
                raise ValueError(f"Source date changed on {item}")
            hits[item] = {}
            for page in range(first, min(len(pages) + 1, first + 8)):
                text = pages[page - 1]
                if page > first and (page in starts or BOUNDARY.match(text)):
                    break
                hits[item][page] = list(clocks(text))
    return hits


def validate_clock(clock):
    if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", clock):
        raise ValueError(f"Invalid local clock {clock}")


def update(row, review, hits):
    if row["date"] != review["date"] or review["page"] not in hits:
        raise ValueError(f"Recheck date and source page for {row['id']}")
    if "skip" in review:
        return None
    date.fromisoformat(row["date"])
    page, time = review["page"], review["time"]
    validate_clock(time)
    if time not in hits[page] or row["time"] is not None:
        raise ValueError(f"Recheck time on {row['id']} page {page}")
    url = row["url"].split("#")[0]
    if not url.startswith("https://www.argentina.gob.ar/sites/default/files/") or not url.endswith(".pdf"):
        raise ValueError(f"Unexpected evidence URL on {row['id']}")
    change = dict(time=time, note=review["note"], timeBasis=review["timeBasis"],
                  evidenceUrl=f"{url}#page={page}")
    if "zone" in review:
        if "zone" in row:
            raise ValueError(f"Recheck existing time zone on {row['id']}")
        change["zone"] = review["zone"]
    ZoneInfo(row.get("zone") or change["zone"])
    if "window" in review:
        window = review["window"]
        start, end = window["start"], window["end"]
        validate_clock(start)
        validate_clock(end)
        if not (start < end and start <= time <= end and window["kind"] in ("observed", "estimated")
                and window["anchor"] == time and window["label"]):
            raise ValueError(f"Invalid same-day interval on {row['id']}")
        printed = {clock for values in hits.values() for clock in values}
        if not ({start, end} & printed) or (window["kind"] == "observed" and not {start, end} <= printed):
            raise ValueError(f"Missing reported boundary on {row['id']}")
        change["window"] = window
    return change


def evaluate(rows, phase, hits):
    changes = {}
    matched = withheld = wrong = 0
    for item, review in phase.items():
        change = update(rows[item], review, hits[item])
        if change:
            changes[item] = change
        first = next((clock for values in hits[item].values() for clock in values), None)
        if first:
            matched += 1
            if not change:
                withheld += 1
            elif first != change["time"]:
                wrong += 1
    print(f"{len(phase)} reviewed, {matched} clock candidates, {len(changes)} timed, "
          f"{sum('window' in c for c in changes.values())} windows. "
          f"First-clock baseline: {withheld} unsupported, {wrong} different anchors.")
    return changes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--cached", action="store_true")
    mode.add_argument("--refresh", action="store_true", help="Use reports just downloaded by modern.py")
    mode.add_argument("--check", action="store_true", help="Compare with existing overlay")
    mode.add_argument("--pilot", action="store_true", help="Evaluate just the sample without publishing")
    args = parser.parse_args()
    records = json.loads((OUTPUT / "modern.json").read_text(encoding="utf8"))
    rows = {row["id"]: row for row in records}
    reviews = json.loads(REVIEWS.read_text(encoding="utf8"))
    pilot, expansion = reviews["pilot"], reviews["expansion"]
    if len(rows) != len(records) or len(pilot) != 30 or pilot.keys() & expansion.keys():
        raise ValueError("Check pilot size and duplicate record IDs")
    hits = scan(rows)
    print(f"{len(rows)} indexed, {sum(any(values.values()) for values in hits.values())} with clock candidates")
    changes = evaluate(rows, pilot, hits)
    if args.pilot:
        return
    candidates = {item for item, pages in hits.items() if any(pages.values())}
    if candidates - pilot.keys() != expansion.keys():
        raise ValueError("Review changes in the Argentine clock candidates")
    changes.update(evaluate(rows, expansion, hits))
    target = OUTPUT / "argentina-review.json"
    if args.check:
        if json.loads(target.read_text(encoding="utf8")) != changes:
            raise ValueError("Published Argentine review differs from the source audit")
    else:
        target.write_text(json.dumps(changes, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
                          + "\n", encoding="utf8")
    print(f"{len(changes)} updates, {sum(rows[item]['lat'] is not None for item in changes)} mapped")


if __name__ == "__main__":
    main()
