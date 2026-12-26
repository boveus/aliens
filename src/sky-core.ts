import { Temporal } from '@js-temporal/polyfill'
import { Body, Equator, Horizon, Illumination, Observer } from 'astronomy-engine'

export interface Location {
  place: string
  lat: number
  lon: number
  zone: string
}

export interface SkyEvent {
  type: 'Launch' | 'Fireball'
  name: string
  lat: number
  lon: number
  date: string
  time: string
  url: string
}

type RecordRow = [string, number, number, string]
export type EventSnapshot = { updated: string; launches: RecordRow[]; fireballs: RecordRow[] }
export type CityRow = [string, number, number, number, number]
export type PlaceSnapshot = { cities: CityRow[]; zones: string[]; areas: string[]; updated: string }
export type StarRow = [number, number, number]

export const launchSource = 'https://planet4589.org/space/gcat/web/launch/'
export const meteorSource = 'https://cneos.jpl.nasa.gov/fireballs/'

export function expandEvents(data: EventSnapshot): SkyEvent[] {
  return (['Launch', 'Fireball'] as const).flatMap((type) => {
    const rows = type === 'Launch' ? data.launches : data.fireballs
    const url = type === 'Launch' ? launchSource : meteorSource
    return rows.map(([stamp, lat, lon, name]) => ({
      name,
      lat,
      lon,
      type,
      url,
      date: stamp.slice(0, 10),
      time: stamp.slice(11),
    }))
  })
}

// Never let the computer's time zone, or an implicit DST adjustment, change a report.
export function timesFor(date: string, time: string, zone: string) {
  const clock = Temporal.PlainDateTime.from(date + 'T' + time)
  const options = (['earlier', 'later'] as const)
    .map((disambiguation) => clock.toZonedDateTime(zone, { disambiguation }))
    .filter((zoned) => zoned.toPlainDateTime().equals(clock))
  if (options.length === 2 && options[0].equals(options[1])) options.pop()
  return options
}

export function localTime(ms: number, zone: string) {
  const dt = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(zone)
  return {
    date: dt.toPlainDate().toString(),
    time: dt.toPlainTime().toString({ smallestUnit: 'minute' }),
  }
}

export function distance(a: Pick<Location, 'lat' | 'lon'>, b: Pick<Location, 'lat' | 'lon'>) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

// Resolve wall-clock boundaries once, then step through actual elapsed minutes.
// An earlier end means the next calendar day, which need not be 24 hours later.
export function resolveWindow(date: string, start: string, end: string, zone: string, anchor = start) {
  if (start === end) throw new RangeError('Choose different start and end times.')
  const next = Temporal.PlainDate.from(date).add({ days: 1 }).toString()
  function resolve(clock: string) {
    const choices = timesFor(end < start && clock < start ? next : date, clock, zone)
    if (choices.length !== 1)
      throw new RangeError(
        choices.length
          ? 'A window boundary occurs twice. Choose an unambiguous time or investigate each occurrence separately.'
          : 'Clocks skipped a time in this selection. Choose a different boundary.',
      )
    return choices[0]
  }
  const from = resolve(start),
    to = resolve(end),
    focus = resolve(anchor)
  if (focus.epochMilliseconds < from.epochMilliseconds || focus.epochMilliseconds > to.epochMilliseconds)
    throw new RangeError('The evidence time is outside the observation window.')
  return { from, to, focus, duration: from.until(to).total('minutes') }
}

export function compareEvents(events: SkyEvent[], location: Location, ms: number, end = ms) {
  const matches = []
  for (const e of events) {
    const stamp = Date.parse(e.date + 'T' + e.time + ':00Z')
    const minutes = (stamp - Math.max(ms, Math.min(end, stamp))) / 60000
    if (Math.abs(minutes) > 60) continue
    const km = distance(location, e)
    if (km <= 1500) matches.push({ ...e, km, minutes, inside: minutes === 0 })
  }
  return matches.sort((a, b) => Math.abs(a.minutes) - Math.abs(b.minutes) || a.km - b.km)
}

export function calculateSky(location: Location, instant: Date) {
  const observer = new Observer(location.lat, location.lon, 0)
  const bodies = [
    [Body.Sun, '#ffcb75'],
    [Body.Moon, '#ebf2ff'],
    [Body.Venus, '#ffeba0'],
    [Body.Jupiter, '#f6c292'],
    [Body.Mars, '#ff917b'],
    [Body.Saturn, '#d8c296'],
    [Body.Mercury, '#b6cdde'],
  ] as const
  const positions = bodies.map(([name, color]) => {
    const eq = Equator(name, instant, observer, true, true)
    const { altitude, azimuth } = Horizon(instant, observer, eq.ra, eq.dec, 'normal')
    return { name, color, altitude, azimuth }
  })
  const elevation = positions[0].altitude
  const light = elevation > 0 ? 'Daylight' : elevation > -18 ? 'Twilight' : 'Night'
  const brightest =
    elevation < -6
      ? positions
          .filter((p) => p.name !== Body.Sun && p.name !== Body.Moon && p.altitude >= 2)
          .map((p) => ({ ...p, magnitude: Illumination(p.name, instant).mag }))
          .sort((a, b) => a.magnitude - b.magnitude)[0]
      : undefined
  return { observer, light, positions, brightest }
}

// Short windows use every minute. Keep a bounded cost for day-long comparisons.
export function skyMotion(location: Location, window: ReturnType<typeof resolveWindow>) {
  const step = Math.max(1, Math.ceil(window.duration / 120))
  const offsets = new Set([0, window.from.until(window.focus).total('minutes'), window.duration])
  for (let i = step; i < window.duration; i += step) offsets.add(i)
  const samples = [...offsets]
    .sort((a, b) => a - b)
    .map((minute) => {
      const instant = new Date(window.from.epochMilliseconds + minute * 60000)
      return calculateSky(location, instant).positions
    })
  return {
    step,
    bodies: samples[0]
      .map(({ name, altitude }, i) => ({
        name,
        start: altitude,
        end: samples.at(-1)![i].altitude,
        highest: Math.max(...samples.map((sample) => sample[i].altitude)),
      }))
      .sort((a, b) => b.highest - a.highest),
  }
}

export function cityAt(data: PlaceSnapshot, [city, area, zone, lat, lon]: CityRow): Location {
  return {
    place: city + ', ' + data.areas[area],
    zone: data.zones[zone],
    lat: lat / 10000,
    lon: lon / 10000,
  }
}

export function normalized(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[.,]/g, '').trim()
}

export function citySearch(data: PlaceSnapshot, keys: string[], query: string): Location[] {
  const q = normalized(query)
  if (!q) return []
  const city = [],
    region = []
  for (let i = 0; i < keys.length; i++) {
    if (keys[i] === q) city.push(i)
    else if (keys[i].startsWith(q)) region.push(i)
    else if (q.startsWith(keys[i] + ' ') && normalized(cityAt(data, data.cities[i]).place).startsWith(q))
      city.push(i)
    if (city.length === 8) break
  }
  return [...city, ...region].slice(0, 8).map((i) => cityAt(data, data.cities[i]))
}
