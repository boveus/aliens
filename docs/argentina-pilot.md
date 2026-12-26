# Argentine observation clock review

The [Argentine Air Force index](modern.md) has 402 entries and 293 town pins. The [review file](../public/data/argentina-review.json) adds **66 local times and 66 short descriptions**. Of those, 51 have a town pin for sky replay. Fifteen have a local clock and a province-based time zone but no reliable coordinates. No observation dates, coordinates, shapes or raw records changed.

**22 reports have a window**, with 18 mapped. Thirteen give both observation or capture times. Nine give an estimated interval, either a wider range in which the sighting occurred or a boundary inferred from an explicit clock and a duration. A window can describe the portion recorded on camera. For instance, the [San Pedro photographs](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2024.pdf#page=13) cover 02:22–02:23 during a half-hour watch. Its full start and end are unknown.

## Pilot and expansion

The 30-case sample deliberately includes the two Villa La Angostura reports and Villa Elisa, brief capture sequences, approximate clocks, multiple dates, misleading video counters and simulation times. It is a test of extraction errors. Its yield cannot be generalized to all reports.

The [script](../scripts/argentina_review.py) reads the Spanish text layer with PyMuPDF. It starts at each indexed PDF page and stops before the next indexed case, a recognized new section or eight pages. A screen for hour and minute pairs accepts spaces and single-digit hours. A period requires an hour suffix, as in the [Lomas de Zamora email](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2024.pdf#page=91). That message describes an impact at 12:26 on the previous day. A screen can miss handwritten clocks, text inside images, other punctuation, words or later pages.

The pilot compared the first clock found against the local time chosen after reading each account. Of 29 hits, 10 lacked support for a time on the indexed day. Another six differed from the chosen replay clock. Two of those six were valid starts followed by a better photographic reference. For General Roca, the first clock was the 06:40 position within a recording that began at 22:00. These results ruled out automatic acceptance.

The second pass screened the other 372 cases. It found 98 with clocks, each checked in context before publication. The [review ledger](../scripts/reviews/argentina.json) preserves all 128 decisions, dates, evidence pages and reasons for abstaining. The 274 unsampled entries with no match were left unchanged. This was a single manual review using the digital text, without independent adjudication or OCR. The counts measure agreement with that review. They cannot establish the accuracy of the original clocks.

| Set | Checked | With clocks | First clock agreed | Unsupported | Different replay time | Times accepted | Mapped | Reported windows | Estimated windows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pilot | 30 | 29 | 13 | 10 | 6 | 19 | 18 | 9 | 3 |
| Other clock matches | 98 | 98 | 43 | 51 | 4 | 47 | 33 | 4 | 6 |
| Total | 128 | 127 | 56 | 61 | 10 | 66 | 51 | 13 | 9 |

## Reading the evidence

- Use the observation, photograph or recording minute for the indexed local day. Prefer an explicit capture within a longer interval. Otherwise use the stated start or end. For a broad estimate, identify the chosen boundary or midpoint. A reported minute may itself be approximate. Where the source supplies seconds, keep the minute containing the event and explain the original precision.
- Use local Argentine civil time for accounts from the listed locality unless the text gives another reference. Existing pins retain their IANA zones. Entries without pins use the province’s IANA zone. The zone name can differ from the province. For example, Neuquén uses `America/Argentina/Salta`.
- A simulation caption can explicitly name the recording time. A satellite pass, weather reading, flight track, receipt, UTC conversion, video offset or duration alone cannot date an observation. Withhold ambiguous dates, malformed ranges and cross-midnight windows. The [Aldea Asunción report](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2022.pdf#page=114) describes 23:00–00:30 and a video on the following day.
- Links below open the evidence page in each annual PDF. The ID encodes the opening page, which also supplies the descriptive context. Times are local. At La Plata the account on page 63 supplies both endpoints, and page 64 dates the photograph.

## Pilot decisions

| Entry | Place | Local replay time and window | Basis or reason withheld |
| --- | --- | --- | --- |
| [ciae-2016-012](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2016.pdf#page=12) | Ensenada | Withheld | 17:00 locates the Sun in a simulation. The clip has no stated capture time. |
| [ciae-2017-004](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2017.pdf#page=5) | Villa Mercedes | 19:00 · 19:00–20:00 estimated | The observer placed filming somewhere in this local hour. Replay starts at the earliest estimate. The traffic display reads 18:56. |
| [ciae-2017-018](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2017.pdf#page=20) | Córdoba | 19:10 | The report dates the photograph to 19:10 local time, equivalent to 22:10 UTC. Other tracking images are an hour either side. |
| [ciae-2018-014](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2018.pdf#page=14) | Santa Lucía | Withheld | 20:35 and later times describe a simulated satellite crossing. |
| [ciae-2018-032](https://www.argentina.gob.ar/sites/default/files/informe_cefae_2018.pdf#page=32) | Villa La Angostura | Withheld | The video shows white points crossing the camera view. No local clock is reported. |
| [ciae-2019-009](https://www.argentina.gob.ar/sites/default/files/informe_de_resolucion_de_casos_2019_0.pdf#page=9) | José C. Paz | 00:22 | The report gives the local filming time shortly after midnight on New Year’s Day. |
| [ciae-2019-046](https://www.argentina.gob.ar/sites/default/files/informe_de_resolucion_de_casos_2019_0.pdf#page=47) | Buenos Aires | Withheld | A four-minute sighting has no stated start. The ten-minute orbit search and 19:28 sky view are simulations. |
| [ciae-2020-028](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=28) | Buenos Aires | 00:12 · 00:12–00:16 observed | The report gives both local sighting times shortly after midnight. |
| [ciae-2020-032](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=33) | General Roca | 22:00 · 22:00–22:10 estimated | Page 33 gives the local recording start. The estimated end rounds the 9 min 58 s clip on page 32. The 06:40 mark is a video offset. |
| [ciae-2020-038](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=38) | Bahía Blanca | 04:41 | The observer gave a local sighting time. The later 04:51 clock belongs to the reconstruction. |
| [ciae-2020-041](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=41) | Buenos Aires | 21:20 | The observer gave this local time in the account. |
| [ciae-2020-053](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=55) | Banfield | Withheld | The hour-long observation has no explicit clock. The 02:30 sky view is a simulation. |
| [ciae-2020-063](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=64) | La Plata | 19:57 · 19:47–20:26 observed | Page 63 gives the local viewing interval. Page 64 dates the first photograph to 19:57. |
| [ciae-2020-073](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=73) | Buenos Aires | Withheld | The entry covers more than one night in April. A single observation date cannot be assigned. |
| [ciae-2020-075](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=76) | Córdoba | 22:25 · 22:25–22:55 observed | The report explicitly labels the local start and end of the observation, matching the stated half-hour duration. |
| [ciae-2020-152](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=152) | Trenque Lauquen | 20:31 | The report gives the local time when the observer saw the light. |
| [ciae-2020-162](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=162) | Villa La Angostura | 01:30 · 01:30–01:34 observed | The report gives both local capture times for a four-minute sequence. |
| [ciae-2020-169](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2020.pdf#page=169) | Catriel | 02:25 · 02:25–02:28 estimated | The report gives the local recording start. The estimated end adds the reported three minutes of filming. |
| [ciae-2021-005](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2021.pdf#page=5) | Pilar | Withheld | The seconds refer to the predicted visibility of a satellite in the reconstruction. |
| [ciae-2021-013](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2021.pdf#page=13) | Buenos Aires | Withheld | The heading says December 14 and the weather comparison says November 14. The observation date needs verification. |
| [ciae-2021-056](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2021.pdf#page=56) | Intiyaco | 00:00 · 00:00–01:30 observed | The observer gave both local times. The video covers only 13 seconds of the 90-minute observation. |
| [ciae-2021-064](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2021.pdf#page=64) | Bahía Blanca | 23:05 · 23:05–23:30 observed | The report names the local filming interval, consistent with the observer’s 25-minute account. |
| [ciae-2022-014](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2022.pdf#page=14) | Mercedes | Withheld | The numbers are clip offsets for objects crossing the Moon. |
| [ciae-2022-126](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2022.pdf#page=127) | Diamante | 00:48 | The report identifies this as the local filming time. It gives no endpoints for the two-hour watch. |
| [ciae-2023-071](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2023.pdf#page=71) | Mar del Plata | 02:00 · 02:00–03:00 observed | The observer gave a one-hour local interval for repeated flashes. The camera captured one. |
| [ciae-2023-144](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2023.pdf#page=144) | Villa Elisa | 04:03 · 03:40–04:20 observed | The report gives a 40-minute local viewing interval and dates the photograph to 04:03. |
| [ciae-2024-036](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2024.pdf#page=37) | Castelar | 23:30 | The observer recalled filming at about 23:30 local time. The camera clock was unset for Argentina and page 38 also mentions 22:30. |
| [ciae-2024-043](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2024.pdf#page=43) | Villa Carlos Paz | Withheld | The three times are offsets of voices in the two-minute recording. |
| [ciae-2024-056](https://www.argentina.gob.ar/sites/default/files/2018/11/informe-ciae-2024.pdf#page=56) | Villa Mercedes | 05:00 · 05:00–07:00 observed | The observer reported both local viewing times. |
| [ciae-2025-064](https://www.argentina.gob.ar/sites/default/files/2018/11/informe_ciae_2025.pdf#page=64) | San Carlos de Bariloche | Withheld | The report gives a duration of one minute and times for flight playback. No independent image timestamp appears. |

## Checks and maintenance

Use the [manual refresh](refresh.md). Both `--cached` and `--refresh` read PDFs already staged by `modern.py` under `.cache/modern`. The script reads `modern.json` and writes only `argentina-review.json` in `ALIENS_DATA_DIR`, defaulting to `public/data`. These commands run the audit without changing the published files in an environment with PyMuPDF and IANA zone data.

```sh
python3 scripts/argentina_review.py --pilot
python3 scripts/argentina_review.py --check
python3 -m unittest discover -s tests -p 'test_argentina*.py'
```

The cached source check took 1.95 seconds locally. Manual review time was not measured separately. The script checks pinned PDF digests, heading dates, candidate coverage, printed local minutes, zone names, range order, anchor containment and reported endpoints. A source replacement requires a fresh review of clock meanings as well as the [base index checks](modern.md). The unit tests also exercise a photo within a longer sighting, video offsets, missing boundaries and date conflicts.

Adapted from [Argentine Air Force reports](https://www.argentina.gob.ar/fuerzaaerea/centro-de-identificacion-aeroespacial), under the government's [reuse guidance](https://www.argentina.gob.ar/node/1536) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The site publishes English summaries and reviewed times. The official PDFs can contain personal information. No names, addresses, source transcripts or PDFs are included in the review file.
