"""Rebuild reviewed sightings from Australian and British government files."""
import argparse
from datetime import date, datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import os
import re
import subprocess
from zipfile import ZipFile
from zoneinfo import ZoneInfo

from archive import CACHE as GEO_CACHE, GEO, ROOT, key

OUTPUT = Path(os.getenv("ALIENS_DATA_DIR", ROOT / "public/data"))
CACHE = ROOT / ".cache/historical"
RAAF = "Royal Australian Air Force"
TNA = "UK National Archives"

# Reviewed scans are fixed editions. Stop on a new PDF until its pagination,
# date columns, and handwritten/typewritten entries have been reviewed.
AU = "https://documents.theblackvault.com/documents/ufos/australia/"
UK = "https://cdn.nationalarchives.gov.uk/documents/"
SOURCES = {
    1973: (AU + "E1327_5-4-AIR_part%206-7_7061048.pdf",
           "e16146547fa61613e09d531b6926dfba1287b6f2f085918b260bea857ba6864a"),
    1974: (AU + "A703_554-1-30_Part%203_12055850.pdf",
           "0c1ad2284145eed0e56c0e49b5077cd4548d81305a8357313c190d55a5815efd"),
    "mar": (UK + "mar-2009-highlights-guide.pdf",
            "c19b7b383b2f8f7a17f5cc9ea3f3a707eb00a61be38c5c6d531a1f59fcc867b0"),
    "aug": (UK + "aug-2009-highlights-guide.pdf",
            "8db9b1497d1dce8374e0e13949d32abfa3caaa80c91aca23b0ecd339ee70e16a"),
}
# Australian state, GeoNames ADM1, ordinary civil timezone at the named sites.
STATES = {
    "NSW": ("New South Wales", "02", "Australia/Sydney"),
    "VIC": ("Victoria", "07", "Australia/Melbourne"),
    "ACT": ("Australian Capital Territory", "01", "Australia/Sydney"),
    "QLD": ("Queensland", "04", "Australia/Brisbane"),
    "WA": ("Western Australia", "08", "Australia/Perth"),
    "SA": ("South Australia", "05", "Australia/Adelaide"),
    "TAS": ("Tasmania", "06", "Australia/Hobart"),
    "NT": ("Northern Territory", "03", "Australia/Darwin"),
}

