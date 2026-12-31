import { editions, openingYear } from '../src/lib/editions.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localTime, normalize, photoIndex, type Raw } from '../scripts/normalize.ts'
import { campLocation2026, cityFor } from '../scripts/cities.ts'
import { bookmarkId, active, validate, span, clock } from '../src/lib/catalog.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { listingContact } from '../src/lib/contact.ts'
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
  assert.deepEqual(search.search({ ...initial, text: 'Puzzle' }), ['E', 'E'])
  assert.deepEqual(search.search({ ...initial, text: 'sofia', kind: 'art' }), ['A'])
  assert.deepEqual(search.search({ ...initial, text: 'parasul' }), ['C'])
  assert.deepEqual(search.search({ ...initial, text: 'XXPPXXP' }), [])
  const at = localTime('2024-08-30T00:00:00')
  const timeline = { ...initial, at, kind: 'event' as const }
  assert.deepEqual(search.search(timeline), ['E', 'M', 'E'])
  assert.deepEqual(search.search({ ...timeline, categories: ['Workshop'] }), ['E', 'E'])
  assert.deepEqual(search.search({ ...timeline, at: at + 3600000 }), ['M', 'E'])
  // Dropping just the Events pill restores places without bringing past events back.
  const mixed = search.sections({ ...initial, at: at + 3600000 })
  assert.deepEqual(
    mixed.slice(0, -1).flatMap((g) => g.ids),
    ['M', 'E'],
  )
  assert.deepEqual(mixed.at(-1), { start: null, ids: ['C', 'A', 'U'] })
  assert.deepEqual(search.search({ ...initial, at, sort: 'name' }).sort(), ['A', 'C', 'E', 'M'])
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
test('2026 uses its own street plan, both new B plazas and projected camp locations', () => {
  const city = cityFor(2026)
  assert.equal(city.names[3], 'Ceiba')
  assert.equal(city.outer, 8287)
  assert.equal(city.quarter, 4545)
  assert.deepEqual(campPoint(city, '8:00', 'A'), polar(8, 2935))
  for (const hour of [2, 10]) {
    const center = polar(hour, 3215)
    const address = hour + ':00 B Plaza'
    assert.deepEqual(campPoint(city, address, '12:00'), { x: center.x, y: center.y - 100 })
    assert.equal(campPoint(cityFor(2025), address, '12:00'), undefined)
  }
  assert.deepEqual(campLocation2026(40.794053, -119.217385), { x: -4647, y: -931 })
  assert.equal(campLocation2026(0, 0), undefined)
  assert.equal(campLocation2026(undefined, -119.207871), undefined)
  assert.notDeepEqual(city.toilets, cityFor(2025).toilets)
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

test('start time is the default, with untimed entries last and Discover still available', () => {
  const { entries } = normalize(fixture(), 2024)
  const engine = new SearchEngine(entries)
  assert.equal(initial.sort, 'time')
  assert.deepEqual(engine.search(initial).slice(0, 2), ['E', 'M'])
  assert.deepEqual(engine.search({ ...initial, sort: 'discover' }).slice(0, 3), ['E', 'C', 'A'])
})

test('experience profiles count normalized sessions, keep ties, and never classify art or unrelated camps', () => {
  const raw = fixture()
  const labels = [
    'For Kids',
    'Kid-friendly',
    'Kids Activities',
    'Food',
    'Food',
    'Food',
    'Adult-oriented',
  ]
  raw.events = labels.map((label, i) => ({ ...raw.events[0], uid: 'event' + i, event_type: { label } }))
  raw.events.push(
    { ...raw.events[0] },
    { ...raw.events[0], uid: 'artwork', hosted_by_camp: undefined, located_at_art: 'A' },
  )
  raw.camps.push({ ...raw.camps[0], uid: 'unlinked', name: 'Quiet Camp' })
  raw.events.push({
    ...raw.events[0],
    uid: 'wrong-field',
    hosted_by_camp: undefined,
    located_at_art: 'unlinked',
    event_type: { label: 'Food' },
  })
  const { entries } = normalize(raw, 2024)
  assert.equal(entries.find((e) => e.id === 'unlinked')?.program, undefined)
  const [camp, , art] = entries
  assert.deepEqual(camp.program?.tags, ['Food', 'Kid-friendly'])
  assert.equal(camp.program?.total, 14)
  assert.equal(camp.program?.counts.Mature, 2)
  assert.equal(art.program, undefined)
  assert.deepEqual(new SearchEngine(entries).search({ ...initial, kind: 'camp' }), ['C', 'unlinked'])
  const engine = new SearchEngine(entries)
  assert.deepEqual(engine.search({ ...initial, kind: 'camp', audience: 'kids', categories: ['Food'] }), [
    'C',
  ])
  assert.deepEqual(
    engine.search({ ...initial, kind: 'art', audience: 'mature', categories: ['Food'] }),
    ['A'],
  )
  assert.deepEqual(engine.search({ ...initial, kind: 'camp', text: 'parasul', audience: 'exclude' }), [
    'C',
  ])
  assert.deepEqual(engine.search({ ...initial, kind: 'camp', audience: 'exclude' }), ['C', 'unlinked'])
  assert.deepEqual(engine.search({ ...initial, kind: 'event', sort: 'name', audience: 'mature' }), [
    'event6',
  ])
  assert.equal(
    engine.search({ ...initial, kind: 'event', sort: 'discover', audience: 'kids' }).length,
    4,
  )
  assert.deepEqual(
    engine.search({ ...initial, kind: 'event', audience: 'kids', categories: ['Food'] }),
    [],
  )
  assert.deepEqual(normalize(fixture(), 2024).entries[0].program?.tags, ['Workshop'])
  raw.events.forEach((e) => {
    e.year = 2025
    e.occurrence_set = e.occurrence_set!.map((slot) => ({
      start_time: slot.start_time.replace('2024', '2025'),
      end_time: slot.end_time.replace('2024', '2025'),
    }))
    e.event_type = { label: 'Mature Audiences' }
  })
  raw.camps.forEach((c) => (c.year = 2025))
  raw.art![0].year = 2025
  assert.deepEqual(normalize(raw, 2025).entries[0].program?.tags, ['Mature'])
})

test('six Food sessions lead three separate workshops, even with duplicate slots and listings', () => {
  const raw = fixture()
  const food = raw.events[0]
  food.event_type = { label: 'Food' }
  const slots = [25, 26, 27, 28, 29, 30].map((day) => ({
    start_time: `2024-08-${day}T11:00:00`,
    end_time: `2024-08-${day}T13:00:00`,
  }))
  food.occurrence_set = [...slots, slots[0]]
  raw.events = [
    food,
    { ...food },
    ...slots.slice(0, 3).map((slot, i) => ({
      ...food,
      uid: 'class' + i,
      event_type: { label: 'Class/Workshop' },
      occurrence_set: [slot],
    })),
  ]
  const { entries } = normalize(raw, 2024)
  const program = entries[0].program
  assert.equal(program?.total, 9)
  assert.equal(program?.counts.Food, 6)
  assert.deepEqual(program?.tags, ['Food', 'Class/Workshop'])
  const engine = new SearchEngine(entries)
  assert.deepEqual(engine.search({ ...initial, kind: 'camp', categories: ['Food'] }), ['C'])
})

test('Exclude mature checks all listings, including unscheduled events, independently of camp tags', () => {
  const raw = fixture()
  raw.events.push({
    ...raw.events[0],
    uid: 'invalid',
    event_type: { label: 'Adult-oriented' },
    occurrence_set: [],
  })
  const { entries } = normalize(raw, 2024)
  assert.equal(entries[0].program?.total, 2)
  assert.equal(entries[0].program?.counts.Mature, undefined)
  const camps = { ...initial, kind: 'camp', audience: 'exclude' } as const
  assert.deepEqual(new SearchEngine(entries).search(camps), ['C'])

  // A single mature event is enough if it's the entire program, even without a time.
  const only = entries.filter((entry) => entry.id !== 'E')
  assert.deepEqual(new SearchEngine(only).search(camps), [])
  assert.deepEqual(new SearchEngine(only).search({ ...camps, audience: 'all' }), ['C'])

  raw.events[0].event_type = { label: 'Mature Audiences' }
  const scheduled = normalize(raw, 2024).entries
  assert.deepEqual(new SearchEngine(scheduled).search(camps), [])
  const mixed = scheduled.map((e) => (e.id === 'invalid' ? { ...e, category: 'Food' } : e))
  const engine = new SearchEngine(mixed.reverse())
  assert.deepEqual(engine.search(camps), ['C'])
  assert.deepEqual(engine.search({ ...camps, kind: 'event', sort: 'name' }).sort(), [
    'M',
    'U',
    'invalid',
  ])
})

test('older guides with no profiles stay readable and never supply guessed camp matches', () => {
  const guide = normalize(fixture(), 2024)
  delete guide.entries[0].program
  const engine = new SearchEngine(validate(guide, 2024).entries)
  assert.deepEqual(engine.search({ ...initial, kind: 'camp' }), ['C'])
  assert.deepEqual(engine.search({ ...initial, kind: 'camp', audience: 'kids' }), [])
})

test('explicit links and installed preferences take priority over the newest available year', () => {
  const entry = (year: number) => ({
    year,
    bytes: 100,
    sha: 'a'.repeat(64),
    url: '/data/' + year + '.json',
  })
  const list = [entry(2027), entry(2017), entry(2025)]
  assert.equal(openingYear(list, [], undefined, 0), 2027)
  assert.equal(openingYear(list, [2017, 2025], 2017, 0), 2017)
  assert.equal(openingYear(list, [2017], 2017, 2025), 2025)
  assert.equal(openingYear(list, [2017, 2025], 2019, 2099), 2025)
  assert.equal(editions(list, [entry(2028)])[0].year, 2028)
  assert.equal(
    editions(list, [{ ...entry(2029), url: 'https://example.com/data.json' }, null])[0].year,
    2027,
  )
})

test('hometowns expand to parent regions and linked events keep their individual sessions', () => {
  const raw = fixture()
  raw.camps[0].hometown = 'New York City and Ibiza'
  raw.camps.push(
    { uid: 'also', year: 2024, name: 'Seaside', hometown: 'Ibiza, Spain', description: 'From Ibiza' },
    { uid: 'none', year: 2024, name: 'Ibiza Camp' },
    { uid: 'tokyo', year: 2024, name: 'Quiet', hometown: 'Tokyo' },
  )
  const guide = JSON.parse(JSON.stringify(normalize(raw, 2024)))
  const engine = new SearchEngine(validate(guide, 2024).entries)
  for (const kind of ['all', 'camp'] as const) {
    const find = (text: string) => engine.search({ ...initial, kind, text }).sort()
    const sessions = kind === 'all' ? ['E', 'E'] : []
    assert.deepEqual(find('iBiZa'), ['C', ...sessions, 'also', 'none'])
    assert.deepEqual(find('york city'), ['C'])
    assert.deepEqual(find('Japan'), ['tokyo'])
    for (const place of ['Balearic Islands', 'España', 'Southern Europe', 'European'])
      assert.deepEqual(find(place), ['C', ...sessions, 'also'])
    for (const place of ['New York', 'NYC', 'Big Apple', 'USA', 'America', 'North America'])
      assert.deepEqual(find(place), ['C', ...sessions])
  }
})

test('photo links are separate from the offline guide, including legacy artwork', () => {
  const raw = fixture()
  const original = JSON.stringify(normalize(raw, 2024))
  const art = raw.art![0]
  art.images = [
    null,
    { thumbnail_url: 'processing' },
    { thumbnail_url: 'http://galleries.burningman.org/art.jpg' },
  ]
  raw.camps[0].images = [{ thumbnail_url: 'https://burningman.widen.net/camp.jpg?w=640' }]
  raw.events[0].images = [{ thumbnail_url: 'https://burningman.widen.net/event.jpg' }]
  const expected = {
    A: 'https://galleries.burningman.org/art.jpg',
    C: 'https://burningman.widen.net/camp.jpg?w=640',
  }
  assert.deepEqual({ ...photoIndex(raw) }, expected)
  assert.deepEqual({ ...photoIndex({ ...raw, arts: raw.art, art: undefined }) }, expected)
  assert.equal(JSON.stringify(normalize(raw, 2024)), original)
})

test('ignore malformed and untrusted thumbnail links', () => {
  const raw = fixture()
  raw.camps[0].images = null
  raw.art![0].images = [
    null,
    'processing',
    'data:image/svg+xml,bad',
    'https://user@burningman.widen.net/a.jpg',
    'https://burningman.widen.net.example.org/a.jpg',
    'ftp://embed.widencdn.net/a.jpg',
  ].map((thumbnail_url) => ({ thumbnail_url }))
  assert.deepEqual(Object.keys(photoIndex(raw)), [])
})

test('camp and art contacts accept web links and single email addresses and stay out of offline guides', () => {
  const raw = fixture()
  const url = 'www.example.org/welcome'
  const email = 'camp+info@example.org'
  Object.assign(raw.camps[0], { url, contact_email: email })
  Object.assign(raw.art![0], { url, contact_email: email })
  assert.doesNotMatch(JSON.stringify(normalize(raw, 2024)), /example\.org/)
  assert.deepEqual(listingContact(url, email), { website: 'https://www.example.org/welcome', email })
  assert.equal(
    listingContact('http://example.org, www.example.com', null).website,
    'http://example.org/',
  )
  assert.equal(
    listingContact('https://example.org/snow cone', null).website,
    'https://example.org/snow%20cone',
  )
  for (const unsafe of [
    'javascript:alert(1)',
    'https://user@example.com',
    'ftp://example.org',
    'page title',
    null,
  ]) {
    assert.equal(listingContact(unsafe, email).website, undefined)
  }
  for (const unsafe of [email + '?bcc=someone@example.org', email + '%0A', 'mailto:' + email, null]) {
    assert.equal(listingContact(url, unsafe).email, undefined)
  }
})

test('artwork filters use explicit venue links and respect hidden mature listings', () => {
  const { entries } = normalize(fixture(), 2024)
  const [, art, , music] = entries
  const restricted = { ...art, id: 'B' }
  const mature = { ...music, id: 'R', venue: 'B', category: 'Adult-oriented' }
  const unlinked = { ...music, id: 'X', venue: 'missing', address: art.name }
  const engine = new SearchEngine([mature, unlinked, ...entries.slice().reverse(), restricted])
  const artworks = { ...initial, kind: 'art' as const, sort: 'name' as const }
  assert.deepEqual(engine.search({ ...artworks, features: ['events'], audience: 'exclude' }), ['A'])
  assert.deepEqual(
    engine.search({ ...artworks, features: ['events', 'audio'], audioIds: new Set(['B']) }),
    ['B'],
  )
  assert.deepEqual(engine.search({ ...artworks, features: ['audio'], audioIds: new Set() }), [])
  const events = {
    ...initial,
    kind: 'event' as const,
    features: ['atArt' as const],
    audience: 'exclude' as const,
  }
  assert.deepEqual(engine.search(events), ['M'])
  assert.deepEqual([...engine.timelineEnds(events)], [music.times![0].end])
  assert.deepEqual(engine.search({ ...events, at: music.times![0].end }), [])
  assert.deepEqual(engine.search({ ...events, categories: ['Workshop'] }), [])
})

test('reviewed activities keep the original audience and count only matching sessions at mixed camps', () => {
  const { entries } = normalize(fixture(), 2024)
  const [camp, , event] = entries
  camp.program = { total: 4, counts: { Mature: 2, 'Kid-friendly': 2 }, tags: ['Mature', 'Kid-friendly'] }
  const mature = { ...event, id: 'adult', category: 'Mature Audiences', activity: 'Beverages' }
  const kids = { ...event, id: 'child', category: 'Kids Activities', activity: 'Arts & Crafts' }
  const engine = new SearchEngine([camp, mature, kids])
  const drinks = { ...initial, categories: ['Beverages'], sort: 'name' as const }
  assert.deepEqual(engine.search({ ...drinks, audience: 'mature' }).sort(), ['C', 'adult'])
  assert.deepEqual(engine.search({ ...drinks, audience: 'kids' }), [])
  assert.deepEqual(engine.search({ ...drinks, audience: 'exclude' }), [])
  assert.deepEqual(
    engine.search({ ...drinks, audience: 'kids', categories: ['Arts & Crafts'] }).sort(),
    ['C', 'child'],
  )
  assert.deepEqual(engine.search({ ...drinks, text: 'Mature Audiences', audience: 'mature' }), ['adult'])
  const old = new SearchEngine([{ ...kids, activity: undefined }])
  assert.deepEqual(old.search({ ...drinks, audience: 'kids', categories: ['Other'] }), ['child'])
})
