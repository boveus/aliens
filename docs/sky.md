# Sky investigator

The investigator calculates an overhead sky for a location and local time. The first example shows Cocoa Beach on September 15, 2021 at 8:05 p.m. Eastern time, three minutes after the Inspiration4 launch. The launch catalog gives its UTC date as September 16.

The chart puts north at the top, east on the left, the horizon at the outer ring and the zenith at the center. A single-time reconstruction steps by 30 minutes. The browser asks which offset to use for a repeated clock time and rejects a skipped time. Local time rules, particularly before 1970, can be uncertain.

## What the comparison means

- The [Astronomy Engine](https://github.com/cosinekitty/astronomy) library calculates apparent directions and altitudes for the Sun, Moon and five bright planets at sea level. Weather, glare and terrain affect visibility. Marker sizes and the orientation of the Moon phase icon are illustrative.
- The [HYG v4.0 star catalog](https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT) by David Nash supplies the positions of 2,865 stars through magnitude 5.5. We rounded the J2000 coordinates and kept only position and magnitude. The adapted `sky-stars.json` is available under the same [CC BY-SA 4.0 license](https://creativecommons.org/licenses/by-sa/4.0/). The chart rotates this catalog to the local horizon and omits proper motion. Stars can appear on the chart even in daylight.
- The [GeoNames cities1000 extract](https://download.geonames.org/export/dump/readme.txt) supplies 172,513 place names with approximate city centers, administrative areas and time zones. The places file sorts by population and rounds positions to four decimals. Credit [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rural observers can enter coordinates and select their time zone directly.
- [Jonathan McDowell’s General Catalog of Artificial Space Objects](https://planet4589.org/space/gcat/) provides 7,368 orbital and deep space launch attempts from October 1957 through December 2026. The snapshot uses the December 24, 2026 lists under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The importer joins the launch pad or site coordinates, excludes missing or uncertain times and skips pad aborts and explosions. Ground distance is to the origin of the launch. A rocket’s later path may vary substantially.
- [NASA/JPL CNEOS](https://cneos.jpl.nasa.gov/fireballs/) provides 888 fireball detections with recorded locations from April 1988 through October 2026. The time and location describe peak brightness. Energy values use the estimated impact energy in kilotons of TNT. Sensor coverage is incomplete and reporting can lag. The chart cannot rule out an unrecorded event.

## Comparing an interval

Choose **Add an end time** to reconstruct a window. An earlier end means the next calendar day. Start and end must differ. A skipped or ambiguous boundary needs correction. An interval that crosses a daylight saving change follows elapsed minutes, so the local clock can jump or repeat. The displayed UTC offset distinguishes those minutes. The chart opens at the best supported evidence time and has one-minute controls, a slider and shortcuts to both ends. Separate clocks such as the two Leeds reports use individual buttons.

**Compare altitudes across the window** checks the Sun, Moon and planets every minute for windows up to two hours. Longer ranges use a step of the duration in minutes divided by 120 and rounded up. Both endpoints and the evidence minute are always included. High is the highest sampled elevation. The chart itself is available at every minute.

The investigator checks these two event catalogs for records within one hour and 1,500 km of the selected observation. A single search spans the entire interval, including both ends, plus an hour on either side. Each matching catalog entry appears once. Outside matches show the time to the nearest boundary. This is a broad search window. Proximity alone cannot identify an object. The calculation uses UTC to minute precision, with local time interpreted using the selected place’s time zone. Events are dated by the observation, never by the date the file was updated.

The browser loads static files from this site. City lookup, location and time calculations all run on the device. The reporting link opens NUFORC separately, without filling out a form or forwarding the location. No third-party API request is needed during a search.

## Manual refresh

The app reads three checked-in files from `public/data`. Building or serving the site never runs the downloader. Follow the [manual refresh guide](refresh.md) to update all files and counts together.

```sh
npm run refresh
npm test
```

The script downloads public source files one at a time to `.cache/sky`. It checks the [JPL API](https://ssd-api.jpl.nasa.gov/doc/fireball.html) version, event counts, dates, locations and reference events, then prints the change in row counts before replacing the three files. Respect [JPL’s fair use policy](https://ssd-api.jpl.nasa.gov/doc/index.php) and reuse cached inputs if sources have not changed.

To reproduce the same output offline from the existing cache in a separate folder, run the following command.

```sh
ALIENS_DATA_DIR=.cache/sky/review python3 scripts/sky-data.py --cached
ALIENS_DATA_DIR=.cache/sky/review node --experimental-strip-types --test tests/sky.test.ts
```

Before a release, check the reported changes and event dates against the source pages. Update the counts and attribution notes above. The `updated` field records the UTC retrieval date of the comparison snapshot. The last recorded event may be much earlier. Reports outside the catalog date ranges still have a calculated sky.
