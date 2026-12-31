import type { Entry } from '../src/lib/catalog.ts'
import { categoryOf, programTags } from '../src/lib/experience.ts'

// Called once per year, after resolving hosts and deduplicating by event ID.
// Normalization has already removed invalid and duplicate time slots.
export function classifyCamps(entries: Entry[]) {
  const camps = new Map(entries.filter((e) => e.kind === 'camp').map((e) => [e.id, e]))
  for (const event of entries) {
    if (event.kind !== 'event' || !event.venue) continue
    const camp = camps.get(event.venue)
    if (!camp) continue
    const label = categoryOf(event.category)
    const sessions = event.times?.length ?? 0
    if (!sessions) {
      // Camp details still note mature listings without a scheduled session.
      if (label === 'Mature') camp.hasUnscheduledMature = true
      continue
    }
    const program = (camp.program ??= {
      unit: 'session',
      total: 0,
      counts: Object.create(null),
      tags: [],
    })
    program.total += sessions
    program.counts[label] = (program.counts[label] ?? 0) + sessions
  }
  for (const { program } of camps.values()) {
    if (!program) continue
    const { counts, total } = program
    program.tags = programTags(counts, total)
  }
}
