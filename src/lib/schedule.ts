import { clock, day, shortDate, weekday, type Entry, type Slot } from './catalog.ts'

// A null start is an ungrouped directory or the untimed rows after a timeline.
export type SearchSection = { start: number | null; ids: string[] }

export function sessionAt(entry: Entry, at: number) {
  return entry.times?.find((t) => t.end > at)
}

export function recurrence(entry: Entry, slot: Slot, sameDay = clock) {
  if (!entry.times || entry.times.length < 2) return ''
  const later = entry.times.filter((t) => t.start > slot.start)
  if (!later.length) return 'Last chance'
  const today = shortDate(slot.start)
  const days = new Map<string, string>()
  for (const t of later) {
    const date = shortDate(t.start)
    if (!days.has(date)) days.set(date, date === today ? sameDay(t.start) : weekday(t.start))
  }
  const labels = [...days.values()]
  return (
    'Also ' +
    (labels.length <= 2 ? labels.join(' & ') : labels[0] + ' + ' + (labels.length - 1) + ' more')
  )
}

// Group occurrences, not listings. Keep the shortest sessions nearest the
// landing point whichever way the reader scrolls. A stable sort preserves ties.
export function byTime(matches: Entry[], at: number): SearchSection[] {
  const starts = new Map<number, { id: string; end: number }[]>()
  for (const entry of matches) {
    for (const { start, end } of entry.times ?? []) {
      if (end <= at) continue
      let group = starts.get(start)
      if (!group) {
        group = []
        starts.set(start, group)
      }
      group.push({ id: entry.id, end })
    }
  }
  return [...starts]
    .sort(([a], [b]) => a - b)
    .map(([start, group]) => {
      group.sort((a, b) => (start < at ? b.end - a.end : a.end - b.end))
      return { start, ids: group.map((s) => s.id) }
    })
}

// Burn weeks are entirely in Pacific daylight time. Aligned guide midnights
// keep calendar labels in Black Rock City, regardless of the phone's zone.
export function inWeek(now: number, firstDay: number, lastDay: number) {
  return now >= firstDay && now < lastDay + day
}
