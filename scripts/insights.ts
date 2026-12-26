import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import catalogs from '../src/catalogs.json' with { type: 'json' }
import reviews from '../src/reviews.json' with { type: 'json' }
import { mapped, validTime, type Sighting } from '../src/model.ts'
import { applyReviews, coverageSince2010 } from '../src/review.ts'
import { suggestions } from './related.ts'

const stage = process.env.ALIENS_DATA_DIR!
const published = 'public/data'
const file = (dir: string, name: string) => join(dir, name + '.json')
const load = (dir: string, name: string) => JSON.parse(readFileSync(file(dir, name), 'utf8'))

function read(dir: string) {
  const accounts: Record<string, string> = {}
  const rows: Sighting[] = catalogs.flatMap(({ name, accounts: table }) => {
    const data = load(dir, name)
    if (table) {
      const notes = load(dir, table)
      Object.assign(accounts, notes.descriptions ?? notes)
    }
    return data.records ?? data
  })
  const patches = reviews.map((name) => load(dir, name + '-review'))
  const records = [...applyReviews(rows, patches), ...load(dir, 'cases')]
  const coverage = coverageSince2010(records)
  return { patches, records, coverage, accounts }
}

const { patches, records, coverage, accounts } = read(stage)
const links = suggestions(records, accounts)
writeFileSync(file(stage, 'related'), JSON.stringify(links, null, 2) + '\n')
const losses: string[] = []
const changes: string[] = []
for (const [i, key] of reviews.entries()) {
  const name = key + '-review'
  const prior = existsSync(file(published, name)) ? load(published, name) : {}
  const before = prior.reviews ?? prior
  const after = patches[i].reviews ?? patches[i]
  const fields = new Map<string, number>()
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    for (const field of new Set([...Object.keys(before[id] ?? {}), ...Object.keys(after[id] ?? {})])) {
      const old = before[id]?.[field],
        updated = after[id]?.[field]
      if (JSON.stringify(old) === JSON.stringify(updated)) continue
      fields.set(field, (fields.get(field) ?? 0) + 1)
      if (old !== undefined)
        losses.push(`${id} ${field} · ${JSON.stringify(old)} → ${JSON.stringify(updated)}`)
    }
  }
  if (fields.size) changes.push(key + ' · ' + [...fields].map(([k, v]) => k + ' ' + v).join(', '))
}
// The saved country list also detects changes to hand-maintained catalogs already
// edited in the working tree when a refresh begins.
if (existsSync(file(published, 'snapshot'))) {
  const old: string[] = load(published, 'snapshot').mappedCountriesSince2010 ?? []
  const lost = old.filter((c) => !coverage.map.countries.includes(c))
  const added = coverage.map.countries.filter((c) => !old.includes(c))
  changes.push(
    'Recent map gains · ' + (added.join(', ') || 'none'),
    'Recent map losses · ' + (lost.join(', ') || 'none'),
  )
  if (lost.length) losses.push('Removed country coverage · ' + lost.join(', '))
}
const summary = {
  mappedTotal: records.filter(mapped).length,
  replayTotal: records.filter(validTime).length,
  replayWindows: records.filter((r) => r.window && validTime(r)).length,
  recentCountries: coverage.search.countries.length,
  recentMappedCountries: coverage.map.countries.length,
  recentReplayCountries: coverage.replay.countries.length,
  recentReports: coverage.search.reports,
  recentMapped: coverage.map.reports,
  recentReplay: coverage.replay.reports,
  suggestedPairs: Object.values(links).flat().length / 2,
}
console.log(
  JSON.stringify({ summary, changes, losses, mappedCountriesSince2010: coverage.map.countries }),
)
