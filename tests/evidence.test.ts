import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import type { Collection } from '../src/evidence.ts'
import type { Case } from '../src/model.ts'

const root = new URL('../public/', import.meta.url)
const load = (name: string) => JSON.parse(readFileSync(new URL('data/' + name + '.json', root), 'utf8'))
const collection: Collection = load('evidence')
const cases: Case[] = load('cases')

test('Each case has source material and each artifact is credited and attached to a valid case or video group', () => {
  assert.deepEqual(Object.keys(collection).sort(), ['navy', ...cases.map((r) => r.id)].sort())
  const images = new Set<string>()
  for (const group of Object.values(collection)) {
    assert(group.length)
    for (const item of group) {
      assert(item.title && item.caption && item.credit && item.image)
      assert.match(item.image, /^evidence\/[a-z0-9-]+\.(jpg|gif)$/)
      assert.match(item.url, /^https:\/\//)
      if (item.type === 'Video') assert.match(item.url, /^https:\/\/www\.dvidshub\.net\/video\//)
      const photo = readFileSync(new URL(item.image, root))
      assert(photo.length > 1000 && photo.length < 500000, item.image)
      images.add(item.image)
    }
  }
  assert.deepEqual(
    [...images].sort(),
    readdirSync(new URL('evidence/', root))
      .filter((f) => !f.startsWith('.'))
      .map((f) => 'evidence/' + f)
      .sort(),
  )
})
test('Published intelligence records use the incident date on the timeline', () => {
  const releases = cases.filter((c) => c.released)
  assert(releases.length >= 4)
  for (const entry of releases) assert(entry.released! > entry.date)
  assert.equal(releases.find((c) => c.id === 'case-harare')?.date, '2008-07-02')
})
