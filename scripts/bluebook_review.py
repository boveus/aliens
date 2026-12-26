"""Build the Project Blue Book pilot from reviewed scan facts. No OCR or downloads."""
import argparse
from datetime import date, datetime, timezone
import json
import os
from pathlib import Path
import re
from zoneinfo import ZoneInfo

from appearance import GEOMETRY, PHENOMENA
from archive import BB, CACHE, ROOT, nara_files


REVIEWS = ROOT / "scripts/reviews/bluebook.json"
PUBLIC_FIELDS = {"date", "time", "shape", "phenomena", "window", "note",
                 "timeBasis", "locationBasis", "evidenceUrl"}
CLOCK = re.compile(r"(?:[01]\d|2[0-3]):[0-5]\d")


def unique(entries):
    data = {}
    for key, value in entries:
        if key in data:
            raise ValueError(f"Duplicate Blue Book key {key}")
        data[key] = value
    return data


def check_catalog(reviews):
    """Check the same export used by archive.py when available during refresh."""
    records = {f"bb-{item['naId']}": item for item in nara_files()}
    for key, review in reviews.items():
        item = records.get(key)
        if not item or any(item[k]["status"] != "Unrestricted"
                           for k in ("accessRestriction", "useRestriction")):
            raise ValueError(f"{key} missing or restricted in NARA export")
        pages = item["digitalObjects"]
        if ([str(p["objectId"]) for p in pages] != review["pages"]
                or ("update" in review and pages[0]["objectUrl"] != review["update"]["evidenceUrl"])):
            raise ValueError(f"{key} scan references changed, review again")


def check_fields(key, review, update):
    def require(condition, field):
        if not condition:
            raise ValueError(f"{key} review required for {field}")

    require(set(update) <= PUBLIC_FIELDS, "unexpected field")
    for field in ("note", "timeBasis"):
        require(isinstance(update.get(field), str) and update[field].strip(), field)
    url = update.get("evidenceUrl", "")
    require(url.startswith("https://catalog.archives.gov/") and
            (f"/{key[3:]}/content/" in url or "/rg-341/597821/" in url), "source")
    if "shape" in update:
        require(update["shape"] in GEOMETRY, "shape")
    if "phenomena" in update:
        tags = update["phenomena"]
        require(tags and tags == [t for t in PHENOMENA if t in tags], "phenomena")
    if "date" in update:
        day = date.fromisoformat(update["date"])
        require(day.isoformat() == update["date"] and day.isoformat()[:7] == review["month"], "day")
    if "time" in update:
        clock = update["time"]
        require("date" in update and CLOCK.fullmatch(clock), "dated local time")
        if "gmt" in review:
            local = datetime.fromisoformat(f"{day}T{clock}").replace(tzinfo=ZoneInfo(review["zone"]))
            require(local.astimezone(timezone.utc).strftime("%d/%H%MZ") == review["gmt"], "GMT conversion")
        else:
            require(clock == review.get("local"), "source clock")
    else:
        require("gmt" not in review and "local" not in review, "unpublished clock")
    if "window" in update:
        window = update["window"]
        require(set(window) == {"start", "end", "kind", "anchor"}
                and window["kind"] in {"estimated", "observed"}
                and CLOCK.fullmatch(window["start"]) and CLOCK.fullmatch(window["end"])
                and window["start"] <= window["anchor"] < window["end"]
                and window["anchor"] == update.get("time"), "same-day window")


def build(rows, reviews):
    by_id = unique((row["id"], row) for row in rows if row["id"] in reviews)
    result = {}
    for key, review in reviews.items():
        row = by_id.get(key)
        if (not row or row["source"] != BB or row["country"] != "United States"
                or row["url"] != f"https://catalog.archives.gov/id/{key[3:]}"
                or row["date"] != review["month"] or row["time"] is not None
                or row["shape"] != "Unknown" or row.get("phenomena")
                or row["lat"] is None or row["lon"] is None
                or any(row.get(k) != review[k] for k in ("place", "region", "zone"))):
            raise ValueError(f"{key} missing or changed in archive, review again")
        if review.get("skip") and "update" not in review:
            continue
        if "skip" in review or "update" not in review:
            raise ValueError(f"{key} needs one review decision")
        check_fields(key, review, review["update"])
        result[key] = review["update"]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--cached", action="store_true", help="Use the local archive and reviewed facts")
    mode.add_argument("--refresh", action="store_true", help="Run after archive.py refreshes the archive")
    parser.parse_args()
    directory = Path(os.environ.get("ALIENS_DATA_DIR", ROOT / "public/data"))
    reviews = json.loads(REVIEWS.read_text(encoding="utf8"), object_pairs_hook=unique)
    if (CACHE / "bb.json").is_file():
        check_catalog(reviews)
    rows = json.loads((directory / "archive.json").read_text(encoding="utf8"))
    updates = build(rows, reviews)
    (directory / "bluebook-review.json").write_text(
        json.dumps(updates, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(f"Blue Book: {len(reviews)} reviewed, {len(updates)} updated, "
          f"{sum('date' in r for r in updates.values())} dated, "
          f"{sum('time' in r for r in updates.values())} timed")


if __name__ == "__main__":
    main()