# The originals are scans. OCR confuses 3 with 8, columns with one another
# and short place names with dates. Keep reviewed facts in source order.
# PDF page.row, GMT MMDD and HHMM, state, shape, comma-separated phenomena, place.
# A dash indicates no recorded phenomenon in the available categories.
FACTS = {
    1973: """
41.1a 0102 1335 VIC Unknown Light Chadstone
41.1b 0118 1345 VIC Unknown Light Chadstone
41.1c 0119 1350 VIC Unknown Light Chadstone
41.2 0102 1227 ACT Unknown Light,Flash Turner
41.3 0106 1000 NSW Unknown Light Shoal Bay
41.4 0114 1030 QLD Unknown Light Coolangatta
41.5 0114 1000 QLD Unknown Light,Sound Surfers Paradise
41.6 0119 1000 NSW Disc Light Queanbeyan
41.7 0203 ---- NSW Unknown Light Dingadee
41.8 0204 1110 SA Unknown Light Kimba
41.9 0215 1100 VIC Circle Light Kew East
42.1 0224 1030 VIC Unknown Light Leongatha
42.2 0309 1000 NSW Unknown Light Belmont
42.3 0309 1830 NSW Unknown - Charlestown
42.4 0309 0730 NSW Unknown Light Tea Gardens
42.5 0310 0710 VIC Unknown Light,Flash Balcombe
42.6 0313 0900 NSW Unknown Light,Flash Newcastle
43.1 0313 1300 WA Unknown Light Subiaco
43.2 0315 1235 NSW Unknown Light Merewether
43.3 0316 1615 QLD Unknown Light Amberley
43.4 0318 0630 NSW Unknown - Mascot
43.5 0318 ---- TAS Unknown Light Antill Ponds
43.6 0318 ---- TAS Unknown Light Perth area
43.7 0325 0900 NSW Unknown Light,Flash Boolaroo
43.8 0325 1100 NSW Unknown Light Charlestown
43.9 0326 1205 VIC Unknown Light Kew
44.1 0326 1045 NSW Unknown Light,Flash Manly
44.2 0328 0920 TAS Unknown Light,Flash Ravenswood
44.3 0331 0900 NSW Unknown Light Holbrook
44.4 0403 ---- NT Unknown Light,Flash Darwin
44.5 0405 2200 QLD Unknown Light Claredale, via Ayr
44.6 0406 1730 QLD Unknown Light,Sound Rochedale
44.7 0408 1118 VIC Unknown Light Nunawading
44.8 0408 1730 QLD Sphere Light Springbrook
45.1 0409 1145 VIC Unknown Light Kyneton
45.2 0409 1155 VIC Unknown Light Bendigo
45.3 0409 1200 VIC Unknown Light Dingley
45.4 0409 1200 VIC Unknown Light Clayton
45.5 0409 1200 TAS Unknown Light Frankford
45.6 0409 1200 VIC Unknown Light Lake Bolac
45.7 0409 2000 VIC Unknown Light Croydon
45.8 0409 2000 SA Unknown Light Lockleys
45.9 0410 1530 QLD Unknown Light Wynnum North
45.10 0411 1240 NSW Unknown Light,Flash West Dubbo
45.12 0412 1030 ACT Unknown Light Canberra
46.2 0414 0110 NSW Unknown - Dubbo
46.3 0415 1345 QLD Unknown Light Chermside
46.4 0418 1140 NSW Unknown Light,Hovering Vaucluse
46.5 0422 0530 VIC Unknown Light,Flash Wandin East
46.6 0425 1926 NSW Unknown Light,Trail Williamstown
46.8 0502 1200 QLD Unknown Light Amberley
47.1 0502 0935 NSW Unknown Light Umina
47.3 0506 0840 VIC Unknown Trail Carlton North
47.5 0510 0930 VIC Unknown Light Noble Park
47.6 0512 ---- NSW Unknown Light,Flash Mascot
47.7 0505 0825 QLD Unknown Light Amberley
47.8 0512 0830 NSW Unknown Light Gosford area
48.1 0514 1830 TAS Unknown Light Hobart
48.2 0514 1845 TAS Unknown Light Newnham
48.3 0515 1945 NSW Unknown Light Killarney Vale
48.5 0518 1500 VIC Unknown Light,Sound Sassafras
48.6 0522 1130 NSW Unknown Light Minto
48.8 0523 0920 NSW Unknown Light The Entrance
48.9 0523 1105 VIC Unknown Light Forest Hill
48.10 0525 0222 WA Unknown Light,Flash Balga
49.1 0529 1215 VIC Unknown Light Chadstone
49.2 0529 0940 WA Unknown Light Lynwood
49.3 0529 0810 VIC Unknown Light Ringwood
49.4 0529 0330 QLD Unknown Light,Trail Amberley
49.5 0531 ---- QLD Unknown Light,Flash Springbrook
49.6 0531 0915 VIC Unknown Light,Flash Doncaster East
49.8 0613 1330 VIC Unknown Light Terang
49.9 0613 2236 WA Unknown Light,Formation Robbs Jetty
50.1 0615 1015 VIC Unknown Light Avondale Heights
50.2 0617 1100 QLD Unknown Light,Flash Toowoomba
50.3 0619 2050 VIC Unknown Light Mornington Peninsula
50.4 0621 2220 VIC Unknown Light Morang
50.5 0622 1130 TAS Unknown Light Blackwall
50.6 0623 1130 QLD Unknown Light Mareeba
50.7 0624 1110 TAS Unknown Light Perth
50.8 0624 2100 QLD Unknown Light Brisbane area
51.1 0624 0330 WA Circle Sound Mullewa
51.2 0625 0200 WA Unknown - Wembley
51.3 0630 1940 VIC Unknown Light,Sound Mornington
51.4 07-- ---- VIC Unknown Light Terang
51.5 0701 0700 VIC Unknown Light Rokewood
51.6 0703 0735 VIC Unknown Light Camberwell
51.7 0703 2145 VIC Unknown - Lancefield
51.8 0704 0725 VIC Unknown Light Rokewood
52.2 0708 1515 TAS Unknown Light Launceston
52.3 0708 2250 TAS Unknown Light Launceston
52.4 0708 2250 TAS Unknown Light West Launceston
52.5 0709 0815 VIC Unknown Light Box Hill
52.9 0717 1005 NSW Unknown Light Williamtown
52.10 0717 1612 WA Unknown Light,Flash Pearce
53.1 0718 1250 NSW Unknown Light New Lambton
53.2 0720 0835 NSW Unknown Light Wallsend
53.3 0722 0830 NSW Unknown Light,Flash North Entrance
53.7 0723 0940 VIC Unknown Light Ballarat
53.8 0724 0745 VIC Sphere - Watsonia
53.9 0724 0746 VIC Unknown Light Beaumaris
54.1 0724 0800 VIC Unknown Light Chelsea
54.2 0724 0825 VIC Unknown Light Croydon South
54.3 0724 0845 VIC Unknown Light Lilydale
54.5 0725 0905 VIC Unknown - Sale
54.6 0725 0914 VIC Unknown Light Puckapunyal
54.8 0730 0914 VIC Unknown Light Lilydale
55.1 0802 1225 WA Unknown Light,Flash South Hedland
55.2 0805 1110 WA Unknown Light,Flash Forrest
55.3 0806 1540 VIC Unknown Light Colac
55.4 0808 ---- VIC Unknown Light,Hovering Footscray
55.5 0811 1350 TAS Unknown Light,Flash Oatlands
55.6 0812 ---- WA Unknown Light Swanbourne
55.7 0813 ---- VIC Unknown Light,Flash,Sound Rowville
55.8 0814 ---- NSW Unknown Light Williamtown
55.9 0815 ---- VIC Unknown Light,Flash Glen Waverley
56.1 0816 1120 WA Unknown Light Finucane Island
56.2 0817 ---- VIC Unknown Light,Flash Bentleigh East
56.3 0819 1100 QLD Unknown Light Ingham
56.4 0819 1200 QLD Unknown Light Cairns
56.5 0820 1130 QLD Unknown Light,Flash Townsville
56.6 0830 0950 VIC Unknown Light,Flash Mont Albert
56.7 0830 1405 VIC Unknown Light Kew
56.8 0831 0950 NSW Unknown Light,Trail,Hovering,Sound East Gosford
56.9 0905 1330 VIC Circle - Hawkesdale
56.10 0905 1818 ACT Unknown Light,Sound O'Connor
57.1 0906 0927 VIC Unknown Light Northcote
57.2 0907 1000 NSW Unknown Light,Hovering Killara
57.3 0907 ---- NSW Unknown Light Balgowlah
57.4 0908 ---- VIC Oval Light Sunshine
57.5 0908 1145 VIC Unknown Light Hawkesdale
57.6 0908 1845 NT Unknown Light Alice Springs
57.7 0909 1100 TAS Unknown Light,Flash Cove Hill
57.8 0909 2210 WA Unknown Light Osborne Park
57.9 0911 0855 VIC Unknown Light,Hovering Donvale
57.10 0912 ---- VIC Circle Light South Yarra
57.11 0913 1040 TAS Unknown Light Longford
58.1 0917 1005 TAS Unknown Light,Sound Campbell Town
58.2 0919 0920 NSW Unknown Light New Lambton Heights
58.3 0923 ---- TAS Unknown Light Blackman's Bay
58.4 0924 0828 NSW Unknown Light Maryville
58.5 0928 1110 WA Unknown - Mullewa
58.6 0929 ---- NSW Unknown Light,Hovering Queanbeyan
58.7 10-- ---- NSW Unknown Light Wagga Wagga
58.8 1005 1005 TAS Unknown Light Evandale
58.9 1008 1230 QLD Unknown Light St Lucia
59.1 1014 0430 QLD Unknown - Alderley
59.2 1016 ---- VIC Circle - Mentone
59.4 1021 0817 QLD Unknown Light Kedron
59.5 1021 ---- WA Unknown Light Dianella
59.6 1024 1200 WA Unknown Light Innaloo
59.7 1026 1820 WA Unknown Light Bluff Point
59.8 1028 0430 VIC Unknown - Ouyen
59.9 1029 1134 NSW Unknown Light,Hovering Maryville
59.10 1030 1605 NT Unknown Light Darwin
59.11 1031 1115 VIC Unknown - Olinda
59.12 1101 2338 VIC Disc - Norwood
59.13 1102 1230 VIC Unknown Light,Flash Maldon
60.1 1104 ---- QLD Unknown Light Brisbane
60.2 1107 1340 WA Disc Light Sorrento
60.3 1110 ---- TAS Unknown Light Launceston
60.4 1112 0920 TAS Unknown Light,Hovering Launceston
60.6 1120 1420 WA Unknown Light Boddington
60.7 1120 1345 WA Unknown Light Wandering
60.8 1120 1711 VIC Unknown Light Cheltenham
60.9 1121 1650 VIC Unknown - Cheltenham
60.10 1123 1145 NSW Unknown Sound O'Donnell Town
61.1 1123 1400 NT Unknown Light,Flash Darwin
61.2 1130 ---- WA Unknown - Kuri Bay
61.3 1201 0425 WA Unknown Light Mosman Park
61.4 1218 1133 VIC Unknown Light,Flash Dandenong
61.5 1218 ---- VIC Unknown Light Murrumbeena
61.6 1221 ---- NSW Unknown Light Toukley
61.7 1223 1210 WA Unknown Light Balcatta
61.8 1227 ---- NSW Unknown Light,Formation,Hovering Toukley
61.9 1228 ---- NSW Unknown Light Merrylands
61.10 1230 0900 NSW Unknown Light Tascott
61.11 1231 1115 ACT Unknown Light Turner
""",
    1974: """
55.1 0104 0850 QLD Unknown Light Brisbane
55.2 0104 1050 QLD Unknown - Townsville
55.3 0105 0150 QLD Unknown Light,Formation,Flash Townsville
55.4 0106 1100 VIC Unknown Light Albert Park
55.5 0112 1100 VIC Unknown Light Kew
55.6 0113 1445 WA Unknown Light Balga
55.7 0113 1050 NSW Unknown Light Punchbowl
55.8 0114 1120 SA Unknown Light Mount Gambier
55.9 0115 1210 VIC Unknown Light,Flash Ascot Vale
55.10 0116 1225 VIC Unknown Light,Flash Moorabbin
55.12 0119 1200 VIC Unknown Light,Flash Clayton North
56.1 0818 0015 NSW Unknown Light Woy Woy
56.2 0916 1100 NSW Cigar - Sutton Forest
56.3 0920 1530 NT Unknown Light,Trail Alice Springs
56.5 1015 1014 NT Unknown Light,Trail Katherine
56.6 1023 1130 NT Unknown Light Darwin
56.7 1105 1415 NSW Unknown Light Gosford
56.8 1105 1130 NSW Unknown Light Fassifern
56.9 1109 1930 QLD Unknown - Brisbane
56.10 11-- ---- NSW Unknown Light Wentworthville
56.11 1202 1125 NSW Unknown Light,Flash Mount Victoria
56.12 1219 2130 NSW Unknown Light Merewether
57.1 0127 1210 VIC Oval - Essendon
57.2 0128 1200 TAS Unknown Light Hobart
57.3 0211 1845 WA Unknown Light Warwick
57.4 0216 1745 QLD Unknown Light Ormiston
57.5 0224 1140 VIC Disc Light Glen Huntly
57.8 0222 1815 NT Unknown Light Casuarina
57.10 0308 1730 VIC Unknown Light Echuca
57.11 0309 1700 NSW Unknown Light Albury
57.12 0309 ---- VIC Unknown Light Dandenong
57.13 0309 2320 WA Unknown Light Meekatharra
57.14 0316 2245 NSW Unknown Light Blacktown
58.2 0615 1400 NT Unknown Light Alice Springs
58.3 0622 1020 NSW Oval - Bathurst
58.4 0627 0045 NSW Unknown Light Mogriguy
58.6 0703 0940 TAS Unknown Light Scottsdale
58.7 0709 0720 NSW Unknown Light East Kurrajong
58.8 0715 0020 WA Unknown Light Exmouth
58.9 0722 0830 NSW Unknown Light,Flash Narrandera
58.10 0713 0920 NSW Unknown Light Woodberry
58.11 0729 0005 NSW Unknown Light,Flash Wellington
58.12 0806 0806 NSW Unknown Light Charlestown
58.13 0808 2045 NSW Unknown Light Bungendore
59.1 0325 0030 VIC Sphere - Korumburra
59.2 0331 0850 QLD Unknown Light Blacks Creek
59.3 0401 1045 NSW Unknown Light Erina
59.4 0404 1930 WA Unknown Light Geraldton
59.6 0415 1700 NSW Unknown Light Parkes
59.7 0417 1130 ACT Unknown Light Garran
59.12 0507 0835 NSW Unknown Light Mount Druitt
""",
}

