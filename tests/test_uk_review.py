"""Run with python3 -m unittest discover -s tests -p 'test_uk_review.py'."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from uk_review import LEEDS, MOD, OUTPUT, Place, match


class TestUKReview(unittest.TestCase):
    def setUp(self):
        self.row = dict(source=MOD, country="United Kingdom", place="Kessingland/Nr Lowestoft",
                        region="Suffolk", lat=None, lon=None, zone="Europe/London")
        self.kessingland = Place("2645761", "Kessingland", "Suffolk", 52.4199, 1.7088, False)
        self.anchor = Place("01", "Lowestoft", "Suffolk", 52.48, 1.75, False)
        self.places = {"kessingland": [self.kessingland], "lowestoft": [self.anchor]}

    def test_anchor_does_not_supply_position(self):
        method, change = match(self.row, self.places)
        self.assertEqual(method, "paired")
        self.assertEqual(change["lat"], self.kessingland.lat)
        self.assertIsNone(match(self.row, {"lowestoft": [self.anchor]}))
        self.assertIsNone(match(self.row, {"kessingland": [self.kessingland]}))
        self.places["lowestoft"] = [Place("02", "Lowestoft", "Suffolk", 50, 1, False)]
        self.assertIsNone(match(self.row, self.places))

    def test_ambiguity_and_conflict(self):
        for edit in (dict(lat=52, lon=1), dict(country="Jersey"), dict(region="Norfolk"),
                     dict(region=""), dict(place="A12/Lowestoft"), dict(place="Near Lowestoft")):
            self.assertIsNone(match({**self.row, **edit}, self.places))
        self.places["kessingland"].append(Place("03", "Kessingland", "Suffolk", 52.45, 1.71, False))
        self.assertIsNone(match(self.row, self.places))

    def test_published_additions(self):
        rows = {r["id"]: r for r in json.loads((OUTPUT / "archive.json").read_text(encoding="utf8"))}
        updates = json.loads((OUTPUT / "uk-review.json").read_text(encoding="utf8"))
        self.assertEqual(updates[LEEDS]["times"], ["00:15", "01:20"])
        self.assertEqual(updates[LEEDS]["time"], "00:15")
        self.assertIsNone(rows[LEEDS]["time"])
        self.assertEqual(updates["mod-1997-01-10"]["lat"], self.kessingland.lat)
        for skipped in ("mod-1998-02-28", "mod-2009-16-13", "mod-2009-37-12"):
            self.assertNotIn(skipped, updates)
        for uid, patch in updates.items():
            self.assertEqual(rows[uid]["source"], MOD)
            if uid != LEEDS:
                self.assertIsNone(rows[uid]["lat"])
                self.assertEqual(set(patch), {"lat", "lon", "locationBasis", "evidenceUrl"})
                self.assertRegex(patch["evidenceUrl"], r"^https://www\.geonames\.org/\d+/$")
                self.assertTrue(49 < patch["lat"] < 61 and -9 < patch["lon"] < 2)
