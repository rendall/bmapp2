import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Entry } from '../src/lib/catalog.ts'
import { finnishCampIds, visitFinland } from '../src/lib/finland.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { hometownPlaces } from '../scripts/hometowns.ts'

const camp = (id: string, x: number): Entry => ({
  id,
  kind: 'camp',
  name: id,
  description: '',
  category: '',
  address: '',
  point: { x, y: 0 },
})

test('only Finland camp results count toward Torille, even when Finnish matches more camps', () => {
  const helsinki = { ...camp('A', 0), places: hometownPlaces('Helsinki + Ibiza') }
  const engine = new SearchEngine([
    helsinki,
    { ...camp('B', 200), description: 'We serve Finnish rye bread' },
    { ...camp('C', 400), description: 'From Finland' },
    { ...camp('D', 600), places: hometownPlaces('Stockholm') },
    { ...camp('E', 0), kind: 'event', venue: helsinki.id },
    { ...camp('F', 0), kind: 'art', name: 'Art from Finland' },
  ])
  const search = (text: string) => engine.search({ ...initial, kind: 'camp', text }).sort()
  assert.deepEqual(search('Finnish'), ['A', 'B'])
  assert.deepEqual(finnishCampIds(engine).sort(), ['A', 'C'])
})

test('only mapped camps in the same year count, including shared locations and revised guides', () => {
  const a = { x: 0, y: 0 }
  const b = { x: 500, y: 0 }
  const camps = [camp('A', 0), camp('B', 500), camp('C', 0), { ...camp('D', 0), point: undefined }]
  assert.deepEqual(visitFinland({}, 2026, [], a), {})
  assert.deepEqual(visitFinland({}, 2026, [camps[3]], a), {})
  assert.deepEqual(visitFinland({}, 2026, camps, { x: 101, y: 0 }), {})
  const partial = visitFinland({}, 2026, camps, { x: 100, y: 0 })
  assert.deepEqual(partial, { 2026: ['A', 'C'] })
  assert.deepEqual(visitFinland(partial, 2026, camps, a), partial)
  assert.notEqual(visitFinland(partial, 2025, camps, b), true)
  assert.notEqual(visitFinland(partial, 2026, [...camps, camp('E', 800)], b), true)
  assert.equal(visitFinland(partial, 2026, camps, b), true)
})
