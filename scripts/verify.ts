import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { legacy } from './source.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { clock, weekday, type Catalog } from '../src/lib/catalog.ts'

// This scan deliberately uses the raw BOM-stripped source, plain Date.parse
// and direct field comparisons. No normalizer, time or search helpers.
const raw = legacy()
const at = Date.parse('2017-08-30T14:30:00-07:00')
const expected = raw.events
  .filter((e) =>
    e.occurrence_set?.some((o) => Date.parse(o.start_time) <= at && Date.parse(o.end_time) > at),
  )
  .map((e) => e.uid)
  .sort()
const catalog: Catalog = JSON.parse(readFileSync('public/data/2017.json', 'utf8'))
const { entries } = catalog
const counts = [
  ...['camp', 'art', 'event'].map((k) => entries.filter((e) => e.kind === k).length),
  entries.reduce((n, e) => n + (e.times?.length || 0), 0),
]
assert.deepEqual(counts, [1299, 306, 3374, 6494])
assert.deepEqual(
  entries.map((e) => e.id).sort(),
  [...raw.camps, ...raw.arts!, ...raw.events].map((e) => e.uid).sort(),
)
assert.equal(new Set(expected).size, 453)
const search = new SearchEngine(entries)
const results = search.search({ ...initial, at })
assert.deepEqual(results.sort(), expected)
console.log(Intl.DateTimeFormat().resolvedOptions().timeZone, counts, results.length, 'active IDs agree')
const yoga = search.search({ ...initial, text: 'yoga' })
const original = [...raw.events, ...raw.arts!, ...raw.camps].filter((row) =>
  [row.title, row.name, row.description, row.artist, row.hometown].some((v) =>
    v?.toLowerCase().includes('yoga'),
  ),
)
assert.deepEqual(yoga.sort(), original.map((e) => e.uid).sort())
console.log(
  yoga.length,
  'yoga matches,',
  original.filter((r) =>
    [r.title, r.name, r.description, r.artist, r.hometown].every(
      (v) => !v?.slice(0, 303).toLowerCase().includes('yoga'),
    ),
  ).length,
  'only beyond the old Fuse distance cutoff',
)
const item = entries.find((e) => e.name === 'Yoga Chill Yes Please.')!
assert(yoga.includes(item.id))
assert.deepEqual(
  item.times!.map((t) => [weekday(t.start), clock(t.start), clock(t.end)]),
  [
    ['Tue', '10:00 AM', '11:15 AM'],
    ['Thu', '10:00 AM', '11:15 AM'],
  ],
)
for (const d of [29, 30, 31]) {
  assert.equal(
    search.search({ ...initial, at: Date.parse('2017-08-' + d + 'T10:00:00-07:00') }).includes(item.id),
    d !== 30,
  )
  assert(
    !search.search({ ...initial, at: Date.parse('2017-08-' + d + 'T11:15:00-07:00') }).includes(item.id),
  )
}
const camp = entries.find((e) => e.id === item.venue)!
assert.equal(camp.name, 'Yes Please')
assert.equal(camp.address, '8:00 & E')
assert.deepEqual(item.point, camp.point)
console.log(item.name, 'Tue/Thu 10–11:15,', camp.name, camp.address)
