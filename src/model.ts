export type ObservationWindow = {
  start: string
  end: string
  kind: 'observed' | 'estimated'
  anchor?: string
  label?: string
}
export type Sighting = {
  window?: ObservationWindow
  times?: string[]
  locationBasis?: string
  timeBasis?: string
  estimatedTime?: boolean
  contextOnly?: boolean
  evidenceUrl?: string
  original?: Sighting
  related?: { id: string; reason: string }[]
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
  phenomena?: string[]
  assessment?: string
  reference?: string
  note?: string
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
  phenomenon: string
  start: number
  end: number
  day: string
  access?: string
}
export const shapes = [
  'Circle',
  'Sphere',
  'Disc',
  'Oval',
  'Triangle',
  'Cone',
  'Cigar',
  'Rectangle',
  'Diamond',
  'Irregular',
  'Unknown',
]
export const phenomena = ['Light', 'Formation', 'Fireball', 'Flash', 'Trail', 'Hovering', 'Sound']
export function primaryTag(r: Sighting) {
  if (r.shape !== 'Unknown') return r.shape
  // Prefer a more specific phenomenon when a generic light is also reported.
  return r.phenomena?.find((tag) => tag !== 'Light') ?? r.phenomena?.[0] ?? 'Unknown'
}
export const tagLabel = (tag: string) =>
  tag === 'Cigar' ? 'Cigar / cylinder' : tag === 'Unknown' ? 'Unspecified' : tag
export function tagSummary(r: Sighting) {
  const count = Number(r.shape !== 'Unknown') + (r.phenomena?.length ?? 0)
  return tagLabel(primaryTag(r)) + (count > 1 ? ' +' + (count - 1) : '')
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
      tagLabel(r.shape),
      r.phenomena?.join(' '),
      r.reference,
      r.note,
      r.assessment,
      r.date,
      isCase(r) ? [r.title, r.summary, r.evidence, r.status].join(' ') : '',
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
export const accessOptions = {
  mapped: 'Mapped sightings',
  replay: 'Sky replay available',
  window: 'Observation window',
  related: 'Possible connections',
}
export function matches(r: Sighting, text: string, f: Filters, words: string[]) {
  return (
    (!f.country || f.country === r.country) &&
    (!f.source || f.source === r.source) &&
    (!f.shape || f.shape === r.shape) &&
    (!f.phenomenon || !!r.phenomena?.includes(f.phenomenon)) &&
    (!f.access ||
      (f.access === 'mapped' && mapped(r)) ||
      (f.access === 'related' && !!r.related?.length) ||
      (validTime(r) && (f.access === 'replay' || (f.access === 'window' && !!r.window)))) &&
    (!f.day || f.day === r.date) &&
    words.every((w) =>
      /^(?:us|usa|u\.s\.(?:a\.?)?)$/.test(w) ? r.country === 'United States' : text.includes(w),
    )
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
  return mapped(r) && !r.contextOnly && r.date.length === 10 && !!r.time && !!r.zone
}
export function periodFilter(rows: Sighting[], f: Filters) {
  return rows.filter((r) => year(r) >= f.start && year(r) <= f.end)
}
export function rangeLabel(start: number, end: number) {
  return start === end ? String(start) : start + ' – ' + end
}
