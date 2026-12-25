"""Run from the project root with python3 -m unittest discover -s tests."""
import json
import os
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from appearance import classify


class TestAppearance(unittest.TestCase):
    def test_published_accounts(self):
        data = Path(os.environ.get("ALIENS_DATA_DIR", ROOT / "public/data"))
        uk = json.loads((data / "descriptions.json").read_text(encoding="utf8"))
        gep = json.loads((data / "gep-descriptions.json").read_text(encoding="utf8"))["descriptions"]
        for key, shape, tags in [
            ("mod-2009-01-15", "Unknown", ["Light"]),
            ("mod-2005-02-55", "Unknown", ["Light", "Formation"]),
            ("mod-2008-16-09", "Unknown", ["Light", "Formation"]),
            ("mod-1997-02-35", "Triangle", ["Hovering"]),
            ("mod-1997-01-43", "Disc", ["Light", "Sound"]),
            ("mod-1998-04-37", "Unknown", ["Light", "Trail"]),
            ("mod-1997-04-19", "Unknown", ["Light", "Formation"]),
            ("mod-1997-04-24", "Unknown", ["Light"]),
            ("mod-1997-04-41", "Unknown", ["Light"]),
            ("mod-2009-03-06", "Unknown", ["Fireball"]),
            ("mod-2009-23-12", "Circle", ["Light"]),
            ("mod-2009-26-19", "Unknown", []),
            ("gep-20210904-a", "Disc", []),
            ("gep-20070406-a", "Unknown", ["Light", "Formation"]),
            ("gep-20180510-a", "Sphere", ["Flash"]),
            ("gep-20200729-a", "Unknown", ["Fireball"]),
            ("gep-20261125-a", "Unknown", ["Light", "Flash"]),
        ]:
            with self.subTest(id=key):
                actual = classify(uk[key]) if key in uk else classify(gep[key], "de")
                self.assertEqual(actual, (shape, tags))

    def test_geometry(self):
        for shape, english, german in [
            ("Circle", "circular object", "kreisrundes Objekt"),
            ("Sphere", "round ball of light", "leuchtende Kugel"),
            ("Disc", "round disk", "scheibenförmiges Objekt"),
            ("Oval", "egg-shaped object", "ovales Objekt"),
            ("Triangle", "triangular craft", "dreieckiger Flugkörper"),
            ("Cone", "cone-shaped object", "kegelförmiger Körper"),
            ("Cigar", "cylindrical object", "zigarrenförmiges Objekt"),
            ("Rectangle", "square object", "rechteckig"),
            ("Diamond", "diamond shape", "rautenförmig"),
            ("Irregular", "irregularly shaped", "unregelmäßige Form"),
        ]:
            with self.subTest(shape=shape):
                self.assertEqual(classify(english)[0], shape)
                self.assertEqual(classify(german, "de")[0], shape)

    def test_arrangement_and_motion(self):
        for text in ("Triangle of lights", "Lights in a triangle", "Three lights formed a triangle"):
            self.assertEqual(classify(text), ("Unknown", ["Light", "Formation"]))
        self.assertEqual(classify("Drei Lichter im Dreieck angeordnet", "de"),
                         ("Unknown", ["Light", "Formation"]))
        self.assertEqual(classify("Three triangular objects in formation."), ("Triangle", ["Formation"]))
        self.assertEqual(classify("Ein kreisrundes Licht.", "de"), ("Unknown", ["Light"]))
        self.assertEqual(classify("The object moved in a circle."), ("Unknown", []))
        self.assertEqual(classify("Das Objekt flog auf kreisförmiger Bahn.", "de"), ("Unknown", []))
        self.assertEqual(classify("A ball of fire."), ("Unknown", ["Fireball"]))
        self.assertEqual(classify("A cone of light."), ("Unknown", ["Light"]))
        self.assertEqual(classify("A disc or a triangle."), ("Unknown", []))

    def test_negation_and_unrelated_words(self):
        for text in ("No noise or trail.", "Without flashing lights.", "There was no formation.",
                     "A sound could not be heard.", "Gone in the blink of an eye.",
                     "Information on a light blue balloon. Daylight. Soundless flight."):
            self.assertEqual(classify(text), ("Unknown", []))
        for text in ("Keine Geräusche, kein Licht.", "Geräusche wurden nicht wahrgenommen.",
                     "Ohne Schweif. Lautlos. Geräuschlos. Blitzschnell."):
            self.assertEqual(classify(text, "de"), ("Unknown", []))
        self.assertEqual(classify("No sound, but a red light hovered."), ("Unknown", ["Light", "Hovering"]))

    def test_independent_ordered_tags(self):
        self.assertEqual(classify("", "de", nocturnal_light=True), ("Unknown", ["Light"]))
        self.assertEqual(classify("Die Lichtkugel schwebte ohne Geräusch.", "de", True),
                         ("Sphere", ["Light", "Hovering"]))
        self.assertEqual(classify("Ein Licht blinkt und schwebt.", "de"),
                         ("Unknown", ["Light", "Flash", "Hovering"]))
        self.assertEqual(classify("A noise. Hovering fireballs in formation. A trail. Flashing lights. Lights."),
                         ("Unknown", ["Light", "Formation", "Fireball", "Flash", "Trail", "Hovering", "Sound"]))


if __name__ == "__main__":
    unittest.main()
