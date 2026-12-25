"""Publish a reviewed index of dated Argentine Air Force observations. See docs/modern.md."""
import argparse
from collections import defaultdict
from datetime import date
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import unicodedata
from urllib.parse import urljoin
from zipfile import ZipFile

from appearance import GEOMETRY, PHENOMENA

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache/modern"
OUTPUT = Path(os.getenv("ALIENS_DATA_DIR", ROOT / "public/data"))
GAZETTEER = ROOT / ".cache/archive/cities500.zip"
GEO = "https://download.geonames.org/export/dump/cities500.zip"
INDEX = "https://www.argentina.gob.ar/fuerzaaerea/centro-de-identificacion-aeroespacial"
SOURCE = "Argentine Air Force"

# A replaced PDF can move an observation to a different page. Require review
# before pairing newly downloaded headings with the localities and notes below.
REPORTS = {
    2015: "e36aa08624676a8039feeb1d058a13fcebd8d9d7cb1cd8771a92f1f7f91e203a",
    2016: "12603c1268ca010019c6b988f76344a83dc23e8e5353f207a6be0e3128dd7121",
    2017: "c931ff0daca9e34957a5b7e90bc28ef482e0a49ada0d2003ef97b07683419ed9",
    2018: "904d7f723e724469bb89339d3852a600ce955eb86cc2dcc99c7e09cf9717cc30",
    2019: "caf3fb25233ed8d17a176e89c37fe4957799d608bea16c00eb0ccdfe70fa3747",
    2020: "3b7b60d118efea6326c5484955b804c1279652b75f1d038c47305173ff9f5fb1",
    2021: "f8e406cb97a13952373c589a38261929b59bf7986d4d099ab0f6a06e4f3a198d",
    2022: "96a8f71d684565b762eb76a303cd2f0e2890ccd234c5c4e8151c6c715adfbc28",
    2023: "a9ff83350884dfe5efbb73a2c38df84e900c056b0896048a3f07ea0d2d203538",
    2024: "23170b26791e41bcfacdc91b99a1a299526b6378e151b540a2ff810e19fbac05",
    2025: "e8f379dcc57bcf92db793dd4a462febc7945cda8803d78ce85c8c8cf669e1b1a",
}

