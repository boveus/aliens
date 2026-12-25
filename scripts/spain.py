"""Build Spain's manually reviewed sighting index. See docs/spain.md for reuse and omissions."""
import argparse
from datetime import date
import json
import os
from pathlib import Path
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
CITIES = ROOT / ".cache/archive/cities500.zip"
OUT = Path(os.environ.get("ALIENS_DATA_DIR", ROOT / "public/data")) / "spain.json"
SOURCE = "Spanish Air Force"
LIBRARY = "https://bibliotecavirtual.defensa.gob.es/BVMDefensa/"
GEO = "https://download.geonames.org/export/dump/cities500.zip"

# Fuente: Biblioteca Central del Ejército del Aire y del Espacio / Biblioteca Virtual de Defensa
# CC BY 4.0. One unambiguous event date from each reviewed catalogue title.
# Date, control number or record ID, catalogue path, GeoNames ID or -, place[|region].
RECORDS = """\
1965-09-10 BMDB20160067941 es          2510911 Sevilla (San Pablo Airport)|Sevilla
1966-04-02 BMDB20160067996 es          3123493 Ferrol|A Coruña
1967-06-03 BMDB20160068009 es          -       Montánchez (in flight)|Extremadura
1968-05-13 38073           es          -       Madrid and Barcelona
1968-05-15 BMDB20160068399 exp_ovni/es 3128760 Barcelona|Barcelona
1968-09-17 BMDB20160068443 es          -       Tenerife to Las Palmas (in flight)|Canary Islands
1968-10-13 BMDB20160068474 en          2515812 La Línea de la Concepción|Cádiz
1968-11-04 BMDB20160068498 es          -       Valencia to Sagunto|Valencia
1968-11-06 BMDB20160068511 exp_ovni/es 3125904 Castellbisbal|Barcelona
1968-11-12 BMDB20160068528 exp_ovni/es 2519278 Constantina|Sevilla
1968-12-07 BMDB20160068573 es          -       Villalón de Campos
1968-12-09 BMDB20160068580 exp_ovni/es 2521886 Almería|Almería
1968-12-11 BMDB20160068672 exp_ovni/en 2518456 El Garrobo|Sevilla
1968-12-11 BMDB20160068696 es          3117735 Madrid|Madrid
1969-01-24 BMDB20160068764 es          3117735 Madrid|Madrid
1969-02-08 BMDB20160068788 es          3111164 Sacedón|Guadalajara
1969-04-02 BMDB20160068801 es          -       Becerreá to Lugo|Lugo
1969-05-13 BMDB20160068825 en          3111933 Reus (air base)|Tarragona
1969-06-26 BMDB20160068832 es          3121424 Gijón|Asturias
1969-09-26 BMDB20160068856 es          3121456 Girona|Girona
1970-06-16 BMDB20160068870 es          3127461 Burgos|Burgos
1971-03-14 BMDB20160068900 es          3117667 Majadahonda (El Plantío)|Madrid
1973-09-26 BMDB20160068924 es          2509954 Valencia|Valencia
1974-03-20 BMDB20160068931 es          2521439 Aznalcóllar|Sevilla
1974-11-24 BMDB20160068955 exp_ovni/en -       Canary Islands
1975-01-01 BMDB20160068986 es          3127461 Burgos|Burgos
1975-01-02 BMDB20160069006 es          -       Bardenas Reales|Navarra
1975-03-25 BMDB20160069037 es          3117735 Madrid|Madrid
1976-11-19 BMDB20160070323 en          -       Canary Islands
1977-02-13 BMDB20160070354 es          -       Gallarta|Bizkaia
1978-03-19 BMDB20160070378 exp_ovni/en 3130564 Alcorcón|Madrid
1978-07-04 BMDB20160070385 es          -       Barcelona, L’Hospitalet and Sabadell|Barcelona
1978-07-14 BMDB20160070408 es          2513983 Mazarrón|Murcia
1978-07-20 BMDB20160071108 es          3130916 Agoncillo|La Rioja
1978-10-24 BMDB20160070460 es          -       Menorca|Balearic Islands
1979-02-14 38282           exp_ovni/es -       Mallorca|Balearic Islands
1979-12-16 BMDB20160070583 es          -       Barcelona to Zaragoza (in flight)
1980-05-22 BMDB20160070620 exp_ovni/en -       Canary Islands
1980-12-25 BMDB20160070682 en          -       Bardenas Reales|Navarra
1982-08-19 BMDB20160070712 exp_ovni/es 3127978 Blanes|Girona
1983-07-12 38305           en          -       Vinaròs (LED 104)|Castellón
1984-01-11 BMDB20160070743 es          3105310 Villanubla|Valladolid
1985-02-12 BMDB20160070767 es          -       Lanzarote|Canary Islands
1985-12-23 BMDB20160070774 en          -       Canary Islands (at sea)
1988-05-01 38315           es          -       Navarra
1989-12-05 BMDB20160070859 es          3115331 Noia (EVA-10)|A Coruña
1991-09-13 BMDB20160070873 es          3111348 Roses (EVA-4)|Girona
1992-03-20 38323           es          -       Canary Islands (EVA-21)
1992-07-31 BMDB20160070934 es          2510821 Sóller (EVA-7)|Balearic Islands
1993-03-31 BMDB20160070958 es          3117735 Madrid|Madrid
1993-10-11 BMDB20160070972 es          2510079 Usagre|Badajoz
1993-11-23 BMDB20160070989 exp_ovni/en 3115331 Noia (EVA-10)|A Coruña
1995-02-23 BMDB20160071009 exp_ovni/es 2513509 Morón de la Frontera|Sevilla
"""


