import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { dateText, mapped, validTime, type Case, type Sighting } from '../src/model.ts'
import type { EventSnapshot, PlaceSnapshot, StarRow } from '../src/sky-core.ts'

const published = fileURLToPath(new URL('../public/data', import.meta.url))
const directory = process.env.ALIENS_DATA_DIR || published
function load<T>(name: string): T {
  const text = readFileSync(join(directory, name + '.json'), 'utf8')
  assert.ok(!/nuforc|herokuapp|kaggle\.com/i.test(text), 'Unexpected legacy reference in ' + name)
  return JSON.parse(text)
}
const archive = load<Sighting[]>('archive')
const descriptions = load<Record<string, string>>('descriptions')
const cases = load<Case[]>('cases')
const byId = new Map([...archive, ...cases].map((row) => [row.id, row]))
const blueBook = archive.filter((r) => r.source === 'Project Blue Book')
const ministry = archive.filter((r) => r.source === 'UK Ministry of Defence')

function checkDate(date: string) {
  assert.match(date, /^\d{4}(-\d{2}(-\d{2})?)?$/)
  const iso = date + '2000-01-01'.slice(date.length)
  assert.equal(new Date(iso).toISOString().slice(0, 10), iso)
}

test('Every archived file and featured case has a unique stable ID and a usable source', () => {
  assert.equal(byId.size, archive.length + cases.length)
  assert.equal(archive.length, blueBook.length + ministry.length)
  assert.ok(blueBook.length >= 10000 && ministry.length >= 2700)
  for (const row of byId.values()) {
    assert.ok(row.place && row.country && row.shape && row.source)
    checkDate(row.date)
    if (row.time !== null) assert.match(row.time, /^([01]\d|2[0-3]):[0-5]\d$/)
    if (mapped(row)) {
      assert.ok(Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180 && row.zone, row.id)
    } else {
      assert.equal(row.lat, null)
      assert.equal(row.lon, null)
    }
    if (row.date.length < 10 || !mapped(row) || row.time === null) assert.equal(validTime(row), false)
  }
})

test('Blue Book dates stay at month or year precision, with no invented times or shapes', () => {
  for (const row of blueBook) {
    assert.match(row.id, /^bb-\d+$/)
    assert.equal(row.url, 'https://catalog.archives.gov/id/' + row.id.slice(3))
    assert.ok(row.date.length === 7 || row.date.length === 4)
    assert.equal(row.time, null)
    assert.equal(row.shape, 'Unknown')
  }
  const record = byId.get('bb-28983926')!
  assert.deepEqual(
    [record.place, record.region, dateText(record.date)],
    ['Irondequoit', 'New York', 'Jul 1959'],
  )
  assert.ok(
    mapped(record) && Math.abs(record.lat - 43.213) < 0.02 && Math.abs(record.lon + 77.58) < 0.02,
  )
})

test('UK descriptions and page links stay attached to the correct reports', () => {
  assert.equal(Object.keys(descriptions).length, ministry.length)
  assert.equal(new Set(ministry.map((r) => r.date.slice(0, 4))).size, 13)
  for (const row of ministry) {
    assert.match(row.id, /^mod-\d{4}-\d{2}-\d{2}$/)
    const [, year, page] = row.id.split('-')
    assert.equal(row.date.slice(0, 4), year)
    assert.ok(descriptions[row.id].trim().length > 0)
    const url = new URL(row.url)
    assert.equal(url.origin, 'https://assets.publishing.service.gov.uk')
    assert.equal(url.hash, '#page=' + Number(page))
    if (row.place === 'Wymondham' && row.region === 'Norfolk' && mapped(row)) assert.ok(row.lon > 0)
  }
  const row = byId.get('mod-2009-01-15')!
  assert.deepEqual(
    [row.place, row.date, row.time, row.zone],
    ['Blairgowrie', '2009-01-01', '00:10', 'Europe/London'],
  )
  assert.equal(descriptions[row.id], 'Four bright orange lights in a group.')
  assert.ok(validTime(row) && mapped(row) && Math.abs(row.lat - 56.59) < 0.02)
  assert.equal(byId.get('mod-2009-01-13')!.time, null)
  assert.equal(byId.get('mod-2009-01-02')!.date, '2009-01')
  assert.equal(validTime(byId.get('mod-2009-17-03')!), false)
})