# The headings mix witnesses' names, place names, and other identifiers in
# different orders. Only these reviewed localities may enter the public index.
# Report year, then PDF page / GeoNames province number / normalized locality.
PLACES = """
2015
3 14 Parque Nacional Iguazú
6 6 Ituzaingó
7 1 Santa Clara del Mar
8 5 Capilla del Monte
9 21 Ruta 8 near Venado Tuerto
11 1 Quilmes
12 1 Acceso Oeste

2016
5 1 Mar del Plata
6 7 Buenos Aires
7 5 Capilla del Monte
10 5 Mina Clavero
11 1 Tandil
12 1 Ensenada
16 7 Buenos Aires
17 15 San Martín de los Andes
22 8 Colón
24 5 Sierras de Córdoba
25 1 Olavarría
28 5 La Estancita
33 4 Río Pico
36 1 Mar del Tuyú
37 21 Rosario
39 4 Rada Tilly
41 7 Buenos Aires
42 1 Ruta 4
44 1 Ramos Mejía
53 7 Buenos Aires
54 5 Villa del Dique
56 5 Capilla del Monte
57 4 Sarmiento
58 5 Cerro Uritorco
60 5 Embalse Río Tercero
61 17 La Poma
62 7 Buenos Aires
64 1 Burzaco
65 1 Monte Grande
66 1 San Pedro
67 1 General Rodríguez

2017
4 19 Villa Mercedes
8 15 Villa El Chocón
10 15 Villa El Chocón
12 2 Santa María
13 5 San Esteban
15 5 Argüello
17 8 Villa Urquiza
18 5 Córdoba
26 5 Mina Clavero
27 21 Roldán
36 20 Las Heras
39 8 Coast opposite Salto

2018
4 1 Banfield
6 18 San José de Jáchal
8 19 Santa Rosa del Conlara
10 1 Chivilcoy
11 18 Valle de la Luna
14 18 Santa Lucía
17 16 Ruta 23 near Los Menucos
19 7 Villa Pueyrredón
21 5 Capilla del Monte
23 1 Campana
26 5 Capilla del Monte
29 14 Over Puerto Iguazú
32 15 Villa La Angostura
34 1 Campana
37 1 Pilar
39 15 Neuquén
40 1 Banfield
41 18 Media Agua
42 16 General Roca

2019
4 7 Buenos Aires
7 20 Las Heras
9 1 José C. Paz
13 16 San Carlos de Bariloche
16 1 Saladillo
17 16 Las Grutas
18 20 El Calafate
20 1 Miramar
23 5 La Falda
25 1 Temperley
27 12 Ruta Nacional 40
29 1 Mar de Ajó
35 1 Tandil
38 7 Buenos Aires
39 1 Ministro Rivadavia
40 24 Juan Bautista Alberdi
43 5 Córdoba
46 7 Buenos Aires
50 5 Capilla del Monte

2020
5 1 Punta Alta
6 1 Hurlingham
16 8 Concordia
19 5 Mendiolaza
20 5 Villa Allende
21 24 San Miguel de Tucumán
23 12 Famatina
25 1 Balcarce
26 15 Villa Traful
28 7 Buenos Aires
31 5 Villa Giardino
32 16 General Roca
34 1 Adrogué
38 1 Bahía Blanca
41 7 Buenos Aires
42 1 Cascada Cifuentes
47 7 Buenos Aires
48 17 Angastaco
49 5 Buchardo
51 21 Funes
53 1 Banfield
57 1 Berazategui
59 21 Vera
60 10 San Salvador de Jujuy
63 1 La Plata
65 21 Rosario
67 1 Castelar
69 1 Miramar
70 7 Buenos Aires
72 1 Ciudad Evita
73 7 Buenos Aires
75 5 Córdoba
78 7 Buenos Aires
81 7 Buenos Aires
83 1 Pilar
87 5 Los Cocos
88 13 Maipú
92 24 Tafí del Valle
93 18 Barreal
94 1 Banfield
95 19 Merlo
97 21 Armstrong
98 7 Buenos Aires
100 8 Paraná
101 21 Rosario
102 1 Mar del Plata
104 5 Cruz del Eje
108 21 Funes
109 3 Barranqueras
111 24 Los Nogales
114 1 Carmen de Patagones
116 1 La Matanza
117 5 Río Cuarto
118 21 Rosario
121 6 Curuzú Cuatiá
124 20 Caleta Olivia
126 1 La Plata
132 7 Buenos Aires
136 8 La Picada
137 1 Berazategui
139 15 San Martín de los Andes
141 1 El Palomar
146 1 Avellaneda
149 15 Zapala
150 5 Capilla del Monte
152 1 Trenque Lauquen
154 10 Purmamarca
157 1 Pablo Nogués
160 1 Ranchos
162 15 Villa La Angostura
165 16 Sierra Colorada
169 16 Catriel
173 1 San Bernardo

2021
5 1 Pilar
6 8 Tabossi
9 16 Lago Mascardi
13 7 Buenos Aires
15 1 La Plata
16 8 San Gustavo
19 7 Buenos Aires
23 1 Lobos
26 1 Bartolomé Bavio
30 1 Del Viso
32 1 San Nicolás de los Arroyos
34 1 Rafael Castillo
36 5 Villa Carlos Paz
38 2 San Fernando del Valle de Catamarca
39 15 Villa Pehuenia
41 1 Florencio Varela
44 13 Manzano Histórico
45 20 Río Gallegos
47 1 Villa Celina
50 1 Villa Bosch
51 21 Rosario
53 1 Avellaneda
56 5 Intiyaco
58 14 Puerto Iguazú
59 5 Bell Ville
61 18 Departamento Pocito
62 1 Olivos
64 1 Bahía Blanca
66 6 Pueblo Libertador
68 7 Buenos Aires
70 19 Buena Esperanza
71 5 Mina Clavero
72 5 Bell Ville
74 21 Rosario
78 5 Cerro Champaquí
79 21 Acebal
80 1 Chascomús
81 15 Las Ovejas
82 5 Capilla del Monte
83 18 Villa Tacú

2022
5 1 Punta Alta
7 20 El Calafate
9 1 Villa Ballester
12 1 Campana
13 1 Villa Luzuriaga
14 1 Mercedes
20 8 Paraná
22 1 La Tablada
24 19 Merlo
26 1 Vicente López
28 17 San Antonio de los Cobres
30 5 Jesús María
31 13 Godoy Cruz
33 1 Valeria del Mar
35 8 Paraná
36 14 Posadas
38 1 Caseros
40 1 Mar de las Pampas
42 8 Villa Urquiza
43 2 Londres
44 1 Bahía Blanca
46 7 Buenos Aires
48 1 Punta Alta
50 7 Buenos Aires
52 5 Oncativo
54 1 San Andrés de Giles
56 11 Macachín
58 8 Gualeguay
60 21 La Guardia
62 21 Roldán
64 1 Mar del Plata
66 5 Capilla del Monte
67 7 Buenos Aires
69 7 Buenos Aires
71 14 Santa Ana
73 1 Mar del Plata
75 16 Río Colorado
77 16 San Carlos de Bariloche
79 1 Quilmes Oeste
80 13 Mendoza
82 5 Ruta Provincial 34
83 5 Ruta Provincial 1
85 5 Villa Parque Síquiman
87 8 Hasenkamp
92 3 Resistencia
94 1 Ruta Provincial 40
95 16 San Carlos de Bariloche
96 5 La Falda
98 7 Buenos Aires
100 16 General Roca
101 1 Rauch
103 1 San Martín
105 13 Guaymallén
107 24 San Miguel de Tucumán
109 1 Moreno
112 1 Berisso
114 8 Aldea Asunción
119 1 Agustín Ferrari
124 1 La Plata
126 8 Diamante
132 21 Progreso
134 1 Azul
135 21 Santo Tomé
137 15 San Martín de los Andes
138 1 Ingeniero Maschwitz

2023
6 1 La Plata
8 5 Los Reartes
10 8 Paraná
12 24 Concepción
15 1 Mar del Plata
16 1 Ituzaingó
18 1 Mar del Plata
20 24 Simoca
25 5 Capilla del Monte
26 14 Posadas
28 24 El Cadillal
30 15 San Martín de los Andes
32 5 Los Gigantes
34 5 Villa Carlos Paz
35 5 Villa Yacanto
39 20 El Chaltén
41 13 San Martín
43 13 Luján de Cuyo
44 1 Lomas de Zamora
46 8 Chañar
47 5 Villa General Belgrano
49 5 Alpa Corral
51 5 Dique Los Molinos
53 1 San Miguel
54 16 La Lobería
60 5 San Marcos Sierras
64 7 Buenos Aires
67 21 Rosario
69 1 City Bell
71 1 Mar del Plata
75 13 Cacheuta
76 1 Monte Hermoso
80 13 Guaymallén
82 1 Over Darregueira
86 22 Sol de Julio
88 5 Capilla del Monte
92 13 Mendoza
94 5 Embalse Los Molinos
96 4 Puerto Pirámides
98 6 Corrientes
100 23 Río Grande
102 17 Molinos
104 7 Puerto Madero
105 1 San Nicolás de los Arroyos
106 7 Buenos Aires
108 7 Buenos Aires
110 13 Potrerillos
112 1 Mar del Plata
114 1 Merlo
116 7 Buenos Aires
118 1 Olivos
120 1 Monte Grande
122 5 Cuesta Colorada
125 1 Necochea
128 11 Santa Rosa
130 1 Laguna La Salada
132 4 Puerto Pirámides
137 1 Martín Coronado
140 17 Cachi
142 1 Lanús
144 8 Villa Elisa
148 5 Cerro Champaquí
149 1 San Justo
151 5 Capilla del Monte
152 7 Buenos Aires
155 1 Villa Gesell
159 7 Buenos Aires
163 1 Juan Bautista Alberdi
165 14 San Ignacio
167 13 Chacras de Coria
169 7 Puerto de Buenos Aires
172 1 Tandil
174 17 Seclantás
176 14 Posadas
178 7 Buenos Aires
180 1 City Bell
182 7 Buenos Aires

2024
5 1 Morón
7 20 Ruta Nacional 40
11 1 Tres de Febrero
13 14 San Pedro
17 1 Miramar
20 13 Ruta Nacional 7
21 8 Villa del Rosario
23 3 Charata
25 1 Bernal
29 1 Mar del Tuyú
30 12 Talampaya
32 1 San Martín
34 16 El Bolsón
36 1 Castelar
40 8 Paraná
43 5 Villa Carlos Paz
45 1 Moreno
47 10 Ruta Nacional 9
49 14 El Soberbio
51 7 Buenos Aires
53 5 Villa Parque Síquiman
56 19 Villa Mercedes
58 17 Chicoana
60 7 Buenos Aires
62 1 Tigre
65 1 Bahía Blanca
67 21 Funes
70 8 Villa Paranacito
73 8 Nogoyá
75 1 Ituzaingó
79 6 Corrientes
81 1 San Isidro
83 1 González Catán
87 1 La Matanza
89 1 Bella Vista
91 1 Lomas de Zamora

2025
4 1 Pilar
6 10 Cusi Cusi
10 1 Villa Gesell
12 5 Capilla del Monte
17 4 Gobernador Costa
19 1 La Plata
21 1 José C. Paz
27 8 Nogoyá
28 1 Baradero
30 24 Tafí del Valle
32 21 Correa
34 1 Villa Gesell
36 5 Córdoba
38 7 Buenos Aires
39 15 San Martín de los Andes
43 17 Salta
46 23 Tolhuin
50 8 Puiggari
51 5 La Paquita
55 17 Los Baños
59 1 La Plata
61 9 Formosa
64 16 San Carlos de Bariloche
"""

