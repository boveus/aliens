// Run at refresh time. No matching model, accounts or search index are sent to a server.
import { mapped, normalized, validTime, type Sighting } from '../src/model.ts'
import { distance, resolveWindow, timesFor } from '../src/sky-core.ts'
import type { Suggestions } from '../src/review.ts'

type Interval = [number, number]
export function observationTimes(row: Sighting): Interval[] {
  if (!validTime(row)) return []
  if (row.window) {
    const { start, end } = row.window
    const span = resolveWindow(row.date, start, end, row.zone!, row.time!)
    return [[span.from.epochMilliseconds, span.to.epochMilliseconds]]
  }
  return (row.times ?? [row.time!]).map((time) => {
    const choices = timesFor(row.date, time, row.zone!)
    if (choices.length !== 1) throw new Error('Review clock of ' + row.id)
    const ms = choices[0].epochMilliseconds
    return [ms, ms]
  })
}

function terms(account: string) {
  // Describe only the shared feature. Do not quote or redistribute free text.
  const text = normalized(account)
  const vocabulary = [
    ['seahorse', /\bsea[ -]?horse\b/],
    ['zigzag', /\b(?:zig[ -]?zag|zickzack)/],
    ['pulsing', /\b(?:pulsat|pulsing|pulsier)/],
    ['rotation', /\b(?:rotat|spinning|rotier)/],
    ['splitting', /\b(?:split|separat|teilte sich)/],
    ['spiral', /\bspiral/],
    ['horizontal row', /\b(horizontal (?:row|chain|line)|waagerechten? kette)/],
    ['sequential lights', /\b(lauflicht|chasing lights|lights in sequence)/],
    ['shifting panels', /\b(?:shifting|moving|changing) panels/],
    ['circling', /\b(?:circling|moving in (?:semi )?circles|clockwise)\b/],
    ['flickering', /\b(?:flickering|twinkling|flimmer)/],
    ['white', /\b(?:white|weiss)/],
    ['green', /\b(?:green|grun)/],
    ['orange', /\borange/],
    ['blue', /\b(?:blue|blau)/],
    ['red', /\b(?:red\b|rot(?:e[rsnm]?)?\b)/],
  ] as const
  return vocabulary.filter(([, re]) => re.test(text)).map(([word]) => word)
}

function sharedFeatures(a: Sighting, b: Sighting, accounts: Record<string, string>) {
  const other = terms(accounts[b.id] ?? b.note ?? '')
  const words = terms(accounts[a.id] ?? a.note ?? '').filter((tag) => other.includes(tag))
  const tags = (a.phenomena ?? []).filter(
    (t) => !['Light', 'Sound', 'Hovering'].includes(t) && b.phenomena?.includes(t),
  )
  const shape = a.shape === b.shape && !['Unknown', 'Irregular'].includes(a.shape) ? [a.shape] : []
  if (
    !shape.length &&
    !tags.length &&
    words.length < 2 &&
    !words.some((t) => !['white', 'green', 'orange', 'blue', 'red'].includes(t))
  )
    return []
  return [...shape, ...tags, ...words]
}

export function suggestions(rows: Sighting[], accounts: Record<string, string>): Suggestions {
  const intervals = rows
    .flatMap((row) => observationTimes(row).map(([from, to]) => ({ row, from, to })))
    .sort((a, b) => a.from - b.from || a.row.id.localeCompare(b.row.id))
  const pairs = new Map<
    string,
    { left: string; right: string; gap: number; km: number; reason: string }
  >()
  for (const [i, a] of intervals.entries()) {
    for (let j = i + 1; j < intervals.length; j++) {
      const b = intervals[j]
      const gap = Math.max(0, b.from - a.to) / 60000
      if (gap > 10) break
      const left = a.row,
        right = b.row
      if (left.id === right.id || !mapped(left) || !mapped(right)) continue
      const km = distance(left, right)
      if (km > 35) continue
      const shared = sharedFeatures(left, right, accounts)
      if (!shared.length || (shared.length === 1 && (gap > 2 || km > 10))) continue
      const location =
        km < 0.1 ? 'Same approximate location' : `Estimated locations ${Math.round(km)} km apart`
      const clock = gap
        ? `Times within ${Math.ceil(gap)} min`
        : left.window || right.window
          ? 'Times overlap'
          : 'Same minute'
      const uncertain = [left, right].some(
        (r) =>
          r.estimatedTime ||
          r.window?.kind === 'estimated' ||
          /assum|approx|estimat/i.test(r.timeBasis ?? ''),
      )
      const reason = [
        location,
        clock + (uncertain ? ' (estimated)' : ''),
        'Shared features · ' + shared.map((s) => s.toLowerCase()).join(', '),
      ].join(' · ')
      const key = [left.id, right.id].sort().join('/')
      if (!pairs.has(key) || gap < pairs.get(key)!.gap)
        pairs.set(key, { left: left.id, right: right.id, gap, km, reason })
    }
  }
  const result: Suggestions = {}
  for (const { left, right, reason } of [...pairs.values()].sort(
    (a, b) => a.gap - b.gap || a.km - b.km,
  )) {
    if (result[left]?.length >= 3 || result[right]?.length >= 3) continue
    ;(result[left] ??= []).push({ id: right, reason })
    ;(result[right] ??= []).push({ id: left, reason })
  }
  return result
}
