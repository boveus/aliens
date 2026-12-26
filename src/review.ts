import { mapped, validTime, year, type Sighting } from './model.ts'

export type Review = Partial<
  Pick<
    Sighting,
    | 'date'
    | 'time'
    | 'window'
    | 'times'
    | 'timeBasis'
    | 'locationBasis'
    | 'lat'
    | 'lon'
    | 'zone'
    | 'contextOnly'
    | 'shape'
    | 'phenomena'
    | 'note'
    | 'evidenceUrl'
  >
>
type Patches = Record<string, Review>
export type ReviewFile = Patches | { reviews: Patches; credit: string }
export type Suggestions = Record<string, { id: string; reason: string }[]>

export function applyReviews(rows: Sighting[], files: ReviewFile[]): Sighting[] {
  const byId = new Map(rows.map((r) => [r.id, r]))
  for (const file of files) {
    const reviews = (typeof file.credit === 'string' ? file.reviews : file) as Patches
    for (const [id, patch] of Object.entries(reviews)) {
      const original = byId.get(id)
      if (!original || original.original) throw new Error('Unmatched or duplicate review ' + id)
      byId.set(id, { ...original, ...patch, original })
    }
  }
  return [...byId.values()]
}

export function coverageSince2010(rows: Sighting[]) {
  const recent = rows.filter((r) => year(r) >= 2010)
  const summarize = (entries: Sighting[]) => ({
    reports: entries.length,
    countries: [...new Set(entries.map((r) => r.country).filter((c) => c && c !== 'Unknown'))].sort(),
  })
  return {
    search: summarize(recent),
    map: summarize(recent.filter(mapped)),
    replay: summarize(recent.filter(validTime)),
  }
}

export function locationBasis(r: Sighting) {
  if (!mapped(r)) return 'Location unavailable on map'
  if (r.locationBasis) return r.locationBasis
  if (r.id.startsWith('case-'))
    return 'Approximate area of the incident. The exact viewpoint may differ.'
  return 'Estimated town center from the named locality. The observer’s exact position is unknown.'
}
