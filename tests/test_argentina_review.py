"""Check the reviewed overlays with the standard library, without fetching PDFs."""
from datetime import date
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from argentina_review import OUTPUT, REVIEWS, clocks, update


class TestArgentinaReview(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {row["id"]: row for row in json.loads((OUTPUT / "modern.json").read_text())}
        cls.reviews = json.loads(REVIEWS.read_text())
        cls.published = json.loads((OUTPUT / "argentina-review.json").read_text())

    def test_clock_screen(self):
        self.assertEqual(list(clocks("4: 03 hs, 12.26 hs., 00:00 y 19:59:47 UTC")),
                         ["04:03", "12:26", "00:00", "19:59"])
        self.assertEqual(list(clocks("24:01 02:400 18.07 km 1:66 230:00")), [])

    def test_coverage_and_provenance(self):
        pilot, expansion = self.reviews["pilot"], self.reviews["expansion"]
        self.assertEqual((len(pilot), len(expansion)), (30, 98))
        self.assertFalse(pilot.keys() & expansion.keys())
        ledger = {**pilot, **expansion}
        self.assertEqual(set(self.published), {k for k, v in ledger.items() if "skip" not in v})
        self.assertEqual(len(self.published), 66)
        self.assertEqual(sum(r.get("window", {}).get("kind") == "observed"
                             for r in self.published.values()), 13)
        self.assertEqual(sum("window" in r for r in self.published.values()), 22)
        for item, change in self.published.items():
            with self.subTest(item=item):
                raw, decision = self.rows[item], ledger[item]
                self.assertIsNone(raw["time"])
                date.fromisoformat(raw["date"])
                self.assertEqual(raw["date"], decision["date"])
                self.assertEqual(change["time"], decision["time"])
                self.assertTrue(change["note"] and change["timeBasis"])
                self.assertTrue(change.get("zone") or raw.get("zone"))
                self.assertEqual(change["evidenceUrl"], raw["url"].split("#")[0] + f"#page={decision['page']}")
                if "window" in change:
                    window = change["window"]
                    self.assertLessEqual(window["start"], change["time"])
                    self.assertLessEqual(change["time"], window["end"])
                    self.assertEqual(window["anchor"], change["time"])

    def test_distinguish_clocks(self):
        self.assertEqual(self.published["ciae-2020-032"]["time"], "22:00")  # 06:40 is an offset
        self.assertEqual(self.published["ciae-2024-091"]["time"], "12:26")  # previous day
        self.assertEqual(self.published["ciae-2020-162"]["window"]["end"], "01:34")
        self.assertEqual(self.published["ciae-2023-144"]["window"], dict(
            start="03:40", end="04:20", anchor="04:03", label="Photograph", kind="observed"))
        for item in ["2018-032", "2020-073", "2021-013", "2022-014", "2022-114", "2025-064"]:
            self.assertNotIn("ciae-" + item, self.published)

    def test_invalid_review(self):
        item = "ciae-2023-144"
        row, decision = self.rows[item], self.reviews["pilot"][item]
        clocks = {144: ["03:40", "04:03", "04:20"]}
        self.assertEqual(update(row, decision, clocks), self.published[item])
        for change in [dict(time="04:05"), dict(date="2023-08"),
                       dict(window={**decision["window"], "end": "04:02"}),
                       dict(window={**decision["window"], "anchor": "03:40"})]:
            with self.assertRaises(ValueError):
                update(row, {**decision, **change}, clocks)
        with self.assertRaises(ValueError):
            update(row, decision, {144: ["03:40", "04:03"]})
