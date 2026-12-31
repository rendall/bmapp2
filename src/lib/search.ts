import { regions, searchPlaces } from './geography.ts'
import { matchesExperience, visibleAtVenue } from './experience.ts'
import Fuse from 'fuse.js'
import { byTime, type SearchSection } from './schedule.ts'
import type { Entry, Point } from './catalog.ts'
import { isPlace, type Filters } from './filters.ts'
export { initial, type Filters } from './filters.ts'

interface SearchFilters extends Filters {
  audioIds?: Set<string>
}
export interface Query extends SearchFilters {
  request: number
  origin?: Point
}
export type PreviewQuery = Omit<Query, 'at'> & { preview: true }
export type Response =
  | { finnishCamps: string[] }
  | { request: number; at: number | null; sections: SearchSection[] }
  | { request: number; ends: Float64Array }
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
  private matches({ text, kind, categories, audience, at, sort, features, audioIds }: SearchFilters) {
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
      ) &&
      (at === null || e.kind !== 'event' || sort === 'time' || e.times?.some((t) => t.end > at))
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

  // One expiry per possible result. Moving the slider then only needs to
  // count unexpired rows, without re-running fuzzy search or sorting.
  timelineEnds(filters: Omit<Filters, 'at'>) {
    const ends: number[] = []
    for (const entry of this.matches({ ...filters, at: null })) {
      if (entry.kind !== 'event') ends.push(Infinity)
      else if (entry.times?.length) {
        if (filters.sort === 'time') {
          for (const slot of entry.times) ends.push(slot.end)
        } else ends.push(Math.max(...entry.times.map((slot) => slot.end)))
      } else if (filters.kind === 'all' && filters.sort === 'time') ends.push(Infinity)
    }
    return new Float64Array(ends)
  }

  sections(filters: SearchFilters, origin?: Point): SearchSection[] {
    const { at, sort, kind } = filters
    const matches = this.matches(filters)
    if (sort === 'time') {
      const timeline = byTime(matches, at ?? -Infinity)
      // A schedule can only count sessions. Keep unscheduled listings
      // discoverable in All, alongside places, and in the directory sorts.
      if (kind !== 'event') {
        const untimed = matches.filter((e) => !e.times?.length).map((e) => e.id)
        if (untimed.length) timeline.push({ start: null, ids: untimed })
      }
      return timeline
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
