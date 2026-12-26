import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import catalogs from '../src/catalogs.json' with { type: 'json' }
import firstPins from '../scripts/reviews/countries.json' with { type: 'json' }
import reviews from '../src/reviews.json' with { type: 'json' }
import { applyReviews, coverageSince2010, locationBasis, type Suggestions } from '../src/review.ts'
import { mapped, validTime, year, shapes, phenomena, type Sighting } from '../src/model.ts'
import { observationTimes, suggestions } from '../scripts/related.ts'

const dir = process.env.ALIENS_DATA_DIR || 'public/data'
const load = (name: string) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
const notes: Record<string, string> = {}
const raw = catalogs.flatMap(({ name, accounts }) => {
  const data = load(name)
  if (accounts) {
    const a = load(accounts)
    Object.assign(notes, a.descriptions ?? a)
  }
  return data.records ?? data
})
const records = applyReviews(
  raw,
  reviews.map((key) => load(key + '-review')),
)
const rows: Sighting[] = [...records, ...load('cases')]
const index = new Map(rows.map((r) => [r.id, r]))
const get = (id: string) => index.get(id)!
const links: Suggestions = load('related')

test('Review fields retain original attribution, coordinates and supported clocks', () => {
  assert.equal(records.length, raw.length)
  assert.throws(() => applyReviews(raw, [{ missing: { time: '01:00' } }]), /Unmatched/)
  const duplicate = { [raw[0].id]: { time: '09:45' } }
  assert.throws(() => applyReviews(raw, [duplicate, duplicate]), /duplicate/)
  for (const row of rows) {
    const prior = row.original
    if (prior) {
      for (const field of ['id', 'source', 'url', 'reference', 'place', 'country', 'region'] as const)
        assert.equal(row[field], prior[field])
      if (row.time !== prior.time) assert.ok(row.timeBasis, row.id)
      if (row.lat !== prior.lat) assert.ok(row.locationBasis, row.id)
    }
    if (row.evidenceUrl) assert.equal(new URL(row.evidenceUrl).protocol, 'https:')
    if (mapped(row)) {
      assert.ok(
        Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180 && row.zone && locationBasis(row),
        row.id,
      )
      new Intl.DateTimeFormat('en', { timeZone: row.zone })
    } else assert.equal(row.lon, null)
    assert.ok(
      shapes.includes(row.shape) && row.phenomena?.every((p) => phenomena.includes(p)) !== false,
      row.id,
    )
    if (row.window) {
      assert.ok(!row.times && row.time && row.timeBasis)
      assert.equal(row.window.anchor, row.time)
      assert.ok(['observed', 'estimated'].includes(row.window.kind))
    }
    if (validTime(row)) assert.ok(observationTimes(row).length, row.id)
  }
})

test('Pilot examples preserve ambiguity and distinguish separate clocks from continuous windows', () => {
  const k = get('mod-1997-01-10')
  assert.ok(validTime(k) && k.lat && Math.abs(k.lat - 52.42) < 0.01)
  assert.equal(k.original!.lat, null)
  assert.match(locationBasis(k), /Kessingland/)
  const leeds = get('mod-2008-03-03')
  assert.deepEqual(leeds.times, ['00:15', '01:20'])
  assert.equal(leeds.window, undefined)
  assert.equal(observationTimes(leeds).length, 2)
  const villa = get('ciae-2023-144')
  assert.equal(villa.time, '04:03')
  assert.deepEqual([villa.window!.start, villa.window!.end], ['03:40', '04:20'])
  assert.equal(villa.original!.time, null)
  assert.equal(get('ciae-2020-162').window!.end, '01:34')
  assert.equal(rows.filter((r) => r.id.startsWith('bb-') && validTime(r)).length, 9)
})

test('US coverage after 1995 includes a map pin every year after applying location reviews', () => {
  const us = rows.filter((r) => r.country === 'United States' && year(r) >= 1996)
  const mappedYears = new Set(us.filter(mapped).map(year))
  for (let y = 1996; y <= 2026; y++) assert.ok(mappedYears.has(y), String(y))
  assert.ok(us.length >= 325)
  assert.ok(us.filter(mapped).length >= 299)
  assert.ok(us.filter(validTime).length >= 101)
})

