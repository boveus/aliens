"""Build the two public sighting snapshots. See docs/archive.md for the data policy."""
import argparse
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
import json
import os
import re
import subprocess
import unicodedata
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache/archive"
OUTPUT = Path(os.getenv("ALIENS_DATA_DIR", ROOT / "public/data"))
NARA = "https://catalog.archives.gov/medialz/bulk-downloads/uaps/JSON/catalog-export-597821.json"
INDEX = "https://www.gov.uk/government/publications/ufo-reports-in-the-uk"
GEO = "https://download.geonames.org/export/dump/"
BB = "Project Blue Book"
MOD = "UK Ministry of Defence"


def pdf_urls():
    urls = re.findall(r'href="(https://assets.publishing.service.gov.uk/[^" ]+\.pdf)"',
                      (CACHE / "mod.html").read_text(encoding="utf8"))
    years = {}
    for url in sorted(set(urls)):
        year = int(re.search(r"199\d|200\d", url.split("/")[-1])[0])
        if year in years:
            raise ValueError(f"Duplicate UK year {year}")
        years[year] = url
    if set(years) != set(range(1997, 2010)):
        raise ValueError("Review Ministry of Defence document list")
    return dict(sorted(years.items()))


def download(force, cached):
    CACHE.mkdir(parents=True, exist_ok=True)

    def fetch(name, url):
        target = CACHE / name
        if not force and target.is_file():
            return
        if cached:
            raise FileNotFoundError(f"Missing cached input: {target}. Run npm run refresh first.")
        print(f"Downloading {url}", flush=True)
        tmp = target.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180",
                        "--proto", "=https", url, "-o", str(tmp)], check=True)
        tmp.replace(target)

    fetch("mod.html", INDEX)
    for year, url in pdf_urls().items():
        fetch(f"{year}.pdf", url)
    fetch("bb.json", NARA)
    fetch("cities500.zip", GEO + "cities500.zip")
    fetch("country.txt", GEO + "countryInfo.txt")
    fetch("admin1.txt", GEO + "admin1CodesASCII.txt")
    fetch("admin2.txt", GEO + "admin2Codes.txt")


def nara_files():
    # Some exports omit the comma between two top-level objects at a batch boundary.
    data = (CACHE / "bb.json").read_text(encoding="utf8")
    data = data.replace("\n  }\n  {\n", "\n  },\n  {\n")
    return json.loads(data)


def mod_rows(year):
    """Read cells between the printed rules, after undoing page orientation."""
    from bisect import bisect_right
    import pymupdf

    with pymupdf.open(CACHE / f"{year}.pdf") as document:
        for page in document:
            matrix = page.rotation_matrix
            rules = [v["rect"] * matrix for v in page.get_drawings()]
            vertical = [r for r in rules if r.height > 45 and r.width < 3]
            xs = sorted((v.x0 + v.x1) / 2 for v in vertical)
            if len(xs) != 7:
                raise ValueError(f"Review PDF layout at {year} p.{page.number + 1}")
            edges = [min(v.y0 for v in vertical), max(v.y1 for v in vertical)]
            edges.extend((r.y0 + r.y1) / 2 for r in rules if r.width > 200 and r.height < 3)
            ys = []
            for edge in sorted(edges):
                if not ys or edge > ys[-1] + 2:
                    ys.append(edge)
            cells = [[[] for _ in range(6)] for _ in range(len(ys)-1)]
            for x0, y0, x1, y1, word, *_ in page.get_text("words"):
                box = pymupdf.Rect(x0, y0, x1, y1) * matrix
                i = bisect_right(ys, (box.y0 + box.y1) / 2) - 1
                j = bisect_right(xs, (box.x0 + box.x1) / 2) - 1
                if 0 <= i < len(cells) and 0 <= j < 6:
                    cells[i][j].append(word)
            for number, row in enumerate(cells, 1):
                fields = [" ".join(cell) for cell in row]
                if any(fields) and fields[0] != "Date":
                    yield page.number + 1, number, fields


MONTHS = "January February March April May June July August September October November December".split()
MONTH = {name[:3].lower(): f"{idx:02d}" for idx, name in enumerate(MONTHS, 1)}
CATALOG_DATE = re.compile(
    r",\s*(?:(" + "|".join(MONTHS) + r")|\[(?:illegible|blank)\]|Fall|Winter|Summer|Spring)?\s*(19\d\d)$",
    re.I,
)


def key(text):
    plain = unicodedata.normalize("NFKD", text.casefold())
    plain = re.sub(r"\bft\.?\s+", "fort ", plain)
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\bst\.?\s+", "saint ", plain))