def places(refresh, cached):
    # Share the exact gazetteer used by archive.py in the standard refresh.
    if not CITIES.is_file() or refresh:
        if cached:
            raise FileNotFoundError(f"Missing {CITIES}. Run npm run refresh first.")
        CITIES.parent.mkdir(parents=True, exist_ok=True)
        tmp = CITIES.with_suffix(".spain.part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180",
                        "--proto", "=https", GEO, "-o", str(tmp)], check=True)
        with ZipFile(tmp) as data:
            data.getinfo("cities500.txt")
        tmp.replace(CITIES)

    with ZipFile(CITIES) as data, data.open("cities500.txt") as lines:
        return {fields[0]: fields for fields in
                (line.decode("utf8").rstrip("\n").split("\t") for line in lines)
                if fields[8] == "ES" and fields[6] == "P"}


def build(cities):
    rows = []
    for line in RECORDS.splitlines():
        when, key, section, town, label = line.split(maxsplit=4)
        place, _, region = label.partition("|")
        param = "control" if key.startswith("BMDB") else "id"
        row = dict(id="es-" + key, source=SOURCE, place=place, region=region, country="Spain",
                   lat=None, lon=None, date=when, time=None, shape="Unknown",
                   url=f"{LIBRARY}{section}/consulta/registro.do?{param}={key}")
        if town != "-":
            point = cities.get(town)
            if not point or point[1] != place.split(" (")[0] or point[17] != "Europe/Madrid":
                raise ValueError(f"Review GeoNames {town} for {key}")
            row.update(lat=round(float(point[4]), 4), lon=round(float(point[5]), 4), zone=point[17])
        rows.append(row)
    return rows


def check(rows):
    if not __debug__:
        raise RuntimeError("Run without Python's -O flag to keep checks active")
    reference = {line.split()[1]: line.split()[0] for line in RECORDS.splitlines()}
    assert len({r["url"] for r in rows}) == len(rows) == len(reference) == 53
    assert len({r["id"] for r in rows}) == len({(r["place"], r["date"]) for r in rows}) == len(rows)
    for row in rows:
        key = row["id"].removeprefix("es-")
        assert row["id"] == "es-" + key and row["url"].startswith(LIBRARY)
        assert row["url"].endswith("=" + key) and date.fromisoformat(row["date"]).isoformat() == reference[key]
        assert row["source"] == SOURCE and row["place"] and row["country"] == "Spain"
        assert row["time"] is None and row["shape"] == "Unknown" and "assessment" not in row
        if row["lat"] is None:
            assert row["lon"] is None and "zone" not in row
        else:
            assert 36 <= row["lat"] <= 44 and -10 <= row["lon"] <= 4 and row["zone"] == "Europe/Madrid"
    assert sum(r["lat"] is not None for r in rows) == 32
    by_date = {r["date"]: r for r in rows}
    assert by_date["1970-06-16"]["place"] == "Burgos" and 42 < by_date["1970-06-16"]["lat"] < 43
    assert by_date["1971-03-14"]["place"].startswith("Majadahonda") and -4 < by_date["1971-03-14"]["lon"] < -3
    assert by_date["1976-11-19"]["lat"] is None


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--refresh", action="store_true", help="download fresh GeoNames data")
    group.add_argument("--cached", action="store_true", help="reuse the archive gazetteer offline")
    group.add_argument("--check", action="store_true", help="validate the generated file offline")
    args = parser.parse_args()
    records = json.loads(OUT.read_text(encoding="utf8")) if args.check else build(places(args.refresh, args.cached))
    check(records)
    if not args.check:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
    print(SOURCE, len(records), "mapped", sum(r["lat"] is not None for r in records), "timed", 0)