# Guide, page, DEFE file/page, date, location, area, shape, phenomena, description.
BRITISH = [
    ("mar", 3, "24-1938-2", "1989-12", "Near Belfast Airport", "Northern Ireland", "Unknown", "-",
     "The Ministry investigated a report near Belfast Airport. The same inquiry appears in two files."),
    ("mar", 5, "31-180-87", "1991-12", "Wales and Hereford", "", "Unknown", "Light,Sound",
     "Witnesses saw white lights and flames and heard a rumble. Investigators traced the display to fuel ignited by a US aircraft’s afterburner."),
    ("mar", 5, "31-180-149", "1991-09-11", "Near Cranwell", "Lincolnshire", "Unknown", "-",
     "Two RAF flyers saw something climb and apparently explode. Police investigated and a radar check followed."),
    ("mar", 6, "31-181-128", "1992-12-17", "Heathrow Airport", "Greater London", "Unknown", "-",
     "From the control tower, two controllers reported a dark shape resembling an upside-down boomerang."),
    ("mar", 6, "31-181-178", "1992-11", "Brighton", "East Sussex", "Oval", "Light,Hovering",
     "A witness reported an oval object with windows hovering above a house before heading out to sea."),
    ("mar", 7, "31-181-281", "1992-12-09", "Louth", "Lincolnshire", "Triangle", "Light,Hovering",
     "Several observers described three lights on a triangular outline that turned and climbed away."),
    ("aug", 4, "24-1961-381", "1995-01", "Approach to Manchester", "", "Unknown", "Light",
     "A crew approaching Manchester reported a close pass by an illuminated object."),
    ("aug", 4, "24-1960-294", "1994-08", "Berkshire", "", "Diamond", "-",
     "An aircraft passing over Berkshire came close to a dark object with a diamond outline."),
    ("aug", 4, "24-1963-198", "1991-07", "Gatwick Airport", "West Sussex", "Unknown", "-",
     "The archive records a solar balloon as the suspected explanation for a report at Gatwick."),
    ("aug", 5, "24-1961-191", "1995-05", "Chasetown", "Staffordshire", "Unknown", "-",
     "Police passed on a report from two young witnesses who described an object landing in a field."),
    ("aug", 5, "24-1976-180", "1996-07", "Near Widnes", "Cheshire", "Unknown", "Light,Sound",
     "A witness described beams and smoke over a cemetery. Police subsequently found a railway sleeper still smouldering."),
    ("aug", 5, "24-1960-295", "1994-06", "Glastonbury Festival", "Somerset", "Unknown", "-",
     "Two festival attendees reported an object over the field used for jazz performances."),
]


