import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localTime, normalize, type Raw } from '../scripts/normalize.ts'
import { cityFor } from '../scripts/cities.ts'
import { bookmarkId, active, validate, span, clock } from '../src/lib/catalog.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { campPoint, polar } from '../src/lib/geometry.ts'

function fixture(): Raw {
  const year = 2024
  return {
    camps: [
      {
        uid: 'C',
        year,
        name: 'Parasol',
        location: { frontage: 'E', intersection: '8:00' },
        location_string: 'E & 8:00',
      },
    ],
    art: [
      {
        uid: 'A',
        year,
        name: 'Paper Crane',
        artist: 'Sofía',
        location: { hour: 12, minute: 0, distance: 2500 },
      },
    ],
    events: [
      {
        uid: 'E',
        year,
        title: 'Sunrise',
        hosted_by_camp: 'C',
        event_type: { label: 'Workshop' },
        description: 'Desert gathering. '.repeat(24) + 'Puzzle',
        occurrence_set: [
          { start_time: '2024-08-29T23:00:00', end_time: '2024-08-30T01:00:00' },
          { start_time: '2024-08-31T23:00:00', end_time: '2024-08-31T01:00:00' },
        ],
      },
      {
        uid: 'M',
        year,
        title: 'Night music',
        located_at_art: 'A',
        occurrence_set: [{ start_time: '2024-08-30T00:00:00', end_time: '2024-08-30T02:00:00' }],
      },
      {
        uid: 'U',
        year,
        title: 'Wandering choir',
        hosted_by_camp: 'unknown',
        other_location: 'Roaming',
        occurrence_set: [],
      },
    ],
  }
}

test('naive archive dates use Pacific time independent of the host', () => {
  const t = localTime('2024-08-29T23:00:00')
  assert.equal(t, Date.parse('2024-08-29T23:00:00-07:00'))
  assert.equal(clock(t), '11:00 PM')
  assert.equal(localTime('2023-08-29T11:15:00'), Date.parse('2023-08-29T18:15:00Z'))
  assert.equal(localTime('2024-01-01T10:00:00'), Date.parse('2024-01-01T18:00:00Z'))
})
test('recurrences cross midnight, end exclusively, and have separate bookmarks', () => {
  const event = normalize(fixture(), 2024).entries.find((e) => e.id === 'E')!
  const [a, b] = event.times!
  assert.equal(span(a), '11:00 PM – Fri 1:00 AM')
  assert.equal(span(b), '11:00 PM – Sun 1:00 AM')
  assert(active(a, a.start))
  assert(!active(a, a.end))
  assert.notEqual(bookmarkId(event.id, a.start), bookmarkId(event.id, b.start))
})
test('link art and camps by UID, retain unmapped and unscheduled entries', () => {
  const { entries } = normalize(fixture(), 2024)
  const [camp, art, event, music, unknown] = entries
  assert.deepEqual(event.point, camp.point)
  assert.deepEqual(music.point, art.point)
  assert.deepEqual(art.point, polar(12, 2500))
  assert.equal(unknown.point, undefined)
  assert.equal(unknown.venue, undefined)
  assert.equal(unknown.address, 'Roaming')
  const search = new SearchEngine(entries)
  assert.deepEqual(search.search({ ...initial, text: 'choir' }), ['U'])
  assert.deepEqual(search.search({ ...initial, text: 'Puzzle' }), ['E'])
  assert.deepEqual(search.search({ ...initial, text: 'sofia', kind: 'art' }), ['A'])
  assert.deepEqual(search.search({ ...initial, text: 'parasul' }), ['C'])
  assert.deepEqual(search.search({ ...initial, text: 'XXPPXXP' }), [])
  const at = localTime('2024-08-30T00:00:00')
  assert.deepEqual(search.search({ ...initial, at }), ['E', 'M'])
  assert.deepEqual(search.search({ ...initial, at, categories: ['Workshop'] }), ['E'])
  assert.deepEqual(search.search({ ...initial, at: at + 3600000 }), ['M'])
})
test('year-specific geometry leaves ambiguous crossings unplaced', () => {
  const city = cityFor(2017)
  assert.deepEqual(campPoint(city, '8:00', 'E'), polar(8, 3900))
  assert.deepEqual(campPoint(city, 'G', '2:45'), polar(2.75, 4380))
  assert.deepEqual(campPoint(cityFor(2025), '8:00', 'E'), polar(8, 4060))
  assert.equal(campPoint(city, "Rod's Road", 'B'), undefined)
  assert.equal(campPoint(city, '', ''), undefined)
  assert.equal(campPoint(city, '2:70', 'A'), undefined)
  assert.equal(campPoint(cityFor(2025), '10:00', 'L'), undefined)
})
test('accept arts spelling, deduplicate identical records and reject conflicts', () => {
  const raw = fixture()
  raw.arts = raw.art
  delete raw.art
  raw.events.push({ ...raw.events[0] })
  assert.equal(normalize(raw, 2024).entries.length, 5)
  raw.events.at(-1)!.title = 'Conflicting record'
  assert.throws(() => normalize(raw, 2024), /Conflicting ID/)
})
test('reject invalid downloaded data, wrong years and impossible intervals', () => {
  const catalog = normalize(fixture(), 2024)
  assert.throws(() => validate(catalog, 2023))
  assert.throws(() => validate({ ...catalog, entries: [] }, 2024))
  const slot = catalog.entries[2].times![0]
  slot.end = slot.start
  assert.throws(() => validate(catalog, 2024))
  const bad = fixture()
  bad.events[0].occurrence_set![0].end_time = 'unknown'
  assert.throws(() => normalize(bad, 2024))
})

test('restrooms are year-specific geometry, separate from listings and optional on old downloads', () => {
  const guide = normalize(fixture(), 2024)
  assert.equal(guide.entries.length, 5)
  assert.equal(guide.city.toilets?.length, 45)
  assert.equal(cityFor(2015).toilets?.length, 39)
  assert.equal(cityFor(2025).toilets?.length, 43)
  assert.notDeepEqual(cityFor(2023).toilets, cityFor(2025).toilets)
  delete guide.city.toilets
  validate(guide, 2024)
  guide.city.toilets = [[NaN, 0, 90]]
  assert.throws(() => validate(guide, 2024))
})
