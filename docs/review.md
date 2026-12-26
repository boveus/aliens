# Sightings review

The baseline is [d25ac0d](https://github.com/boveus/aliens/tree/d25ac0dc29086653f23d3577cecd2a908e041894). Count one archive entry or featured case once, even when it has multiple clocks or sources. The table describes the [pilot snapshot](https://github.com/boveus/aliens/blob/49946d1/public/data/snapshot.json). The [current source table](sources.md) also includes the later [US expansion](faa.md).

| Measure | Before | Reviewed | Change |
| --- | ---: | ---: | ---: |
| All records | 15,334 | 15,340 | +6 |
| Map pins | 9,253 | 9,668 | +415 |
| Replayable reports | 2,493 | 2,923 | +430 |
| Replayable windows | 0 | 19 | +19 |
| Searchable since 2010 | 1,315 in 30 countries | 1,321 in 33 | +3 countries |
| Mapped since 2010 | 1,001 in 5 countries | 1,067 in 30 | +25 countries |
| Replayable since 2010 | 596 in 3 countries | 694 in 21 | +18 countries |

The combined archive covers 85 years. Gaps within countries can be substantial. Counts reflect how agencies collect and release material. They include investigations with ordinary explanations. They cannot tell us how often unidentified phenomena occur.

## Evidence and decisions

We compared 100 pilot entries against their original sources. The samples cover different formats and deliberately include difficult examples. The linked logs contain the selection rules, unsupported fields, errors and evidence. No second reviewer independently adjudicated every record. Only the Blue Book review has a separate approximate elapsed time. Timings for the other two checks measure the scripts, so they cannot establish the cost of manual review.

| Method | Pilot check | Expansion | New pins | New replayable reports |
| --- | --- | --- | ---: | ---: |
| [UK locality and district](uk-pilot.md) | 21 supported, 29 withheld out of 50 | Applied matching rules to remaining unplaced rows. Checked 50 more results. No evident town errors among the 71 checked matches. Leeds has two separate clocks. | 349 | 323 |
| [Argentine reports](argentina-pilot.md) | Of 30, 19 supported local times and 12 windows. The first detected clock would have produced 10 unsupported and 6 mistimed results. | Screened all 402. Read all 98 further candidates in context. Keep automatic detection, require source review for acceptance. | 0 | 51 |
| [Blue Book cards](bluebook-pilot.md) | Of 20, 18 useful files, 12 days, 9 replay clocks, 2 withheld. OCR found only 3 of 8 confirmed GMT groups. | Stopped unattended scan extraction. Recheck the reviewed files by catalog ID and page references. | 0 | 9 |
| [GEP locations](gep.md) | Reviewed 69 entries in countries lacking a recent pin and six in Italy or the US | Keep the verified place decisions against the pinned release. | 61 | 43 |
| [New international sources](new-sources.md) | Six incident summaries with original links | Hand-maintained. | 5 | 4 |

The application joins [review files](../src/reviews.json) to the raw catalogs at load time. The raw record keeps its source, place, date precision and clock. The detail view shows the basis for a change, the original month when a day was recovered, and separate links to evidence when available. GeoNames town centers estimate location. The seven UK landmark matches refer to compact named sites. A lake, background mountain or area below an aircraft only places the event in context. The [window controls](sky.md#comparing-an-interval) distinguish reported observation or recording spans from estimates and separate clock readings.

## International coverage

Count an existing country or territory label once when the observation year is at least 2010 and the record has a supported pin. The [example IDs](../scripts/reviews/countries.json) provide a checked qualifying location for every mapped country. The five previously represented countries were Argentina, Austria, Germany, Italy and the United States. None dropped out.

- New GEP pins cover Belgium, Brazil, Canada, Croatia, Denmark, Egypt, France, Greece, Iceland, Luxembourg, Mexico, North Macedonia, Poland, Spain, Sweden, Switzerland, Syria, Thailand, the Netherlands, Tunisia, Turkey and the United Kingdom. Six additional pins are in Italy and the United States.
- [Australia, Chile and Japan](new-sources.md) add three more countries. Central Yukon stays in the list. The Canadian map pin comes from Whycocomagh in Nova Scotia, a separate report with only month precision.
- Three countries have a recent report but no supported recent pin. The Tara valley near Foča in Bosnia and Herzegovina does not establish a town position. Several Norwegian islands share the reported name Kvaløya. A Persian Gulf report supplies no position in the United Arab Emirates.
- Nine mapped countries lack a recent sky replay. Canada, Denmark, Japan and Syria lack a complete date or usable clock. Greece has conflicting UTC and local times. Iceland and Sweden have lake references. Mexico and the UK have airspace references. The latter four supply context only.

The [GEP crosswalk](../scripts/reviews/international.tsv) preserves the reviewed name, region and country from the [GEP release](https://zenodo.org/records/24769716). It adapts GeoNames cities500 and the BE, DK, IS, SE and TH country files from the [GeoNames dump](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We reviewed administrative areas and names including aliases. For example, [Burgdorf in Bern](https://www.geonames.org/2661321/) supports GEP 20220803 A at 03:05 local, consistent with 01:05 UTC. The Canary Islands entries use Atlantic/Canary, which rules out some clocks labeled as mainland time. The import rechecks the reviewed reference and original locality, zone, daylight saving ambiguity and any supplied UTC clock. The fixed crosswalk avoids a new match just because a gazetteer changed. A district or suburb may use the larger town center. Unmatched small places, flights over broad areas and uncertain jurisdictions retain the original search entry.

## Possible connections

The [matching script](../scripts/related.ts) compares timed, mapped reports in UTC, including overnight boundaries. It keeps separate times distinct and calculates the shortest gap between two intervals. The first pass considers up to ten minutes and 35 km. Shared geometry, specific phenomena and a small English and German vocabulary supply the descriptive evidence. A single color, an unspecified shape, a generic light or repeated case-file wording is insufficient. A single qualifying feature requires a gap of at most two minutes and a separation of at most ten kilometers. These conservative thresholds are editorial choices. They can miss observations of distant events and coincidentally link similar reports.

The release has seven suggested pairs. Each report shows at most three reciprocal suggestions. A suggestion describes the evidence and preserves both source IDs. It cannot establish a common event or independent witnesses. Review the original documents before making either claim. No production pair in this edition crosses collections.

- [Harrogate](https://brandonsstewart.com/aliens/#id=mod-2000-02-28) shares a minute, locality, sphere and seahorse description with the following entry. [Labin and Medulin](https://brandonsstewart.com/aliens/#id=gep-20250826-a) describe a horizontal chain of lights changing in sequence a minute apart.
- The [two Capilla del Monte records](modern.md) remain separate. Australian reports at Launceston on the same day but hours apart also fail the time check.
- The cross-source [test](../tests/review.test.ts) uses the 15 February 2013 Chelyabinsk fireball. [ESA](https://neo.ssa.esa.int/-/fireball-over-russia) and [NASA JPL](https://www.jpl.nasa.gov/news/additional-details-on-the-large-feb-15-fireball-over-russia/) document the same event at 03:20 UTC to minute precision. Both fixtures use the city for comparison and share underlying evidence. Neither adds a new archive entry. Changing one clock or replacing the distinctive observation with boilerplate prevents a link.

See [manual refresh and recovery](refresh.md) for validation and the [release instructions](../README.md#publish-a-release) for the separate manual Pages deployment.