def fetch(path, url, args, digest=None):
    if args.refresh or not path.is_file():
        if args.cached:
            raise FileNotFoundError(f"Missing cached input: {path}")
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180",
                        "--proto", "=https", url, "-o", str(part)], check=True)
        if digest and sha256(part.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Review updated source and page references: {url}")
        part.replace(path)
    if digest and sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected edition of {path}")


def cities(args):
    path = GEO_CACHE / "cities500.zip"
    if not path.is_file():
        fetch(path, GEO + path.name, args)
    places = {}
    with ZipFile(path) as data:
        for line in data.open("cities500.txt"):
            cols = line.decode("utf8").split("\t")
            if cols[8] not in ("AU", "GB") or not cols[17]:
                continue
            pos = round(float(cols[4]), 4), round(float(cols[5]), 4), cols[17]
            places.setdefault((cols[8], cols[10], key(cols[2])), set()).add(pos)
    return places


def classification(shape, tags):
    """Keep a single reported geometry independent of observable effects."""
    result = {"shape": shape}
    if tags != "-":
        result["phenomena"] = tags.split(",")
    return result


def build(args):
    for label, (url, digest) in SOURCES.items():
        fetch(CACHE / f"{label}.pdf", url, args, digest)
    places = cities(args)
    rows, notes = [], {}
    for year, facts in FACTS.items():
        for line in facts.strip().splitlines():
            index, md, clock, state, shape, tags, place = line.split(" ", 6)
            region, admin, zone = STATES[state]
            options = places.get(("AU", admin, key(place)), set())
            lat, lon = None, None
            if len(options) == 1:
                lat, lon, zone = next(iter(options))
            observed = f"{year}-{md[:2]}"
            if md[2:] != "--":
                observed += "-" + md[2:]
            time = None
            if clock != "----":
                utc = datetime.strptime(observed + clock, "%Y-%m-%d%H%M").replace(tzinfo=timezone.utc)
                local = utc.astimezone(ZoneInfo(zone))
                observed, time = local.date().isoformat(), local.strftime("%H:%M")
            page, number = index.split(".")
            identifier = f"raaf-{year}-{page}-{number}"
            rows.append(dict(id=identifier, place=place, region=region, country="Australia",
                             source=RAAF, lat=lat, lon=lon, date=observed, time=time, zone=zone,
                             **classification(shape, tags), url=f"{SOURCES[year][0]}#page={page}"))
    for guide, page, ref, observed, place, area, shape, tags, description in BRITISH:
        identifier = f"tna-{ref}"
        # Broad places and nearby reports don't warrant a town-centre pin.
        lat, lon = None, None
        if place in {"Brighton", "Louth", "Chasetown"}:
            matches = places.get(("GB", "ENG", key(place)), set())
            if len(matches) == 1:
                lat, lon, _ = next(iter(matches))
        rows.append(dict(id=identifier, place=place, region=area, country="United Kingdom",
                         source=TNA, lat=lat, lon=lon, date=observed, time=None, zone="Europe/London",
                         **classification(shape, tags), url=f"{SOURCES[guide][0]}#page={page}"))
        notes[identifier] = description
    rows.sort(key=lambda r: (r["date"], r["time"] or "", r["id"]))
    return rows, notes


def validate(rows, notes):
    if not __debug__:
        raise RuntimeError("Validation requires Python assertions")
    ids = {r["id"]: r for r in rows}
    assert len(ids) == len(rows) == sum(len(v.strip().splitlines()) for v in FACTS.values()) + len(BRITISH)
    assert all(k in ids and v for k, v in notes.items())
    assert ids["raaf-1973-41-1a"]["time"] == "00:35"
    assert ids["raaf-1973-41-1a"]["date"] == "1973-01-03"
    assert ids["raaf-1974-56-10"]["date"] == "1974-11"
    assert ids["tna-31-181-281"]["date"] == "1992-12-09"
    assert ids["raaf-1973-41-6"]["shape"] == "Disc"
    assert ids["raaf-1973-41-6"]["phenomena"] == ["Light"]
    assert ids["raaf-1973-61-8"]["shape"] == "Unknown"
    assert ids["raaf-1973-61-8"]["phenomena"] == ["Light", "Formation", "Hovering"]
    assert "phenomena" not in ids["raaf-1974-57-1"]  # Explicitly silent.
    assert ids["tna-31-180-87"]["phenomena"] == ["Light", "Sound"]
    for r in rows:
        date.fromisoformat(r["date"] + ("-01" if len(r["date"]) == 7 else ""))
        assert r["source"] in {RAAF, TNA} and r["place"] and r["zone"]
        assert (r["lat"] is None) == (r["lon"] is None)
        if r["time"]:
            assert len(r["date"]) == 10 and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", r["time"])
        if r["lat"] is not None:
            assert -90 <= r["lat"] <= 90 and -180 <= r["lon"] <= 180
        assert r["url"].split("#")[0] in {spec[0] for spec in SOURCES.values()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    for flag in ("refresh", "cached", "check"):
        mode.add_argument("--" + flag, action="store_true")
    args = parser.parse_args()
    files = [OUTPUT / "historical.json", OUTPUT / "historical-descriptions.json"]
    if args.check:
        rows, notes = [json.loads(p.read_text(encoding="utf8")) for p in files]
    else:
        rows, notes = build(args)
    validate(rows, notes)
    if not args.check:
        OUTPUT.mkdir(parents=True, exist_ok=True)
        for path, data in zip(files, (rows, notes)):
            path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                            encoding="utf8")
    for source in [RAAF, TNA]:
        subset = [r for r in rows if r["source"] == source]
        print(source, len(subset), "mapped", sum(r["lat"] is not None for r in subset),
              "timed", sum(bool(r["time"]) for r in subset))


if __name__ == "__main__":
    main()
