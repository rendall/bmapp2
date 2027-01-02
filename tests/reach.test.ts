import test from 'node:test'
import assert from 'node:assert/strict'
import type { Entry } from '../src/lib/catalog.ts'
import { bestVisit, joinCost, travelLabel, travelMinutes } from '../src/lib/reach.ts'
import { rowStart } from '../src/lib/schedule.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { layoutGroups, readingPosition, restorePosition } from '../src/lib/timeline.ts'

const origin = { x: 0, y: 0 }
const at = Date.parse('2026-09-02T23:55:00-07:00')
const slot = (start: number, end: number) => ({ start: at + start * 60000, end: at + end * 60000 })
function event(id: string, meters: number, ...times: ReturnType<typeof slot>[]): Entry {
  return {
    id,
    name: id,
    description: '',
    address: '',
    category: 'Other',
    kind: 'event',
    point: { x: meters / 0.3048, y: 0 },
    times,
  }
}
const filters = { ...initial, kind: 'event', sort: 'walk', at } as const
test('reproduces the seven walking and cycling examples in #101 without a distance or time cutoff', () => {
  const engine = new SearchEngine([
    event('A', 100, slot(-10, 60)),
    event('B', 3000, slot(-10, 60)),
    event('C', 100, slot(30, 90)),
    event('D', 3000, slot(60, 120)),
    event('E', 0, slot(5760, 5820)),
    event('F', 500, slot(-20, 10)),
    event('G', 1000, slot(-60, 180)),
  ])
  assert.equal(engine.search(filters, origin).join(''), 'AGCDBFE')
  assert.equal(engine.search({ ...filters, sort: 'bike' }, origin).join(''), 'AGCBFDE')
  assert.equal(engine.search({ ...filters, ongoing: true }, origin).join(''), 'AGBF')
})
test('arriving at the start earns full credit even on a short session, at the end earns none', () => {
  assert.equal(joinCost(slot(5, 10), at, 5), 5)
  assert.equal(joinCost(slot(5, 10), at, 10), Infinity)
  assert.equal(joinCost(slot(-5, 15), at, 5), 25)
  assert.equal(joinCost(slot(0, 20), at, 0), joinCost(slot(-100, 3000), at, 0))
  assert.equal(travelMinutes(origin, { x: 3000, y: 4000 }, 'walk'), 22.86)
})
test('choose the best session once, preserving its exact start and respecting the slider and Underway', () => {
  const many = event('A', 100, slot(-10, 2), slot(5, 35), slot(90, 125))
  const other = event('B', 250, slot(-2, 55))
  const engine = new SearchEngine([many, other])
  const [group] = engine.sections(filters, origin)
  assert.equal(group.ids.length, 2)
  assert.equal(rowStart(group, group.ids.indexOf('A')), slot(5, 35).start)
  const [now] = engine.sections({ ...filters, ongoing: true }, origin)
  assert.equal(rowStart(now, now.ids.indexOf('A')), slot(-10, 2).start)
  assert.equal(bestVisit(many, origin, at + 60 * 60000, 'bike', false).start, slot(90, 125).start)
  const pos = readingPosition(layoutGroups([now], 100, 0), 112, 100)
  assert.equal(restorePosition(layoutGroups([group], 100, 0), pos, 100), 12)
})
test('unmapped, unscheduled and estimated missed matches stay searchable, past sessions remain optional', () => {
  const missed = event('miss', 3000, slot(-30, 20))
  const unmapped = { ...missed, id: 'unknown', point: undefined }
  const engine = new SearchEngine([
    missed,
    unmapped,
    event('unscheduled', 50),
    event('past', 50, slot(-100, -1)),
    event('next', 800, slot(10, 45)),
  ])
  const result = engine.search(filters, origin)
  assert.equal(result[0], 'next')
  assert.deepEqual(result.slice(1).sort(), ['miss', 'unknown', 'unscheduled'])
  assert.equal(engine.timelineEnds(filters).filter((t) => t > at).length, result.length)
  assert.ok(engine.search({ ...filters, pastThrough: at }, origin).includes('past'))
  assert.match(travelLabel(origin, unmapped, unmapped.times![0], at, 'walk'), /unknown/)
  assert.match(travelLabel(origin, missed, missed.times![0], at, 'walk'), /miss/)
})
