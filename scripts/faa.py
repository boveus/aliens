"""Build the US FAA UAP collection from NARA RG 615. See docs/faa.md."""
import argparse
from collections import Counter, defaultdict
import csv
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import asin, atan2, cos, degrees, radians, sin
import os
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile
from zoneinfo import ZoneInfo

from appearance import GEOMETRY, PHENOMENA
from archive import CACHE as GEO, ROOT, key, read_table

OUTPUT = Path(os.getenv('ALIENS_DATA_DIR', ROOT / 'public/data'))
CACHE = ROOT / '.cache/faa'
REVIEWS = ROOT / 'scripts/reviews'
BULK = 'https://catalog.archives.gov/medialz/bulk-downloads/uaps/'
FILES = {
    '493468575.json': ('JSON/catalog-export-493468575.json',
                       '430f50a2f4649b52825ec0a200a1e1b6fce5e4c45a08cc8b5d29bbc9d24d0483'),
    'faa.zip': ('zips/electronic-records/493468575.zip',
                'fb0040a092dfd076d762aa6ed3eba4bd50f5d560e50a21de48dfdb17ce5a3430'),
}
PDF = 'https://catalog.archives.gov/medialz/electronic-records/rg-615/493468575/'
SOURCE = 'FAA · UAP reports'
# Cross-checks against the quarterly UAS spreadsheets. The Skywatch log date
# can be a day later than the local date in these matching accounts.
UAS = 'https://www.faa.gov/sites/faa.gov/files/uas/resources/public_records/uas_sightings_report/'
LOCAL_DATES = {
    68: ('FY2021_Q4', 547, '2021-09-11'),
    71: ('FY2022_Q1', 143, '2021-10-20'),
    73: ('FY2022_Q1', 343, '2021-11-26'),
}

# Exclusions after reading the remarks. A US control facility or a coastal
# reference does not establish a US sighting. These file numbers are edition specific.
OFFSHORE = {
    38, 42, 56, 95, 96, 97, 101, 103, 104, 106, 143, 204, 215, 217, 221, 228,
    239, 248, 249, 250, 252, 260, 267, 271, 274, 275, 276, 277, 279, 284, 285,
    301, 307, 309, 316, 318, 321, 347, 351, 358, 359, 360, 371, 380, 384, 386,
}
UNLOCATED = {21, 39, 118, 122, 305, 311}
# Documents associated with the existing Gallup case are linked from it instead.
GALLUP = {119, 120, 121}
# The coordinates may belong to a reporting facility or cover multiple places.
BROAD = {4, 9, 86, 115, 126, 134, 203, 236, 283, 342, 481}
# Areas with no nearby GeoNames town or an across-border nearest match.
REFERENCE_AREAS = {
    293: ('America/Denver', 'New Mexico', 'East of El Paso'),
    471: ('America/New_York', 'Vermont', 'East-southeast of Burlington'),
}
# Positions printed in the narrative (degrees and minutes or decimal degrees).
DIRECT = {
    22: (44 + 35/60, -116 - 48/60),
    37: (42 + 47/60, -121 - 42/60),
    43: (36 + 15/60, -80 - 47/60),
    269: (24 + 42/60, -81 - 6/60),
    300: (43 + 12/60, -75 - 35/60),
    335: (34 + 36/60, -86 - 48/60),
    339: (36 + 54/60, -91 - 51/60),
    340: (36 + 5/60, -88 - 51/60),
    341: (35 + 1/60, -94 - 41/60),
}
NO_CLOCK = {36, 37, 144, 145, 146, 253, 259, 269, 295, 299, 319, 329, 340, 390, 470, 636}


def table(name):
    with (REVIEWS / ('faa-' + name + '.tsv')).open(encoding='utf8') as f:
        yield from csv.DictReader(f, delimiter='\t')


def unique(rows, field):
    index = {}
    for row in rows:
        code = int(row[field])
        if code in index:
            raise ValueError(f'Duplicate FAA review {code}')
        index[code] = row
    return index


