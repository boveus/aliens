# Featured investigations

The observatory uses [12 original case summaries](../public/data/cases.json) covering incidents from 1942 through 2023. Each brings together the evidence for one encounter or a related group of reports. A second document about the same encounter does not increase the case count.

The selection shows how investigators work with eyewitness accounts, radar, thermal images and the geometry of the night sky. It cannot tell us how common any explanation is. The cases use different reporting systems and the selection favors incidents with a useful trail of public evidence.

## Reading the entries

Each entry links directly to a government record in `url`. Additional records appear in `further`. The text separates reported observations from later analysis. The labels below describe the evidence in the linked files and are editorial judgments.

| Label | Meaning |
| --- | --- |
| Explained | Investigators found a supported explanation for the central observation. The precise object may still be uncertain. |
| Inconclusive | The file offers a possible explanation with weak evidence or conflicting findings. |
| Unresolved | The cited materials leave the reported phenomenon unidentified. |

The map locates the report approximately. A marker may refer to a witness’s town, a flight position or a named landmark. For example, the Mount Etna marker identifies the volcano in the background. The regional reports from Belgium and the offshore Eglin range have no pins. The archive keeps both searchable.

Dates reflect the precision available for the event. Times use the local clock at the observation site. The Gallup pilot reported an approximate time. Sky reconstruction there shows the view from the ground, and the linked analysis accounts for the pilot’s altitude. For Fort Carson, the sighting was at 09:35. The later solar calculation in the same file refers to 09:45.

### Reported appearance

The `shape` field describes the reported outline of an individual object. `Unknown` means the account does not establish one. The optional `phenomena` list records observed features such as a light, a trail or a sound. A single report can carry several of these tags. A missing tag leaves the feature unconfirmed.

- The [Mount Etna report](https://www.aaro.mil/Portals/136/PDFs/case_resolution_reports/Mt-Etna-Object.pdf#page=1) distinguishes a round appearance from the later assessment of a sphere. The archive records the observed outline as `Circle`.
- The [Belgian briefing](https://cdn.nationalarchives.gov.uk/documents/ufo-transcript-aug-09.pdf#page=3) describes illuminated triangular objects. At [Eglin](https://www.aaro.mil/Portals/136/PDFs/case_resolution_reports/Case_Resolution_of_Eglin_UAP_2_508_.pdf#page=1), the pilot reported a formation of four radar contacts. The cone description applies to the one object seen visually.
- The [Wewak cable](https://www.war.gov/medialink/ufo/release_1/dos-uap-d1-cable-1-papua-new-guinea-january-1985.pdf) combines accounts of light, trails and noise. The tags identify observations across the file without implying they came from a single object.
- [Harare](https://www.war.gov/medialink/ufo/061226/release_03/documents/CIA-UAP-017_Placement_on_High_Alert_Due_to_Perceived_Aggressive_Foreign_Posturing.pdf#page=2) and [Fort Carson](https://www.war.gov/medialink/ufo/061226/release_03/documents/ICA-UAP-D001_Analysis_Colorado-Springs-UAP-Incident.pdf#page=3) both describe an apparently stationary object aloft. The `Hovering` tag describes its apparent motion without drawing conclusions about propulsion.

## Sources and credits

- **U.S. records.** The linked federal histories, [AARO studies](https://www.aaro.mil/UAP-Cases/UAP-Case-Resolution-Reports/) and [released government files](https://www.war.gov/UFO/) provide the underlying observations and assessments. See the [evidence library](evidence.md) for the provenance of sensor views, diagrams, photographs and document images.
- **Recent release index.** [ALIENS magazine](https://aliens.co.il/en/open-data) publishes its [open index](https://zenodo.org/records/25108448) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected source links, checked dates against the government files and combined related records. The summaries are original. The index itself is not a runtime dependency.
- **UK records.** Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The National Archives’ [release notes](https://cdn.nationalarchives.gov.uk/documents/aug-2009-highlights-guide.pdf) and [research guide](https://cdn.nationalarchives.gov.uk/documents/aug-2011-research-guide.pdf) identify the underlying files for Rendlesham, the Belgian intercepts and Cosford.
- **Locations.** Town coordinates and time zones come from [GeoNames](https://www.geonames.org/export/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Gallup and western Kazakhstan use positions in the linked reports. The [Smithsonian Global Volcanism Program](https://volcano.si.edu/volcano.cfm?vn=211060) supplies the location of Mount Etna.

### How the release index maps to incidents

| Public release | Record | Incident |
| --- | --- | --- |
| May 8, 2026 | State Department cable 001, dated January 28, 1985 | Wewak, January 24, 1985 |
| May 8, 2026 | State Department cable 002, dated January 31, 1994 | Western Kazakhstan, January 27, 1994 |
| June 12, 2026 | CIA-UAP-017, page 2 | Harare, July 2, 2008 |
| June 12, 2026 | ICA-UAP-D001, page 3, with FBI-UAP-D001 and FBI-UAP-D003 | Fort Carson, February 15, 2022 |

## Manual review for a release

1. Select a source that allows public reuse. Check the government record directly and record the agency, incident date, source link and any relevant page number. Record the release date separately here.
2. Search the archive and featured cases for an existing entry. Reuse its stable ID where possible. Attach additional sources to the same case. Exclude witness identifiers.
3. Update `public/data/cases.json` by hand. Use a stable `case-` ID, an original short summary, an evidence paragraph and a separate assessment. Indicate uncertainty in the prose. Keep unknown times and coordinates null, and leave month-only dates as `YYYY-MM`. Choose a shape and any supported phenomena from the [archive vocabulary](../src/model.ts), preserving the listed order and omitting empty lists.
4. Check links and licensing again. Open the case from the list and its shared link. Check the mapped location when present and confirm that an incomplete date cannot trigger a precise reconstruction. Run the project checks and review the data diff before publishing.
