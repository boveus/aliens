# GEP observation catalog

The source is [UFO / UAP Falldaten 1972–2026.11](https://doi.org/10.5281/zenodo.24769716), published by Gesellschaft zur Erforschung des UFO-Phänomens (GEP) e.V., Danny Ammon, T.A. Günter, André Kramer and Hans-Werner Peiniger. The [Zenodo record](https://zenodo.org/records/24769716) distributes an anonymized German-language CSV under [CDLA Permissive 1.0](https://cdla.dev/permissive-1-0/).

Aliens selected and normalized records, translated category names, filtered accounts, added approximate town positions and inferred descriptive tags. We retain the credit, changes and license in both [the index](../public/data/gep.json) and [the account file](../public/data/gep-descriptions.json). Preserve those notices when redistributing the data.

## Selection

Of 6,818 source rows, 1,626 have observation dates in the survey period, a usable locality and no recorded identification in the selected categories. Some observations were reported retrospectively and predate 1972. The dates run from 1942 to November 25, 2026, spanning 68 distinct years. Look up the displayed case reference in the original CSV to see the source fields.

| Displayed assessment | Source interpretation | Reports |
| --- | --- | ---: |
| Unidentified | GEP's Hendry classification is `GOOD UFO` or `PROBLEMATIC UFO`, with no identification | 118 |
| Insufficient data | The classification or identification explicitly indicates insufficient information | 550 |
| Unclassified | No Hendry class and no identification, including assessments still pending | 958 |

The three labels describe different states of evidence. The last two do not establish that an investigation ruled out ordinary explanations. The first reflects GEP's own classification. It makes no claim about origin.

The importer excludes 4,883 identified or out-of-scope entries, 266 without observation dates, three earlier than 1942, 27 without usable locations, 12 with conflicting dates and one indistinguishable duplicate. It checks case numbers against the available date precision, excludes observations dated after their report and omits `19920919 A` because the narrative gives a different day. Separate reports of a similar occurrence may remain.

## Locations, times and accounts

- The importer uses the observation date, preserving year or month precision when appropriate. It ignores postal codes and uses a unique town match within the named German or Austrian state. [GeoNames cities500](https://download.geonames.org/export/dump/) supplies the adapted town centers and time zones under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A district suffix after the town does not imply district-level precision.
- In the raw index, 1,234 map to towns. Of those, 842 also have a day and usable clock time. A conflict between a mapped full date's local clock, historic zone, stated standard or summer time, or UTC clock disables the time. Ambiguous and nonexistent local times likewise stay empty.
- The site includes 1,124 original German accounts with whitespace normalized. The provider excludes identifying reporter data. The importer also withholds accounts with possible contact details, addresses or names with initials. Missing text has no effect on a record's source link.
- [Descriptive tags](sources.md#reading-the-tags) use original German terms. A Hynek `NL` code supplies a reported light. The classification of the cause is independent of the appearance.

## Other countries

The [locality review](review.md#international-coverage) adds 61 pins and 43 replays in a [separate file](../public/data/international-review.json) with the same attribution and license. The combined total is 1,295 mapped and 885 replayable. The [reviewed matches](../scripts/reviews/international.tsv) include reference, country, original region and place, GeoNames ID, feature name, approximate coordinates, time zone and the role of each pin. Preserve the GEP credit and [CDLA Permissive 1.0](https://cdla.dev/permissive-1-0/) notice when using these matches. Adapted coordinates and time zones are from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Updating

The [importer](../scripts/gep.py) checks the reviewed file digest, size, column order, license, DOI, stable IDs and coverage. Run `npm run refresh -- --cached --dry-run` with a populated cache to check offline. For a new edition, review its license and schema, inspect new dates, wording, conflicts and omissions, update the record number, digest, attribution and regression checks, and follow the [refresh guide](refresh.md). The site never requests the original CSV from a visitor’s browser.
