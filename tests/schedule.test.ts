import { test } from 'node:test'
import assert from 'node:assert/strict'
import { day, type Entry, type Slot } from '../src/lib/catalog.ts'
import {
  advance,
  landing,
  layoutGroups,
  readingPosition,
  restorePosition,
  windowGroups,
} from '../src/lib/timeline.ts'
import { byTime, inWeek, recurrence, sessionAt } from '../src/lib/schedule.ts'
import { SearchEngine, initial } from '../src/lib/search.ts'

const at = Date.parse('2025-08-27T14:30:00-07:00')
function slot(minutes: number, duration = 60): Slot {
  const start = at + minutes * 60_000
  return { start, end: start + duration * 60_000 }
}
function event(id: string, ...times: Slot[]): Entry {
  return { id, name: id, kind: 'event', description: '', category: 'Workshop', address: '', times }
}

test('order Underway by end across different starts and upcoming groups by shortest duration', () => {
  const entries = [
    event('past', slot(-60)),
    event('all week', slot(-3 * 1440, 7 * 1440)),
    event('ending first', slot(-120, 130)),
    event('short', slot(-30, 45)),
    event('late bar', slot(-30, 660)),
    event('hour', slot(-30)),
    event('long', slot(0, 480)),
    event('first', slot(0, 30)),
    event('second', slot(0, 30)),
    event('tomorrow', slot(1440)),
    event('unscheduled'),
  ]
  assert.deepEqual(byTime(entries, at), [
    {
      start: 'underway',
      ids: ['all week', 'late bar', 'hour', 'short', 'ending first'],
      starts: [-3 * 1440, -30, -30, -30, -120].map((m) => slot(m).start),
    },
    { start: at, ids: ['first', 'second', 'long'] },
    { start: at + day, ids: ['tomorrow'] },
  ])
  assert.deepEqual(byTime(entries, slot(15).start)[0].ids, [
    'all week',
    'late bar',
    'long',
    'hour',
    'first',
    'second',
  ])
})

test('crossing Playa midnight keeps an overnight event until its exclusive end', () => {
  const midnight = Date.parse('2025-08-28T00:00:00-07:00')
  const night = event('night', { start: midnight - 3600000, end: midnight + 3600000 })
  const morning = event('morning', { start: midnight, end: midnight + 3600000 })
  const entries = [night, morning]
  for (const time of [midnight - 900000, midnight]) {
    assert.deepEqual(byTime(entries, time), [
      { start: 'underway', ids: ['night'], starts: [midnight - 3600000] },
      { start: midnight, ids: ['morning'] },
    ])
  }
  assert.deepEqual(byTime(entries, midnight + 900000), [
    { start: 'underway', ids: ['night', 'morning'], starts: [midnight - 3600000, midnight] },
  ])
  assert.deepEqual(byTime(entries, midnight + 3600000), [])
})

test('land at the next start, or the end of the ongoing sessions, and preserve the reader on resize', () => {
  const sections = [
    { start: at - 1, ids: ['a', 'b', 'c'] },
    { start: at + 1, ids: ['d', 'e'] },
  ]
  const groups = layoutGroups(sections, 100, 36)
  assert.equal(landing(groups, at, 200), 336)
  assert.equal(landing(groups, at - 2, 200), 0)
  assert.equal(landing(groups, at + 2, 200), 372)
  const withPlaces = layoutGroups([...sections, { start: null, ids: ['camp', 'art'] }], 100, 36)
  assert.equal(landing(withPlaces, at + 2, 200), 372)
  assert.equal(landing([], at, 200), 0)
  assert.equal(landing(groups, null, 200), 0)
  const pos = readingPosition(groups, 436, 100)
  assert.equal(restorePosition(layoutGroups(sections.slice(1), 60, 36), pos, 60), 60)
  const expired = readingPosition(groups, 100, 100)
  assert.equal(restorePosition(layoutGroups(sections.slice(1), 100, 36), expired, 100), 0)
  const visible = windowGroups(groups, 336, 136, 100, 36, true)
  assert.deepEqual(
    visible.flatMap((g) => g.ids.slice(g.first, g.end)),
    ['d'],
  )
})

test('only the active guide has a live clock', () => {
  const first = Date.parse('2025-08-24T00:00:00-07:00')
  const last = first + 9 * day
  assert.equal(inWeek(first - 1, first, last), false)
  assert.equal(inWeek(first, first, last), true)
  assert.equal(inWeek(last + day - 1, first, last), true)
  assert.equal(inWeek(last + day, first, last), false)
})

test('the selected occurrence determines the hint, including later sessions that same day', () => {
  const wed = slot(0)
  const thu = { start: wed.start + day, end: wed.end + day }
  const fri = { start: wed.start + 2 * day, end: wed.end + 2 * day }
  const daily = event('daily', wed, thu, fri)
  assert.equal(recurrence(daily, wed), 'Also Thu & Fri')
  assert.equal(recurrence(daily, thu), 'Also Fri')
  assert.equal(recurrence(daily, fri), 'Last chance')
  assert.equal(recurrence(event('one-off', wed), wed), '')
  const first = slot(-30, 45),
    second = slot(15)
  const twice = event('twice', first, second)
  assert.equal(sessionAt(twice, at), first)
  assert.equal(recurrence(twice, first), 'Also 2:45 PM')
  assert.deepEqual(byTime([twice], at), [
    { start: 'underway', ids: ['twice'], starts: [first.start] },
    { start: second.start, ids: ['twice'] },
  ])
  assert.equal(sessionAt(twice, first.end), second)
  assert.equal(recurrence(twice, second), 'Last chance')
})

