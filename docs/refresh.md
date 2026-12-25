# Refreshing the observatory data

Run `npm run refresh` manually when you want a new snapshot. Normal builds, GitHub Pages deployments and visitors’ searches all use the published files. They do not contact the data providers.

## First run

Use Node.js 22.14 or later, Python 3.9 or later and curl. From the repository root, install the frontend dependencies and a local PDF reader for the UK tables.

```sh
npm ci
python3 -m venv .cache/archive/venv
.cache/archive/venv/bin/python -m pip install PyMuPDF==1.26.5
npm run refresh
```

On Windows, the environment’s interpreter is `.cache/archive/venv/Scripts/python.exe`. The refresh command recognizes both layouts. Set `PYTHON` to use another Python interpreter that has PyMuPDF installed.

## Reviewing an update

| Command | Inputs | Effect on public files |
| --- | --- | --- |
| `npm run refresh` | Download all sources | Validate and install changed files |
| `npm run refresh -- --dry-run` | Download all sources | Report proposed changes only |
| `npm run refresh -- --cached` | Local cache only | Validate and install changed files |
| `npm run refresh -- --cached --dry-run` | Local cache only | Report proposed changes only |

For a preview, use the second command and then the third to install the same inputs. The cache under `.cache/archive` and `.cache/sky` is local and ignored by Git. Finish one refresh before starting another because the importers share these inputs.

1. The importers prepare the [archive](archive.md) and [sky catalogs](sky.md) in a temporary directory. Source checks include the UK table layout, US catalog permissions and date precision, launch and meteor examples, and minimum row counts.
2. The command runs the archive and sky tests against that directory. Checks include unique record IDs, allowed sources, links and page references, missing times, coordinates, catalog indexes, time zone behavior and consistency with the reported totals. [Featured cases](cases.md) are checked alongside the archive. They remain hand-edited. Multiple documents covering the same featured incident belong to that case.
3. The report lists omitted records, totals, nonzero count changes and changed filenames. Identical counts can still conceal changed content. Review changed sources and spot-check several records. The archive totals exclude the separate curated cases.
4. After validation, the command replaces changed files in `public/data`. This includes the archive, descriptions, three sky catalogs and `snapshot.json`. The latter records the UTC day the National Archives extract was retrieved in `archivedOn`, plus the totals. Sky files have their own retrieval dates. A retrieval date does not indicate when the last sighting occurred.

Before publishing, review the changes and update any counts or credits in the source notes. Run the normal checks.

```sh
git diff --stat -- public/data
npm test
npm run build
```

## Recovery

If a download or check fails, the existing public files stay in place. Check the reported source before retrying. A failed network run may have refreshed only some cached inputs, so repeat the full refresh once the issue is resolved. Use cached mode only with a complete set of downloads.

If replacing a file fails, the script attempts to restore any files already replaced. A machine shutdown can interrupt that process. Rebuild from a complete cache and run `npm test` before publishing.