def inputs(cached):
    CACHE.mkdir(exist_ok=True, parents=True)
    for name, (path, digest) in FILES.items():
        target = CACHE / name
        source = target if cached else target.with_suffix('.part')
        if not cached:
            subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '240',
                            '--proto', '=https', BULK + path, '-o', str(source)], check=True)
        if sha256(source.read_bytes()).hexdigest() != digest:
            raise ValueError(f'FAA input {name} changed. Review access, files and incident links first.')
        if not cached:
            source.replace(target)


def documents():
    import pymupdf
    files = json.loads((CACHE / '493468575.json').read_text(encoding='utf8'))
    seen = set()
    with ZipFile(CACHE / 'faa.zip') as archive:
        for item in files:
            if any(item[k]['status'] != 'Unrestricted' for k in ('accessRestriction', 'useRestriction')):
                continue
            pdf, = item['digitalObjects']
            name = pdf['objectFilename']
            code = int(re.fullmatch(r'237UAP(\d{5})\.pdf', name)[1])
            if (code in seen or pdf['objectUrl'] != PDF + name
                    or archive.getinfo(name).file_size != pdf['objectFileSize']):
                raise ValueError(f'Recheck FAA source {name}')
            seen.add(code)
            with pymupdf.open(stream=archive.read(name), filetype='pdf') as doc:
                text = ' '.join(' '.join(page.get_text().split()) for page in doc)
            yield code, (item, text)


def skywatch(item, text):
    dates = set(re.findall(r'DATE: (\d{4}-\d\d-\d\dT\d\d:\d\d)', text))
    stamp, = dates
    logged = datetime.fromisoformat(stamp)
    title_date = datetime.strptime(item['title'][3:].strip(), '%m/%d/%Y').date()
    if (title_date != logged.date() or 'SKYWATCH INCIDENT REPORT' not in text
            or 'REMARKS' not in text):
        raise ValueError('Check Skywatch date or layout ' + item['title'])
    return logged


def operations(text):
    # In this edition both coordinate fields are labeled Latitude.
    m = re.search(r'Date: (\d+/\d+/\d+ \d+:\d+:\d+ [AP]M) \(([+-]\d\d) \w+\) Title:', text)
    if not m:
        raise ValueError('Check FAA operations header and local offset')
    stamp = datetime.strptime(m[1] + ' ' + m[2] + '00', '%m/%d/%Y %I:%M:%S %p %z')
    lat, lon = map(float, re.findall(r'Latitude: ([-\d.]+)', text))
    clock = re.search(r'/ *([0-2]\d[0-5]\d)[A-Z]/', text)
    return (lat, lon), stamp, bool(clock and stamp.strftime('%H%M') == clock[1])


def project(fix):
    """Coarse great-circle estimate from the printed bearing and nautical miles."""
    phi, lam = radians(float(fix['lat'])), radians(float(fix['lon']))
    if fix['bearing'] == '-':
        if float(fix['nm']) != 0:
            raise ValueError('Missing bearing for FAA reference ' + fix['station'])
        return degrees(phi), degrees(lam)
    arc, az = float(fix['nm'])/3440.065, radians(float(fix['bearing']))
    lat = asin(sin(phi)*cos(arc) + cos(phi)*sin(arc)*cos(az))
    lon = lam + atan2(sin(az)*sin(arc)*cos(phi), cos(arc)-sin(phi)*sin(lat))
    return degrees(lat), degrees(lon)


