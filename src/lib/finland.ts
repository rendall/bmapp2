import type { Entry, Point } from './catalog.ts'
import { atCamp } from './mapLocation.ts'
import type { SearchEngine } from './search.ts'
import { initial } from './filters.ts'

// Use the visitor's Finland search, independent of active filters.
export function finnishCampIds(engine: SearchEngine) {
  return engine.search({ ...initial, kind: 'camp', sort: 'discover', text: 'Finland' })
}

// Only a confirmed visit can finish a set. Shared addresses count together.
// Keep partial sets separate by guide year, then discard them on completion.
export type Progress = Record<number, string[]> | true

export function visitFinland(
  progress: Progress,
  year: number,
  entries: Iterable<Entry>,
  point: Point,
): Progress {
  if (progress === true) return true
  const visited = new Set(progress[year])
  let here = false
  let missing = false
  for (const entry of entries) {
    if (!entry.point) continue
    if (atCamp(point, entry.point)) {
      here = true
      visited.add(entry.id)
    } else if (!visited.has(entry.id)) missing = true
  }
  if (!here) return progress
  if (!missing) return true
  return { ...progress, [year]: [...visited] }
}
