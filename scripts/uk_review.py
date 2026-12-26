"""Apply the UK location pilot to unpinned MoD reports. See docs/uk-pilot.md."""
import argparse
from collections import Counter, defaultdict
import csv
from dataclasses import dataclass
import json
import math
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

from archive import CACHE, GEO, MOD, OUTPUT, UK_DISTRICTS, clean, key, mod_rows, pdf_urls, read_table, uk_date

GB = CACHE / "GB.zip"
REVIEW = Path(__file__).parent / "reviews" / "uk.tsv"
LEEDS = "mod-2008-03-03"
# The report area sometimes names a historic county or a local council.
# Limit extra interpretations to the actual name and area pairs reviewed.
AREA_PAIRS = {
    "Airdrie": ("S'clyde", "North Lanarkshire"),
    "Anlaby": ("Hull", "City of Kingston upon Hull"),
    "Banbury": ("Oxon", "Oxfordshire"),
    "Benllech": ("Isle of Anglesey", "Anglesey"),
    "Bewdley": ("Hereford & Worcester", "Worcestershire"),
    "Bridgnorth": ("Salop", "Shropshire"),
    "Cardiff": ("South Glamorgon", "Cardiff"),
    "Cumnock": ("S'clyde", "East Ayrshire"),
    "Dollar": ("Clackmananshire", "Clackmannanshire"),
    "Exton": ("Rutland", "District of Rutland"),
    "Finaghy": ("Belfast", "City of Belfast"),
    "Glasgow": ("S'clyde", "Glasgow City"),
    "Humberston": ("NE Lincs", "North East Lincolnshire"),
    "Immingham": ("Humberside", "North East Lincolnshire"),
    "Kelso": ("Roxburghshire", "The Scottish Borders"),
    "Leith": ("Edinburgh", "City of Edinburgh"),
    "Manchester": ("Gtr Manchester", "Manchester"),
    "Middlesbrough": ("Middlesborough", "Middlesbrough"),
    "Newington": ("Edinburgh", "City of Edinburgh"),
    "Newton Stewart": ("Wigtonshire", "Dumfries and Galloway"),
    "Selkirk": ("Selkirkshire", "The Scottish Borders"),
}
# Never search all alternate names. A reviewed short form still has to
# occur in the GeoNames alternate-name column for this exact locality.
SHORT_NAMES = {
    "Barnetby le Wold": "Barnetby", "Berwick-Upon-Tweed": "Berwick",
    "Bexhill-on-Sea": "Bexhill", "Birchington-on-Sea": "Birchington",
    "Bridgwater": "Bridgewater", "Burton upon Trent": "Burton-on-Trent",
    "Clacton-on-Sea": "Clacton", "East Dereham": "Dereham",
    "Great Rowsley": "Rowsley", "Newark on Trent": "Newark",
    "Portchester": "Porchester", "Uny Lelant": "Lelant",
    "Wells-next-the-Sea": "Wells",
}
# For these pairs the second column names a nearby town. Also require a
# unique same-named anchor within 15 km of the stated locality.
NEARBY = {
    "Baswich": "Stafford", "Bosham": "Chichester", "Burwarton": "Bridgnorth",
    "Gargrave": "Skipton", "Kirkby": "Liverpool", "Leverton": "Boston",
    "Maghull": "Liverpool", "Netherton": "Liverpool", "Norton Canes": "Cannock",
    "Sheepridge": "Huddersfield", "South Hinksey": "Oxford",
}
# Some names can denote much larger areas, or plausibly refer to a
# different place despite a single normalized gazetteer result.
HOLD = {"Southend", "Wirral", "Little Town", "Houghton", "Brook", "Blackhill", "Betws",
        "Warminster/Westbury", "Fulham/Hammersmith"}