def clean(text):
    text = " ".join(text.split()).strip(" ,")
    if key(text) in {"blank", "illegible", "notstated", "notgiven", "noareagiven", "unknown"}:
        return ""
    if text.isupper() and not re.search(r"\d", text):
        text = text.title()
    return re.sub(r"\b(?:Afb|Afs|Nas|Raf|Aaf|Adc)\b", lambda m: m[0].upper(), text)


def read_table(filename):
    for line in (CACHE / filename).read_text(encoding="utf8").splitlines():
        if line and not line.startswith("#"):
            yield line.split("\t")


# Variants seen in the catalog. Only disambiguate where the state is named.
STATE_ALIASES = {
    "ala": "AL", "ariz": "AZ", "ark": "AR", "calif": "CA", "cal": "CA",
    "colo": "CO", "conn": "CT", "del": "DE", "fla": "FL", "ill": "IL",
    "ind": "IN", "kans": "KS", "kan": "KS", "mass": "MA", "mich": "MI",
    "minn": "MN", "miss": "MS", "mont": "MT", "nebr": "NE", "neb": "NE",
    "nev": "NV", "nmex": "NM", "okla": "OK", "ore": "OR", "oreg": "OR",
    "penn": "PA", "penna": "PA", "tenn": "TN", "tex": "TX", "wash": "WA",
    "wva": "WV", "wis": "WI", "wisc": "WI", "wyo": "WY",
}
CITY_ALIASES = {
    ("GB", "blairgowrie"): "Blairgowrie and Rattray",
    ("GB", "hull"): "Kingston upon Hull",
    ("GB", "woottonbassett"): "Royal Wootton Bassett",
    ("GB", "malvern"): "Great Malvern",
    ("GB", "tunbridgewells"): "Royal Tunbridge Wells",
    ("GB", "letchworth"): "Letchworth Garden City",
    ("NY", "newyork"): "New York City",
    ("NY", "bronx"): "The Bronx",
    ("CA", "losangles"): "Los Angeles",
    ("CA", "sanfransico"): "San Francisco",
    ("MD", "silversprings"): "Silver Spring",
    ("AZ", "tuscon"): "Tucson",
    ("PA", "pittsburg"): "Pittsburgh",
}

