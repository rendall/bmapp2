import { active, type Entry, type Point, type Slot } from './catalog.ts'

export type Pace = 'walk' | 'bike'

export function travelMinutes(origin: Point, point: Point, pace: Pace) {
  // The city model is in feet. Straight-line estimates, with no route or setup allowance.
  const meters = Math.hypot(point.x - origin.x, point.y - origin.y) * 0.3048
  return (meters * 60) / (pace === 'walk' ? 4000 : 7500)
}

export function remainingMinutes(slot: Slot, at: number, travel: number) {
  return Math.max(0, (slot.end - Math.max(slot.start, at + travel * 60000)) / 60000)
}

// #101: minimize -20 log2(Q). This stays precise even for sessions days away.
// Up to 20 minutes of participation gets credit, or the full session if shorter.
export function joinCost(slot: Slot, at: number, travel: number) {
  const available = remainingMinutes(slot, at, travel)
  if (!available) return Infinity
  const goal = Math.min(20, (slot.end - slot.start) / 60000)
  const wait = Math.max(0, (slot.start - at) / 60000 - travel)
  return travel + wait / 2 - 20 * Math.log2(Math.min(1, available / goal))
}

export function bestVisit(entry: Entry, origin: Point, at: number, pace: Pace, ongoing: boolean) {
  const travel = entry.point && travelMinutes(origin, entry.point, pace)
  let choice: Slot | undefined
  let cost = Infinity
  for (const slot of entry.times ?? []) {
    if (slot.end <= at || (ongoing && !active(slot, at))) continue
    const candidate = travel === undefined ? Infinity : joinCost(slot, at, travel)
    if (!choice || candidate < cost) {
      cost = candidate
      choice = slot
    }
  }
  // Keep unknown, estimated-missed and explicitly requested past results at
  // the end. Preserve the existing search order for ties.
  return { id: entry.id, start: (choice ?? entry.times?.at(-1))?.start ?? null, cost }
}

export function travelLabel(
  origin: Point,
  entry: Entry,
  slot: Slot | undefined,
  at: number,
  pace: Pace,
) {
  if (!slot) return 'Time unknown'
  if (slot.end <= at) return 'Ended'
  if (!entry.point) return 'Travel time unknown'
  const travel = travelMinutes(origin, entry.point, pace)
  const left = remainingMinutes(slot, at, travel)
  const trip = travel === 0 ? 'Here' : '~' + Math.ceil(travel) + ' min ' + pace
  if (!left) return trip + ' · May miss it'
  const margin = (slot.start - at) / 60000 - travel
  if (margin >= 0) return trip + (margin < 3 ? ' · Tight timing' : ' · Before start')
  const mins = Math.floor(left)
  const duration =
    mins < 1
      ? '<1 min'
      : mins < 60
        ? mins + ' min'
        : Math.floor(mins / 60) + 'h' + (mins % 60 ? ' ' + (mins % 60) + 'm' : '')
  return trip + ' · ' + (mins ? '~' : '') + duration + ' left on arrival'
}
