import { illustrations2026 } from './illustrations2026.ts'
import { listingSymbol } from '../src/lib/eventPin.ts'
import { activities2026 } from './activities2026.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { archive, legacy } from './source.ts'
import { artCamps, relatedPlaces } from '../src/lib/artCamps.ts'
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
// Include earlier starts and the landing group, ignoring future starts.
function activeIds(engine: SearchEngine, at: number) {
  return engine
    .sections({ ...initial, kind: 'event', at })
    .flatMap((group) => (group.start === 'underway' || group.start === at ? group.ids : []))
}
const results = activeIds(search, at)
assert.deepEqual(results.sort(), expected)
console.log(Intl.DateTimeFormat().resolvedOptions().timeZone, counts, results.length, 'active IDs agree')
const yoga = search.search({ ...initial, sort: 'discover', text: 'yoga' })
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
    activeIds(search, Date.parse('2017-08-' + d + 'T10:00:00-07:00')).includes(item.id),
    d !== 30,
  )
  assert(!activeIds(search, Date.parse('2017-08-' + d + 'T11:15:00-07:00')).includes(item.id))
}
const camp = entries.find((e) => e.id === item.venue)!
assert.equal(camp.name, 'Yes Please')
assert.equal(camp.address, '8:00 & E')
assert.deepEqual(item.point, camp.point)
console.log(item.name, 'Tue/Thu 10–11:15,', camp.name, camp.address)

// Keep the original-only build verifiable without downloading other years.
const guides: { year: number }[] = JSON.parse(readFileSync('public/data/guides.json', 'utf8'))
for (const { year } of guides) {
  const guide: Catalog = JSON.parse(readFileSync('public/data/' + year + '.json', 'utf8'))
  const byId = new Map(guide.entries.map((e) => [e.id, e]))
  const contacts = JSON.parse(readFileSync('generated/contacts/' + year + '.json', 'utf8'))
  for (const e of guide.entries)
    assert.equal(Object.hasOwn(contacts, e.id), e.kind !== 'event', year + ' contacts ' + e.id)
  for (const [campId, artId] of artCamps[year] ?? []) {
    const camp = byId.get(campId)
    const art = byId.get(artId)
    assert(camp?.kind === 'camp' && art?.kind === 'art', year + ' ' + campId + ' ' + artId)
    for (const [from, to] of [
      [camp, art],
      [art, camp],
    ])
      assert.equal(relatedPlaces(year, from, byId).filter((link) => link.place === to).length, 1)
  }
}
if (guides.some((g) => g.year === 2026)) verify2026()