PROVINCES = [
    "", "Buenos Aires", "Catamarca", "Chaco", "Chubut", "Córdoba", "Corrientes",
    "Autonomous City of Buenos Aires", "Entre Ríos", "Formosa", "Jujuy", "La Pampa",
    "La Rioja", "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan",
    "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero", "Tierra del Fuego", "Tucumán",
]


def fetch(path, url, args):
    if path.is_file() and not args.refresh:
        return
    if args.cached:
        raise FileNotFoundError(f"Missing {path}. Run npm run refresh first.")
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(".part")
    print("Downloading", url, flush=True)
    subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180", "--proto", "=https",
                    url, "-o", str(part)], check=True)
    part.replace(path)


def sources(args):
    fetch(CACHE / "ciae.html", INDEX, args)
    # The main archive importer refreshes this shared gazetteer first.
    if not GAZETTEER.exists():
        fetch(GAZETTEER, GEO, args)
    links = re.findall(r'href="([^"]+\.pdf)">Informe resolución de casos (\d{4})',
                       (CACHE / "ciae.html").read_text(encoding="utf8"))
    urls = {int(year): urljoin(INDEX, url) for url, year in links}
    if set(urls) != set(REPORTS) or len(links) != len(urls):
        raise ValueError("Review the CIAE report index and add newly checked pages to PLACES")
    for year, url in urls.items():
        if not url.startswith("https://www.argentina.gob.ar/sites/default/files/"):
            raise ValueError(f"Unexpected CIAE source: {url}")
        path = CACHE / f"{year}.pdf"
        fetch(path, url, args)
        if sha256(path.read_bytes()).hexdigest() != REPORTS[year]:
            raise ValueError(f"Review changed case headings and notes in {url}")
    return urls


