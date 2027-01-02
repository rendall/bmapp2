import { regions, searchPlaces } from './geography.ts'
import { matchesExperience, visibleAtVenue } from './experience.ts'
import Fuse from 'fuse.js'
import { byTime, type SearchSection } from './schedule.ts'
import { active, type Entry, type Point } from './catalog.ts'
import { bestVisit } from './reach.ts'
import { isPlace, isTrip, type Filters } from './filters.ts'
export { initial, type Filters } from './filters.ts'

interface SearchFilters extends Filters {
  audioIds?: Set<string>
  pastThrough?: number
}
export interface Query extends SearchFilters {
  request: number
  origin?: Point
}
export type PreviewQuery = Omit<Query, 'at'> & { preview: true }
export type Response =
  | { finnishCamps: string[] }
  | {
      request: number
      at: number | null
      sections: SearchSection[]
      mapIds: string[]
      next?: { name: string; start: number }
    }
  | { request: number; ends: Float64Array; starts?: Float64Array }
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

// Rotate through types for a map-friendly starting view. Use original order
// within each tier, and include every entry, even without a location.
function discover(entries: Entry[]) {
  const groups = (['event', 'camp', 'art'] as const).map((kind) =>
    entries.filter((e) => e.kind === kind),
  )
  const rank = (e: Entry) =>
    !e.point
      ? 2
      : e.name.length > 28 ||
          !e.description ||
          e.name.toUpperCase() === e.name ||
          (e.times && !e.times.length)
        ? 1
        : 0
  for (const group of groups) group.sort((a, b) => rank(a) - rank(b))
  return Array.from({ length: Math.max(...groups.map((g) => g.length)) }, (_, i) =>
    groups.map((g) => g[i]).filter(Boolean),
  ).flat()
}

export class SearchEngine {
  private readonly artIds = new Set<string>()
  private readonly eventsByVenue = new Map<string, Entry[]>()
  private readonly rows
  private readonly fuse
  private readonly alphabetical = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
  constructor(entries: Entry[]) {
    // Share one set per camp. Resolve links before sorting, regardless of venue
    // order or whether the camp itself passes the current filters.
    const camps = new Map<string, Set<number>>()
    for (const entry of entries) {
      if (entry.kind === 'camp' && entry.places) camps.set(entry.id, regions(entry.places))
      if (entry.kind === 'art') this.artIds.add(entry.id)
    }
    // Use all linked listings, including unscheduled ones, before applying search or time filters.
    for (const entry of entries) {
      if (entry.kind !== 'event' || !entry.venue) continue
      const events = this.eventsByVenue.get(entry.venue)
      if (events) events.push(entry)
      else this.eventsByVenue.set(entry.venue, [entry])
    }
    this.rows = discover(entries).map((entry) => ({
      entry,
      regions: camps.get(entry.kind === 'event' ? (entry.venue ?? '') : entry.id),
      hometown: fold(entry.hometown ?? ''),
      name: fold(entry.name),
      artist: fold(entry.artist ?? ''),
      body: fold(
        [entry.description, entry.category, entry.activity ?? '', entry.address, entry.kind].join('\n'),
      ),
    }))
    // Avoid typo expansion in long descriptions. It creates many unrelated hits.
    this.fuse = new Fuse(this.rows, { keys: ['name', 'artist'], threshold: 0.21, ignoreLocation: true })
  }
  search(filters: SearchFilters, origin?: Point) {
    return this.sections(filters, origin).flatMap((section) => section.ids)
  }
  private matches({ text, kind, categories, audience, features, audioIds }: SearchFilters) {
    const withAudio = features.includes('audio')
    const withEvents = features.includes('events')
    const atArt = features.includes('atArt')
    const q = fold(text.trim())
    const eligible = (e: Entry) =>
      (kind === 'all' || e.kind === kind) &&
      (!withAudio || audioIds?.has(e.id)) &&
      (!withEvents || this.eventsByVenue.get(e.id)?.some((event) => visibleAtVenue(event, audience))) &&
      (!atArt || (e.venue && this.artIds.has(e.venue))) &&
      matchesExperience(
        e,
        audience,
        categories,
        e.kind === 'camp' ? this.eventsByVenue.get(e.id) : undefined,
      )
    const matches: Entry[] = []
    if (q) {
      const places = searchPlaces(q)
      // Keep abbreviated place searches like LA or US from matching
      // every mention of "playa" or "dust" in the guide.
      const abbreviation = places && /^[a-z]{2,3}$/.test(q) ? new RegExp('\\b' + q + '\\b') : null
      const contains = (value: string) => (abbreviation ? abbreviation.test(value) : value.includes(q))
      const exact: Entry[] = [],
        prefix: Entry[] = [],
        partial: Entry[] = [],
        body: Entry[] = []
      for (const row of this.rows) {
        if (!eligible(row.entry)) continue
        if (row.name === q) exact.push(row.entry)
        else if (row.name.startsWith(q) && contains(row.name)) prefix.push(row.entry)
        else if (contains(row.name) || contains(row.artist)) partial.push(row.entry)
        else if (
          (q === 'us' ? /\bUS\b/.test(row.entry.description) : contains(row.body)) ||
          (places && row.regions ? places.some((id) => row.regions?.has(id)) : contains(row.hometown))
        )
          body.push(row.entry)
      }
      matches.push(...exact, ...prefix, ...partial, ...body)
      // A known place is already resolved. Fuzzy matching "Ibiza" against
      // listing names also returns every event about "civilization".
      if (!places && q.length >= 5 && q.length <= 64) {
        const seen = new Set(matches)
        for (const {
          item: { entry },
        } of this.fuse.search(q))
          if (!seen.has(entry) && eligible(entry)) matches.push(entry)
      }
    } else {
      for (const { entry } of this.rows) if (eligible(entry)) matches.push(entry)
    }
    return matches
  }

