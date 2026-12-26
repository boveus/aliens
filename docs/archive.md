# Project Blue Book and UK Ministry of Defence

These two collections contribute **12,997 dated records**. A record is one catalog file or one row in a report table. Several records can describe the same event. The counts measure reporting and archival coverage.

The table describes the raw imports. The [UK place review](uk-pilot.md) adds 349 map pins and 323 replayable records. The [Blue Book scan pilot](bluebook-pilot.md) adds 9 replays. The site applies these in memory and keeps the raw data intact.

| Source | Years | Input records | Included | Mapped | Full date, time and map location |
| --- | --- | ---: | ---: | ---: | ---: |
| US National Archives, Project Blue Book | 1947–1969 | 10,622 | 10,275 | 5,830 | 0 |
| UK Ministry of Defence | 1997–2009 | 2,924 | 2,722 | 1,663 | 1,486 |
| **Total** | | **13,546** | **12,997** | **7,493** | **1,486** |

The [other collections](sources.md) cover the gap between these periods and extend the archive beyond November 2009. For sightings without a recorded time or day, use the available date precision for browsing only.

## Sources and interpretation

**Project Blue Book.** The [US National Archives series 597821](https://catalog.archives.gov/id/597821) provides [catalog metadata in JSON](https://catalog.archives.gov/medialz/bulk-downloads/uaps/JSON/catalog-export-597821.json). The importer uses only files marked unrestricted for access and use. Each record links to its catalog entry by National Archives identifier. The Blue Book index links to the catalog for scans.

- The source has a missing comma between two top-level entries. The importer restores this separator before parsing.
- Dates come from the supplied year and month, or from the catalog title when those fields are absent. The importer ignores placeholder days in `logicalDate`. It preserves 10,157 month dates and 118 year dates.
- The importer omits 346 entries without a usable year and one outlier dated October 1922, outside the series period. The catalog metadata supplies no reliable observation times, shapes or witness descriptions.
- [Irondequoit, New York](https://catalog.archives.gov/id/28983926) is dated July 1959. A detail page should never imply it occurred on July 1.

**UK Ministry of Defence.** Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The [13 annual reports](https://www.gov.uk/government/publications/ufo-reports-in-the-uk) span 110 pages. Each record links to its source PDF and page. Identifiers use the year, page and printed grid row, counting a header as a row where present.

- The importer extracts the date, time, town, area and short description. It omits the occupation column. It preserves source wording and spelling, including occasional abrupt endings, and normalizes spaces and line breaks.
- It omits 195 rows without a firm date and seven whose printed year conflicts with the annual report. Two ranges retain their shared precision. January 3–4 becomes January 2009 and June 29–July 2 becomes 2009.
- Of the 2,722 included rows, 2,698 have a specific day, 23 a month and one a year. There are 2,444 single clock times, including five on partial dates. Times follow the printed clock and are interpreted as local for comparison. Missing or multiple times stay null.
- The [shared classifier](../scripts/appearance.py) infers geometry and reported phenomena from the description. A formation of lights can lack a known shape. See [the tag definitions](sources.md#reading-the-tags). The Ministry did not assign these tags.
- The [first page of the 2009 report](https://assets.publishing.service.gov.uk/media/5a7582c440f0b6397f35efcb/ufo_report_2009.pdf#page=1) includes Blairgowrie, Perthshire, at 00:10 on January 1. The surrounding rows include both unknown times and month-only dates.

**Map locations.** Coordinates, place names and time zones use the [GeoNames cities500 and administrative divisions extracts](https://download.geonames.org/export/dump/readme.txt), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The importer matches normalized town names within a country and, for the US, a state. UK matches also check the supplied area against the current district or a reviewed historic equivalent. A few explicit aliases cover spelling variants and combined towns such as Blairgowrie and Rattray.

Positions represent modern town centers. Missing or conflicting matches stay in the archive without a pin. For example, a Leicestershire match cannot supply a location for Wymondham, Norfolk. The source may still contain ambiguous or misspelled places. Territory names follow the gazetteer where available.

## Manual refresh

The website reads the checked-in `public/data/archive.json` and `public/data/descriptions.json`. The latter contains only the UK summaries, keyed by record ID. No Python runtime, remote search or download is needed to serve them.

Validate both snapshots offline with Python 3.9 or later from the project root.

```sh
python3 scripts/archive.py --check
```

Use [the manual refresh workflow](refresh.md) to download fresh inputs, test the complete site data and update the published counts. To inspect just the archive from a complete cache, write to a separate directory.

```sh
ALIENS_DATA_DIR=.cache/archive/review .cache/archive/venv/bin/python scripts/archive.py --cached
```

Before publishing, review count changes, map samples, source links and representative PDF rows. Check the two examples above and verify the UK row IDs if a PDF layout changes. Update the counts in this document when accepting a new snapshot.
