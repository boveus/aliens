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

export function compareEvents(events: SkyEvent[], location: Location, ms: number) {
  const matches = []
  for (const e of events) {
    const minutes = (Date.parse(e.date + 'T' + e.time + ':00Z') - ms) / 60000
    if (Math.abs(minutes) > 60) continue
    const km = distance(location, e)
    if (km <= 1500) matches.push({ ...e, km, minutes })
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