def key(value):
    return re.sub("[^a-z0-9]", "", unicodedata.normalize("NFKD", value.casefold()))


def locations():
    cities = defaultdict(set)
    with ZipFile(GAZETTEER) as data:
        for line in data.open("cities500.txt"):
            cols = line.decode("utf8").split("\t")
            if cols[8] == "AR" and cols[10].isdigit() and cols[17]:
                point = (round(float(cols[4]), 4), round(float(cols[5]), 4), cols[17])
                cities[int(cols[10]), key(cols[2])].add(point)
    return {k: next(iter(v)) for k, v in cities.items() if len(v) == 1}


MONTHS = {"ene": 1, "mar": 3, "jul": 7, "ago": 8, "nov": 11, "dic": 12}


def incident(heading):
    # Do not use the year on the cover or any dates in the analysis.
    heading = heading[:115].lower()
    # Two reports span more than one day. Preserve only their common month.
    if "(20/4 y 29/4/2020)" in heading:
        return "2020-04"
    if "(12 al 19/1/2025)" in heading:
        return "2025-01"
    match = re.search(r"(\d{1,2})[ /]+(\d{1,2}|ene|mar|jul|nov)\.?[ /]+(\d{2,4})(?:\)|,)", heading)
    if match:
        day, month, year = match.groups()
        year = int(year) + (2000 if len(year) == 2 else 0)
        month = int(month) if month.isnumeric() else MONTHS[month]
        return date(year, month, int(day)).isoformat()
    match = re.search(r"\((6|agosto|dic\.|enero)(?:/| de )(20\d\d)\)", heading)
    if match:
        month = 6 if match[1] == "6" else MONTHS[match[1][:3]]
        return f"{match[2]}-{month:02}"
    raise ValueError("No incident date found")


