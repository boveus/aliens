"""Import the open GEP cases without a recorded identification. See docs/gep.md."""
import argparse
import csv
import json
import os
import re
import subprocess
from collections import Counter, defaultdict
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile
from zoneinfo import ZoneInfo

from appearance import classify
from archive import CACHE as GEO, ROOT, key, read_table

OUTPUT = Path(os.getenv('ALIENS_DATA_DIR', ROOT / 'public/data'))
CACHE = ROOT / '.cache/gep'
RECORD = '24769716'
REVIEWED_CSV = '633e751e7f335834cb97bf0ebaedc11cafdbc1e7c1eb0fd84c6a55796663ed5b'
ZENODO = f'https://zenodo.org/records/{RECORD}'
PROVIDER = ('Gesellschaft zur Erforschung des UFO-Phänomens (GEP) e.V., Danny Ammon, '
            'T.A. Günter, André Kramer & Hans-Werner Peiniger. UFO / UAP Falldaten '
            '1972–2026.11. https://doi.org/10.5281/zenodo.24769716')
NOTICE = {
    'notice': 'Modified by Aliens. Selected and normalized reports, omitted personal details, '
              'added approximate town coordinates and inferred shape and phenomenon tags.',
    'credit': PROVIDER,
    'license': 'CDLA-Permissive-1.0 https://cdla.dev/permissive-1-0/',
    'locations': 'GeoNames cities500 https://www.geonames.org/ CC BY 4.0 https://creativecommons.org/licenses/by/4.0/',
}
COUNTRY = dict(pair.split(':') for pair in (
    'Deutschland:DE|Österreich:AT|Schweiz:CH|Spanien:ES|Italien:IT|Kroatien:HR|USA:US|'
    'Luxemburg:LU|Frankreich:FR|Polen:PL|Niederlande:NL|Thailand:TH|Türkei:TR|Tunesien:TN|'
    'Griechenland:GR|Mexiko:MX|Kanada:CA|Bosnien und Herzegowina:BA|Brasilien:BR|Tschechien:CZ|'
    'Marokko:MA|Island:IS|Belgien:BE|Norwegen:NO|Dänemark:DK|Vereinigtes Königreich:GB|'
    'Nordmazedonien:MK|Schweden:SE|Vereinigte Arabische Emirate:AE|Indonesien:ID|Ägypten:EG|'
    'Bulgarien:BG|Namibia:NA|Chile:CL|Dschibuti:DJ|Syrien:SY|Portugal:PT'
).split('|'))
# GeoNames admin1 codes, in numeric order starting with 01.
REGIONS = {
    'DE': 'Baden-Württemberg Bayern Bremen Hamburg Hessen Niedersachsen Nordrhein-Westfalen '
          'Rheinland-Pfalz Saarland Schleswig-Holstein Brandenburg Mecklenburg-Vorpommern '
          'Sachsen Sachsen-Anhalt Thüringen Berlin',
    'AT': 'Burgenland Kärnten Niederösterreich Oberösterreich Salzburg Steiermark Tirol Vorarlberg Wien',
}
DISTRICTS = {(cc, name): f'{i:02}' for cc, names in REGIONS.items()
             for i, name in enumerate(names.split(), start=1)}
OUTCOMES = {'GOOD UFO': 'Unidentified', 'PROBLEMATIC UFO': 'Unidentified',
            'Ungenügende Daten': 'Insufficient data', '': 'Unclassified'}
IDENTITIES = {'', 'keine', 'ungenügende daten', 'noch nicht erfolgt'}
GROUPS = IDENTITIES | {'keine identifizierung', 'beurteilung noch nicht erfolgt'}
PERSONAL = re.compile(
    r'\b[A-ZÄÖÜ][a-zäöüß]+\s+[A-ZÄÖÜ]\.(?=\s|,|$)|@|https?:|\d{5,}|'
    r'\b(?:Herrn?|Dr\.) [A-Z]\w+|\w+(?:straße|strasse|gasse|platz|allee) \d+'
)
HEADERS = ('Gemeldet;Fallnummer;Datum;Land;Bundesland;PLZ;PLZ_unvollstaendig;Sichtungsort;'
           'lokale Uhrzeit;Zeitzone;Tageszeit;UTC;Erstkontakt;Sachverhalt;Klassifikation_Hynek;'
           'Klassifikation_Hendry;Klassifikation_IFO-Verifikationsschluessel;Identifikation;'
           'Identifikations_Gruppe').split(';')


def download(name, url):
    dest = CACHE / name
    temp = dest.with_suffix('.part')
    subprocess.run(['curl', '-fsSL', '--proto', '=https', '--max-time', '120', '--retry', '2',
                    url, '-o', str(temp)], check=True)
    temp.replace(dest)


def inputs(cached):
    CACHE.mkdir(parents=True, exist_ok=True)
    if not cached:
        download('record.json', f'https://zenodo.org/api/records/{RECORD}')
    meta = json.loads((CACHE / 'record.json').read_text(encoding='utf8'))
    if (meta['metadata']['license']['id'] != 'cdla-permissive-1.0'
            or meta['metadata']['doi'] != '10.5281/zenodo.' + RECORD):
        raise ValueError('Review GEP license and record')
    file, = meta['files']
    if not cached:
        download('sightings.csv', file['links']['self'])
    if sha256((CACHE / 'sightings.csv').read_bytes()).hexdigest() != REVIEWED_CSV:
        raise ValueError('Review changed GEP records and accounts before publishing')
    if (CACHE / 'sightings.csv').stat().st_size != file['size']:
        raise ValueError('Incomplete GEP input')
    with (CACHE / 'sightings.csv').open(encoding='utf-8-sig', newline='') as src:
        reader = csv.reader(src, delimiter=';')
        if next(reader) != HEADERS:
            raise ValueError('Review GEP columns')
        return list(reader)