# UK PDFs mix historic counties, towns and administrative areas. Match named
# districts only where they agree with a reported area or a reviewed variant.
UK_DISTRICTS = {
    "aberdeenshire": "aberdeencity", "angelsey": "anglesey", "angus": "dundeecity",
    "avon": "cityofbristol northsomerset", "ayrshire": "northayrshire southayrshire eastayrshire",
    "banffshire": "aberdeenshire", "bedfordshire": "centralbedfordshire bedford luton",
    "berkshire": "wokingham bracknellforest royalboroughofwindsorandmaidenhead slough reading",
    "borders": "thescottishborders", "bridgend": "bridgendcountyborough", "bristol": "cityofbristol",
    "buckinghamshire": "miltonkeynes", "bucks": "buckinghamshire miltonkeynes",
    "caernarfonshire": "gwynedd", "cambridgeshire": "peterborough",
    "cardiganshire": "countyofceredigion", "central": "falkirk stirling",
    "cheshire": "cheshireeast cheshirewestandchester boroughofhalton boroughofstockport",
    "cleveland": "middlesbrough redcarandcleveland hartlepool stocktonontees",
    "clwyd": "wrexham denbighshire countyofflintshire conwy", "countydurham": "darlington",
    "derbyshire": "derby", "devon": "boroughoftorbay plymouth",
    "dorset": "bournemouthchristchurchandpoolecouncil", "dumfriesshire": "dumfriesandgalloway",
    "dumfriesgalloway": "dumfriesandgalloway", "dunbartonshire": "westdunbartonshire",
    "durham": "countydurham", "dyfed": "carmarthenshire pembrokeshire countyofceredigion",
    "eastsussex": "brightonandhove", "eastyorkshire": "eastridingofyorkshire cityofkingstonuponhull",
    "essex": "greaterlondon boroughofthurrock southendonsea", "flintshire": "countyofflintshire",
    "glamorgan": "valeofglamorgan cityandcountyofswansea cardiff", "glasgow": "glasgowcity",
    "grampian": "aberdeencity aberdeenshire",
    "greatermanchester": ("boroughoftameside manchester trafford boroughofwigan boroughofbolton "
                          "boroughofbury boroughofoldham boroughofstockport cityandboroughofsalford boroughofrochdale"),
    "gwent": "newport monmouthshire caerphillycountyborough blaenaugwent torfaen",
    "hampshire": "portsmouth southampton", "hants": "hampshire", "herts": "hertfordshire",
    "highlands": "highland", "humberside": "cityofkingstonuponhull eastridingofyorkshire northlincolnshire",
    "invernessshire": "highland", "kent": "greaterlondon medway",
    "lanarkshire": "southlanarkshire glasgowcity northlanarkshire",
    "lancashire": "boroughofbolton blackpool boroughofrochdale sefton boroughoftameside boroughofbury boroughofoldham trafford",
    "leeds": "cityandboroughofleeds", "leicestershire": "cityofleicester",
    "lincolnshire": "northlincolnshire northeastlincolnshire", "lothian": "cityofedinburgh",
    "merseyside": "liverpool metropolitanboroughofwirral sefton sainthelens knowsley",
    "midglamorgan": "bridgendcountyborough rhonddacynontaf caerphillycountyborough",
    "middlesex": "greaterlondon", "midlothian": "cityofedinburgh", "morayshire": "moray",
    "nelincolnshire": "northeastlincolnshire", "northdevon": "devon", "northwales": "gwynedd anglesey",
    "northyorkshire": "redcarandcleveland cityofyork middlesbrough",
    "northamptonshire": "northnorthamptonshire westnorthamptonshire",
    "northants": "northnorthamptonshire westnorthamptonshire",
    "northumbria": "northumberland", "nottinghamshire": "nottingham", "notts": "nottinghamshire",
    "perthshire": "perthandkinross stirling", "powys": "sirpowys", "shropshire": "telfordandwrekin",
    "somerset": "northsomerset bathandnortheastsomerset", "southglamorgan": "valeofglamorgan cardiff",
    "southyorkshire": "sheffield rotherham doncaster barnsley", "staffordshire": "stokeontrent",
    "stirlingshire": "falkirk stirling", "strathclyde": "glasgowcity inverclyde northlanarkshire southlanarkshire southayrshire",
    "surrey": "greaterlondon", "sussex": "brightonandhove eastsussex westsussex",
    "swansea": "cityandcountyofswansea", "tayside": "dundeecity perthandkinross angus",
    "tyneandwear": "gateshead newcastleupontyne sunderland northtyneside southtyneside",
    "tynewear": "gateshead newcastleupontyne sunderland northtyneside southtyneside",
    "westglamorgan": "cityandcountyofswansea neathporttalbot",
    "westmidlands": "cityandboroughofbirmingham sandwell coventry dudley wolverhampton solihull walsall",
    "westyorkshire": "bradford cityandboroughofleeds kirklees cityandboroughofwakefield calderdale",
    "wiltshire": "boroughofswindon",
    "yorkshire": "northyorkshire bradford doncaster eastridingofyorkshire rotherham sheffield cityofyork kirklees cityandboroughofleeds",
}


class Gazetteer:
    """Match populated places by name, constrained by reported jurisdiction."""

    def __init__(self):
        self.countries = {cols[0]: cols[4] for cols in read_table("country.txt")}
        self.country_codes = {key(name): code for code, name in self.countries.items()}
        self.country_codes.update({"england": "GB", "scotland": "GB", "wales": "GB",
                                   "usa": "US", "uk": "GB", "ussr": "SU"})
        self.countries["SU"] = "Soviet Union"
        self.states = {k[3:]: name for k, name, *_ in read_table("admin1.txt")
                       if k.startswith("US.")}
        self.state_codes = {key(name): code for code, name in self.states.items()}
        self.state_codes.update({code.lower(): code for code in self.states})
        self.state_codes.update(STATE_ALIASES)
        counties = {k: key(name) for k, name, *_ in read_table("admin2.txt") if k.startswith("GB.")}
        self.cities = defaultdict(set)
        with ZipFile(CACHE / "cities500.zip") as zipfile:
            for line in zipfile.open("cities500.txt"):
                cols = line.decode("utf8").split("\t")
                cc, admin = cols[8], cols[10]
                name = key(cols[2])
                if not name or not cols[17]:
                    continue
                county = counties.get(f"{cc}.{admin}.{cols[11]}")
                value = (round(float(cols[4]), 4), round(float(cols[5]), 4), cols[17], county, admin)
                self.cities[cc, admin if cc == "US" else "", name].add(value)

    def match(self, cc, state, town, region):
        name = key(town)
        alias = CITY_ALIASES.get((state or cc, name))
        matches = self.cities.get((cc, state, key(alias) if alias else name), set())
        if cc == "GB" and region:
            district = key(region)
            if district.endswith("london"):
                district = "greaterlondon"
            admin = {"scotland": "SCT", "wales": "WLS", "northernireland": "NIR"}.get(district)
            allowed = {district, *UK_DISTRICTS.get(district, "").split()}
            matches = {item for item in matches if item[3] in allowed or item[4] == admin}
        if len(matches) == 1:
            return next(iter(matches))[:3]
        return None, None, None

    def catalog_place(self, text):
        text = text.replace("Red Bank, New, Jersey", "Red Bank, New Jersey")
        town, sep, tail = text.rpartition(",")
        k = key(tail)
        state = self.state_codes.get(k, "")
        if k == "washingtondc":
            return "Washington", self.states["DC"], "US", "DC"
        if state:
            return clean(town), self.states[state], "US", state
        if k in self.country_codes:
            return clean(town), "", self.country_codes[k], ""
        # Some US catalog titles omit the separator before the state.
        if not sep:
            for last in (2, 1):
                fields = text.split()
                if len(fields) > last:
                    suffix = " ".join(fields[-last:])
                    state = self.state_codes.get(key(suffix))
                    if state and (len(key(suffix)) > 2 or suffix.isupper()):
                        return clean(" ".join(fields[:-last])), self.states[state], "US", state
        return clean(text), "", "", ""