function verify2026() {
  const { camps, art, events } = archive(2026)
  const guide: Catalog = JSON.parse(readFileSync('public/data/2026.json', 'utf8'))
  const photos: Record<string, string> = JSON.parse(readFileSync('public/data/photos/2026.json', 'utf8'))
  const byId = new Map(guide.entries.map((e) => [e.id, e]))
  assert.deepEqual([camps.length, art!.length, events.length], [1184, 332, 3412])
  assert.equal(guide.entries.length, 4928)
  const illustrated = guide.entries.filter((e) => e.illustration)
  assert.equal(illustrated.length, 47)
  assert.equal(illustrated.length, illustrations2026.size)
  assert.equal(illustrated.reduce((n, e) => n + e.times!.length, 0), 105)
  for (const e of illustrated) {
    assert.equal(e.kind, 'event')
    assert.equal(listingSymbol(e), illustrations2026.get(e.id))
  }
  // Same title, different invitation. Only the beverage event serves tea.
  assert.equal(listingSymbol(byId.get('SnFFvVgBXfvGBMv6VDLH')!), 'tea')
  assert.equal(listingSymbol(byId.get('Bcs93F98sQP9tyWqc5Uu')!), 'workshop')
  assert.equal(listingSymbol(byId.get('A2zr6p6UCLy5gL2ASEqN')!), 'food')
  assert.equal(listingSymbol(byId.get('RiCjTUcUKZtJcd6txbnf')!), 'music')
  const crepes = byId.get('a1XVI00000FCGRl2AP')
  assert.equal(crepes?.program?.counts.Food, 6)
  assert.deepEqual(crepes?.program?.tags, ['Food'])
  assert.equal(guide.entries.filter((e) => e.program?.tags.includes('Food')).length, 85)
  assert.equal(byId.size, 4928)
  for (const [kind, rows] of [
    ['camp', camps],
    ['art', art!],
    ['event', events],
  ] as const) {
    for (const r of rows) assert.equal(byId.get(r.uid)?.kind, kind)
  }
  assert.equal(camps.filter((r) => photos[r.uid]).length, 756)
  assert.equal(art!.filter((r) => photos[r.uid]).length, 325)
  assert.equal(Object.keys(photos).length, 1081)
  assert(Object.values(photos).every((url) => new URL(url).origin === 'https://burningman.widen.net'))
  assert(!JSON.stringify(guide).includes('burningman.widen.net'))

  const at = Date.parse('2026-09-02T14:30:00-07:00')
  const active: string[] = []
  const remaining: string[] = []
  let occurrences = 0,
    valid = 0,
    campLinks = 0,
    artLinks = 0
  for (const event of events) {
    const entry = byId.get(event.uid)!
    const venue = byId.get(event.hosted_by_camp || event.located_at_art || '')
    if (venue?.kind === 'camp') campLinks++
    if (venue?.kind === 'art') artLinks++
    assert.equal(entry.venue, venue?.id)
    assert.deepEqual(entry.point, venue?.point)
    const slots = event
      .occurrence_set!.map((o) => ({ start: Date.parse(o.start_time), end: Date.parse(o.end_time) }))
      .filter((o) => o.end > o.start)
      .sort((a, b) => a.start - b.start)
    occurrences += event.occurrence_set!.length
    valid += slots.length
    assert.deepEqual(entry.times, slots)
    for (const slot of slots) if (slot.end > at) remaining.push(event.uid)
    if (slots.some((o) => o.start <= at && at < o.end)) active.push(event.uid)
  }
  assert.deepEqual([occurrences, valid, campLinks, artLinks], [6565, 6563, 3173, 85])
  assert.equal(active.length, 355)
  const engine = new SearchEngine(guide.entries)
  const kids = { ...initial, kind: 'event', audience: 'kids' } as const
  const categories = ['Arts & Crafts', 'Beverages', 'Class/Workshop', 'Food', 'Music/Party', 'Other']
  const reviewed = events.filter((e) =>
    ['Mature Audiences', 'Kids Activities'].includes(e.event_type?.label ?? ''),
  )
  assert.equal(reviewed.length, 164)
  assert.equal(activities2026.size, reviewed.length)
  for (const event of reviewed) {
    const row = byId.get(event.uid)!
    assert.equal(row.category, event.event_type?.label)
    assert(categories.includes(row.activity!))
    assert.equal(row.activity, activities2026.get(event.uid))
  }
  for (const audience of ['kids', 'mature', 'exclude', 'all'] as const) {
    const filters = { ...kids, audience }
    assert.deepEqual(engine.search({ ...filters, categories }), engine.search(filters))
    assert.deepEqual(engine.timelineEnds({ ...filters, categories }), engine.timelineEnds(filters))
  }
  assert.equal(engine.search({ ...kids, categories: ['Arts & Crafts'] }).length, 28)
  assert.equal(engine.search({ ...kids, audience: 'mature', categories: ['Beverages'] }).length, 13)
  const whole = engine.search(kids)
  assert.deepEqual(whole, engine.search({ ...kids, at: guide.firstDay }))
  assert.equal(whole.length, 105)
  assert.equal(new Set(whole).size, 31)
  const thursday = engine.search({ ...kids, at: Date.parse('2026-09-03T12:45:00-07:00') })
  assert.equal(thursday.length, 42)
  assert.equal(new Set(thursday).size, 19)
  for (const sort of ['name', 'discover'] as const)
    assert.equal(engine.search({ ...kids, sort }).length, 31)
  console.log('2026 Kid-friendly sessions verified, 105 at opening and 42 from Thursday 12:45 PM')
  assert.deepEqual(activeIds(engine, at).sort(), active.sort())
  assert.deepEqual(engine.search({ ...initial, kind: 'event', at }).sort(), remaining.sort())
  assert.equal(guide.entries.filter((e) => e.point).length, 4752)
  assert.deepEqual(byId.get('a1XVI00000FMmoX2AT')?.point, { x: 2107, y: 4104 }) // Norms Garage
  const penguins = byId.get('a2IVI000002eFtd2AE')!.point!
  assert.equal(Math.round(Math.hypot(penguins.x, penguins.y)), 1600)
  assert.equal(guide.city.toilets?.length, 43)
  assert.deepEqual(guide.city.toilets?.[0], [-1837, -6859, 90])
  console.log('iBurn 2026 verified,', valid, 'sessions,', active.length, 'active at Wed 2:30 PM')
}