test('Recent coverage counts each country once including contextual pins and featured cases', () => {
  const summary = load('snapshot')
  const coverage = coverageSince2010(rows)
  assert.equal(summary.mappedTotal, rows.filter(mapped).length)
  assert.equal(summary.replayTotal, rows.filter(validTime).length)
  assert.equal(summary.replayWindows, rows.filter((r) => validTime(r) && r.window).length)
  for (const [metric, reports, countries] of [
    [coverage.search, summary.recentReports, summary.recentCountries],
    [coverage.map, summary.recentMapped, summary.recentMappedCountries],
    [coverage.replay, summary.recentReplay, summary.recentReplayCountries],
  ] as const) {
    assert.equal(metric.reports, reports)
    assert.equal(metric.countries.length, countries)
  }
  assert.deepEqual(coverage.map.countries, summary.mappedCountriesSince2010)
  assert.deepEqual(
    coverage.map.countries,
    Object.keys(firstPins).sort(),
    'Check the first qualifying pin in each country',
  )
  for (const [country, id] of Object.entries(firstPins)) {
    const row = get(id)
    assert.ok(row && mapped(row) && row.date >= '2010' && row.country === country, id)
  }
  const burgdorf = get('gep-20220803-a')
  assert.ok(validTime(burgdorf) && burgdorf.zone === 'Europe/Zurich')
  assert.match(burgdorf.evidenceUrl!, /2661321/)
  assert.match(load('international-review').license, /CDLA/)
  assert.match(locationBasis(get('case-etna')), /Landmark/)
  assert.equal(validTime({ ...get('case-etna'), date: '2018-12-30', time: '01:02' }), false)
  for (const id of ['gep-20160812-b', 'gep-20231120-a', 'gep-20240519-a', 'case-etna']) {
    assert.ok(mapped(get(id)) && !validTime(get(id)), id)
  }
  assert.equal(get('gep-20160812-b').original?.time, '22:00')
  assert.equal(get('gep-20160812-b').time, null)
  assert.ok(!mapped(get('gep-20150128-a')))
})

test('International additions distinguish confirmed explanations and unknown locations', () => {
  for (const row of load('international')) {
    assert.ok(row.note && row.url.startsWith('https:'))
    assert.ok(!mapped(row) || row.locationBasis)
    assert.ok(!validTime(row) || row.timeBasis)
    assert.ok(!raw.some((r) => r.id !== row.id && r.date === row.date && r.place === row.place))
  }
  assert.ok(!mapped(get('norad-yukon-20230211')))
  assert.ok(!validTime(get('jma-sendai-20200617')))
  assert.match(get('sefaa-santiago-20220106').assessment!, /Starlink/)
  assert.equal(
    new Date(observationTimes(get('atsb-oa2022-07042'))[0][0]).toISOString(),
    '2022-07-17T05:50:00.000Z',
  )
})

test('Every suggestion is reproducible and mutual, with both reports preserved', () => {
  assert.deepEqual(suggestions(rows, notes), links)
  assert.equal(Object.values(links).flat().length / 2, load('snapshot').suggestedPairs)
  for (const [id, others] of Object.entries(links)) {
    assert.ok(others.length > 0 && others.length <= 3)
    assert.equal(new Set(others.map((r) => r.id)).size, others.length)
    for (const item of others) {
      assert.notEqual(id, item.id)
      assert.ok(links[item.id].some((r) => r.id === id && r.reason === item.reason))
    }
  }
  assert.match(
    links['mod-2000-02-28'].find((r) => r.id === 'mod-2000-02-29')!.reason,
    /sphere, seahorse/,
  )
  assert.match(links['gep-20250826-a'][0].reason, /sequential lights/)
  assert.ok(!links['ciae-2015-008']?.some((r) => r.id === 'ciae-2023-088'))
  assert.ok(!links['raaf-1973-52-2']?.some((r) => r.id === 'raaf-1973-52-3'))
})

test('Two sources for the Chelyabinsk fireball agree to the minute. Generic wording cannot link records.', () => {
  // Document-level controls only. See docs/review.md. Both cite shared measurements.
  const esa: Sighting = {
    id: 'esa',
    source: 'ESA',
    place: 'Chelyabinsk',
    region: '',
    country: 'Russia',
    shape: 'Unknown',
    phenomena: ['Fireball'],
    date: '2013-02-15',
    time: '09:20',
    lat: 55.16,
    lon: 61.4,
    zone: 'Asia/Yekaterinburg',
    url: 'https://neo.ssa.esa.int/-/fireball-over-russia',
  }
  const nasa = {
    ...esa,
    id: 'jpl',
    source: 'NASA JPL',
    url: 'https://www.jpl.nasa.gov/news/additional-details-on-the-large-feb-15-fireball-over-russia/',
  }
  assert.equal(suggestions([esa, nasa], {}).esa[0].id, 'jpl')
  assert.deepEqual(suggestions([esa, { ...nasa, time: '10:00' }], {}), {})
  const generic = [esa, nasa].map((r) => ({
    ...r,
    phenomena: ['Light'],
    note: 'The case file examines a light.',
  }))
  assert.deepEqual(suggestions(generic, {}), {})
  assert.deepEqual(suggestions([esa, { ...nasa, time: null }], {}), {})
  assert.deepEqual(suggestions([esa, { ...nasa, lat: null, lon: null }], {}), {})
  assert.deepEqual(suggestions([esa, { ...nasa, times: ['08:20', '10:20'] }], {}), {})
  const interval = { ...nasa, window: { start: '09:10', end: '09:20', kind: 'estimated' as const } }
  assert.match(suggestions([esa, interval], {}).esa[0].reason, /overlap.*estimated/)
})
