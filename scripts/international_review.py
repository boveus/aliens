"""Apply the reviewed GEP locality crosswalk without rewriting the source catalog."""
import argparse
import csv
import json
from zoneinfo import ZoneInfo

from gep import COUNTRY, NOTICE, OUTPUT, ROOT, inputs, local_clock

TABLE = ROOT / 'scripts/reviews/international.tsv'


def build():
    # gep.py has already downloaded and checked the pinned release in this refresh.
    raw = {r[1]: r for r in inputs(True)}
    records = json.loads((OUTPUT / 'gep.json').read_text(encoding='utf8'))['records']
    reports = {r['reference']: r for r in records}
    reviews = {}
    with TABLE.open(encoding='utf8') as table:
        for row in csv.DictReader(table, delimiter='\t'):
            ref = row['reference']
            original, report = raw[ref], reports[ref]
            if (report['id'] in reviews or report['lat'] is not None or
                    row['country'] != COUNTRY[original[3]] or row['region'] != original[4].strip()
                    or row['place'] != original[7] or report['place'] != row['place']):
                raise ValueError('Recheck international locality ' + ref)
            name, zone = row['name'], row['zone']
            ZoneInfo(zone)
            basis = {
                'town': f'Estimated town center · {name}. Matched to the named locality in GeoNames.',
                'landmark': f'Lake for context · {name}. The observer’s position is unknown.',
                'airspace': f'Airspace over {name}. The pin marks the town below, not a viewing position.',
            }
            patch = dict(lat=float(row['lat']), lon=float(row['lon']), zone=zone,
                         locationBasis=basis[row['role']], evidenceUrl=f"https://www.geonames.org/{row['id']}/")
            if row['role'] != 'town':
                patch['contextOnly'] = True
            time, label, utc = original[8], original[9], original[11]
            if time:
                checked = local_clock(report['date'], time, label, utc, zone)
                if checked and checked != report['time']:
                    raise ValueError('Review GEP clock ' + ref)
                if label in ('UTC', 'GMT'):
                    patch['timeBasis'] = f'GEP gives {time} {label}. No local observer clock is available.'
                elif not checked:
                    patch['time'] = None
                    patch['timeBasis'] = f'GEP lists {time} {label}. The clock or UTC offset could not be reconciled with {zone}.'
                elif not utc:
                    patch['timeBasis'] = f'Assumed local time from the GEP clock field ({time} {label}). No UTC comparison available.'
            reviews[report['id']] = patch
    credit = {**NOTICE, 'locations': NOTICE['locations'].replace('cities500', 'cities500 and country extracts')}
    (OUTPUT / 'international-review.json').write_text(json.dumps(
        {**credit, 'reviews': reviews}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
    print('Reviewed GEP localities:', len(reviews))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cached', action='store_true')
    parser.add_argument('--refresh', action='store_true')
    parser.parse_args()
    build()
