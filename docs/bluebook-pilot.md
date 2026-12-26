# Project Blue Book scan pilot

Reviewing **20 catalog files** yielded 18 short accounts, 12 specific days and 9 replay times. Eight files gained a shape and nine gained one or more reported phenomena, covering 14 distinct files. Two files had no publishable update. All 20 already had town pins. No new pins, sightings or independent witnesses were counted.

## Selection and evidence

The sample was fixed before reading the images. Start with US Blue Book rows in [the raw archive](archive.md) with a town pin and month precision. Join the [series 597821 export](https://catalog.archives.gov/medialz/bulk-downloads/uaps/JSON/catalog-export-597821.json) by numeric National Archives identifier. Take the shortest digitized file in each year by image count, breaking ties by lowest identifier. Order those representatives by image count and then year, taking the first 20. This yielded 18 single images and two pairs. The sample favors short records and early entries within each year. It cannot estimate the yield for longer investigative files or unmapped reports.

All 22 images were read directly, including second pages and enlarged checks of faint entries. Initial reading and clock checks took approximately 12 minutes elapsed in this session, including loading and the OCR probe. This is a single review pass without independent adjudication. The [review decisions](../scripts/reviews/bluebook.json) preserve every ID, image object number, expected raw fields and accepted facts or reason for abstaining. The first image supports each public link. The [catalog](https://catalog.archives.gov/id/597821) also provides a viewer for the JPEG 2000 files. The records were marked unrestricted for access and use. Only short factual paraphrases and references are published. No scans, names, street addresses, witness correspondence or OCR transcriptions are bundled.

## Decisions by file

Links open the original files. Each number prefixed with `bb-` is the site's stable row ID. Times below use the local calendar. A clock on a card is a reported time and may have been rounded. Durations alone do not establish start and end clocks.

| File | Place | Review decision |
| --- | --- | --- |
| [28929264](https://catalog.archives.gov/id/28929264) | Des Moines | 29 Jun 1947, no time. The card calls the saucer report unreliable. |
| [28930191](https://catalog.archives.gov/id/28930191) | Columbus | January 1948. A clock appears, but the day is labeled as the date of information. |
| [28933135](https://catalog.archives.gov/id/28933135) | Tampa | January 1949. Faded clock and information date only. |
| [28938389](https://catalog.archives.gov/id/28938389) | Roswell | September 1950. Different information and reporting dates, ambiguous clock. |
| [28938919](https://catalog.archives.gov/id/28938919) | Big Bear Lake | 14 Jan 1951, 12:38 from 14/2038Z. The pilot's actual position is unknown. |
| [28940639](https://catalog.archives.gov/id/28940639) | Watsonville | January 1952. Shortly after 01:00 lacks an upper bound. |
| [28953468](https://catalog.archives.gov/id/28953468) | Greensboro | 18 Feb 1953, 11:45 from 18/1645Z. Reports span two states. |
| [28957994](https://catalog.archives.gov/id/28957994) | Savannah | April 1954. Multiple reports on the 6th, 13th and 19th remain grouped. |
| [28960821](https://catalog.archives.gov/id/28960821) | St. Ignace | 3 Jan 1955, 19:28. The handwritten correction agrees with 04/0028Z. |
| [28964865](https://catalog.archives.gov/id/28964865) | Pontiac | 15 Feb 1956, 18:25 from 15/2325Z. Still visible at reporting time. |
| [28968860](https://catalog.archives.gov/id/28968860) | Liberty | 19 Jan 1957, 17:30 from 19/2230Z. The three to five minute duration is approximate. |
| [28976549](https://catalog.archives.gov/id/28976549) | University City | 5 Jan 1958, 21:20 from 06/0320Z. The second page corroborates the local day. |
| [28984951](https://catalog.archives.gov/id/28984951) | Elko | 12 Oct 1959 applies to the claimed photograph alone. The card mentions additional sightings. |
| [28987326](https://catalog.archives.gov/id/28987326) | Crossett | 23 Jun 1960. Page 2 gives 20:15–20:30 as the possible time of a five-second observation. Use the card's 20:15 local as a replay anchor. The overwritten GMT entry leaves the historical offset uncertain. |
| [28991676](https://catalog.archives.gov/id/28991676) | Cincinnati | 2 Mar 1961, 19:30. The local entry agrees with 030030Z. |
| [28998684](https://catalog.archives.gov/id/28998684) | Ogden | August 1962. Faint day and GMT. The V describes a formation of three objects. |
| [302530655](https://catalog.archives.gov/id/302530655) | Dayton | 6 Oct 1963. The card's 20:26 local conflicts with 07/0126Z under America/New_York, which gives 21:26. Withhold time. |
| [302531438](https://catalog.archives.gov/id/302531438) | Red Bluff | 22 Jan 1964, 19:45 from 23/0345Z. The card identifies Venus. |
| [302560201](https://catalog.archives.gov/id/302560201) | Sebring | Skip. The sole page describes a different town. |
| [302580835](https://catalog.archives.gov/id/302580835) | Bronx | Skip. Page 5 of a nine-page questionnaire gives no place or date to corroborate the catalog title. |

## Error checks and limits

A local Apple Vision accurate-text probe read the 18 first-page record cards, excluding the two questionnaire fragments. Searching the first 28 top recognition results per page for intact `DD/HHMMZ` groups found **three** candidates. All three agreed with visual checks (Greensboro, Pontiac and University City). Among the eight visually accepted GMT clocks, this strict pattern missed five. Cincinnati's digits have no slash. For Big Bear Lake and Liberty, the final Z became a 2. Red Bluff lost a digit to a division sign. The Roswell report year became 1250. Correct digit groups alone cannot resolve local days, multiple events, or conflicting time standards.

**Automatic expansion is paused.** Three correct candidates are insufficient evidence of reliability, and the two unrelated or incomplete pages expose attribution risks. No OCR result directly supplies a public field. Any future trial needs an independently reviewed holdout across formats and a stop on wrong attribution, date rollover or unsupported clock precision. An absence of detected errors after checks is not an independent accuracy estimate.

## Reproduce offline

Run after building the raw archive. Both modes use the same reviewed facts and never fetch scans. If the raw catalog cache exists, the importer also verifies access, use, image IDs, order and first-page URLs. Source or time conversion drift stops the build for review. Eight clocks are checked against their GMT groups using the raw IANA zones. Crossett uses the local entry and explicit witness window. The output contains only approved additions, keyed to existing rows.

```sh
python3 scripts/bluebook_review.py --cached
python3 -m unittest discover -s tests -p 'test_bluebook*.py'
```

For staging, set `ALIENS_DATA_DIR` to the directory containing `archive.json` and use `--refresh` or `--cached`. Only `bluebook-review.json` is written. Offline tests check snapshot equality, skips, GMT rollovers, uncertainty, invalid fields, missing and duplicate rows, and changed source facts. The full site uses the [manual refresh workflow](refresh.md).