test('search and experience criteria apply to every group, even when only upcoming events match', () => {
  const entries = [-30, 0, 10].flatMap((minutes) => [
    event('Jam ' + minutes, slot(minutes)),
    event('Talk ' + minutes, slot(minutes)),
    { ...event('Jam party ' + minutes, slot(minutes)), category: 'Party' },
    { ...event('Jam late ' + minutes, slot(minutes)), category: 'Mature Audiences' },
  ])
  const engine = new SearchEngine(entries)
  const filters = { ...initial, at, text: 'jam' }
  const groups = (name: string) => [
    { start: 'underway', ids: [name + '-30'], starts: [slot(-30).start] },
    ...[0, 10].map((n) => ({ start: slot(n).start, ids: [name + n] })),
  ]
  assert.deepEqual(engine.sections({ ...filters, categories: ['Workshop'] }), groups('Jam '))
  assert.deepEqual(engine.sections({ ...filters, audience: 'mature' }), groups('Jam late '))
  assert.deepEqual(engine.sections({ ...filters, text: '10', categories: ['Workshop'] }), [
    { start: slot(10).start, ids: ['Jam 10', 'Talk 10'] },
  ])
})

test('Start time always shows occurrences while Name and Discover show each listing once', () => {
  const engine = new SearchEngine([
    event('Zen jam', slot(0)),
    event('Jam', slot(-30)),
    event('Art jam', slot(-10)),
    event('Soon', slot(1), slot(1440)),
    event('Over', slot(-60)),
  ])
  assert.deepEqual(engine.sections(initial), engine.sections({ ...initial, at: at - day }))
  assert.deepEqual(engine.search(initial), ['Over', 'Jam', 'Art jam', 'Zen jam', 'Soon', 'Soon'])
  for (const sort of ['name', 'discover'] as const)
    assert.equal(engine.search({ ...initial, sort }).length, 5)
  assert.deepEqual(engine.search({ ...initial, at, sort: 'name' }), [
    'Art jam',
    'Jam',
    'Soon',
    'Zen jam',
  ])
  assert.deepEqual(engine.search({ ...initial, at, sort: 'discover' }), [
    'Zen jam',
    'Jam',
    'Art jam',
    'Soon',
  ])
  assert.deepEqual(engine.search({ ...initial, at, sort: 'discover', text: 'jam' }), [
    'Jam',
    'Zen jam',
    'Art jam',
  ])
})

test('minute ticks keep each occurrence in place until the next deliberate search', () => {
  const events = [
    event('twice', slot(-45, 50), slot(0, 450)),
    event('now', slot(0, 30)),
    event('later', slot(15)),
    event('tomorrow', slot(1440)),
  ]
  const results = byTime(events, at)
  const groups = layoutGroups(results, 100, 36)
  const pos = readingPosition(groups, groups[1].top + 115, 100)
  assert.equal(pos?.id, 'twice')
  assert.equal(pos?.start, at)
  const tick = advance(results, slot(1).start)
  assert.deepEqual(tick[0], {
    start: 'underway',
    ids: ['twice', 'now', 'twice'],
    starts: [slot(-45).start, at, at],
  })
  assert.equal(restorePosition(layoutGroups(tick, 100, 36), pos, 100), 215)
  assert.equal(advance(tick, slot(15).start), tick)
  assert.deepEqual(advance(tick, slot(16).start)[0].ids, ['twice', 'now', 'twice', 'later'])
  assert.deepEqual(byTime(events, slot(16).start)[0].ids, ['twice', 'later', 'now'])
})

test('slider previews match the committed list at each end boundary and across sorts', () => {
  const engine = new SearchEngine([
    event('Jam', slot(-30), slot(0), slot(120)),
    event('Jam unscheduled'),
    { ...event('Jam party', slot(20)), category: 'Party' },
    { ...event('Jam camp'), kind: 'camp' },
    { ...event('Art'), kind: 'art' },
  ])
  for (const kind of ['all', 'event'] as const) {
    for (const sort of ['time', 'name', 'discover'] as const) {
      for (const extra of [{}, { text: 'Jam' }, { categories: ['Workshop'] }]) {
        const filters = { ...initial, kind, sort, ...extra }
        const ends = engine.timelineEnds(filters)
        for (const minutes of [-45, 0, 29, 30, 60, 180]) {
          const time = slot(minutes).start
          assert.equal(
            ends.filter((end) => end > time).length,
            engine.search({ ...filters, at: time }).length,
          )
        }
      }
    }
  }
})

test('ongoing counts exactly the sessions or listings active at the slider instant', () => {
  const camp: Entry = { ...event('camp'), kind: 'camp' }
  const engine = new SearchEngine([
    camp,
    event('overlap', slot(-10), slot(0), slot(120)),
    event('just-ended', slot(-60)),
    event('later', slot(1)),
    event('untimed'),
  ])
  for (const sort of ['time', 'name', 'discover'] as const) {
    const filters = { ...initial, at, sort, ongoing: true }
    const { starts, ends } = engine.ongoingIntervals(filters)
    assert.deepEqual(engine.search(filters), sort === 'time' ? ['overlap', 'overlap'] : ['overlap'])
    for (const minute of [-15, -10, 0, 1, 50, 60, 61, 120, 180]) {
      const t = slot(minute).start
      assert.equal(
        engine.search({ ...filters, at: t }).length,
        ends.filter((end, i) => starts[i] <= t && t < end).length,
      )
    }
    if (sort !== 'time') assert.deepEqual(engine.search({ ...filters, kind: 'camp' }), ['camp'])
  }
})
