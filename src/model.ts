export type Sighting = {
  id: string
  place: string
  region: string
  country: string
  source: string
  lat: number | null
  lon: number | null
  date: string
  time: string | null
  zone?: string
  shape: string
  url: string
}
export type Case = Sighting & {
  title: string
  status: 'Explained' | 'Unresolved' | 'Inconclusive'
  summary: string
  evidence: string
  assessment: string
  released?: string
  further?: { label: string; url: string }[]
}
export type EventPoint = {
  type: 'Launch' | 'Fireball'
  lat: number
  lon: number
  date: string
  time: string
  name: string
  url: string
}
export type Filters = {
  q: string
  country: string
  source: string
  shape: string
  start: number
  end: number
  day: string
}
export const mapped = (r: Sighting): r is Sighting & { lat: number; lon: number } =>
  Number.isFinite(r.lat) && Number.isFinite(r.lon)
export const compare = (a: Sighting, b: Sighting) =>
  b.date.localeCompare(a.date) ||
  (b.time ?? '').localeCompare(a.time ?? '') ||
  a.place.localeCompare(b.place) ||
  a.id.localeCompare(b.id)
export const isCase = (r: Sighting): r is Case => 'title' in r
export function normalized(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}
export const year = (r: { date: string }) => +r.date.slice(0, 4)
export function indexText(r: Sighting) {
  return normalized(
    [
      r.place,
      r.region,
      r.country,
      r.source,
      r.shape,
      r.date,
      isCase(r) ? [r.title, r.summary, r.evidence, r.assessment].join(' ') : '',
    ].join(' '),
  )
}
export function dateText(date: string, short = false) {
  const [y, m, d] = date.split('-')
  const month =
    m && ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m - 1]
  if (!month) return y
  return d ? (short ? `${+d} ${month} ${y}` : `${month} ${+d}, ${y}`) : month + ' ' + y
}
export function matches(r: Sighting, text: string, f: Filters, words: string[]) {
  return (
    (!f.country || f.country === r.country) &&
    (!f.source || f.source === r.source) &&
    (!f.shape || f.shape === r.shape) &&
    (!f.day || f.day === r.date) &&
    words.every((w) => text.includes(w))
  )
}
export function frequencies(rows: Sighting[], key: (r: Sighting) => string) {
  const counts = new Map<string, number>()
  for (const r of rows) {
    const k = key(r)
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...counts.entries()].sort(([a, n], [b, m]) => m - n || a.localeCompare(b))
}
export function validTime(r: Sighting) {
  return mapped(r) && r.date.length === 10 && !!r.time
}
export function periodFilter(rows: Sighting[], f: Filters) {
  return rows.filter((r) => year(r) >= f.start && year(r) <= f.end)
}
export function rangeLabel(start: number, end: number) {
  return start === end ? String(start) : start + ' – ' + end
}