# Only compact named landmarks with reviewed feature types. No roads,
# administrative centres, islands, coastlines or other broad regions.
LANDMARKS = {
    "Flamborough Head": "CAPE", "Birmingham Airport": "AIRP",
    "Seaford Head": "HLL", "Ben Lomond": "MT", "Stonehenge": "ANS",
    "Gibraltar Point": "PT", "Stone Bay": "BAY",
}
SETTLEMENTS = {"PPL", "PPLC", "PPLX", "PPLL", "PPLA", "PPLA2", "PPLA3", "PPLA4"}


@dataclass(frozen=True)
class Place:
    gid: str
    name: str
    district: str
    lat: float
    lon: float
    landmark: bool


def gazetteer(refresh, cached):
    if refresh or not GB.exists():
        if cached:
            raise FileNotFoundError("Missing .cache/archive/GB.zip. Run the manual refresh first.")
        tmp = GB.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180",
                        "--proto", "=https", GEO + GB.name, "-o", str(tmp)], check=True)
        with ZipFile(tmp) as source:
            source.getinfo("GB.txt")
        tmp.replace(GB)
    counties = {code: name for code, name, *_ in read_table("admin2.txt") if code.startswith("GB.")}
    places = defaultdict(list)
    with ZipFile(GB) as source, source.open("GB.txt") as data:
        for line in data:
            c = line.decode("utf8").split("\t")
            landmark = LANDMARKS.get(c[1]) == c[7]
            if not landmark and (c[6] != "P" or c[7] not in SETTLEMENTS):
                continue
            district = counties.get(f"GB.{c[10]}.{c[11]}")
            if c[8] != "GB" or c[17] != "Europe/London" or not district:
                continue
            item = Place(c[0], c[1], district, float(c[4]), float(c[5]), landmark)
            places[key(item.name)].append(item)
            alias = SHORT_NAMES.get(item.name)
            if alias and key(alias) in {key(x) for x in c[3].split(",")}:
                places[key(alias)].append(item)
    if len(places) < 30000:
        raise ValueError("Review UK gazetteer coverage")
    return places


def distance(p, q):
    """Great-circle distance in km, only used to check a nearby reference."""
    a, b = math.radians(p.lat), math.radians(q.lat)
    h = math.sin((a - b) / 2)**2 + math.cos(a) * math.cos(b) * math.sin(math.radians(p.lon - q.lon) / 2)**2
    return 12742 * math.asin(math.sqrt(h))


def match(row, places):
    if (row["source"] != MOD or row["country"] != "United Kingdom"
            or row["lat"] is not None or row["lon"] is not None
            or row["place"] == "Unknown" or not row["region"]):
        return None
    # A reference can corroborate a stated locality but can never replace it.
    parts = re.split(r"\s*[/,]\s*|\s+(?:nr\.?|near)\s+", row["place"], flags=re.I)
    if len(parts) > 2:
        return None
    name = parts[0].removesuffix(" Village").removesuffix(" area")
    if name in HOLD or row["place"] in HOLD or not name:
        return None
    reference = re.sub(r"^(?:nr\.?|near)\s+", "", parts[1], flags=re.I) if len(parts) == 2 else ""
    area = row["region"]
    if NEARBY.get(name) == area and not reference:
        reference = area
    region = key(area)
    if region.endswith("london"):
        region = "greaterlondon"
    allowed = {region, *UK_DISTRICTS.get(region, "").split()}
    if name in AREA_PAIRS and key(AREA_PAIRS[name][0]) == region:
        allowed.add(key(AREA_PAIRS[name][1]))
    candidates = []
    for town in places.get(key(name), []):
        if key(town.district) not in allowed and not (NEARBY.get(name) == area == reference):
            continue
        if reference and key(reference) != key(town.district):
            anchors = [q for q in places.get(key(reference), []) if not q.landmark
                       and town.gid != q.gid and distance(town, q) <= 15]
            if len(anchors) != 1:
                continue
        candidates.append(town)
    if len(candidates) != 1:
        return None
    town = candidates[0]
    if town.landmark:
        method, basis = "landmark", f"Approximate position of the named landmark, {town.name}."
    elif key(name) != key(town.name):
        method, basis = "variant", f"Approximate centre of {town.name}, also listed as {name} in GeoNames."
    elif reference:
        method, basis = "paired", f"Approximate location of {town.name}, checked against {reference}."
    elif key(town.district) == region:
        method, basis = "direct", f"Approximate centre of {town.name}, matched by name and district."
    else:
        method, basis = "area", f"Approximate centre of {town.name} in the modern district of {town.district}."
    change = dict(lat=round(town.lat, 4), lon=round(town.lon, 4),
                  locationBasis=basis, evidenceUrl=f"https://www.geonames.org/{town.gid}/")
    if row.get("zone") != "Europe/London":
        raise ValueError(f"Check UK time zone for {row['id']}")
    return method, change


