// Run with Node 24 after npm run catalog. The guide contains normalized, deduplicated events.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { categoryOf, matchesExperience } from '../src/lib/experience.ts'

const read = (file) =>
  JSON.parse(readFileSync(new URL('../public/data/' + file + '.json', import.meta.url), 'utf8'))
const { entries } = read('2026')
const camps = entries.filter((e) => e.kind === 'camp')
const byId = new Map(camps.map((c) => [c.id, new Map()]))
const sessions = new Map(camps.map((c) => [c.id, {}]))
for (const e of entries) {
  if (e.kind !== 'event') continue
  const counts = byId.get(e.venue)
  if (!counts) continue
  const label = categoryOf(e.category)
  counts.set(label, (counts.get(label) ?? 0) + 1)
  if (e.times?.length) {
    const totals = sessions.get(e.venue)
    totals[label] = (totals[label] ?? 0) + e.times.length
  }
}
for (const c of camps) {
  const totals = sessions.get(c.id)
  assert.deepEqual(c.program?.counts ?? {}, totals, c.id)
  assert.equal(
    c.program?.total ?? 0,
    Object.values(totals).reduce((a, b) => a + b, 0),
    c.id,
  )
  if (c.program) assert.equal(c.program.unit, 'session', c.id)
}
// Reproduce the former one-vote-per-listing rule on the same hosts and categories.
function former(c, label) {
  const counts = byId.get(c.id)
  const n = counts.get(label) ?? 0
  const values = [...counts.values()]
  return (
    label !== 'Other' &&
    n >= 2 &&
    (n === Math.max(...values) || n * 4 >= values.reduce((a, b) => a + b, 0))
  )
}
const visible = (c) => matchesExperience(c, 'exclude', [])
const categories = [...new Set([...byId.values()].flatMap((m) => [...m.keys()]))].sort()
console.log('2026: all hosts compared with tagged camps and the default audience')
console.table(
  categories.map((category) => {
    const prev = (c) => former(c, category)
    const has = (c) => matchesExperience(c, 'all', [category])
    const n = (f) => camps.filter(f).length
    const hosts = (c) => c.program?.counts[category] > 0
    const sum = (f) =>
      camps.filter((c) => hosts(c) && f(c)).reduce((a, c) => a + c.program.counts[category], 0)
    return {
      category,
      hosts: n(hosts),
      before: n(prev),
      gained: n((c) => has(c) && !prev(c)),
      lost: n((c) => prev(c) && !has(c)),
      now: n(has),
      defaultAudience: n((c) => has(c) && visible(c)),
      sessionsBefore: sum(prev),
      sessionsAtTagged: sum(has),
      atLeastTwo: n((c) => c.program?.counts[category] >= 2),
      sessionsAtTwo: sum((c) => c.program.counts[category] >= 2),
      sessionsAtHosts: sum(() => true),
    }
  }),
)
console.log('Food hosts with multiple sessions below the share threshold')
for (const c of camps)
  if (c.program?.counts.Food >= 2 && !c.program.tags.includes('Food'))
    console.log(c.name, c.id, c.program.counts.Food, c.program.total)
console.log('All guides: default audience and Everything')
console.table(
  read('guides').map(({ year }) => {
    const all = read(year).entries.filter((c) => c.kind === 'camp')
    const tagged = all.filter((c) => c.program?.tags.length)
    return {
      year,
      camps: all.length,
      withSessions: all.filter((c) => c.program).length,
      tagged: tagged.length,
      taggedDefault: tagged.filter(visible).length,
    }
  }),
)
