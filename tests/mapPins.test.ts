import { test } from 'node:test'
import assert from 'node:assert/strict'
import { type Entry, day } from '../src/lib/catalog.ts'
import { pinTree, pinSplit, projectPins, mapPins, pinStack } from '../src/lib/mapPins.ts'
import { SearchEngine, initial } from '../src/lib/search.ts'

const hr = day / 24
const event: Entry = {
  id: '1',
  kind: 'event',
  name: 'Coffee',
  address: '',
  category: 'Beverages',
  description: '',
  point: { x: 0, y: 0 },
  times: [{ start: hr, end: 2 * hr }],
}

test('a session brightens until it starts, ends on the boundary and only turns gray in the actual past', () => {
  const value = (at: number, now = 0, past = true) => mapPins([event], now, at, past).fills.get(event)
  assert.ok(value(-day)! < value(0)! && value(0)! < value(hr - 1)! && value(hr - 1)! < 1)
  assert.equal(value(hr), 1)
  assert.equal(value(2 * hr - 1), 1)
  assert.equal(value(2 * hr), undefined)
  assert.equal(value(2 * hr, 2 * hr, false), undefined)
  assert.equal(value(2 * hr, 2 * hr), 0)
  assert.equal(value(0, 2 * hr), 0)
  const repeat = { ...event, times: [...event.times!, { start: day, end: day + hr }] }
  const next = mapPins([repeat], 2 * hr, 2 * hr, false)
  assert.ok(next.fills.get(repeat)! > 0 && next.fills.get(repeat)! < 1)
  assert.equal(mapPins([repeat], 2 * hr, day, false).fills.get(repeat), 1)
})

test('places and unscheduled entries stay untimed and only actual locations form clusters', () => {
  const camp: Entry = { ...event, kind: 'camp', times: undefined }
  const unscheduled = { ...event, times: [], point: { x: -2, y: 1 } }
  const far = { ...event, point: { x: 10, y: 15 } }
  const matches = [camp, unscheduled, far, { ...event, point: undefined }]
  const { pins, fills } = mapPins(matches, 0, 0, false)
  assert.deepEqual(pins, [camp, unscheduled, far])
  assert.equal(fills.size, 1)
  assert.deepEqual(
    projectPins(pinTree(pins), pinSplit(10)).map((g) => g.items),
    [[unscheduled, camp], [far]],
  )
  assert.equal(projectPins(pinTree(pins), pinSplit(1)).length, 3)
})

test('the same mapped events survive a sort change, without repeating a pin for every session', () => {
  const repeat = {
    ...event,
    id: '2',
    name: 'Coffee Bar',
    times: [
      { start: 0, end: 3 * hr },
      { start: day, end: day + hr },
    ],
  }
  const unmapped = { ...repeat, id: '3', point: undefined }
  const other = { ...event, id: '4', name: 'Tea' }
  const search = new SearchEngine([event, repeat, unmapped, other])
  const filters = { ...initial, text: 'coffee', kind: 'event', at: 2 * hr } as const
  const { mapIds, sections } = search.results(filters)
  assert.deepEqual(mapIds, ['1', '2'])
  assert.deepEqual(
    sections.flatMap((g) => g.ids),
    ['2', '3', '2', '3'],
  )
  const byName = { ...filters, sort: 'name' } as const
  assert.deepEqual(search.results(byName).mapIds, mapIds)
  assert.deepEqual(search.search(byName), ['2', '3'])
  assert.deepEqual(search.search({ ...byName, pastThrough: 2 * hr }), ['1', '2', '3'])
  assert.deepEqual(mapPins([event, repeat], 2 * hr, 2 * hr, false).pins, [repeat])
  assert.deepEqual(mapPins([event, repeat], 2 * hr, 2 * hr, true).pins, [event, repeat])
})

test('a repeating stack shrinks at session ends, then counts all past sessions only when enabled', () => {
  const repeat = { ...event, times: [1, 2, 3, 4].map((i) => ({ start: i * hr, end: (i + 1) * hr })) }
  const stack = (now: number, at = now) => {
    const { pins, fills } = mapPins([repeat], now, at, true)
    return pinStack(pins, Math.max(now, at), fills).count
  }
  assert.equal(stack(hr), 4)
  assert.equal(stack(hr, 3 * hr), 2)
  assert.equal(stack(3 * hr, hr), 2)
  assert.equal(stack(4 * hr), 1)
  assert.equal(stack(5 * hr), 4)
  assert.equal(mapPins([repeat], 5 * hr, 5 * hr, false).pins.length, 0)
  assert.equal(pinStack([repeat], 0).count, 1)
})

