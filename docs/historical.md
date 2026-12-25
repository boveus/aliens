# Australian and British historical sightings

This selection contains 241 observations from 1973, 1974 and selected years between 1989 and 1996. The Australian Air Force published annual summaries. The UK National Archives selected highlights from a larger collection. Neither the volume of reports nor years without entries establish how often unusual events occurred.

| Source | Reports | Mapped | Single clock time | Date, time and map pin |
| --- | ---: | ---: | ---: | ---: |
| Royal Australian Air Force | 229 | 188 | 199 | 162 |
| UK National Archives | 12 | 3 | 0 | 0 |

## Shapes and phenomena

We reviewed the description of each observation separately from the suggested cause. A shape records the reported outline of an object. An arrangement of points, a path across the sky or an outline around a glow alone leaves the object’s shape unknown.

- In [Queanbeyan](https://documents.theblackvault.com/documents/ufos/australia/E1327_5-4-AIR_part%206-7_7061048.pdf#page=41), the observer described an object like a saucer with colored lights. The record pairs **Disc** with **Light**.
- In [Toukley](https://documents.theblackvault.com/documents/ufos/australia/E1327_5-4-AIR_part%206-7_7061048.pdf#page=61), lights hovered in a V. The record has **Unknown** geometry and three phenomena, **Light**, **Formation** and **Hovering**.

Phenomena can occur together. Flash includes blinking and pulsing. A trail needs a reported tail or material left behind. Sound requires a positive report of noise. A mention of silence contributes no sound tag. The historical index omits the field when the account gives no clear match. These editorial tags leave the identification of the object open.

## Australian tables

The Department of Defence’s *Unusual Aerial Sightings* tables include reports for which investigators suggested an ordinary explanation. A place and time describe a report. Several people might have seen the same object from different towns.

| National Archives of Australia reference | Source pages in the digitized government file | Selected reports |
| --- | --- | ---: |
| [E1327, 5/4/AIR part 6-7, 7061048](https://recordsearch.naa.gov.au/SearchNRetrieve/Interface/DetailsReports/ItemDetail.aspx?Barcode=7061048) | [Summary 5, 1973, PDF pages 41–61](https://documents.theblackvault.com/documents/ufos/australia/E1327_5-4-AIR_part%206-7_7061048.pdf#page=41) | 178 |
| [A703, 554/1/30 part 3, 12055850](https://recordsearch.naa.gov.au/SearchNRetrieve/Interface/DetailsReports/ItemDetail.aspx?Barcode=12055850) | [Summary 6, 1974, PDF pages 55–59](https://documents.theblackvault.com/documents/ufos/australia/A703_554-1-30_Part%203_12055850.pdf#page=55) | 51 |

The Black Vault hosts the PDF copies linked by the site. The index uses factual observations extracted from the two government tables and our own shape tags. It publishes no scans, witness statements, addresses, names or investigation narratives. The [National Archives of Australia’s copyright guide](https://www.naa.gov.au/help-your-research/using-collection/copyright) lists the Crown term as the year of creation plus 50 years. Other materials in these files include later documents and private correspondence. No blanket reuse licence is asserted for the PDFs.

The importer uses a reviewed transcription because OCR frequently swaps digits or shifts columns. The ID encodes the summary year, PDF page and position in the table, counting separately timed locations within a group. The first Chadstone row lists three dates with three clocks, distinguished by suffixes a, b and c. The 1974 scan puts printed page 5 before page 2.

- We retained reports tied to a single Australian locality or named area. We omitted ambiguous date ranges, rows with a conflicting year, sound-only and ground-only reports and some uncertain locations. Three records retain month precision.
- The table headers specify GMT. We interpret the printed date and time together in GMT and convert to the observation site’s historical civil time. For example, 13:35 GMT on January 2, 1973 at Chadstone becomes 00:35 on January 3 in Victoria. For an unclear clock, time range or missing time, the printed date remains as given and the clock stays empty.
- Town spelling and common abbreviations are normalized. A unique [GeoNames cities500](https://download.geonames.org/export/dump/readme.txt) match within the Australian state supplies a representative town center. Coordinates and zones are adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unmatched places keep a state time zone. The clock alone cannot enable a sky replay without coordinates.

## British reports

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The National Archives’ [March 2009 guide](https://cdn.nationalarchives.gov.uk/documents/mar-2009-highlights-guide.pdf#page=3) and [August 2009 guide](https://cdn.nationalarchives.gov.uk/documents/aug-2009-highlights-guide.pdf#page=4) identify the DEFE files. We used the observation dates or incident months supplied in the guides and wrote twelve original descriptions. Publication dates and dates of later correspondence are excluded. Existing featured cases such as Cosford are omitted. Only three unambiguous towns have pins. A reference such as `tna-31-181-281` means DEFE 31/181, starting on page 281.

## Other collections reviewed

- [Library and Archives Canada](https://www.canada.ca/en/library-archives/collection/research-help/science-technology/ufos.html) identifies roughly 9,500 historical records. The [original collection description](https://epe.lac-bac.gc.ca/100/201/301/new_books/2011/08/databases/ufo/index-e.html?nodisclaimer=1) explains that dates can refer to file creation. The advanced search returned HTTP 403 during review and we found no reusable bulk export separating these dates.
- [Transport Canada’s open CADORS data](https://open.canada.ca/data/en/dataset/a348c1d1-2392-4595-b5e2-c6a244a7e87f) contained 692 distinct occurrences in its combined weather balloon, meteor, rocket and CIRVIS/UFO category, all from 2000 onward in the reviewed export. The occurrence and event CSVs provided no narrative to isolate unidentified objects.
- [New Zealand’s released files](https://natlib.govt.nz/records/22979464) did not yield a verified open bulk observation table in this review. The [Spanish collection](spain.md) has its own index of individually reviewed catalogue entries.

## Manual refresh

Run `python3 scripts/historical.py --check` to validate the snapshots without downloading. Use `--refresh` to verify the four published PDFs or `--cached` to rebuild offline using `.cache/historical` and `.cache/archive/cities500.zip`. The importer shares the main archive’s town data. It requires Python 3.9 or later with IANA time zone data. Set `ALIENS_DATA_DIR` to stage the two JSON outputs separately.

When a PDF changes, inspect the new edition and its terms, then verify the relevant dates, clocks and page references before updating the expected digest. New records require explicit review of the source table and a check for existing entries. Run both the rebuild and the offline checks before publishing.
