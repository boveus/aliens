import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateSky,
  citySearch,
  compareEvents,
  distance,
  expandEvents,
  localTime,
  normalized,
  timesFor,
} from '../src/sky-core.ts'

function snapshot(name: string) {
  const file = process.env.ALIENS_DATA_DIR
    ? join(process.env.ALIENS_DATA_DIR, name)
    : new URL('../public/data/' + name, import.meta.url)
  return JSON.parse(readFileSync(file, 'utf8'))
}
const events = expandEvents(snapshot('sky-events.json'))
const zone = 'America/New_York'
const observer = { place: 'Wallops Island', zone, lat: 37.83, lon: -75.49 }

test('Local times distinguish daylight saving gaps from repeated hours', () => {
  assert.equal(timesFor('2025-03-09', '02:30', zone).length, 0)
  const [first, second] = timesFor('2025-11-02', '01:15', zone)
  assert.deepEqual([first.offset, second.offset], ['-04:00', '-05:00'])
  assert.equal(second.epochMilliseconds - first.epochMilliseconds, 3600000)
  assert.equal(timesFor('2025-03-09', '03:01', zone).length, 1)
})

test('Wallops local date crosses UTC midnight and finds the LADEE launch', () => {
  const when = timesFor('2013-09-06', '23:30', zone)[0].epochMilliseconds
  assert.deepEqual(localTime(when, 'UTC'), { date: '2013-09-07', time: '03:30' })
  const [launch] = compareEvents(events, observer, when)
  assert.match(launch.name, /LADEE/)
  assert.equal(launch.minutes, -3)
  assert.ok(launch.km < 1)
})

test('Chelyabinsk fireball in the source snapshot and matching window', () => {
  const site = { place: 'Chelyabinsk', lat: 55.16, lon: 61.4, zone: 'Asia/Yekaterinburg' }
  const ms = Date.parse('2013-02-15T03:20:00Z')
  const matches = compareEvents(events, site, ms)
  assert.ok(matches.some((event) => event.type === 'Fireball' && event.km < 100))
  assert.ok(!compareEvents(events, site, ms + 61 * 60000).some((event) => event.type === 'Fireball'))
  assert.ok(!compareEvents(events, observer, ms).some((event) => event.type === 'Fireball'))
  assert.ok(distance({ lat: 0, lon: 179.9 }, { lat: 0, lon: -179.9 }) < 23)
})

test('Snapshots have valid coordinates and UTC minutes', () => {
  for (const event of events) {
    assert.ok(Math.abs(event.lat) <= 90 && Math.abs(event.lon) <= 180)
    assert.ok(Number.isFinite(Date.parse(event.date + 'T' + event.time + 'Z')))
  }
})

test('GeoNames city selection preserves homonyms and local time zones', () => {
  const places = snapshot('sky-places.json')
  const keys = places.cities.map(([name]: string[]) => normalized(name))
  const candidates = citySearch(places, keys, 'blairgowrie')
  assert.ok(candidates.some((p) => p.zone === 'Europe/London' && p.lat > 55))
  assert.ok(candidates.some((p) => p.zone === 'Australia/Melbourne' && p.lat < 0))
  assert.ok(citySearch(places, keys, 'sao paulo').some((p) => p.place.startsWith('São Paulo,')))
})

test('High Arctic daylight and darkness still yield a complete sky', () => {
  const site = { place: 'Longyearbyen', lat: 78.22, lon: 15.65, zone: 'Arctic/Longyearbyen' }
  const june = calculateSky(site, new Date('2025-06-21T00:00Z'))
  const december = calculateSky(site, new Date('2025-12-21T00:00Z'))
  assert.equal(june.light, 'Daylight')
  assert.equal(december.light, 'Night')
  for (const p of december.positions)
    assert.ok(Math.abs(p.altitude) <= 90 && p.azimuth >= 0 && p.azimuth <= 360)
})

test('The example compares a bright planet with the launch on the same evening', () => {
  const location = { place: 'Cocoa Beach', zone, lat: 28.3206, lon: -80.6092 }
  const time = timesFor('2021-09-15', '20:05', location.zone)[0].epochMilliseconds
  const sky = calculateSky(location, new Date(time))
  assert.equal(sky.brightest?.name, 'Venus')
  assert.ok(sky.brightest && sky.brightest.azimuth > 225 && sky.brightest.azimuth < 247.5)
  assert.match(compareEvents(events, location, time)[0].name, /Inspiration4/)
})
