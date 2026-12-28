import { matchesExperience, type Audience } from './experience.ts'
import Fuse from 'fuse.js'
import { byTime, type SearchSection } from './schedule.ts'
import { active, type Entry, type Kind } from './catalog.ts'

export interface Filters {
  text: string
  kind: 'all' | Kind
  categories: string[]
  audience: Audience
  at: number | null
  sort: 'discover' | 'name' | 'time'
}
export const initial: Filters = {
  text: '',
  kind: 'all',
  categories: [],
  audience: 'all',
  at: null,
  sort: 'time',
}
export interface Query extends Filters {
  request: number
}
export type Response = { request: number; at: number | null; sections: SearchSection[] }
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
  private readonly rows
  private readonly fuse
  private readonly alphabetical = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
  constructor(entries: Entry[]) {
    this.rows = discover(entries).map((entry) => ({
      entry,
      name: fold(entry.name),
      artist: fold(entry.artist ?? ''),
      body: fold(
        [entry.description, entry.hometown, entry.category, entry.address, entry.kind].join('\n'),
      ),
    }))
    // Avoid typo expansion in long descriptions. It creates many unrelated hits.
    this.fuse = new Fuse(this.rows, { keys: ['name', 'artist'], threshold: 0.21, ignoreLocation: true })
  }
  // The catalog verifier needs only active IDs, independently of disclosure state.
  search(filters: Filters) {
    return this.sections(filters).flatMap((section) => (section.type === 'soon' ? [] : section.ids))
  }
  sections({ text, kind, categories, audience, at, sort }: Filters): SearchSection[] {
    const q = fold(text.trim())
    const eligible = (e: Entry) =>
      (kind === 'all' || e.kind === kind) &&
      matchesExperience(e, audience, categories) &&
      (at === null || sort === 'time' || e.times?.some((t) => active(t, at)))
    const matches: Entry[] = []
    if (q) {
      const exact: Entry[] = [],
        prefix: Entry[] = [],
        partial: Entry[] = [],
        body: Entry[] = []
      for (const row of this.rows) {
        if (!eligible(row.entry)) continue
        if (row.name === q) exact.push(row.entry)
        else if (row.name.startsWith(q)) prefix.push(row.entry)
        else if (row.name.includes(q) || row.artist.includes(q)) partial.push(row.entry)
        else if (row.body.includes(q)) body.push(row.entry)
      }
      matches.push(...exact, ...prefix, ...partial, ...body)
      if (q.length >= 5 && q.length <= 64) {
        const seen = new Set(matches)
        for (const {
          item: { entry },
        } of this.fuse.search(q))
          if (!seen.has(entry) && eligible(entry)) matches.push(entry)
      }
    } else {
      for (const { entry } of this.rows) if (eligible(entry)) matches.push(entry)
    }
    if (sort === 'time' && at !== null) return byTime(matches, at)
    if (sort === 'name') matches.sort((a, b) => this.alphabetical.compare(a.name, b.name))
    if (sort === 'time')
      matches.sort((a, b) => (a.times?.[0]?.start ?? Infinity) - (b.times?.[0]?.start ?? Infinity))
    return matches.length ? [{ type: 'all', ids: matches.map((e) => e.id) }] : []
  }
}