def record(gaz, identifier, source, place, region, country_code, state, when, time, shape, url):
    lat, lon, zone = gaz.match(country_code, state, place, region)
    country = gaz.countries.get(country_code, "Unknown")
    result = dict(id=identifier, source=source, place=place or "Unknown", region=region,
                  country=country, lat=lat, lon=lon, date=when, time=time, shape=shape, url=url)
    if zone or country_code == "GB":
        result["zone"] = zone or "Europe/London"
    return result


def blue_book(gaz, skipped):
    for item in nara_files():
        if any(item[k]["status"] != "Unrestricted" for k in ("accessRestriction", "useRestriction")):
            skipped["Restricted"] += 1
            continue
        title = re.split(r"\s+-\s+Incident Number", item["title"], flags=re.I)[0].strip()
        coverage = item.get("coverageStartDate", {})
        suffix = CATALOG_DATE.search(title)
        year = coverage.get("year") or (int(suffix[2]) if suffix else None)
        if not year or not 1947 <= year <= 1969:
            skipped["Missing date or outside series"] += 1
            continue
        # logicalDate contains synthetic first-of-month days. Never use them.
        when = str(year)
        if "month" in coverage:
            when += f"-{coverage['month']:02d}"
        elif suffix and suffix[1]:
            when += "-" + MONTH[suffix[1][:3].lower()]
        if suffix:
            title = title[:suffix.start()].strip()
        place, region, cc, state = gaz.catalog_place(title)
        naid = item["naId"]
        yield record(gaz, f"bb-{naid}", BB, place, region, cc, state, when, None, "Unknown",
                     f"https://catalog.archives.gov/id/{naid}")


# Literal description tags, not identifications or government classifications.
TAGS = [
    ("Triangle", r"triang(?:le|ular)|pyramid"),
    ("Disc", r"disc\b|discs\b|disk|saucer"),
    ("Oval", r"oval|ellip|egg.shaped"),
    ("Cigar", r"cigar|cylind|tube.shaped"),
    ("Diamond", r"diamond"),
    ("Rectangle", r"rectang|square|oblong"),
    ("Fireball", r"fireball|ball[s]? of fire"),
    ("Sphere", r"spher|orb\b|orbs\b|balls?\b|globe"),
    ("Circle", r"circl|circul|round\b"),
    ("Formation", r"formation|v.shaped"),
    ("Light", r"lights?\b|glow|flash"),
]
PATTERNS = [(tag, re.compile(r"\b(?:" + pattern + ")", re.I)) for tag, pattern in TAGS]


def uk_date(text, year):
    # Preserve only the precision shared by every date in a reported range.
    if text == "3-4 Jan 09":
        return "2009-01"
    if text == "29 Jun-2 Jul 09":
        return "2009"
    match = re.fullmatch(r"(?:(\d{2})[- ])?(\w{3})\.?[- ](\d{2})", text)
    if not match or int(match[3]) != year % 100:
        return None
    month = MONTH[match[2].lower()]
    return f"{year}-{month}" + (f"-{match[1]}" if match[1] else "")


