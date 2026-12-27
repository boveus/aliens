# Refreshing the observatory data

Run `npm run refresh` manually when you want a new snapshot. Normal builds, GitHub Pages deployments and visitors’ searches all use the published files. They do not contact the data providers.

## First run

Use Node.js 22.14 or later, Python 3.9 or later with IANA time zone data, and curl. From the repository root, install the frontend dependencies and a local PDF reader for the UK and FAA records.

```sh
npm ci
python3 -m venv .cache/archive/venv
.cache/archive/venv/bin/python -m pip install PyMuPDF==1.26.5
npm run refresh
```

If the operating system lacks the IANA time zone database, install `tzdata` in the environment too. On Windows, the environment’s interpreter is `.cache/archive/venv/Scripts/python.exe`. The refresh command recognizes both layouts. Set `PYTHON` to use another Python interpreter that has PyMuPDF installed.

## Reviewing an update

| Command | Inputs | Effect on public files |
| --- | --- | --- |
| `npm run refresh` | Download configured inputs | Validate and install changed files |
| `npm run refresh -- --dry-run` | Download configured inputs | Report proposed changes only |
| `npm run refresh -- --cached` | Local cache only | Validate and install changed files |
| `npm run refresh -- --cached --dry-run` | Local cache only | Report proposed changes only |

For a preview, use the second command and then the third to install the same inputs. The cache under `.cache/` is local and ignored by Git. Finish one refresh before starting another because the importers share these inputs.

1. The importers prepare the [collections](sources.md) and [sky catalogs](sky.md) in a temporary directory. The [catalog list](../src/catalogs.json) also drives the browser loader. Run the main importer first to populate the shared gazetteer. GEP uses a reviewed Zenodo edition. Spanish and Australian tables and selected UK files use reviewed transcriptions. New source editions need manual review. Source checks include the UK table layout, US catalog permissions and date precision, launch and meteor examples, and minimum row counts.
2. The command runs the English and German classification tests and the archive and sky tests against that directory. Checks include unique record IDs, allowed sources, links and page references, missing times, coordinates, catalog indexes, time zone behavior and consistency with the reported totals. [Featured cases](cases.md) are checked alongside the archive. They, the [early records](../public/data/early.json), [international investigation entries](new-sources.md) and the US supplements for [1996–2008](us-early.md), [2009–20](us-federal.md), [aviation](us-aviation.md), [investigations](us-investigations.md), [witness accounts](us-accounts.md) and [2025–26](us-recent.md) remain hand-edited. Multiple documents covering the same featured incident belong to that case.
3. The report lists omitted records, totals, nonzero count changes and changed filenames. Identical counts can still conceal changed content. Review changed sources and spot-check several records. The raw counts `records` and `mapped` exclude featured cases and corrections. The combined totals `mappedTotal`, `replayTotal`, `replayWindows` and all recent coverage measures include them. The description count covers linked account files, excluding the early records’ inline notes.
4. After validation, the command replaces changed files in `public/data`. This includes the archive, descriptions, three sky catalogs and `snapshot.json`. The latter records the UTC day the National Archives extract was retrieved in `archivedOn`, plus the totals. Sky files have their own retrieval dates. A retrieval date does not indicate when the last sighting occurred.

### FAA UAP edition

The [FAA importer](faa.md) stores the National Archives metadata and PDF ZIP under `.cache/faa/`. The shared GeoNames files must be available in `.cache/archive/`. Downloaded files must match the reviewed edition. If the digest changes, inspect the new inventory and permissions before updating the review tables and checksums. Use `npm run refresh -- --cached` to rebuild from the last verified downloads. Never commit raw bulk files.

### Corrections and related reports

The [review list](../src/reviews.json) runs after the source imports. UK matching needs [GB.zip](https://download.geonames.org/export/dump/GB.zip) in `.cache/archive/`, fetched by the regular online refresh. The other reviews use the original caches and [checked decisions](../scripts/reviews/). See the [pilot and validation notes](review.md). Each review writes one file keyed by existing ID. The refresh then generates suggestions and coverage, runs all Python tests and validates both the original and reviewed catalogs. A second cached dry run should report unchanged snapshots.

The preview lists counts by changed review field, old and new values for replacements, and country gains and losses since the saved snapshot. Review new countries against their original sources and add one supported recent ID for each to [countries.json](../scripts/reviews/countries.json). The test fails if a country lacks a reviewed example or its example is no longer valid. An install stops before overwriting existing reviewed fields or losing countries. If those changes are intentional and the preview checks out, use `npm run refresh -- --cached --accept-review-changes` with the same inputs. This does not skip any source or data tests.

Before publishing, review the changes and update any counts or credits in the source notes. Run the normal checks.

```sh
git diff --stat -- public/data
npm test
npm run build
```

## Recovery

If a download or check fails, the existing public files stay in place. Check the reported source before retrying. A failed network run may have refreshed only some cached inputs, so repeat the full refresh once the issue is resolved. Use cached mode only with a complete set of downloads.

If replacing a file fails, the script attempts to restore any files already replaced. A machine shutdown can interrupt that process. Rebuild from a complete cache and run `npm test` before publishing.
