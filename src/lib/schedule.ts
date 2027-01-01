import { clock, day, shortDate, weekday, type Entry, type Slot } from './catalog.ts'

// A null start is an ungrouped directory or the untimed rows after a timeline.
// Only Underway mixes start times. Retain the exact occurrence for each
// row, including when two sessions of the same event overlap.
export type SearchSection =
  { start: number | null; ids: string[] } | { start: 'underway'; ids: string[]; starts: number[] }

export function rowStart(group: SearchSection, index: number) {
  return group.start === 'underway' ? group.starts[index] : group.start
}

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

// Read upward from the next start to find the soonest ending sessions.
// For equal ends put the shorter session closer to the landing point.
export function byTime(matches: Entry[], at: number, ongoing = false): SearchSection[] {
  const running: { id: string; start: number; end: number }[] = []
  const starts = new Map<number, { id: string; end: number }[]>()
  for (const { id, times } of matches) {
    for (const { start, end } of times ?? []) {
      if (end <= at || (ongoing && start > at)) continue
      if (start < at) {
        running.push({ id, start, end })
        continue
      }
      let group = starts.get(start)
      if (!group) {
        group = []
        starts.set(start, group)
      }
      group.push({ id, end })
    }
  }
  const sections: SearchSection[] = []
  if (running.length) {
    running.sort((a, b) => b.end - a.end || a.start - b.start)
    sections.push({
      start: 'underway',
      ids: running.map((s) => s.id),
      starts: running.map((s) => s.start),
    })
  }
  for (const [start, group] of [...starts].sort(([a], [b]) => a - b)) {
    group.sort((a, b) => a.end - b.end)
    sections.push({ start, ids: group.map((s) => s.id) })
  }
  return sections
}

// Burn weeks are entirely in Pacific daylight time. Aligned guide midnights
// keep calendar labels in Black Rock City, regardless of the phone's zone.
export function inWeek(now: number, firstDay: number, lastDay: number) {
  return now >= firstDay && now < lastDay + day
}
