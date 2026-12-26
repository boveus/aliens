"""Exercise the FAA extraction rules without requiring the NARA download."""
from datetime import datetime
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from faa import operations, project, skywatch, timing, unique


class FaaTests(unittest.TestCase):
    def test_times_are_estimates_and_can_cross_midnight(self):
        sample = ('Date: 8/26/2023 8:40:00 PM (-06 MDT) Title: Example '
                  'Latitude: 32.23 Latitude: -105.29 ACTIVITY/2040M/TEST')
        ops = operations(sample)
        self.assertEqual(ops[0], (32.23, -105.29))
        log = datetime(2023, 8, 27, 2, 40)
        result = timing(293, log, ops, 'America/Denver')
        self.assertEqual((result['date'], result['time']), ('2023-08-26', '20:40'))
        self.assertTrue(result['estimatedTime'])
        for zone in (None, 'America/Chicago'):
            self.assertIsNone(timing(293, log, ops, zone)['time'])
        for minute in (24, 56):
            self.assertIsNone(timing(293, log.replace(minute=minute), ops, 'America/Denver')['time'])
        conflict = operations(sample.replace('/2040M/', '/2010M/'))
        self.assertIsNone(timing(293, None, conflict, 'America/Denver')['time'])
        self.assertIsNone(timing(293, log, None, 'America/Denver')['time'])
        with self.assertRaises(ValueError):
            timing(293, log.replace(day=28), ops, 'America/Denver')

    def test_repeated_civil_hour_is_withheld(self):
        ops = operations('Date: 11/5/2023 1:30:00 AM (-04 EDT) Title: Example '
                         'Latitude: 39.0 Latitude: -77.0 ACTIVITY/0130E/TEST')
        self.assertIsNone(timing(400, None, ops, 'America/New_York')['time'])

    def test_date_and_review_integrity(self):
        text = 'SKYWATCH INCIDENT REPORT REMARKS DATE: 2007-02-20T09:30'
        stamp = skywatch({'title': 'UAP 2/20/2007'}, text)
        self.assertEqual(stamp, datetime(2007, 2, 20, 9, 30))
        with self.assertRaises(ValueError):
            skywatch({'title': 'UAP 2/2/2007'}, text)
        with self.assertRaises(ValueError):
            unique([{'code': '1'}, {'code': '001'}], 'code')

    def test_projection_uses_nautical_miles(self):
        fix = dict(lat='0', lon='-100', bearing='90', nm='60')
        lat, lon = project(fix)
        self.assertAlmostEqual(lat, 0)
        self.assertAlmostEqual(lon, -99, places=2)
        self.assertEqual(project(dict(fix, bearing='-', nm='0')), (0, -100))
