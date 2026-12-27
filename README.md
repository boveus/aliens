# Aliens · UFO observatory

Brandon Stewart’s original 2018 Rails experiment grew into an interactive atlas of UFO reports and a way to investigate the sky on a particular night. The site runs entirely in the browser. The [original project](https://github.com/boveus/aliens/tree/f60f1d80c361f5324cf33b46af958f9786c0f4fd) remains in Git history.

## Explore

- **Explorer** draws reports over shaded terrain. Select a point or cluster, press `/` to search, filter by source, shape, phenomenon, place or date, and play a range of years. The timeline skips years without matching records during playback. The Layers menu adds detected fireballs and launch sites by UTC year. Share a report with its link button.
- **Case files** brings together 12 investigations. Each separates what was observed from what investigators concluded. **Evidence** shows public documents, photographs, sensor views and previews for six officially hosted videos.
- **Analytics** uses the explorer’s filters. Select a year, place, date, source, shape or phenomenon to see matching records. The source chart shows which years each collection covers.
- **What did I see?** reconstructs the local sky and compares the time and place with recorded events. Try [Blairgowrie at 00:10 on New Year’s Day 2009](https://boveus.github.io/aliens/#id=mod-2009-01-15) and select **Reconstruct this sky**. Or start with [the Inspiration4 launch](https://boveus.github.io/aliens/#view=sky).

Explore [15,722 records](https://brandonsstewart.com/aliens/) covering every year from 1942 to 2026. The [source guide](docs/sources.md) breaks down 15,710 archive entries and 12 featured investigations. Of these, 10,011 have approximate map locations and 3,021 have enough timing and location information for sky reconstruction. Several early years have only one record. Some events generated multiple reports.

Open [US sightings since 1996](https://brandonsstewart.com/aliens/#country=United+States&start=1996) or choose the shortcut in **Filters**. There are 389 US records for that period, including 347 with map pins and 102 with sky replay. Every year through 2026 has a mapped report. The [US source guide](docs/faa.md) covers the FAA collection, companion files and estimated times. Try [the Nashville flight](https://brandonsstewart.com/aliens/#id=faa-237uap00148) to compare two FAA records with the reconstructed sky.

To look at the period before the FAA collection gets denser, [explore US sightings from 1996 through 2020](https://brandonsstewart.com/aliens/#country=United+States&start=1996&end=2020). That slice includes 124 reports, 98 with map locations. A **Context pin** marks a reference location such as an airport or nearby town. See the [source review](docs/us-accounts.md) for what qualified and how we check duplicates.

The [100-record pilot and coverage review](docs/review.md) added 415 map pins and 430 sky replays, including the new international records. **Analytics → Coverage since 2010** counts 30 countries and territories with mapped observations. Use **Filters → Investigation** to find [replayable windows](https://brandonsstewart.com/aliens/#access=window) or [possible connections](https://brandonsstewart.com/aliens/#access=related).

Try [Villa Elisa](https://brandonsstewart.com/aliens/#id=ciae-2023-144). **Reconstruct this sky** opens at the photograph, 04:03. Use the slider to explore 03:40–04:20. The event search covers the whole interval. For your own observation, choose **Add an end time**. At [Harrogate](https://brandonsstewart.com/aliens/#id=mod-2000-02-28), follow the possible connection to compare the two accounts.

Use **Shape** for an object's geometry and **Phenomenon** for what was seen or heard. For example, [triangular objects reported hovering](https://brandonsstewart.com/aliens/#shape=Triangle&phenomenon=Hovering) differ from [lights in formation](https://brandonsstewart.com/aliens/#phenomenon=Formation&q=light). To find the 118 observations the GEP research group classified as unidentified, [search that collection](https://brandonsstewart.com/aliens/#source=GEP&q=unidentified).

## Run locally

Use Node.js 24 and npm. The repository includes the data snapshots, maps, media and fonts. No API keys, database, Ruby installation or account are required.

```sh
npm ci
npm run dev
```

Open the address printed by Vite, usually [localhost:5173/aliens/](http://localhost:5173/aliens/). The configured base path matches this repository’s GitHub Pages address. Set `base` in [vite.config.ts](vite.config.ts) if the repository name changes.

## Test the release

```sh
npm test
npm run build
npm run test:browser
```

The browser tests start a temporary Vite preview of `dist/` under `/aliens/`. They use installed Chrome on macOS. On Linux or Windows, install Chromium first with `npx playwright install chromium`. Linux hosts may also need the dependencies installed by `npx playwright install --with-deps chromium`. Run `npm run preview` to inspect the build yourself.

## Publish a release

The two sites share one manual release. **Push your tested commit to `master` and run [Publish observatory](https://github.com/boveus/aliens/actions/workflows/pages.yml) on `master`.** A push by itself leaves the live versions alone. The Pages source is already configured for GitHub Actions.

1. Choose **Run workflow** → **master** → **Run workflow**. The [workflow](.github/workflows/pages.yml) runs the tests and builds the site, verifies the desktop and mobile views, then publishes to [the standalone site](https://boveus.github.io/aliens/). Wait for both jobs to succeed.
2. The [photography workflow](https://github.com/boveus/blog/blob/master/.github/workflows/deploy.yml) checks successful manual releases every 15 minutes. It takes the commit SHA from the successful run, rebuilds that revision and serves it at [brandonsstewart.com/aliens/](https://brandonsstewart.com/aliens/). The gallery owns the root domain, DNS and CNAME. Routine releases need no gallery edits, shared personal token or DNS changes.
3. To confirm the update, compare `aliens.sha` in [the live release marker](https://brandonsstewart.com/site-releases.json) with the successful run’s commit. The [domain workflow history](https://github.com/boveus/blog/actions/workflows/deploy.yml) shows scheduled checks and deployments. A scheduled run with unchanged versions skips the build.

GitHub [can delay scheduled runs and disables public schedules after 60 days of repository inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Allow time for the check and deployment. If the schedule is disabled, re-enable **Deploy to GitHub Pages** under the photography repository’s Actions tab. A manual run of that workflow can also pick up the current releases immediately.

For a rollback, revert the unwanted change in Aliens, push to `master` and start a **new** Publish observatory run. The domain keeps the highest published run number, so rerunning an older job cannot roll it back. Failed builds and unpublished commits do not advance the domain marker.

To check a live release, run the tests from the matching commit.

```sh
BASE_URL=https://boveus.github.io/aliens/ npm run test:browser
BASE_URL=https://brandonsstewart.com/aliens/ npm run test:browser
```

For a fresh repository, set **Settings → Pages → Source** to **GitHub Actions** and enable Actions before publishing. See the [custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [manual run instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

## Data maintenance and attribution

Use [the manual refresh guide](docs/refresh.md) for the optional Python environment, downloads, validation and change report. `npm run refresh -- --dry-run` previews an update. Review the results before installing the snapshot and publishing. Builds always read the committed files. Source imports and observatory releases remain manual. The domain follows successful releases.

- [Collection coverage, sources, licenses and the shape and phenomenon vocabulary](docs/sources.md)
- [Project Blue Book and UK Ministry of Defence data](docs/archive.md)
- [Case selection, source links and release dates](docs/cases.md)
- [Evidence sources, image credits and reuse terms](docs/evidence.md)
- [Astronomy, city lookup, launch and fireball catalogs](docs/sky.md)

The base map uses [Natural Earth shaded relief](https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip), reduced to 7,200 pixels wide and encoded as JPEG, and [Natural Earth boundaries](https://www.naturalearthdata.com/about/terms-of-use/) from `world-atlas/countries-50m.json`. State boundaries use [US Atlas](https://github.com/topojson/us-atlas) `states-10m.json` from the US Census Bureau. The build writes software and font licenses to `dist/notices.txt`.

The app has no submission backend or tracking scripts. The investigator’s inputs stay in the browser. Archive filters and public report IDs appear in shareable URL fragments. External evidence, videos and the optional NUFORC reporting link open separately. Hosting providers can log normal web requests. The former Rails runtime, database configuration and original CSV are excluded from the build. Any historical hosting account and database are managed separately.
