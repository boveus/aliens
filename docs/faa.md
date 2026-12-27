# US sightings after 1995

Select **Filters → US sightings since 1996** or [open the filtered archive](https://brandonsstewart.com/aliens/#country=United+States&start=1996). For a narrower search, try `USA 2023 formation` or a file number such as `237UAP00148`. The archive includes US territories under the source’s US designation.

The [earlier review](review.md) included seven US records after 1995, five of them from 2010 onward. In addition to the FAA files below, the observatory now includes [early interviews, local reporting and NASA aviation records](us-early.md), [Utah field interviews and additional FAA records](us-federal.md) and [reports from 2025 and 2026](us-recent.md). See the [source table](sources.md) for totals. Every year from 1996 through 2026 has a mapped US entry. Several years have only one. A large share of the new data comes from crews flying in 2021–24. Map density and annual counts reflect changes in reporting, preservation and release.

[Explore 1996–2020 in the United States](https://brandonsstewart.com/aliens/#country=United+States&start=1996&end=2020). The latest review added [38 aviation reports](us-aviation.md), [12 investigations and recordings](us-investigations.md) and [14 witness and flight accounts](us-accounts.md). Of the 48 new pins, 46 give geographic context. We retain reports where observers considered a balloon, drone or other conventional explanation. Open a report for the circumstances and any assessment.

## FAA files held by the National Archives

The [US National Archives bulk download](https://www.archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download) for FAA series 493468575 provides a [catalog export](https://catalog.archives.gov/medialz/bulk-downloads/uaps/JSON/catalog-export-493468575.json) and a [63 MB ZIP of PDFs](https://catalog.archives.gov/medialz/bulk-downloads/uaps/zips/electronic-records/493468575.zip). The public site ships a compact [JSON catalog](../public/data/faa.json) with short original summaries and links to the PDFs. Source files may contain details omitted here. We exclude names of individual witnesses, contact details, flight numbers and aircraft registrations from the summaries.

| Review step | Count |
| --- | ---: |
| Catalog files | 575 |
| Eligible after checking both access and use status | 574 |
| Washington Operations Center files paired with a Skywatch record | 151 |
| Primary files reviewed, including 50 standalone operations records | 423 |
| Excluded during review, including duplicate accounts, routine operations and identified balloons | 81 |
| Outside the US or insufficient location evidence | 52 |
| Radar only | 2 |
| Linked to the existing Gallup investigation | 3 |
| New FAA reports from 2007–24 | **285** |
| With an approximate map position | **272** |
| With an estimated local clock for sky replay | **92** |

We skipped partly restricted file 237UAP00011 before extracting PDF text. [Skywatch reviews 1–130](../scripts/reviews/faa-001.tsv), [131–260](../scripts/reviews/faa-131.tsv), [261 onward](../scripts/reviews/faa-261.tsv) and [standalone operations files](../scripts/reviews/faa-woc.tsv) record the first review, including the shape and independent phenomenon tags. The [importer](../scripts/faa.py) applies the additional location and scope checks. A pilot can report a phenomenon that is later explained. We retain examples with the explanation where supported.

### What counts as one report

The [pair table](../scripts/reviews/faa-pairs.tsv) relates accounts by flight, timing, route and remarks. A pair contributes at most one entry. Of the 285 published records, 119 link to a second FAA PDF. Reports by separate crews can describe the same event. For example, the [two reports over Iowa City](https://brandonsstewart.com/aliens/#id=faa-237uap00212) came from different flights. They remain separate with a suggested connection. Three accounts describing lights near Leo on October 9, 2022 appear under [Gallup](https://brandonsstewart.com/aliens/#id=case-gallup), alongside the AARO analysis.

We cross-checked the [FAA quarterly UAS workbooks](https://www.faa.gov/uas/resources/public_records/uas_sightings_report). Five explicit matches from 2021 were already in the PDF series. The April–June workbook rows 197 and 404 match files 49 and 393. The July–September workbook row 547 matches file 68. October–December rows 143 and 343 match files 71 and 73. The latter three files link to the relevant workbook. The local date for files 68 and 73 falls a day before the Skywatch log date. We count the worksheet header as row 1.

### How to read the pins and times

- A pin may represent reported coordinates, an estimate along a route, an operations reference or a town center. It cannot locate the object. The [aviation references](../scripts/reviews/faa-fixes.tsv) use [OurAirports](https://ourairports.com/data/) public-domain airport and navaid coordinates. Bearing and nautical distance give a spherical approximation, subject to rounding and magnetic variation. Nearby town names and civil zones use adapted [GeoNames](https://www.geonames.org/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A nearest town can be in another jurisdiction. We checked border and remote cases separately.
- We prefer the position in the incident remarks over a generic catalog area. In [file 340](https://catalog.archives.gov/medialz/electronic-records/rg-615/493468575/237UAP00340.pdf), the written coordinates agree with [operations file 597](https://catalog.archives.gov/medialz/electronic-records/rg-615/493468575/237UAP00597.pdf) in Tennessee, despite a South Carolina reference. When two files gave conflicting route positions without enough supporting detail, we withheld the pin.
- The Skywatch footer and title must agree on the log day. A log date alone may differ from the local observation date. Where available, a dated operations entry with an explicit offset supplies the day in the viewing area. For replay, the incident minute must agree with the operations header, the offset must match a unique local minute in the time zone, and a paired Skywatch log must fall within 15 minutes when interpreted as UTC. We also suppress clocks with known conflicts.
- The **≈** marker identifies a proxy observation time. The sighting might have begun earlier. For example, [the Nashville report](https://brandonsstewart.com/aliens/#id=faa-237uap00148) opens at about 04:07 Central time on February 1, 2023. A surface sky chart cannot account for a crew’s altitude or movement.

## Updating this edition

Follow the [manual refresh guide](refresh.md). The importer checks SHA-256 digests for both source files, verifies the unrestricted inventory against the review tables, and checks document names, links and sizes. For a changed release, compare the two inventories, review new or revised reports, check for withdrawn files, update pairings and references, then pin the reviewed inputs. Keep the original PDF numbers as identifiers. Run a cached dry run after installation to check reproducibility. Normal Pages builds never download this collection.

## Larger collections

The best lead for broader civilian coverage is a licensed subset of NUFORC. [University of Utah researchers](https://csbs.utah.edu/news-main/posts/2024/february/rich-medina-ufo.php) analyzed about 98,000 reports for 2001–20. That figure describes the study sample. [NUFORC’s terms](https://nuforc.org/terms/) require signed written permission to redistribute a collection, including modified fields and third-party copies. [MUFON’s database terms](https://mufon.com/search_database-terms-and-conditions/) also require written consent for free public distribution. Neither collection is bundled. [Alien Tavern](https://alientavern.com/sightings/data) explicitly supports public reuse under CC BY 4.0 and had one report when reviewed.

A permission request for [NUFORC](mailto:support@nuforc.org) or [MUFON](mailto:media@mufon.com) could read as follows.

> I maintain a public, static observatory at https://brandonsstewart.com/aliens/. Would you authorize a US export from 1996 onward with a stable report ID, source link, observation date and time at their original precision, city or county, state, duration, shape and any resolution? I would like to publish those fields, approximate locations and normalized tags in a public GitHub repository and on GitHub Pages, with periodic manual updates and the source credit you specify. I would omit personal details, narrative text and media. Could you provide written terms covering public downloads, repository history, corrections and withdrawals?