# Short editorial notes for selected cases, including two distinct submissions
# with identical dates and localities. No narrative or witness text is copied.
NOTES = {
    (2015, 8): "A speck in a photograph of Cerro Uritorco was only noticed later. Investigators considered a bird crossing the frame a likely explanation.",
    (2020, 73): "A white and red light was reported on April 20 and 29. Investigators predicted the position of Antares and the observer confirmed the match on another night.",
    (2023, 88): "The camera recorded flashes above Cerro Uritorco during a storm. Investigators traced the additional light to a streetlamp near a shelter.",
    (2024, 91): "A resident reported a red-hot object striking a roof at about 12:26. The case file follows the field investigation of the recovered metal.",
    (2025, 4): "The light moved and flashed in a pattern consistent with a drone. The camera captured too little of its body for a firm identification.",
    (2025, 6): "Long exposures captured moving lights between January 12 and 19. Investigators linked the trails to sunlight reflecting off Starlink satellites.",
    (2025, 10): "The analysis compares the outlines in a photograph with overlapping gulls at different stages of a wingbeat.",
    (2025, 12): "A shape only became apparent during video playback. Its outline suggested an insect flying close to the camera.",
    (2025, 17): "A group of lights in a video matched the atmospheric reentry of Starlink 2008, catalog number 47603.",
    (2025, 19): "The straight streak in the video followed the path of flight SKU 645 from Montevideo to Santiago. The report points to a contrail.",
    (2025, 21): "Investigators compared several video frames and traced the apparent object to a reflection inside the camera lens.",
    (2025, 30): "Four apparent objects lined up with a light source across the center of the frame, a clue that the camera lens produced the reflections.",
    (2025, 36): "A moving point of light crossed Canis Major. Investigators matched the track to the passage of the satellite Cosmos 2304.",
    (2025, 38): "Photographs taken through a window showed what investigators suspected were reflections of LED lights behind the camera.",
    (2025, 50): "A light appeared in only one photograph. Its double outline suggested a reflection between the layers of a windshield.",
    (2025, 59): "Investigators used the geometry of the photograph to trace the apparent light to a reflection inside the lens.",
    (2025, 64): "Investigators compared a white light in a photograph with the landing lights of flight FO5440 as it approached Bariloche from Córdoba.",
}


# Reviewed PDF pages in each volume. These refer to the observation or image
# description on that page, never an object suggested as a later explanation.
# In particular, the triangle on 2022 p.126 is an arrangement of three lights.
SHAPE_PAGES = {
    "Circle": {2015: {11}, 2016: {22}, 2021: {41, 53, 56}, 2022: {40, 109, 112},
               2023: {120}, 2024: {58}, 2025: {50}},
    "Sphere": {2015: {6}, 2018: {4}, 2020: {34, 60}, 2023: {69, 125, 149}, 2024: {45, 81, 83}},
    "Oval": {2016: {7}, 2020: {19, 25, 81, 94, 126}, 2021: {71, 80}, 2023: {53, 64, 169}},
    "Triangle": {2020: {57, 132}, 2024: {53}},
    "Cone": {2024: {21, 67}},
    "Cigar": {2020: {141}, 2021: {39}, 2022: {38}},
    "Rectangle": {2023: {152}},
    "Diamond": {2021: {50}},
    "Irregular": {2020: {157}},
}

