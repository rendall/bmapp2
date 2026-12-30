import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeTree } from '../src/lib/place-tree.ts'
import { placeId, placeKey, regions } from '../src/lib/geography.ts'
import { hometownPlaces } from '../scripts/hometowns.ts'
import hometowns from '../scripts/hometowns.json' with { type: 'json' }
import { SearchEngine, initial } from '../src/lib/search.ts'
import type { Entry } from '../src/lib/catalog.ts'

test('every place has a unique ID, unambiguous aliases and one path to the root', () => {
  const parents = new Map(placeTree.map(([id, parent]) => [id, parent]))
  assert.equal(parents.size, placeTree.length)
  for (const [id, , names] of placeTree) {
    assert.ok(Number.isSafeInteger(id) && id > 0)
    for (const name of names.split('|')) assert.equal(placeId(name), id, name)
    const path = new Set<number>()
    for (let node = id; node !== 0; node = parents.get(node)!) {
      assert.ok(parents.has(node) && !path.has(node), names)
      path.add(node)
    }
    assert.deepEqual(regions([id]), path)
  }
  for (const [key, names] of Object.entries(hometowns)) {
    assert.equal(placeKey(key), key)
    const ids = hometownPlaces(key)!
    assert.equal(new Set(ids).size, names.length, key)
    for (const id of ids) assert.ok(parents.has(id))
  }
})

test('reviewed phrases retain all supported places and distinguish unresolved from new text', () => {
  const ids = (text: string) => hometownPlaces(text)
  assert.deepEqual(
    ids("We're mutts and mongrels from all over spacetime (mostly Minneapolis, Seattle, & Dublin)"),
    ['Minneapolis', 'Seattle', 'Dublin'].map(placeId),
  )
  assert.deepEqual(ids('London / NYC / Berlin'), ['London', 'New York City', 'Berlin'].map(placeId))
  assert.deepEqual(ids('New York and Berlin'), [placeId('NYC'), placeId('Berlin')])
  assert.deepEqual(ids('Helsinki + Ibiza / Helsinki'), [placeId('Helsinki'), placeId('Ibiza')])
  assert.deepEqual(ids('Waimea, Hawaiʻi Island'), ids('Waimea, Hawai`i Island'))
  for (const text of [
    'in space',
    "we don't think of our camp in those terms",
    'Everywhere but Black Rock City',
    'Cambridge',
  ])
    assert.deepEqual(ids(text), [])
  assert.equal(ids('New intergalactic city in the stars'), undefined)
  assert.ok(regions(ids('Vancouver, WA')!).has(placeId('USA')!))
  assert.ok(!regions(ids('Vancouver, WA')!).has(placeId('Canada')!))
  assert.ok(regions(ids('Vancouver, BC')!).has(placeId('Canada')!))
})

test('geographic aliases expand upwards, deduplicate results and apply to hosted events only', () => {
  const base = { name: 'Playa dust', description: 'Come join us', category: 'Other', address: '' }
  const camp = (id: string, hometown: string): Entry => ({
    ...base,
    id,
    kind: 'camp',
    hometown,
    places: hometownPlaces(hometown),
  })
  const event = (id: string, venue?: string): Entry => ({
    ...base,
    id,
    kind: 'event',
    venue,
    times: [{ start: 1, end: 3 }],
  })
  const engine = new SearchEngine([
    event('first', 'two'),
    event('artwork', 'art'),
    event('solo'),
    { ...base, id: 'art', kind: 'art', hometown: 'Helsinki' },
    camp('two', 'Helsinki and Ibiza'),
    camp('broad', 'Europe'),
    camp('us', 'London / NYC / Berlin'),
    camp('south', 'Buenos Aires'),
    camp('mex', 'New Mexico'),
    camp('old', 'South America'),
    { ...camp('legacy', 'Helsinki'), places: undefined },
  ])
  const find = (text: string) => engine.search({ ...initial, text, sort: 'discover' }).sort()
  for (const text of ['Nordic', 'Finland', 'Suomi', 'Eivissa', 'España', 'Spain'])
    assert.deepEqual(find(text), ['first', 'two'])
  assert.deepEqual(find('Helsinki'), ['art', 'first', 'legacy', 'two'])
  assert.deepEqual(find('Europe'), ['broad', 'first', 'two', 'us'])
  for (const text of ['UK', 'Britain', 'Berlin', 'Deutschland', 'New York', 'NYC'])
    assert.deepEqual(find(text), ['us'])
  for (const text of ['America', 'US', 'United States', 'U.S.A.'])
    assert.deepEqual(find(text), ['mex', 'us'])
  assert.deepEqual(find('South America'), ['old', 'south'])
  for (const text of ['Baltic', 'Mexico', 'LA']) assert.deepEqual(find(text), [])
  const filter = { ...initial, text: 'Suomi', kind: 'event' as const, at: 2 }
  assert.deepEqual(engine.search(filter), ['first'])
  assert.deepEqual(engine.search({ ...filter, at: 3 }), [])
  assert.deepEqual(engine.search({ ...filter, categories: ['Food'] }), [])
})

test('same-name cities share a search term without sharing states or countries', () => {
  const entries: Entry[] = []
  for (const [id, hometown] of [
    ['ca', 'Bridgeport, CA'],
    ['ct', 'Bridgeport, CT'],
    ['nv', 'Austin, Nevada'],
    ['tx', 'Austin, TX'],
    ['wa', 'Vancouver, WA'],
    ['bc', 'Vancouver, BC'],
  ]) {
    const base = { name: 'Gathering', description: '', category: 'Other', address: '' }
    entries.push({ ...base, kind: 'camp', id, hometown, places: hometownPlaces(hometown) })
    entries.push({ ...base, kind: 'event', id: id + '-event', venue: id })
  }
  const engine = new SearchEngine(entries)
  function find(text: string) {
    return engine.search({ ...initial, sort: 'discover', kind: 'event', text }).sort()
  }
  assert.deepEqual(find('Bridgeport'), ['ca-event', 'ct-event'])
  assert.deepEqual(find('California'), ['ca-event'])
  assert.deepEqual(find('Connecticut'), ['ct-event'])
  assert.deepEqual(find('New England'), ['ct-event'])
  assert.deepEqual(hometownPlaces('Bridgeport'), [])
  assert.deepEqual(find('Austin'), ['nv-event', 'tx-event'])
  assert.deepEqual(find('Texas'), ['tx-event'])
  assert.deepEqual(find('Nevada'), ['nv-event'])
  assert.deepEqual(find('Vancouver'), ['bc-event', 'wa-event'])
  assert.deepEqual(find('Canada'), ['bc-event'])
})
