"""Offline checks for the reviewed pages and their public overlay."""
from copy import deepcopy
import json
import os
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from bluebook_review import REVIEWS, build, unique


class BlueBookReviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = Path(os.environ.get("ALIENS_DATA_DIR", ROOT / "public/data"))
        cls.reviews = json.loads(REVIEWS.read_text(encoding="utf8"), object_pairs_hook=unique)
        cls.updates = json.loads((data / "bluebook-review.json").read_text(encoding="utf8"),
                                 object_pairs_hook=unique)
        rows = json.loads((data / "archive.json").read_text(encoding="utf8"))
        cls.rows = [row for row in rows if row["id"] in cls.reviews]

    def test_pilot_and_public_snapshot(self):
        self.assertEqual(len(self.reviews), 20)
        self.assertEqual(len({page for r in self.reviews.values() for page in r["pages"]}), 22)
        self.assertEqual(self.updates, build(self.rows, self.reviews))
        self.assertEqual(set(self.reviews) - set(self.updates), {"bb-302560201", "bb-302580835"})
        for key, count in {"date": 12, "time": 9, "window": 1, "phenomena": 9, "shape": 8}.items():
            self.assertEqual(sum(key in row for row in self.updates.values()), count)
        self.assertTrue(all(len(r["date"]) == 7 and r["time"] is None for r in self.rows))

    def test_rollovers_and_time_limits(self):
        for key, day, clock in [
            ("bb-28960821", "1955-01-03", "19:28"),
            ("bb-28976549", "1958-01-05", "21:20"),
            ("bb-28991676", "1961-03-02", "19:30"),
            ("bb-302531438", "1964-01-22", "19:45"),
        ]:
            row = self.updates[key]
            self.assertEqual((row["date"], row["time"]), (day, clock))
        self.assertNotIn("date", self.updates["bb-28957994"])  # three April dates
        self.assertNotIn("time", self.updates["bb-302530655"])  # conflicting offsets
        self.assertEqual(self.updates["bb-28987326"]["window"], {
            "start": "20:15", "end": "20:30", "kind": "estimated", "anchor": "20:15",
        })

    def test_source_drift_stops_publication(self):
        for field, value in [("zone", "UTC"), ("date", "1969"), ("place", "Elsewhere")]:
            rows = deepcopy(self.rows)
            rows[0][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                build(rows, self.reviews)
        for rows in (self.rows[:-1], self.rows + [self.rows[0]]):
            with self.assertRaises(ValueError):
                build(rows, self.reviews)

    def test_reject_unsubstantiated_changes(self):
        for key, patch in [
            ("bb-28976549", {"date": "1958-01-06"}),
            ("bb-28987326", {"time": "20:32"}),
            ("bb-28957994", {"time": "00:00"}),
            ("bb-28968860", {"shape": "Light"}),
            ("bb-28968860", {"phenomena": ["Circle"]}),
            ("bb-28968860", {"lat": 40}),
            ("bb-28968860", {"evidenceUrl": "https://example.org/scan.jpg"}),
        ]:
            changed = deepcopy(self.reviews)
            changed[key]["update"].update(patch)
            with self.subTest(key=key, patch=patch), self.assertRaises(ValueError):
                build(self.rows, changed)