PHENOMENON_PAGES = {
    "Light": {
        2015: {9, 11, 12},
        2016: {6, 33, 66},
        2017: {10},
        2018: {17, 42},
        2019: {9, 35, 40, 46},
        2020: {6, 23, 28, 32, 41, 42, 49, 51, 53, 57, 59, 63, 67, 70, 73, 78, 88,
               93, 97, 100, 101, 102, 109, 111, 114, 117, 118, 126, 137, 139, 152, 160,
               162, 165, 169, 173},
        2021: {5, 9, 13, 16, 19, 26, 32, 36, 38, 41, 45, 47, 56, 59, 62, 64, 72, 74},
        2022: {5, 20, 22, 24, 26, 31, 33, 40, 48, 50, 52, 54, 56, 58, 60, 64, 67, 73,
               77, 79, 80, 83, 87, 101, 103, 105, 109, 112, 114, 119, 124, 126, 135, 138},
        2023: {6, 10, 15, 16, 18, 20, 26, 35, 39, 41, 43, 44, 47, 49, 54, 60, 64, 67, 71,
               75, 76, 80, 82, 88, 92, 96, 98, 100, 102, 105, 106, 110, 112, 116, 118,
               122, 130, 137, 142, 144, 152, 155, 167, 169, 172, 176, 178, 182},
        2024: {5, 11, 13, 17, 21, 23, 25, 34, 43, 47, 49, 56, 60, 62, 65, 67, 70, 75, 79,
               81, 87, 89},
        2025: {4, 6, 17, 21, 30, 36, 38, 39, 43, 46, 50, 51, 55, 59, 61, 64},
    },
    "Formation": {
        2018: {42}, 2020: {38, 41, 59, 69, 93, 101}, 2021: {19, 74},
        2022: {9, 48, 50, 54, 56, 58, 126}, 2023: {26, 39},
    },
    "Flash": {
        2016: {33}, 2017: {10}, 2018: {17},
        2020: {42, 53, 57, 67, 73, 117, 126},
        2021: {32, 45, 47, 56, 59, 72},
        2022: {5, 22, 31, 33, 40, 64, 67, 83, 119, 124, 126},
        2023: {6, 35, 60, 71, 76, 82, 92, 98, 155, 178},
        2024: {70, 79}, 2025: {4, 43},
    },
    "Trail": {
        2017: {4}, 2020: {21}, 2021: {9, 26, 68}, 2022: {103, 107, 135},
        2024: {70}, 2025: {6, 19},
    },
    "Hovering": {
        2020: {60, 63, 111, 118, 124, 132}, 2021: {56},
        2022: {38, 52, 64, 107},
        2023: {6, 8, 16, 53, 67, 80, 98, 100, 102, 116, 118, 125, 130, 167, 178},
        2024: {11, 43, 51, 60, 65, 79, 87},
    },
    "Sound": {2024: {91}},
}


def appearance(year, page):
    shapes = [name for name, pages in SHAPE_PAGES.items() if page in pages.get(year, ())]
    if len(shapes) > 1:
        raise ValueError(f"Conflicting shapes on {year} page {page}")
    tags = [name for name in PHENOMENA if page in PHENOMENON_PAGES.get(name, {}).get(year, ())]
    return shapes[0] if shapes else "Unknown", tags


def describe(year, number, text):
    note = NOTES.get((year, number))
    if not note and year == 2025 and number in (39, 43, 46, 51, 55, 61):
        note = "Brief flashes in video recordings were consistent with sunlight glinting off passing Starlink satellites."
    if not note:
        # Describe what appears in the file, without inferring an identification.
        intro = text[:295]
        if "VIDEO" in intro:
            note = "The case file examines a video recording."
        elif "FOTO" in intro:
            note = "The case file examines photographic evidence."
        else:
            note = "The Argentine Air Force investigated this observation."
        for term, sentence in (
            ("starlink", "The analysis discusses Starlink satellites."),
            ("stellarium", "The file references Stellarium, a tool for reconstructing the sky."),
            ("orbitron", "The report references Orbitron satellite tracking software."),
            ("flightradar", "The report discusses flight tracking data."),
            ("lens flare", "The analysis considers reflections inside a camera lens."),
            ("detector de bordes", "The analysis examines edges in the recorded image."),
        ):
            if term in text.lower():
                note += " " + sentence
                break
    return f"{note} See the {year} report in Spanish, PDF page {number}."