class Places:
    def __init__(self):
        self.states = {r[0][3:]: r[1] for r in read_table('admin1.txt') if r[0].startswith('US.')}
        self.states['PR'] = 'Puerto Rico'
        self.towns = defaultdict(set)
        self.grid = defaultdict(list)
        with ZipFile(GEO / 'cities500.zip') as z:
            for line in z.open('cities500.txt'):
                c = line.decode('utf8').split('\t')
                if c[8] not in ('US', 'PR') or not c[17]:
                    continue
                lat, lon = float(c[4]), float(c[5])
                state = self.states['PR' if c[8] == 'PR' else c[10]]
                self.towns[key(c[2]), key(state)].add((lat, lon, c[17]))
                self.grid[int(lat), int(lon)].append((lat, lon, c[17], state, c[1]))

    def nearest(self, lat, lon):
        entries = (x for a in range(int(lat)-1, int(lat)+2)
                   for b in range(int(lon)-1, int(lon)+2) for x in self.grid[a, b])
        def distance(x):
            return ((lat-x[0])**2 + ((lon-x[1])*cos(radians(lat)))**2)**0.5 * 111
        near = min(entries, key=distance, default=None)
        if not near or distance(near) > 80:
            return None
        return near[2:]


def area(item):
    m = re.search(r'reported in (?:the )?(.+?),\s*(.*?) area on', item['scopeAndContentNote'])
    if not m:
        return '', ''
    region = m[2].split(' (')[0].strip()
    return m[1], {'DC': 'District of Columbia', 'ME': 'Maine'}.get(region, region)


def location(code, item, places, fix, ops):
    place, region = area(item)
    position = None
    if code in {134, 203}:
        return dict(place=place, region=region, lat=None, lon=None,
                    locationBasis='The two FAA files name different areas along the flight. No pin assigned.')
    if code in DIRECT:
        position = DIRECT[code]
        basis = 'Approximate reporting position from coordinates in the Skywatch remarks.'
    elif fix:
        position = project(fix)
        station = f"{fix['name']} ({fix['station']})"
        if fix['bearing'] == '-':
            basis = f'Approximate position of the named aviation reference, {station}.'
        else:
            basis = (f"Estimated reporting position {fix['nm']} nautical miles from {station} "
                     f"at a bearing of about {fix['bearing']}°.")
    elif ops and code not in BROAD:
        position = ops[0]
        basis = 'Approximate FAA operations reference. The aircraft and object could be some distance from this point.'
    if position:
        local = REFERENCE_AREAS.get(code) or places.nearest(*position)
        if not local:
            raise ValueError(f'Check offshore location {code}: {position}')
        zone, state, nearby = local
        label = nearby
        if code not in REFERENCE_AREAS:
            # Prefer the catalog's own locality over a nearby suburb.
            towns = places.towns[key(place), key(region)]
            if state == region and any(
                    (lat-position[0])**2 + ((lon-position[1])*cos(radians(lat)))**2 < (20/111)**2
                    for lat, lon, _ in towns):
                nearby = place
            label = 'Near ' + nearby
            if place and nearby != place:
                basis += f' The FAA catalog lists {place}, {region}.'
        return dict(place=label, region=state, lat=round(position[0], 3),
                    lon=round(position[1], 3), zone=zone, locationBasis=basis)
    if code == 342:
        place, region = 'Tampa to Savannah', 'Florida and Georgia'
    if code == 115:
        place, region = 'Detroit and Toledo', 'Michigan and Ohio'
    if code == 481:
        place, region = 'Brownlee Reservoir', 'Idaho and Oregon'
    if code == 229:
        place, region = 'Point of Rocks', 'Maryland'
    if not place or not region:
        raise ValueError(f'Missing domestic reference for FAA {code}')
    matches = places.towns[key(place), key(region)]
    if len(matches) == 1 and code not in BROAD:
        lat, lon, zone = next(iter(matches))
        return dict(place=place, region=region, lat=round(lat, 4), lon=round(lon, 4), zone=zone,
                    locationBasis='Estimated town center for the reported area. The exact viewing position is unknown.')
    return dict(place=place, region=region, lat=None, lon=None)