def ministry(gaz, skipped, descriptions):
    countries = {"Channel Islands": "JE", "Guernsey": "GG", "Jersey": "JE",
                 "Isle of Man": "IM", "USA": "US", "Co. Clare/Ireland": "IE",
                 "South Africa": "ZA", "Sri Lanka": "LK"}
    for year, url in pdf_urls().items():
        for page, row, (raw_date, clock, town, area, _, summary) in mod_rows(year):
            when = uk_date(raw_date, year)
            if not when:
                skipped["Missing UK date or conflicting year"] += 1
                continue
            clock = clock.replace(".", ":")
            time = clock if re.fullmatch(r"[0-2]\d:[0-5]\d", clock) else None
            place, region = clean(town), clean(area)
            cc = countries.get(region, "GB")
            if region == "Channel Islands" and "Alderney" in place:
                cc = "GG"
            identifier = f"mod-{year}-{page:02d}-{row:02d}"
            descriptions[identifier] = summary
            tag = next((label for label, pat in PATTERNS if pat.search(summary)), "Unknown")
            yield record(gaz, identifier, MOD, place, region, cc, "", when, time, tag,
                         f"{url}#page={page}")


def validate(rows, descriptions):
    if not __debug__:
        raise RuntimeError("Run without Python's -O flag so all data checks are active")
    ids = {r["id"]: r for r in rows}
    assert len(ids) == len(rows), "duplicate identifiers"
    totals = Counter(r["source"] for r in rows)
    assert set(totals) == {BB, MOD}
    assert totals[BB] >= 10000 and totals[MOD] >= 2700, "review unexpected missing records"
    assert {int(r["date"][:4]) for r in rows if r["source"] == MOD} == set(range(1997, 2010))
    assert set(descriptions) == {r["id"] for r in rows if r["source"] == MOD}
    assert all(descriptions.values())
    for row in rows:
        assert re.fullmatch(r"\d{4}(-\d{2}(-\d{2})?)?", row["date"])
        date.fromisoformat(row["date"] + "-01" * (2 - row["date"].count("-")))
        if row["time"] is not None:
            assert re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", row["time"])
        assert (row["lat"] is None) == (row["lon"] is None)
        if row["lat"] is not None:
            assert -90 <= row["lat"] <= 90 and -180 <= row["lon"] <= 180 and row["zone"]
        if row["source"] == BB:
            assert 1947 <= int(row["date"][:4]) <= 1969 and row["shape"] == "Unknown"
            assert len(row["date"]) <= 7 and not row["time"]
            assert row["url"] == "https://catalog.archives.gov/id/" + row["id"][3:]
        else:
            assert row["url"].startswith("https://assets.publishing.service.gov.uk/")
            if row["place"] == "Wymondham" and row["region"] == "Norfolk":
                assert row["lon"] is None or row["lon"] > 0, "check Wymondham county"
    bb = ids["bb-28983926"]
    assert bb["date"] == "1959-07" and bb["place"] == "Irondequoit" and 43 < bb["lat"] < 44
    mod = ids["mod-2009-01-15"]
    assert mod["date"] == "2009-01-01" and mod["time"] == "00:10"
    assert mod["place"] == "Blairgowrie" and 56 < mod["lat"] < 57
    assert descriptions[mod["id"]] == "Four bright orange lights in a group."
    assert ids["mod-2009-01-13"]["time"] is None
    assert ids["mod-2009-01-02"]["date"] == "2009-01"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--refresh", action="store_true", help="download fresh copies of all inputs")
    mode.add_argument("--cached", action="store_true", help="rebuild using only cached inputs")
    mode.add_argument("--check", action="store_true", help="validate the published snapshots offline")
    args = parser.parse_args()
    if args.check:
        rows, descriptions = [json.loads((OUTPUT / name).read_text(encoding="utf8"))
                              for name in ("archive.json", "descriptions.json")]
        validate(rows, descriptions)
    else:
        download(args.refresh, args.cached)
        gaz, skipped, descriptions = Gazetteer(), Counter(), {}
        rows = [*blue_book(gaz, skipped), *ministry(gaz, skipped, descriptions)]
        rows.sort(key=lambda r: (r["date"], r["time"] or "", r["id"]))
        validate(rows, descriptions)
        print("Omitted:", dict(skipped))
        OUTPUT.mkdir(parents=True, exist_ok=True)
        for name, data in [("archive.json", rows), ("descriptions.json", descriptions)]:
            (OUTPUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                                       encoding="utf8")
    for source in (BB, MOD):
        subset = [r for r in rows if r["source"] == source]
        print(source, len(subset), "mapped", sum(r["lat"] is not None for r in subset),
              "timed", sum(bool(r["time"]) for r in subset))


if __name__ == "__main__":
    main()