test('stacks ignore spent sessions when places or remaining events share the point', () => {
  const live = { ...event, times: [{ start: 2 * hr, end: 4 * hr }] }
  const future = { ...event, times: [{ start: day, end: day + hr }] }
  const place: Entry = { ...event, kind: 'camp', times: undefined }
  const now = 3 * hr
  const { fills } = mapPins([event, live, future, place], now, now, true)
  const stack = (items: Entry[], highlight?: Entry) =>
    pinStack(items, now, fills, highlight ? new Map([[highlight, true]]) : undefined)
  assert.deepEqual(stack([event, live], event), { lead: live, count: 1 })
  assert.deepEqual(stack([event, place]), { lead: place, count: 1 })
  assert.deepEqual(stack([event, future, live]), { lead: live, count: 2 })
  assert.deepEqual(stack([event, future, live], future), { lead: future, count: 2 })
  const past = mapPins([event, live], day, day, true)
  assert.deepEqual(pinStack(past.pins, day, past.fills), { lead: live, count: 2 })
})

const atPoint = (id: string, x: number, y = 0): Entry => ({ ...event, id, point: { x, y } })
test('a coordinate has one vote in every centroid, including when subtrees have unequal sizes', () => {
  const a = atPoint('A', 0),
    b = atPoint('B', 30),
    c = atPoint('C', 300, 90)
  const repeats = { ...a, id: 'D', times: Array(7).fill(event.times![0]) }
  const tree = pinTree([a, repeats, b, c])
  assert.equal(tree.sites, 3)
  assert.equal(tree.x, 110)
  assert.equal(tree.y, 30)
  const children = projectPins(tree, pinSplit(50))
  assert.deepEqual(
    children.map((g) => g.x),
    [15, 300],
  )
  const leaves = projectPins(tree, pinSplit(0))
  assert.deepEqual(
    leaves.map((g) => g.items),
    [[a, repeats], [b], [c]],
  )
  assert.deepEqual(projectPins(undefined, pinSplit(100)), [])
})

test('zoom only splits existing parents, independently of listing order', () => {
  const pins = Array.from({ length: 160 }, (_, i) =>
    atPoint('p' + i, ((i * 149) % 547) - 250, ((i * 19) % 169) - 85),
  )
  const tree = pinTree(pins)
  const reversed = pinTree([...pins].reverse())
  let parents = projectPins(tree, pinSplit(1000))
  for (const radius of [400, 260, 170, 125, 104, 75, 60, 55, 40, 25, 11, 0]) {
    const groups = projectPins(tree, pinSplit(radius))
    assert.deepEqual(groups, projectPins(reversed, pinSplit(radius)))
    assert.equal(groups.flatMap((g) => g.items).length, pins.length)
    for (const g of groups) assert.ok(parents.some((p) => g.items.every((e) => p.items.includes(e))))
    parents = groups
  }
  assert.equal(parents.length, pins.length)
})

test('a split moves both pins out from their shared center and reverses along the same path', () => {
  const a = atPoint('A', 0),
    b = atPoint('B', 100)
  const tree = pinTree([a, b])
  const sample = (radius: number) =>
    projectPins(tree, pinSplit(radius, 20), () => b).map((g) => [g.x, g.opacity])
  assert.deepEqual(sample(120), [[50, 1]])
  assert.deepEqual(sample(100), [
    [25, 0.5],
    [75, 1],
  ])
  assert.deepEqual(sample(80), [
    [0, 1],
    [100, 1],
  ])
  assert.deepEqual(sample(100), [
    [25, 0.5],
    [75, 1],
  ])
  assert.deepEqual(sample(120), [[50, 1]])
})

test('ongoing pins follow the slider, counting active repeats only', () => {
  const repeat = { ...event, times: [...event.times!, { start: day, end: day + hr }] }
  const place = { ...event, kind: 'art' as const, times: undefined }
  const { pins, fills } = mapPins([repeat, place], 0, hr, false, true)
  assert.deepEqual(pins, [repeat])
  assert.equal(pinStack(pins, hr, fills, undefined, true).count, 1)
  assert.deepEqual(mapPins([repeat], 0, 2 * hr, false, true).pins, [])
  assert.deepEqual(mapPins([repeat], 0, day, false, true).pins, [repeat])
})
