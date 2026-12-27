import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import catalogs from '../src/catalogs.json' with { type: 'json' }
import {
  dateText,
  mapped,
  validTime,
  year,
  shapes,
  phenomena,
  indexText,
  matches,
  type Case,
  type Sighting,
} from '../src/model.ts'
import type { EventSnapshot, PlaceSnapshot, StarRow } from '../src/sky-core.ts'

const published = fileURLToPath(new URL('../public/data', import.meta.url))
const directory = process.env.ALIENS_DATA_DIR || published
function load<T>(name: string): T {
  const text = readFileSync(join(directory, name + '.json'), 'utf8')
  assert.ok(!/nuforc|herokuapp|kaggle\.com/i.test(text), 'Unexpected legacy reference in ' + name)
  return JSON.parse(text)
}
type Credit = { license: string; notice: string; credit: string }
type Notes = Record<string, string>
const descriptions: Notes = {}
const archive = catalogs.flatMap(({ name, accounts, prefix }) => {
  const input = load<Sighting[] | (Credit & { records: Sighting[] })>(name)
  const records = Array.isArray(input) ? input : input.records
  if (accounts) {
    const file = load<Notes | (Credit & { descriptions: Notes })>(accounts)
    const notes = typeof file.descriptions === 'object' ? file.descriptions : (file as Notes)
    const ids = new Set(records.map((r) => r.id))
    for (const [id, note] of Object.entries(notes)) {
      assert.ok(ids.has(id) && (!prefix || id.startsWith(prefix)) && note.trim(), id)
      descriptions[id] = note
    }
  }
  return records
})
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
  assert.equal(load<Sighting[]>('archive').length, blueBook.length + ministry.length)
  assert.ok(blueBook.length >= 10000 && ministry.length >= 2700)
  for (const row of byId.values()) {
    assert.ok(row.place && row.country && row.shape && row.source)
    assert.match(row.id, /^[a-z0-9-]+$/i)
    assert.equal(new URL(row.url).protocol, 'https:')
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
  assert.equal(Object.keys(descriptions).filter((id) => id.startsWith('mod-')).length, ministry.length)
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

test('Every year in the survey has sourced records, including years with sparse coverage', () => {
  const years = new Set(archive.map(year))
  for (let i = 1942; i <= 2026; i++) assert.ok(years.has(i), String(i))
  for (const [source, host, minimum] of [
    ['GEP', 'zenodo.org', 1600],
    ['Spanish Air Force', 'bibliotecavirtual.defensa.gob.es', 53],
    ['Royal Australian Air Force', 'documents.theblackvault.com', 229],
    ['UK National Archives', 'cdn.nationalarchives.gov.uk', 13],
    ['Argentine Air Force', 'www.argentina.gob.ar', 400],
  ] as const) {
    const subset = archive.filter((r) => r.source === source)
    assert.ok(subset.length >= minimum, source)
    for (const r of subset) assert.equal(new URL(r.url).hostname, host)
  }
  assert.equal(byId.get('tna-air-14-2800')?.date, '1943-12')
  assert.equal(byId.get('es-BMDB20160068870')?.date, '1970-06-16')
  assert.equal(byId.get('ciae-2021-006')?.date, '2011-11-27')
  assert.equal(byId.get('raaf-1973-41-1a')?.date, '1973-01-03')
  for (const r of archive.filter((r) => r.id.startsWith('ciae-'))) {
    assert.equal(new URL(r.url).hash, '#page=' + Number(r.id.split('-')[2]))
    assert.ok(descriptions[r.id])
  }
})

test('GEP records preserve credits, case references and uncertainty in assessments and times', () => {
  for (const key of ['gep', 'gep-descriptions']) {
    const data = load<Credit>(key)
    assert.match(data.credit, /10\.5281\/zenodo\.24769716/)
    assert.match(data.notice, /Modified/)
    assert.match(data.license, /CDLA-Permissive-1\.0/)
  }
  for (const row of archive.filter((r) => r.source === 'GEP')) {
    assert.ok(['Unidentified', 'Insufficient data', 'Unclassified'].includes(row.assessment!))
    assert.equal(row.id, 'gep-' + row.reference!.toLowerCase().replaceAll(' ', '-'))
  }
  assert.equal(byId.get('gep-20151215-a')?.assessment, 'Insufficient data')
  assert.equal(byId.get('gep-20230611-b')?.time, null)
  assert.equal(byId.get('gep-19760612-a')?.time, null)
  assert.ok(!byId.has('gep-19920919-a'))
  assert.ok(!descriptions['gep-20110519-c'])
  assert.ok(indexText(byId.get('gep-20130725-a')!).includes('20130725 a'))
})

test('Shapes describe geometry and can be combined with independent phenomena filters', () => {
  for (const row of byId.values()) {
    assert.ok(shapes.includes(row.shape), row.id)
    const tags = row.phenomena ?? []
    assert.deepEqual(
      tags,
      phenomena.filter((x) => tags.includes(x)),
      row.id,
    )
  }
  const row = byId.get('gep-20130725-a')!
  assert.equal(row.shape, 'Triangle')
  assert.deepEqual(row.phenomena, ['Light', 'Hovering'])
  const filters = {
    country: '',
    day: '',
    shape: 'Triangle',
    phenomenon: 'Hovering',
    source: '',
    q: '',
    start: 1942,
    end: 2026,
  }
  assert.ok(matches(row, indexText(row), filters, ['light']))
  assert.ok(!matches(row, indexText(row), { ...filters, phenomenon: 'Trail' }, []))
  assert.ok(!matches(row, indexText(row), { ...filters, shape: 'Sphere' }, []))
  assert.equal(byId.get('mod-2005-02-55')?.shape, 'Unknown')
  assert.deepEqual(byId.get('mod-2005-02-55')?.phenomena, ['Light', 'Formation'])
})

test('US supplements preserve coarse dates and context pins', () => {
  assert.equal(byId.get('us-asrs-346083')?.date, '1996-08')
  assert.equal(byId.get('us-ohare-2006')?.window?.kind, 'estimated')
  assert.equal(byId.get('dow-uap-d174-pair')?.date, '2009-07')
  assert.equal(mapped(byId.get('dow-uap-d174-pair')!), false)
  assert.equal(validTime(byId.get('faa-uas-20201226-rome')!), false)
  assert.equal(byId.get('fbi-uap-pr007')?.date, '2026')
  assert.equal(mapped(byId.get('fbi-uap-pr004')!), false)
  assert.equal(validTime(byId.get('faa-uas-20250512-bos')!), false)
  assert.ok(validTime(byId.get('alien-tavern-1')!))
})

test('US additions for 1996–2020 retain references, partial dates and viewing precision', () => {
  const batches = ['us-aviation', 'us-investigations', 'us-accounts']
  const rows = batches.flatMap((key) => load<Sighting[]>(key))
  assert.ok(rows.length >= 64)
  for (const r of rows) {
    assert.ok(
      byId.has(r.id) && r.country === 'United States' && r.reference && r.note && r.timeBasis,
      r.id,
    )
    assert.ok(year(r) >= 1996 && year(r) <= 2020, r.id)
    if (mapped(r)) assert.ok(r.locationBasis, r.id)
    if (r.contextOnly) assert.ok(mapped(r) && !validTime(r), r.id)
  }
  assert.equal(byId.get('us-asrs-795848')?.date, '2008-07')
  assert.equal(byId.get('dow-uap-pr113')?.date, '1996')
  assert.equal(byId.get('us-vbg-gate')?.shape, 'Unknown')
  assert.equal(byId.get('us-vbg-flightline')?.date, '2003-10')
  assert.equal(byId.get('us-az-overflight-2018')?.date, '2018-02-24')
  const cudahy = byId.get('us-la-2020-12-27')!
  assert.ok(cudahy.estimatedTime && validTime(cudahy))
})

test('FAA reports retain source files, conservative clocks and reviewed exclusions', () => {
  const reports = archive.filter((r) => r.id.startsWith('faa-237uap'))
  assert.ok(reports.length >= 285)
  const files = new Set<string>()
  const addFile = (url: string) => {
    assert.match(
      url,
      /^https:\/\/catalog\.archives\.gov\/medialz\/electronic-records\/rg-615\/493468575\/237UAP\d{5}\.pdf$/,
    )
    assert.ok(!files.has(url), url)
    files.add(url)
  }
  for (const r of reports) {
    assert.equal(r.country, 'United States')
    assert.equal(r.id, 'faa-' + r.reference!.toLowerCase())
    assert.ok(r.note && r.timeBasis && r.url.endsWith('/' + r.reference + '.pdf'))
    assert.doesNotMatch(r.note!, /@|\d{3}-\d{4}|\b[A-Z]{3}\d{2,}\b/)
    addFile(r.url)
    if (r.evidenceUrl?.endsWith('.pdf')) addFile(r.evidenceUrl)
    if (r.time) assert.ok(r.estimatedTime && validTime(r) && /Estimated/.test(r.timeBasis!))
  }
  assert.ok(files.size >= 404)
  const gallup = cases.find((r) => r.id === 'case-gallup')!.further!
  for (const { url } of gallup) if (url.includes('493468575/')) addFile(url)
  for (const code of [119, 120, 121]) assert.ok([...files].some((url) => url.endsWith(code + '.pdf')))
  const report = (n: number) => byId.get('faa-237uap' + String(n).padStart(5, '0'))
  for (const code of [11, 70, 119, 120, 121, 285, 298]) assert.equal(report(code), undefined)
  assert.equal(report(1)?.date, '2007-02-20')
  assert.equal(report(68)?.date, '2021-09-11')
  assert.equal(report(73)?.date, '2021-11-26')
  assert.equal(report(148)?.time, '04:07')
  assert.ok(report(148)?.evidenceUrl?.endsWith('237UAP00447.pdf'))
  assert.equal(report(293)?.date, '2023-08-26')
  assert.equal(report(340)?.region, 'Tennessee')
  assert.equal(report(340)?.time, null)
  assert.equal(mapped(report(134)!), false)
  assert.equal(mapped(report(203)!), false)
})