def town_index():
    cities = defaultdict(set)
    with ZipFile(GEO / 'cities500.zip') as archive:
        for line in archive.open('cities500.txt'):
            cols = line.decode('utf8').split('\t')
            cc, admin = cols[8], cols[10]
            if cc not in REGIONS or not cols[17]:
                continue
            for town in {key(cols[1]), key(cols[2])}:
                cities[cc, admin, town].add((round(float(cols[4]), 4), round(float(cols[5]), 4), cols[17]))
    return cities


def observation(value):
    form, fmt = {4: ('%Y', '%Y'), 7: ('%m.%Y', '%Y-%m'), 10: ('%d.%m.%Y', '%Y-%m-%d')}[len(value)]
    return datetime.strptime(value, form).strftime(fmt)


def local_clock(date, time, label, utc, zone):
    if not re.fullmatch(r'(?:[01]\d|2[0-3]):[0-5]\d', time) or label in ('UTC', 'GMT'):
        return None
    if len(date) == 10 and zone:
        local = datetime.fromisoformat(date + 'T' + time).replace(tzinfo=ZoneInfo(zone))
        if local.utcoffset() != local.replace(fold=1).utcoffset():
            return None  # Ambiguous or nonexistent clock time.
        expected = {'MESZ': '+0200', 'MEZ': '+0100'}.get(label)
        if expected and local.strftime('%z') != expected:
            return None
        if utc and local.astimezone(timezone.utc).strftime('%H:%M') != utc:
            return None
    return time


def build(cached):
    source = inputs(cached)
    countries = {cols[0]: cols[4] for cols in read_table('country.txt')}
    cities = town_index()
    reports, accounts, skipped = [], {}, Counter()
    seen = set()
    for row in source:
        if len(row) != len(HEADERS):
            raise ValueError('Review GEP field count')
        code, date, nation, region, place, time = row[1], row[2], row[3], row[4], row[7], row[8]
        text, classification, identity = row[13], row[15], row[17].strip().casefold()
        if not date:
            skipped['undated'] += 1
            continue
        date = observation(date)
        if (classification not in OUTCOMES or identity not in IDENTITIES
                or row[18].strip().casefold() not in GROUPS):
            skipped['identified or out of scope'] += 1
            continue
        if date < '1942':
            skipped['before survey'] += 1
            continue
        if nation not in COUNTRY or not place or re.search(r'\d{5}|^x+$', place):
            skipped['location omitted'] += 1
            continue
        # The account for 19920919 A describes the previous day.
        if (not code.startswith(date.replace('-', '')) or code == '19920919 A'
                or (row[0] and date > observation(row[0]))):
            skipped['conflicting date'] += 1
            continue
        # Only merge indistinguishable rows at a known date/time in the same locality.
        event = date, time, nation, region, place, text, classification
        if time and len(date) == 10 and event in seen:
            skipped['identical event'] += 1
            continue
        seen.add(event)
        cc = COUNTRY[nation]
        city = place.split(' - ')[0].strip()
        coords = cities.get((cc, DISTRICTS.get((cc, region)), key(city)), set())
        zone = next(iter(coords))[2] if len(coords) == 1 else None
        time = local_clock(date, time, row[9], row[11], zone)
        shape, phenomena = classify(text, language='de', nocturnal_light=row[14] == 'NL')
        if identity == 'ungenügende daten':
            classification = 'Ungenügende Daten'
        ref = 'gep-' + code.lower().replace(' ', '-')
        report = dict(id=ref, date=date, place=place, region=region, country=countries[cc],
                      time=time, shape=shape, lat=None, lon=None, source='GEP', url=ZENODO,
                      assessment=OUTCOMES[classification], reference=code)
        if phenomena:
            report['phenomena'] = phenomena
        if len(coords) == 1:
            report['lat'], report['lon'], report['zone'] = next(iter(coords))
        reports.append(report)
        # The provider's release is anonymized. Also omit possible contact details.
        if text and not PERSONAL.search(text):
            accounts[ref] = ' '.join(text.split())
    if len(source) != 6818 or len(reports) < 1400 or len({r['id'] for r in reports}) != len(reports):
        raise ValueError('Review GEP coverage or IDs')
    counts = Counter(int(r['date'][:4]) for r in reports)
    if any(counts[y] == 0 for y in range(1970, 2027)):
        raise ValueError('Unexpected gap in GEP dates')
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for filename, data in [('gep', {'records': reports}), ('gep-descriptions', {'descriptions': accounts})]:
        (OUTPUT / (filename + '.json')).write_text(
            json.dumps({**NOTICE, **data}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
    print('GEP', len(reports), 'reports,', len(accounts), 'accounts,', dict(skipped))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--cached', action='store_true')
    mode.add_argument('--refresh', action='store_true', help='Re-download the reviewed edition (default)')
    build(parser.parse_args().cached)