test('Related files are grouped under one curated incident, and releases keep the event date', () => {
  assert.ok(cases.length >= 12)
  const keys = cases.map((r) => [r.date, r.place, r.country].join('|').toLowerCase())
  assert.equal(new Set(keys).size, cases.length)
  for (const item of cases) {
    assert.match(item.id, /^case-[a-z0-9-]+$/)
    assert.ok(item.title && item.summary && item.evidence && item.assessment)
    assert.ok(['Explained', 'Inconclusive', 'Unresolved'].includes(item.status))
    const links = [item.url, ...(item.further ?? []).map((r) => r.url)]
    assert.equal(new Set(links).size, links.length)
    for (const link of links) assert.match(link, /^https:\/\/[\w.-]+\.(gov|mil|gov\.uk)\//)
  }
  const fort = cases.find((r) => r.id === 'case-fort-carson')!
  assert.equal(fort.date, '2022-02-15')
  assert.equal(fort.further?.length, 2)
  assert.equal(cases.filter((r) => r.place === 'Fort Carson').length, 1)
  assert.equal(byId.get('case-harare')!.time, null)
  assert.equal(mapped(byId.get('case-belgium')!), false)
})

test('Geographic, event and star snapshots have valid ranges and references', () => {
  const places = load<PlaceSnapshot>('sky-places')
  const events = load<EventSnapshot>('sky-events')
  const stars = load<{ stars: StarRow[]; updated: string; credit: string }>('sky-stars')
  for (const { updated } of [places, events, stars]) {
    checkDate(updated)
    assert.equal(updated.length, 10)
  }
  assert.ok(places.cities.length >= 100000 && places.zones.length >= 300)
  for (const [name, area, zone, lat, lon] of places.cities) {
    assert.ok(name && places.areas[area] && places.zones[zone], name)
    assert.ok(Number.isInteger(lat) && Math.abs(lat) <= 900000)
    assert.ok(Number.isInteger(lon) && Math.abs(lon) <= 1800000)
  }
  assert.ok(events.launches.length >= 6000 && events.fireballs.length >= 600)
  for (const records of [events.launches, events.fireballs]) {
    for (const [stamp, lat, lon, label] of records) {
      assert.ok(
        label &&
          Number.isFinite(lat) &&
          Math.abs(lat) <= 90 &&
          Number.isFinite(lon) &&
          Math.abs(lon) <= 180,
      )
      assert.equal(new Date(stamp + 'Z').toISOString().slice(0, 16), stamp)
    }
  }
  assert.match(stars.credit, /CC BY-SA 4\.0/)
  assert.ok(stars.stars.length >= 2000)
  for (const [ra, dec, mag] of stars.stars) {
    assert.ok(Number.isFinite(ra) && ra >= 0 && ra <= 24 && Number.isFinite(dec) && Math.abs(dec) <= 90)
    assert.ok(Number.isFinite(mag) && mag <= 5.5)
  }
})

test('The published snapshot date and counts agree with the delivered files', () => {
  const snapshot = load<{
    archivedOn: string
    records: number
    mapped: number
    descriptions: number
    launches: number
    fireballs: number
    cities: number
    stars: number
  }>('snapshot')
  checkDate(snapshot.archivedOn)
  assert.equal(snapshot.archivedOn.length, 10)
  const events = load<EventSnapshot>('sky-events')
  assert.equal(snapshot.records, archive.length)
  assert.equal(snapshot.mapped, archive.filter(mapped).length)
  assert.equal(snapshot.descriptions, Object.keys(descriptions).length)
  assert.equal(snapshot.launches, events.launches.length)
  assert.equal(snapshot.fireballs, events.fireballs.length)
  assert.equal(snapshot.cities, load<PlaceSnapshot>('sky-places').cities.length)
  assert.equal(snapshot.stars, load<{ stars: StarRow[] }>('sky-stars').stars.length)
})
