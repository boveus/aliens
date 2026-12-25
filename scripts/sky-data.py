"""Manual, reproducible preparation of Aliens' public investigator snapshots."""
from argparse import ArgumentParser
import csv
from datetime import datetime, timezone
import gzip
import io
import json
import os
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache/sky'
OUT = Path(os.getenv('ALIENS_DATA_DIR', ROOT / 'public/data'))
GEO = 'https://download.geonames.org/export/dump/'
GCAT = 'https://planet4589.org/space/gcat/tsv/'
SOURCES = {
    'cities1000.zip': GEO + 'cities1000.zip',
    'admins.txt': GEO + 'admin1CodesASCII.txt',
    'countries.txt': GEO + 'countryInfo.txt',
    'launch.tsv': GCAT + 'launch/launch.tsv',
    'sites.tsv': GCAT + 'tables/sites.tsv',
    'lp.tsv': GCAT + 'tables/lp.tsv',
    'hyg.csv.gz': 'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v40.csv.gz',
    'fireballs.json': 'https://ssd-api.jpl.nasa.gov/fireball.api',
}


def download():
    # Sequential single requests, including the identifying agent required by JPL.
    for filename, url in SOURCES.items():
        target = CACHE / (filename + '.part')
        print('Retrieving', url, flush=True)
        subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error',
                        '--max-time', '300', '--user-agent',
                        'Aliens-Observatory/1.0 (+https://github.com/boveus/aliens/issues)',
                        '--output', target, url], check=True)
        target.replace(CACHE / filename)


def rows(filename):
    with (CACHE / filename).open(encoding='utf-8') as data:
        for line in data:
            if line.strip() and not line.startswith('#'):
                yield [col.strip() for col in line.split('\t')]


def places():
    countries = {row[0]: row[4] for row in rows('countries.txt')}
    regions = {row[0]: row[1] for row in rows('admins.txt')}
    areas, zones, towns = {}, {}, []
    with ZipFile(CACHE / 'cities1000.zip') as archive:
        with archive.open('cities1000.txt') as data:
            for line in io.TextIOWrapper(data, encoding='utf-8'):
                row = line.split('\t')
                code, zone = row[8], row[17]
                if not zone:
                    continue
                region = regions.get(code + '.' + row[10])
                area = ', '.join(filter(None, (region, countries.get(code, code))))
                towns.append((int(row[14]), [
                    row[1], areas.setdefault(area, len(areas)), zones.setdefault(zone, len(zones)),
                    round(float(row[4]) * 10000), round(float(row[5]) * 10000)
                ]))
    if len(towns) < 100000 or len(zones) < 300:
        raise ValueError('Unexpected GeoNames file, check the import format.')
    # Rank by population before discarding it. The browser preserves this order for ties.
    return dict(areas=list(areas), zones=list(zones),
                cities=[row for _, row in sorted(towns, reverse=True)])


def launches():
    sites = {(l[0], l[1]): l for file in ('sites.tsv', 'lp.tsv') for l in rows(file)}
    for entry in rows('launch.tsv'):
        # GCAT O/D orbital and deep space flights. Skip aborted and pad-only events.
        if not re.match('^[OD][SFU]', entry[26]):
            continue
        stamp = re.fullmatch(r'(\d{4} [A-Za-z]+ +\d+ \d{4})(?::\d\d(?:\.\d+)?)?', entry[2])
        if not stamp:
            continue  # Keep only known times
        date = datetime.strptime(stamp[1], '%Y %b %d %H%M')
        site, pad = entry[11:13]
        # Air and sea launch coordinates must refer to a launch point, not a home base.
        point = sites.get((site, pad))
        if point is None or '-' in point[10:12]:
            if entry[10] != '-' or site.endswith('?'):
                continue
            point = sites.get((site, '-'))
        if not point or '-' in point[10:12] or float(point[12]) > 1:
            continue
        lat, lon = float(point[11]), float(point[10])
        if lat == lon == 0:
            continue
        mission = next((col for col in (entry[7], entry[8], entry[0]) if col != '-'), '')
        name = ' · '.join(dict.fromkeys([entry[3], mission]))
        yield [date.isoformat(timespec='minutes'), lat, lon, name]


def fireballs():
    api = json.loads((CACHE / 'fireballs.json').read_text(encoding='utf-8'))
    if api['signature']['version'] != '1.2' or int(api['count']) != len(api['data']):
        raise ValueError('Review the new NASA API response before importing.')
    for entry in api['data']:
        values = dict(zip(api['fields'], entry))
        if not values['lat'] or not values['lon']:
            continue
        date = datetime.fromisoformat(values['date'])
        lat = float(values['lat']) * {'N': 1, 'S': -1}[values['lat-dir']]
        lon = float(values['lon']) * {'E': 1, 'W': -1}[values['lon-dir']]
        name = 'Fireball'
        if values['impact-e']:
            name += ' · ' + values['impact-e'] + ' kt'
        yield [date.isoformat(timespec='minutes'), lat, lon, name]


def events():
    data = dict(launches=sorted(launches()), fireballs=sorted(fireballs()))
    if len(data['launches']) < 6000 or len(data['fireballs']) < 600:
        raise ValueError('One or more event catalogs are incomplete.')
    for records in data.values():
        for stamp, lat, lon, name in records:
            if not name or not -90 <= lat <= 90 or not -180 <= lon <= 180:
                raise ValueError(f'Invalid event {stamp}')
    if not any(row[0] == '2013-09-07T03:27' and 'LADEE' in row[3] and
               abs(row[1] - 37.83) < 0.1 and abs(row[2] + 75.49) < 0.1
               for row in data['launches']):
        raise ValueError('Failed launch-to-pad check for LADEE.')
    if not any(row[0] == '2013-02-15T03:20' and abs(row[1] - 54.8) < 1
               for row in data['fireballs']):
        raise ValueError('Failed meteor check for Chelyabinsk.')
    return data


def stars():
    # This separate derived catalog remains CC BY-SA 4.0, like the HYG source.
    with gzip.open(CACHE / 'hyg.csv.gz', 'rt', encoding='utf-8') as data:
        points = [[round(float(row['ra']), 4), round(float(row['dec']), 3), float(row['mag'])]
                  for row in csv.DictReader(data) if row['id'] != '0' and float(row['mag']) <= 5.5]
    if len(points) < 2000:
        raise ValueError('Missing stars from HYG.')
    return {'stars': points}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--cached', action='store_true', help='Reimport the last downloaded files offline')
    options = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    if not options.cached:
        download()
    updated = datetime.fromtimestamp((CACHE / 'fireballs.json').stat().st_mtime, timezone.utc)
    snapshots = {'sky-events.json': events(), 'sky-places.json': places(), 'sky-stars.json': stars()}
    for name, data in snapshots.items():
        target = ROOT / 'public/data' / name
        old = json.loads(target.read_text()) if target.exists() else {}
        print(f'{name} · {updated.date()}')
        for key, records in data.items():
            delta = len(records) - len(old.get(key, []))
            print(f'  {key} {len(records)} ({delta:+d})')
        data['updated'] = updated.date().isoformat()
        if 'stars' in data:
            data['credit'] = 'HYG 4.0 by David Nash (Astronexus), rounded subset to magnitude 5.5, CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/'
        (OUT / (name + '.part')).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n',
                                            encoding='utf-8')
    for name in snapshots:
        (OUT / (name + '.part')).replace(OUT / name)


if __name__ == '__main__':
    main()
