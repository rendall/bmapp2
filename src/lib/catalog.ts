export type Kind = 'event' | 'camp' | 'art'
export type Point = { x: number; y: number }
export type Slot = { start: number; end: number }
export interface Entry {
  id: string
  kind: Kind
  name: string
  description: string
  category: string
  activity?: string // Reviewed supplement when the published category is an audience.
  illustration?:
    | 'coffee'
    | 'cocktail'
    | 'iceCream'
    | 'film'
    | 'bike'
    | 'palette'
    | 'music'
    | 'food'
    | 'tea'
    | 'tasting'
    | 'karaoke'
    | 'yoga'
  address: string
  point?: Point
  venue?: string
  artist?: string
  hometown?: string
  places?: number[]
  note?: string
  times?: Slot[]
  hasUnscheduledMature?: boolean
  program?: { unit?: 'session'; total: number; counts: Record<string, number>; tags: string[] }
}
export interface City {
  year: number
  templeId?: string
  toilets?: number[][] // x and y in feet, rotation in degrees
  radii: number[]
  names: string[]
  center: number
  outer: number
  rod: number
  quarter: number
  plazas: [number, number][]
}
export interface Catalog {
  version: 1
  year: number
  city: City
  entries: Entry[]
  firstDay: number
  lastDay: number
}

export const zone = 'America/Los_Angeles'
export const day = 86_400_000
export const quarter = 900_000
const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options }).format
export const shortDate = fmt({ month: 'short', day: 'numeric' })
export const weekday = fmt({ weekday: 'short' })
export const fullDay = fmt({ weekday: 'long', month: 'short', day: 'numeric' })
export const clock = fmt({ hour: 'numeric', minute: '2-digit', hour12: true })
export const clock24 = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export const active = (slot: Slot, at: number) => slot.start <= at && at < slot.end
export const span = (slot: Slot, format = clock) =>
  format(slot.start) +
  ' – ' +
  (shortDate(slot.start) === shortDate(slot.end) ? '' : weekday(slot.end) + ' ') +
  format(slot.end)
export const bookmarkId = (id: string, start?: number) => JSON.stringify([id, start])

export function validate(data: Catalog, year: number) {
  function check(valid: unknown) {
    if (!valid) throw new Error('Invalid catalog. Download a fresh copy.')
  }
  check(
    data?.version === 1 &&
      data.year === year &&
      data.city?.year === year &&
      data.city.radii?.length > 0 &&
      data.city.radii.every((r, i, a) => Number.isFinite(r) && r > (a[i - 1] ?? 0)) &&
      data.firstDay <= data.lastDay &&
      data.lastDay - data.firstDay < day * 30 &&
      data.entries?.length,
  )
  if (data.city.toilets !== undefined)
    check(
      Array.isArray(data.city.toilets) &&
        data.city.toilets.every(
          (row) => Array.isArray(row) && row.length === 3 && row.every(Number.isFinite),
        ),
    )
  const ids = new Set<string>()
  for (const entry of data.entries) {
    check(
      entry.id &&
        !ids.has(entry.id) &&
        entry.name?.trim() &&
        ['event', 'art', 'camp'].includes(entry.kind),
    )
    ids.add(entry.id)
    if (entry.activity !== undefined)
      check(entry.kind === 'event' && typeof entry.activity === 'string' && entry.activity.trim())
    if (entry.places !== undefined)
      check(
        entry.kind === 'camp' &&
          Array.isArray(entry.places) &&
          entry.places.every((id) => Number.isSafeInteger(id) && id > 0),
      )
    if (entry.program !== undefined) {
      const program = entry.program
      check(entry.kind === 'camp' && program && program.counts && !Array.isArray(program.counts))
      const counts = Object.values(program.counts)
      check(
        counts.length &&
          counts.every((n) => Number.isSafeInteger(n) && n > 0) &&
          counts.reduce((a, b) => a + b, 0) === program.total &&
          Array.isArray(program.tags) &&
          program.tags.every((t) => typeof t === 'string' && Object.hasOwn(program.counts, t)),
      )
    }
    if (entry.point) check(Number.isFinite(entry.point.x) && Number.isFinite(entry.point.y))
    if (entry.kind === 'event')
      check(
        entry.times?.every((t) => Number.isFinite(t.start) && Number.isFinite(t.end) && t.end > t.start),
      )
  }
  check(data.entries.every((e) => !e.venue || ids.has(e.venue)))
  return data
}
