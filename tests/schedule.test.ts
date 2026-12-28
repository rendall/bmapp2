import { test } from 'node:test'
import assert from 'node:assert/strict'
import { day, type Entry, type Slot } from '../src/lib/catalog.ts'
import { byTime, recurrence, sessionAt } from '../src/lib/schedule.ts'
import { SearchEngine, initial } from '../src/lib/search.ts'

const at = Date.parse('2025-08-27T14:30:00-07:00')
function slot(minutes: number, duration = 60): Slot {
  const start = at + minutes * 60_000
  return { start, end: start + duration * 60_000 }
}
function event(id: string, ...times: Slot[]): Entry {
  return { id, name: id, kind: 'event', description: '', category: 'Workshop', address: '', times }
}

test('the 15 and 30 minute limits are inclusive, ends are exclusive and each group is ordered', () => {
  const entries = [
    event('past', slot(-60)),
    event('ongoing', slot(-50)),
    event('next', slot(30)),
    event('outside', slot(31)),
    event('early', slot(-15)),
    event('recent', slot(-16)),
    event('exact', slot(0)),
    event('upcoming', slot(1)),
    event('unscheduled'),
  ]
  assert.deepEqual(byTime(entries, at), [
    { type: 'now', ids: ['exact', 'early'] },
    { type: 'soon', ids: ['upcoming', 'next'] },
    { type: 'underway', ids: ['recent', 'ongoing'] },
  ])
})

test('the time window crosses Playa midnight and follows the selected time in either direction', () => {
  const midnight = Date.parse('2025-08-28T00:00:00-07:00')
  const night = event('night', { start: midnight - 3600000, end: midnight + 3600000 })
  const morning = event('morning', { start: midnight, end: midnight + 3600000 })
  const entries = [night, morning]
  assert.deepEqual(byTime(entries, midnight), [
    { type: 'now', ids: ['morning'] },
    { type: 'underway', ids: ['night'] },
  ])
  assert.deepEqual(byTime(entries, midnight + 3600000), [])
  assert.deepEqual(byTime(entries, midnight - 900000), [
    { type: 'soon', ids: ['morning'] },
    { type: 'underway', ids: ['night'] },
  ])
})

test('equal starts favor one-offs and final sessions together, then repeats, then continuous days', () => {
  const entries = [
    event('all week', slot(0, 7 * 1440)),
    event('daily', slot(0, 15), slot(1440, 15)),
    event('one day', slot(0, 1440)),
    event('longer', slot(0, 120)),
    event('once', slot(0, 60)),
    event('final', slot(-1440), slot(0, 60)),
    event('short final', slot(-1440), slot(0, 30)),
  ]
  for (const reference of [at - 60_000, at, at + 16 * 60_000]) {
    const [group] = byTime(entries, reference)
    assert.deepEqual(group.ids, [
      'short final',
      'once',
      'final',
      'longer',
      ...(reference > at ? [] : ['daily']),
      'one day',
      'all week',
    ])
  }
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
  assert.deepEqual(byTime([twice], at), [{ type: 'underway', ids: ['twice'] }])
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
  assert.deepEqual(engine.sections({ ...filters, categories: ['Workshop'] }), [
    { type: 'now', ids: ['Jam 0'] },
    { type: 'soon', ids: ['Jam 10'] },
    { type: 'underway', ids: ['Jam -30'] },
  ])
  assert.deepEqual(engine.sections({ ...filters, audience: 'mature' }), [
    { type: 'now', ids: ['Jam late 0'] },
    { type: 'soon', ids: ['Jam late 10'] },
    { type: 'underway', ids: ['Jam late -30'] },
  ])
  assert.deepEqual(engine.sections({ ...filters, text: '10', categories: ['Workshop'] }), [
    { type: 'soon', ids: ['Jam 10', 'Talk 10'] },
  ])
})

test('All week stays chronological and explicit sorts only include active matches at a selected time', () => {
  const engine = new SearchEngine([
    event('Zen jam', slot(0)),
    event('Jam', slot(-30)),
    event('Art jam', slot(-10)),
    event('Soon', slot(1)),
  ])
  assert.deepEqual(engine.sections(initial), [
    { type: 'all', ids: ['Jam', 'Art jam', 'Zen jam', 'Soon'] },
  ])
  assert.deepEqual(engine.search({ ...initial, at, sort: 'name' }), ['Art jam', 'Jam', 'Zen jam'])
  assert.deepEqual(engine.search({ ...initial, at, sort: 'discover' }), ['Zen jam', 'Jam', 'Art jam'])
  assert.deepEqual(engine.search({ ...initial, at, sort: 'discover', text: 'jam' }), [
    'Jam',
    'Zen jam',
    'Art jam',
  ])
})