def records(urls):
    import pymupdf

    cities = locations()
    rows, descriptions = [], {}
    for block in PLACES.strip().split("\n\n"):
        year, *entries = block.splitlines()
        year = int(year)
        with pymupdf.open(CACHE / f"{year}.pdf") as report:
            for entry in entries:
                page, code, town = entry.split(" ", 2)
                number, province = int(page), int(code)
                item = f"ciae-{year}-{number:03d}"
                text = " ".join(report[number-1].get_text().split())
                if "CASO" not in text[:40]:
                    raise ValueError(f"Missing case heading on {item}")
                try:
                    observed = incident(text)
                except ValueError as error:
                    raise ValueError(f"Review observation date on {item}") from error
                lat, lon, zone = cities.get((province, key(town)), (None, None, None))
                shape, phenomena = appearance(year, number)
                rows.append(dict(id=item, source=SOURCE, place=town, region=PROVINCES[province],
                                 country="Argentina", lat=lat, lon=lon, time=None, date=observed,
                                 shape=shape, **({"phenomena": phenomena} if phenomena else {}),
                                 url=f"{urls[year]}#page={number}",
                                 **({"zone": zone} if zone else {})))
                descriptions[item] = describe(year, number, text)
    rows.sort(key=lambda r: (r["date"], r["id"]))
    return rows, descriptions


def validate(rows, descriptions):
    ids = set()
    seen = set()
    for row in rows:
        item = row["id"]
        when = row["date"]
        stamp = date.fromisoformat(when + ("-01" if len(when) == 7 else ""))
        assert re.fullmatch(r"ciae-20\d{2}-\d{3}", item)
        assert 2010 <= stamp.year <= int(item.split("-")[1])
        assert item not in ids and descriptions[item]
        ids.add(item)
        where = (row["region"], row["place"], when)
        # Different submissions on the same day: a photograph (2015 p.8)
        # and video of an electrical storm (2023 p.88).
        assert where not in seen or item == "ciae-2023-088", (where, item)
        seen.add(where)
        assert row["source"] == SOURCE and row["country"] == "Argentina"
        expected, tags = appearance(int(item[5:9]), int(item[-3:]))
        assert row["shape"] == expected and row["time"] is None
        assert row.get("phenomena") == (tags or None)
        assert row["url"].startswith("https://www.argentina.gob.ar/sites/default/files/")
        assert row["url"].endswith(".pdf#page=" + str(int(item[-3:])))
        assert (row["lat"] is None) == (row["lon"] is None)
        if row["lat"] is not None:
            assert -56 < row["lat"] < -21 and -74 < row["lon"] < -53 and row["zone"]
    assert set(descriptions) == ids and len(rows) == 402
    assert "ciae-2016-015" not in ids, "Pinamar heading and account give different years"
    assert SHAPE_PAGES.keys() <= GEOMETRY.keys() and PHENOMENON_PAGES.keys() <= PHENOMENA.keys()
    for entries in (*SHAPE_PAGES.values(), *PHENOMENON_PAGES.values()):
        for year, pages in entries.items():
            assert all(f"ciae-{year}-{page:03d}" in ids for page in pages)
    assert appearance(2022, 126) == ("Unknown", ["Light", "Formation", "Flash"])
    assert appearance(2020, 126) == ("Oval", ["Light", "Flash"])
    assert appearance(2020, 101) == ("Unknown", ["Light", "Formation"])
    assert {int(r["date"][:4]) for r in rows} == set(range(2010, 2026))
    assert sum(len(r["date"]) == 7 for r in rows) == 7
    assert sum(r["lat"] is not None for r in rows) > 280
    assert rows[-1]["date"] == "2025-12-04" and rows[-1]["place"] == "San Carlos de Bariloche"
    assert any(r["id"] == "ciae-2021-006" and r["date"] == "2011-11-27" for r in rows)


def main():
    if not __debug__:
        raise RuntimeError("Use Python without -O to enable validation")
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--refresh", action="store_true")
    mode.add_argument("--cached", action="store_true")
    mode.add_argument("--check", action="store_true")
    args = parser.parse_args()
    files = (OUTPUT / "modern.json", OUTPUT / "modern-descriptions.json")
    if args.check:
        rows, descriptions = [json.loads(p.read_text(encoding="utf8")) for p in files]
    else:
        rows, descriptions = records(sources(args))
    validate(rows, descriptions)
    if not args.check:
        OUTPUT.mkdir(parents=True, exist_ok=True)
        for path, body in zip(files, [rows, descriptions]):
            path.write_text(json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "\n",
                            encoding="utf8")
    print(SOURCE, len(rows), "mapped", sum(r["lat"] is not None for r in rows),
          rows[0]["date"], "through", rows[-1]["date"])


if __name__ == "__main__":
    main()