def verify_reviews(pending, places):
    """Both acceptances and abstentions in the visual samples must reproduce."""
    with REVIEW.open(encoding="utf8") as source:
        reviews = list(csv.DictReader(source, delimiter="\t"))
    if (Counter(r["batch"] for r in reviews) != {"pilot": 50, "check": 50}
            or len({r["id"] for r in reviews}) != 100):
        raise ValueError("Check UK review sample")
    for review in reviews:
        uid = review["id"]
        row = pending.get(uid)
        if not row or any((row[k] or "") != review[k] for k in ("date", "time", "place", "region")):
            raise ValueError(f"Recheck reviewed report {uid}")
        result = match(row, places)
        method, gid = (result[0], result[1]["evidenceUrl"].split("/")[-2]) if result else ("skipped", "")
        if (method, gid) != (review["method"], review["geonameId"]):
            raise ValueError(f"Recheck UK location {uid}")


def build(rows, places):
    updates, pins, timed = {}, Counter(), Counter()
    pending = {r["id"]: r for r in rows if r["source"] == MOD and (r["lat"] is None or r["id"] == LEEDS)}
    if LEEDS not in pending:
        raise ValueError("Missing Leeds report")
    verify_reviews(pending, places)
    for year, url in pdf_urls().items():
        for page, number, (day, clock, town, area, _, _) in mod_rows(year):
            uid = f"mod-{year}-{page:02d}-{number:02d}"
            row = pending.pop(uid, None)
            if row is None:
                continue
            raw = (uk_date(day, year), clean(town) or "Unknown", clean(area), f"{url}#page={page}")
            if raw != (row["date"], row["place"], row["region"], row["url"]):
                raise ValueError(f"Check source page for {uid}")
            if uid == LEEDS:
                if ((day, town, area, clock) != ("23-Mar-08", "Leeds", "West Yorkshire", "00:15 & 01:20")
                        or row["time"] is not None):
                    raise ValueError("Check Leeds clock cell")
                updates[uid] = dict(time="00:15", times=["00:15", "01:20"], evidenceUrl=row["url"],
                                    timeBasis="The Ministry lists two local times in the same row. Replay starts with the first.")
                continue
            if row["time"] != (clock.replace(".", ":") if re.fullmatch(r"\d\d[.:]\d\d", clock) else None):
                raise ValueError(f"Check source time for {uid}")
            result = match(row, places)
            if result:
                method, updates[uid] = result
                pins[method] += 1
                if row["time"] and len(row["date"]) == 10:
                    timed[method] += 1
    if pending:
        raise ValueError(f"Missing MoD source rows: {sorted(pending)}")
    print("UK review pins", dict(pins), "with full day and time", dict(timed), "plus Leeds")
    return updates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--refresh", action="store_true")
    mode.add_argument("--cached", action="store_true")
    args = parser.parse_args()
    rows = json.loads((OUTPUT / "archive.json").read_text(encoding="utf8"))
    updates = build(rows, gazetteer(args.refresh, args.cached))
    (OUTPUT / "uk-review.json").write_text(
        json.dumps(updates, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
