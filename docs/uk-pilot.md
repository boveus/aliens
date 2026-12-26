# UK location and clock review

The [Ministry of Defence archive](archive.md) contains 2,722 dated reports. Among 1,059 without a map point, 953 had a clock. Of those, 948 were labelled United Kingdom. The new [overlay](../public/data/uk-review.json) adds 349 approximate map points and makes 322 of those reports available for timed replay. Leeds adds one more replayable report. Totals after applying the overlay are **2,012 mapped and 1,809 replayable**. The 710 unpinned rows include 631 with times. Nine unpinned reports outside the UK are part of those totals.

## Pilot and expansion

I inspected rendered crops of the date, clock, place and area cells on the [original MoD pages](https://www.gov.uk/government/publications/ufo-reports-in-the-uk). The [review ledger](../scripts/reviews/uk.tsv) records the two samples, preserved source fields, decisions and GeoNames IDs. Page and grid row are the final two parts of each ID. The printed header counts as a row.

The timed pilot included [Kessingland, page 1 row 10](https://assets.publishing.service.gov.uk/media/5a758d2fe5274a6faebebd11/ufo_report_1997.pdf#page=1) plus 49 rows drawn with Python 3.9 `Random(1997).sample` from the remaining eligible UK reports in archive order. Its 21 matches included [Kessingland](https://www.geonames.org/2645761/), the first locality named in “Kessingland/Nr Lowestoft”. Lowestoft served as a nearby reference. Of the 29 abstentions, seven lacked any locality. Others included a broad island, a motorway, Hayes with two candidate settlements, and Hull paired with a conflicting county.

| Method | Pilot pins | New pins including pilot | With day and clock | Second check |
| --- | ---: | ---: | ---: | ---: |
| Locality and district | 5 | 124 | 112 | 10 |
| Locality and second place | 10 | 123 | 114 | 10 |
| Locality and reviewed area equivalent | 4 | 80 | 75 | 10 |
| Named landmark | 2 | 7 | 7 | 5 |
| Reviewed alternate name | 0 | 15 | 14 | 15 |
| **Total** | **21** | **349** | **322** | **50** |

The expansion covered all remaining unpinned MoD records, including those without a clock. I withheld two initially plausible pairs, Warminster/Westbury and Fulham/Hammersmith, because the intended locality was ambiguous. A second visual check covered every remaining landmark, all alternate names and ten non-pilot matches in each other group, sampled with seeds 2000, 2001 and 2002 for direct, area and paired matches respectively. Five of the 50 had no clock, as printed.

I found **zero source-cell discrepancies in 100 rows** and **zero evident wrong localities among the 71 accepted matches checked**. This measures consistency with named places and gazetteer entries. The reports cannot establish an observer's exact position or the error rate in unchecked rows. These samples include deliberate selections, so their yield does not estimate population accuracy. The two page sheets were rendered at 01:54 and 02:39 UTC on 26 December 2026. That interval includes development and interruptions. Active visual review time was not separately timed. A cached validation of all 1,059 rows plus Leeds took 1.24 seconds locally.

### Pilot IDs

```text
mod-1997-01-10 mod-1997-02-15 mod-1997-02-46 mod-1997-03-16 mod-1997-03-29
mod-1997-03-43 mod-1997-05-22 mod-1997-06-37 mod-1997-08-30 mod-1998-01-14
mod-1998-01-45 mod-1998-02-26 mod-1998-02-47 mod-1998-03-06 mod-1998-03-11
mod-1998-03-34 mod-1998-04-08 mod-1998-05-23 mod-1999-02-54 mod-1999-02-57
mod-1999-03-09 mod-2000-01-34 mod-2000-02-12 mod-2000-02-26 mod-2000-04-10
mod-2000-04-11 mod-2001-04-12 mod-2005-01-53 mod-2005-02-45 mod-2006-01-02
mod-2006-01-07 mod-2007-01-02 mod-2007-03-22 mod-2008-07-08 mod-2008-08-12
mod-2008-09-08 mod-2008-10-09 mod-2008-17-06 mod-2009-06-09 mod-2009-15-15
mod-2009-16-13 mod-2009-24-04 mod-2009-26-11 mod-2009-31-08 mod-2009-31-16
mod-2009-32-02 mod-2009-33-21 mod-2009-34-13 mod-2009-37-12 mod-2009-38-17
```

## Rules and reproduction

- [UK review code](../scripts/uk_review.py) uses the full [GeoNames GB extract](https://download.geonames.org/export/dump/GB.zip) with the archive's administrative districts. It checks normalized names of populated places, reviewed district equivalents and a short list of compact landmarks. Each alternate name must also appear in the GeoNames record. No general fuzzy matching.
- Paired places require an eligible first name and either its own district or a single matching reference town within 15 km. Where the area field itself names a nearby town, only pre-approved pairs qualify. A reference never substitutes for the reported locality. Multiple candidates, area conflicts and vague reports stay unplaced. Coordinates are approximate modern feature positions rounded to four decimals. Each new marker links to its GeoNames entry. The original place, time zone and document link remain intact.
- [Leeds, 23 March 2008, page 3 row 3](https://assets.publishing.service.gov.uk/media/5a789e38ed915d042206403a/ufo_report_2008.pdf#page=3) lists “00:15 & 01:20”. The overlay keeps both local clocks as discrete observations in one report and selects 00:15 for initial replay. No duration is inferred. This was the only nonstandard clock containing digits among included MoD rows.
- After refreshing the archive, use `python3 scripts/uk_review.py --refresh` to download GB.zip and rebuild, or `--cached` to reuse local files. The script uses the same Python environment as the archive and respects `ALIENS_DATA_DIR`. It compares eligible records against the PDF cells and rejects changed samples, changed geographic IDs or a changed Leeds clock cell. Review source-page and map changes before updating the ledger. Run `python3 -m unittest discover -s tests -p test_uk_review.py` for offline checks.

Contains UK public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Geographic names, coordinates and district matches adapted from [GeoNames](https://download.geonames.org/export/dump/readme.txt) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
