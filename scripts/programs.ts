import type { Entry } from '../src/lib/catalog.ts'
import { categoryOf } from '../src/lib/experience.ts'

// Called once per year, after resolving hosts and deduplicating by event ID.
// A recurring listing counts once regardless of the number of dates.
export function classifyCamps(entries: Entry[]) {
  const camps = new Map(entries.filter((e) => e.kind === 'camp').map((e) => [e.id, e]))
  for (const event of entries) {
    if (event.kind !== 'event' || !event.venue) continue
    const camp = camps.get(event.venue)
    if (!camp) continue
    const program = (camp.program ??= { total: 0, counts: Object.create(null), tags: [] })
    const label = categoryOf(event.category)
    program.total++
    program.counts[label] = (program.counts[label] ?? 0) + 1
  }
  for (const { program } of camps.values()) {
    if (!program) continue
    const { counts, total } = program
    const largest = Math.max(...Object.values(counts))
    // Retain tied leaders and substantial secondary categories. Never assign
    // an identity on the strength of a single event or a catch-all label.
    program.tags = Object.keys(counts)
      .filter(
        (tag) =>
          tag !== 'Other' && counts[tag] >= 2 && (counts[tag] === largest || counts[tag] * 4 >= total),
      )
      .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b, 'en'))
  }
}
