# Aliens · UFO observatory

Brandon Stewart’s original 2018 Rails experiment grew into an interactive atlas of UFO reports and a way to investigate the sky on a particular night. The site runs entirely in the browser. The [original project](https://github.com/boveus/aliens/tree/f60f1d80c361f5324cf33b46af958f9786c0f4fd) remains in Git history.

## Explore

- **Explorer** draws reports over shaded terrain. Select a point or cluster, press `/` to search, filter by source, shape, place or date, and play a range of years. The timeline skips years without matching records during playback. The Layers menu adds detected fireballs and launch sites by UTC year. Share a report with its link button.
- **Case files** brings together 12 investigations. Each separates what was observed from what investigators concluded. **Evidence** shows public documents, photographs, sensor views and previews for six officially hosted videos.
- **Analytics** uses the explorer’s filters. Select a place, date, source or shape to see the matching records on the map.
- **What did I see?** reconstructs the local sky and compares the time and place with recorded events. Try [Blairgowrie at 00:10 on New Year’s Day 2009](https://boveus.github.io/aliens/#id=mod-2009-01-15) and select **Reconstruct this sky**. Or start with [the Inspiration4 launch](https://boveus.github.io/aliens/#view=sky).

The new archive contains 12,997 dated US and UK records plus 12 featured cases. Of the 13,009 entries, 7,503 have an approximate map position. Some events generated multiple reports. Coverage varies by place and time. A gap in the archive cannot establish what appeared in the sky.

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

The observatory and photography gallery share a domain. The [photography deployment](https://github.com/boveus/blog/blob/master/.github/workflows/deploy.yml) serves the gallery at the root and builds one tested observatory commit into `dist/aliens/`. Both deployments use the same Vite base. The domain and its DNS records stay with the photography site.

1. Test the new observatory commit using the standalone deployment below.
2. In the photography deployment, set `ref` under **Check out the Aliens release** to the full SHA of that tested commit. Pushing the workflow change to `boveus/blog` on `master` deploys both sites. Subsequent gallery updates keep using that exact observatory version.
3. Check the [photography deployment run](https://github.com/boveus/blog/actions/workflows/deploy.yml) and confirm the gallery still loads at the root. Run the following command from this repository to check the observatory on the custom domain.

```sh
BASE_URL=https://brandonsstewart.com/aliens/ npm run test:browser
```

To roll back the custom-domain version, restore the previous observatory SHA in the photography workflow and redeploy. No change to gallery routes or domain settings is required.

### Standalone GitHub Pages deployment

1. Push the tested commit to `master` on [boveus/aliens](https://github.com/boveus/aliens). The [workflow file](.github/workflows/pages.yml) must be on the default branch. A push alone does not publish anything.
2. Once, open [Settings → Pages](https://github.com/boveus/aliens/settings/pages). Under **Build and deployment**, set **Source** to **GitHub Actions**. If Actions are disabled, enable the repository’s [Actions](https://github.com/boveus/aliens/actions) first.
3. Open [Actions → Publish observatory](https://github.com/boveus/aliens/actions/workflows/pages.yml), select **Run workflow**, choose **master**, then **Run workflow**. Approve the `github-pages` environment if the repository requires reviewers.
4. Wait for **check** and **publish** to turn green. The workflow installs locked dependencies, checks data and calculations, builds, runs desktop and mobile Chromium tests, and deploys only `dist/`. A failed pre-deployment check leaves the previous site online. The last step checks the published archive metadata.
5. Open [the published site](https://boveus.github.io/aliens/). Verify the live release with the same browser suite.

```sh
BASE_URL=https://boveus.github.io/aliens/ npm run test:browser
```

For a rollback, revert the faulty commit on `master` with `git revert <commit>`, push the revert and run **Publish observatory** again. To take the first release offline, use **Unpublish site** in Pages settings. The last workflow step runs after deployment, so check the live site if that step alone fails.

See GitHub’s [custom workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [manual run instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

## Data maintenance and attribution

Use [the manual refresh guide](docs/refresh.md) for the optional Python environment, downloads, validation and change report. `npm run refresh -- --dry-run` previews an update. Review the results before installing the snapshot and publishing. Builds always read the committed files. There is no scheduled import or automatic release.

- [Archive coverage, omissions, geographic matching and licensing](docs/archive.md)
- [Case selection, source links and release dates](docs/cases.md)
- [Evidence sources, image credits and reuse terms](docs/evidence.md)
- [Astronomy, city lookup, launch and fireball catalogs](docs/sky.md)

The base map uses [Natural Earth shaded relief](https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip), reduced to 7,200 pixels wide and encoded as JPEG, and [Natural Earth boundaries](https://www.naturalearthdata.com/about/terms-of-use/) from `world-atlas/countries-50m.json`. State boundaries use [US Atlas](https://github.com/topojson/us-atlas) `states-10m.json` from the US Census Bureau. The build writes software and font licenses to `dist/notices.txt`.

The app has no submission backend or tracking scripts. The investigator’s inputs stay in the browser. Archive filters and public report IDs appear in shareable URL fragments. External evidence, videos and the optional NUFORC reporting link open separately. Hosting providers can log normal web requests. The former Rails runtime, database configuration and original CSV are excluded from the build. Any historical hosting account and database are managed separately.