  // Timeline rows count sessions. Directory rows count an event once even
  // if two of its sessions overlap. The guide stores slots in start order.
  ongoingIntervals(filters: Omit<SearchFilters, 'at'>) {
    const starts: number[] = [],
      ends: number[] = []
    for (const entry of this.matches({ ...filters, at: null })) {
      if (entry.kind !== 'event') continue
      const first = ends.length
      for (const slot of entry.times ?? []) {
        const last = ends.length - 1
        if (
          filters.sort !== 'time' &&
          last >= first &&
          starts[last] <= slot.start &&
          slot.start <= ends[last]
        ) {
          ends[last] = Math.max(ends[last], slot.end)
        } else {
          starts.push(slot.start)
          ends.push(slot.end)
        }
      }
    }
    return { starts: new Float64Array(starts), ends: new Float64Array(ends) }
  }

  // One expiry per possible result. Moving the slider then only needs to
  // count unexpired rows, without re-running fuzzy search or sorting.
  timelineEnds(filters: Omit<SearchFilters, 'at'>) {
    const ends: number[] = []
    for (const entry of this.matches({ ...filters, at: null })) {
      if (entry.kind !== 'event') ends.push(Infinity)
      else if (entry.times?.length) {
        if (filters.sort === 'time') {
          for (const slot of entry.times) ends.push(slot.end)
        } else {
          const last = Math.max(...entry.times.map((slot) => slot.end))
          ends.push(last <= (filters.pastThrough ?? -Infinity) ? Infinity : last)
        }
      } else if ((filters.kind === 'all' && filters.sort === 'time') || isTrip(filters.sort))
        ends.push(Infinity)
    }
    return new Float64Array(ends)
  }

  // Take one snapshot before expanding a timeline or sorting the list.
  // This keeps map anchors independent of the order and number of sessions.
  results(filters: SearchFilters, origin?: Point) {
    const matches = this.matches(filters)
    const sessionsOnly = filters.kind === 'event' && filters.sort === 'time'
    const mapIds = matches.filter((e) => e.point && (!sessionsOnly || e.times?.length)).map((e) => e.id)
    const sections = this.sections(filters, origin, matches)
    let next: { name: string; start: number } | undefined
    if (filters.ongoing && filters.at !== null && !sections.length) {
      for (const e of matches) {
        const slot = e.times?.find((s) => s.start > filters.at!)
        if (slot && (!next || slot.start < next.start)) next = { name: e.name, start: slot.start }
      }
    }
    return { mapIds, sections, next }
  }
  sections(filters: SearchFilters, origin?: Point, matches = this.matches(filters)): SearchSection[] {
    const { at, sort, kind, pastThrough } = filters
    const ongoing = filters.ongoing && !isPlace(kind)
    if (ongoing)
      matches = matches.filter(
        (e) => e.kind === 'event' && at !== null && e.times?.some((t) => active(t, at)),
      )
    if (sort === 'time') {
      const timeline = byTime(matches, at ?? -Infinity, ongoing)
      // A schedule can only count sessions. Keep unscheduled listings
      // discoverable in All, alongside places, and in the directory sorts.
      if (kind !== 'event') {
        const untimed = matches.filter((e) => !e.times?.length).map((e) => e.id)
        if (untimed.length) timeline.push({ start: null, ids: untimed })
      }
      return timeline
    }
    if (at !== null)
      matches = matches.filter(
        (e) =>
          e.kind !== 'event' ||
          (isTrip(sort) && !e.times?.length) ||
          e.times?.some((t) => t.end > at) ||
          (pastThrough !== undefined && e.times?.length && e.times.every((t) => t.end <= pastThrough)),
      )
    if (isTrip(sort) && kind === 'event' && origin && at !== null && matches.length) {
      const visits = matches.map((e) => bestVisit(e, origin, at, sort, ongoing))
      visits.sort((a, b) => a.cost - b.cost)
      return [{ start: null, ids: visits.map((v) => v.id), starts: visits.map((v) => v.start) }]
    }
    const byName = (a: Entry, b: Entry) => this.alphabetical.compare(a.name, b.name)
    if (sort === 'name') matches.sort(byName)
    if (sort === 'distance' && origin && isPlace(kind)) {
      // Use unrounded map coordinates. Unmapped places follow the mapped ones.
      const distance = (e: Entry) =>
        e.point ? Math.hypot(e.point.x - origin.x, e.point.y - origin.y) : Infinity
      matches.sort((a, b) => distance(a) - distance(b) || byName(a, b))
    }
    return matches.length ? [{ start: null, ids: matches.map((e) => e.id) }] : []
  }
}