def timing(code, log, ops, zone):
    # The operations header includes an offset. Only use it as an approximate
    # clock when the narrative, civil offset and any second log support it.
    if ops:
        _, stamp, agrees = ops
        gap = abs((stamp.astimezone(timezone.utc).replace(tzinfo=None)-log).total_seconds()) if log else 0
        if gap >= 86400:
            raise ValueError(f'Check FAA documents {code}')
        local = stamp.astimezone(ZoneInfo(zone)) if zone else stamp
        date = local.date().isoformat()
        if (zone and agrees and local.utcoffset() == stamp.utcoffset()
                and gap <= 900 and code not in NO_CLOCK
                and local.utcoffset() == local.replace(fold=1-local.fold).utcoffset()):
            return dict(date=date, time=local.strftime('%H:%M'), estimatedTime=True,
                        timeBasis='Estimated from the FAA operations clock and matching incident entry. The sighting may have begun earlier.')
        return dict(date=date, time=None, timeBasis='Dated from the FAA operations record. The local sighting minute could not be verified.')
    if code in LOCAL_DATES:
        quarter, row, date = LOCAL_DATES[code]
        return dict(date=date, time=None,
                    timeBasis=f'Local date from the matching FAA worksheet, row {row}. '
                              f'Skywatch log dated {log.date()}. The observation minute is uncertain.',
                    evidenceUrl=UAS + quarter + '_UAS_Sightings.xlsx')
    return dict(date=log.date().isoformat(), time=None,
                timeBasis='FAA Skywatch incident date. The log does not establish a local observation time.')


def build(cached):
    inputs(cached)
    docs = dict(documents())
    primary = unique((r for batch in ['001', '131', '261', 'woc'] for r in table(batch)), 'code')
    pairs = {k: int(r['operations']) for k, r in unique(table('pairs'), 'skywatch').items()}
    fixes = unique(table('fixes'), 'code')
    if (len(primary) + len(pairs) != len(docs) or set(primary) | set(pairs.values()) != set(docs)
            or any(s >= 388 or o < 388 for s, o in pairs.items())
            or not set(pairs).issubset(primary) or not set(fixes).issubset(primary)
            or set(fixes).intersection(BROAD) or set(fixes).intersection(DIRECT)):
        raise ValueError('Check FAA review coverage and document references')
    places, reports, excluded = Places(), [], Counter()
    for code, review in sorted(primary.items()):
        item, text = docs[code]
        log = skywatch(item, text) if code < 388 else None
        partner = pairs.get(code)
        ops = operations(docs[partner][1]) if partner else operations(text) if not log else None
        if review['decision'] == 'skip':
            excluded['source review'] += 1
            continue
        if code in OFFSHORE or code in UNLOCATED:
            excluded['outside or unclear US area'] += 1
            continue
        if code in GALLUP:
            excluded['existing Gallup case'] += 1
            continue
        if code in {70, 74}:
            excluded['radar only'] += 1
            continue
        ref = f'237UAP{code:05}'
        spot = location(code, item, places, fixes.get(code), ops)
        clock = timing(code, log, ops, spot.get('zone'))
        tags = [] if review['phenomena'] == '-' else review['phenomena'].split('|')
        if (review['decision'] != 'keep' or review['shape'] not in {*GEOMETRY, 'Unknown'}
                or tags != [tag for tag in PHENOMENA if tag in tags] or not review['note'].strip()
                or re.search(r'@|https?:|\d{3}-\d{4}', review['note'])):
            raise ValueError(f'Invalid FAA summary {ref}')
        entry = dict(id=f'faa-{ref.lower()}', reference=ref, source=SOURCE, country='United States',
                     **spot, **clock, shape=review['shape'], note=review['note'], url=PDF + ref + '.pdf')
        if tags:
            entry['phenomena'] = tags
        if partner:
            entry['evidenceUrl'] = docs[partner][0]['digitalObjects'][0]['objectUrl']
        reports.append(entry)
    (OUTPUT / 'faa.json').write_text(json.dumps(reports, ensure_ascii=False, separators=(',', ':')) + '\n',
                                     encoding='utf8')
    print('FAA', len(reports), 'reports,', len(pairs), 'companion files,', dict(excluded))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--cached', action='store_true')
    mode.add_argument('--refresh', action='store_true')
    build(parser.parse_args().cached)
