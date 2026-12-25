# Spanish Air Force sighting files

Fuente: Biblioteca Central del Ejército del Aire y del Espacio / Biblioteca Virtual de Defensa

The [Spanish Ministry of Defence’s digital library](https://bibliotecavirtual.defensa.gob.es/BVMDefensa/exp_ovni/es/inicio/inicio.do) publishes declassified *Expedientes OVNI*. Its rights field for each selected file permits reuse and adaptation under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with the credit above. This index adapts the catalogue dates, translates some location labels and adds present-day place coordinates. The library and the Air Force have no role in this project.

## Coverage and limits

The selection contains 53 files from 1965 to 1995 across 25 different years. It includes [Burgos on 16 June 1970](https://bibliotecavirtual.defensa.gob.es/BVMDefensa/es/consulta/registro.do?control=BMDB20160068870) and [El Plantío, Majadahonda, on 14 March 1971](https://bibliotecavirtual.defensa.gob.es/BVMDefensa/es/consulta/registro.do?control=BMDB20160068900). There is at least one file per year from 1973 through 1980. Coverage is selective. A missing year says nothing about whether people reported sightings that year.

- One row represents one catalogue title with a single clear event date. Publication periods and declassification dates can be years later. Exclusions include undated files, conflicting or corrected dates that could not be verified, files covering several dates, a radar trace with no specific locality and duplicate catalogue views. A single file may mention several towns.
- The first review used indexed copies of the library’s own catalogue entries while the site displayed a maintenance page. Every selected entry had a dated title and the CC BY 4.0 credit. Links point to the official records and can show that maintenance page during an outage. We did not inspect the underlying case reports. The titles establish no classification, shape or clock time, so the index makes no claim that the observations remained unidentified. It includes no names, witness statements or images.
- The importer uses [GeoNames cities500](https://download.geonames.org/export/dump/readme.txt) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each of 32 map pins represents a named town, including the town associated with a named airport or radar station. Pins indicate approximate modern locations. The script checks the Spanish populated-place ID, current name and time zone. Coordinates are rounded to four decimal places. Routes, regional reports, island-wide observations, multiple towns and uncertain matches stay searchable without a pin. For example, the [November 1976 report](https://bibliotecavirtual.defensa.gob.es/BVMDefensa/en/consulta/registro.do?control=BMDB20160070323) only locates the event in the Canary Islands.

## Rebuild and review

The reviewed table lives in [scripts/spain.py](../scripts/spain.py). Each row includes the library’s control number or numeric record ID, an indexed catalogue path, a reviewed GeoNames ID where available and the adapted place label. This avoids depending on live catalogue availability for repeat builds.

```sh
python3 scripts/spain.py --cached
python3 scripts/spain.py --check
```

The first command uses the same `.cache/archive/cities500.zip` as [the main archive](archive.md). Without a flag the script downloads that file if missing. Use `--refresh` to replace just the GeoNames input, or run the main archive refresh first and use `--cached`. Set `ALIENS_DATA_DIR` to stage or verify `spain.json` elsewhere. The checks cover IDs, permalinks, dates, duplicate records, expected counts, coordinates and representative pinned and unpinned records.

Additions require a manual check of the catalogue title, rights field, subject location and duplicate control numbers or IDs. Check other collections for the same place and date, review any new town match, update the count checks and review the output diff. Refreshing the gazetteer leaves the file selection unchanged.

## French collection reviewed separately

CNES–GEIPAN [offers CSV downloads](https://www.cnes-geipan.fr/en/actualites/mise-a-jour-csv). Its [site terms](https://www.cnes-geipan.fr/fr/mentions_legales) restrict extraction and derivatives to private copying or educational use. The [French open data catalogue](https://www.data.gouv.fr/api/1/datasets/?q=geipan) yielded no separately licensed release in this review. The observatory therefore includes no GEIPAN rows. A future import would need a source that permits public redistribution under the project’s open-data policy.
