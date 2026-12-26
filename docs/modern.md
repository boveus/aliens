# Argentine Air Force observations

The observatory indexes 402 observations from January 2010 through December 2025. These come from eleven annual [Argentine Air Force case reports](https://www.argentina.gob.ar/fuerzaaerea/centro-de-identificacion-aeroespacial) published by CEFAE and its successor CIAE. Reports often identify ordinary causes, including aircraft, satellites, animals and camera reflections. The selection reflects what investigators published and which entries we could date and locate. It cannot measure the frequency of unexplained events.

## Reading a record

Each source link goes to the first PDF page of the analysis. PDF viewer numbers may differ from the printed page numbers. The year in a `ciae-YYYY-PPP` identifier refers to the annual report. The date displayed in the archive comes from the observation heading. For example, the [Tabossi report](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2021.pdf#page=6) appears in the 2021 volume and describes an observation on November 27, 2011.

- Of the 402 records, 395 have a calendar day. Five headings give only a month, and two cover several nights within one month. We preserve month precision for all seven. The headings do not consistently give local times, so the raw index leaves times unspecified. The [clock review](argentina-pilot.md) adds 66 local times, including 51 that support a sky replay. We excluded the [Pinamar file](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2016.pdf#page=15) because the heading and contents page give May 18, 2016 while the opening paragraph gives 2015.
- We reviewed locations separately because many headings mix a witness name and a place. A location must match one GeoNames populated place in the reported province to appear on the map. The 293 pins refer to approximate town centers. The other 109 records remain searchable. The importer publishes no witness names, home addresses, statements or photographs. The original PDFs may include personal details.
- Reports without a usable date or location, dates earlier than 2010, debris recovery dates and retrospective case essays are excluded. The 2025 Aguadilla essay covers an existing featured investigation. Two reports from Capilla del Monte on January 10, 2015 are distinct. One concerns [a photograph of Cerro Uritorco](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2015.pdf#page=8), the other [a storm video](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2023.pdf#page=88).
- Selected records have short English summaries of the investigation. Other entries identify the medium and any relevant tools or topics named on the opening page. A reference to software or an object in the discussion alone does not establish a cause.

### Shapes and phenomena

We manually tagged observations in the original Spanish reports, including descriptions of photographs and video. Of 402 cases, 43 have a reported shape and 204 have one or more observed phenomena. Twenty have both. The remaining entries are searchable by place, date and source. Tag coverage is partial, so the counts cannot establish how often people observed a particular feature.

| Report | What the file describes | Archive tags |
| --- | --- | --- |
| [Capilla del Monte, 2016 volume, page 7](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2016.pdf#page=7) | A small oval object seen on a photograph of the hills | Oval |
| [La Plata, 2020 volume, page 126](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=126) | An oval object with several lights, some intermittent | Oval, Light, Flash |
| [Rosario, 2020 volume, page 101](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=101) | A row of lights that the observer specifically said did not blink | Light, Formation |
| [Diamante, 2022 volume, page 126](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2022.pdf#page=126) | Three flashing lights arranged in a triangle. Their individual outlines were unspecified. | Light, Formation, Flash |

The [importer](../scripts/modern.py) lists the year and opening PDF page for each reviewed tag in `SHAPE_PAGES` and `PHENOMENON_PAGES`. These are the same page numbers used by the source links. Additional evidence can follow on the next page, as in the [Pilar video](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2025.pdf#page=5) and the [Gobernador Costa video](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2025.pdf#page=18). Exclude reference objects, explanations, annotation marks, camera flash settings and sounds unrelated to the reported event. For example, a proposed meteor explanation alone cannot establish that someone reported a fireball.

## Credits and maintenance

Adapted from the Argentine Air Force's 2015–2025 reports on Argentina.gob.ar. The government's [reuse guidance](https://www.argentina.gob.ar/node/1536) permits adaptation under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected records, standardized dates and place names, omitted identifying information and wrote English descriptions. [GeoNames cities500](https://download.geonames.org/export/dump/) supplies approximate locations and time zones under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Follow the [manual refresh guide](refresh.md). The importer uses the same Python environment and cached GeoNames file as the historical archive. The source index and PDFs stay under `.cache/modern`. For an isolated offline check after downloading the sources, run the following commands in the activated environment.

```sh
ALIENS_DATA_DIR=.cache/modern/review python3 scripts/modern.py --cached
ALIENS_DATA_DIR=.cache/modern/review python3 scripts/modern.py --check
```

The importer stops if the annual list changes or a source PDF has been replaced. Review the new headings, incident dates and opening pages before updating the file digests in `REPORTS`, the approved locality list in `PLACES`, the case notes and the validation counts. Check for repeated investigations in existing reports and featured cases. The script validates both `modern.json` and `modern-descriptions.json` before writing either file.

## Other sources considered

The [FAA drone sightings reports](https://www.faa.gov/uas/resources/public_records/uas_sightings_report) cover a different reporting category. Including the full batch would count routine drone reports as unidentified events. The [US collection](faa.md) compares the workbooks with the FAA incident files and includes a [small set of individually reviewed observations](us-recent.md). The [U.S. disclosure library](https://www.war.gov/UFO/) and [AARO imagery index](https://www.aaro.mil/UAP-Cases/Official-UAP-Imagery/) returned HTTP 403 during the automated import review. Multiple documents can refer to the same event, and some files carry only release dates. The [featured investigations](cases.md) handle selected U.S. records separately. Chile’s [SEFAA case library](https://sefaa.dgac.gob.cl/category/casos-resueltos/) also merits review, but a monthly heading alone does not establish an observation date. This importer draws solely from the Argentine series.
