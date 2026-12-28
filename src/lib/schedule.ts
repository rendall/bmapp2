import { active, clock, day, quarter, shortDate, weekday, type Entry, type Slot } from './catalog.ts'

export type Section = 'all' | 'now' | 'soon' | 'underway'
export type SearchSection = { type: Section; ids: string[] }

// Schedules are ordered by start. Show an event once, preferring its current
// session to its next one, even when two sessions are back to back.
export function sessionAt(entry: Entry, at: number) {
  return (
    entry.times?.findLast((t) => active(t, at)) ??
    entry.times?.find((t) => t.start > at && t.start <= at + 2 * quarter)
  )
}

export function recurrence(entry: Entry, slot: Slot) {
  if (!entry.times || entry.times.length < 2) return ''
  const later = entry.times.filter((t) => t.start > slot.start)
  if (!later.length) return 'Last chance'
  const today = shortDate(slot.start)
  const days = new Map<string, string>()
  for (const t of later) {
    const date = shortDate(t.start)
    if (!days.has(date)) days.set(date, date === today ? clock(t.start) : weekday(t.start))
  }
  const labels = [...days.values()]
  return (
    'Also ' +
    (labels.length <= 2 ? labels.join(' & ') : labels[0] + ' + ' + (labels.length - 1) + ' more')
  )
}

type Session = { id: string; slot: Slot; priority: number }

export function byTime(matches: Entry[], at: number): SearchSection[] {
  const groups: { type: Section; sessions: Session[] }[] = [
    { type: 'now', sessions: [] },
    { type: 'soon', sessions: [] },
    { type: 'underway', sessions: [] },
  ]
  const [now, soon, underway] = groups
  for (const entry of matches) {
    const slot = sessionAt(entry, at)
    if (!slot) continue
    const group = slot.start > at ? soon : slot.start >= at - quarter ? now : underway
    // A continuous day or longer is different from a workshop offered daily.
    const repeats = entry.times?.some((t) => t.start > slot.start)
    const priority = slot.end - slot.start >= day ? 2 : repeats ? 1 : 0
    group.sessions.push({ id: entry.id, slot, priority })
  }
  return groups
    .filter((group) => group.sessions.length)
    .map(({ type, sessions }) => {
      const direction = type === 'soon' ? 1 : -1
      sessions.sort(
        (a, b) =>
          direction * (a.slot.start - b.slot.start) ||
          a.priority - b.priority ||
          a.slot.end - b.slot.end,
      )
      return { type, ids: sessions.map((s) => s.id) }
    })
}
