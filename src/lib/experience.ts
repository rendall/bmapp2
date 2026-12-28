import type { Entry } from './catalog.ts'

export const audiences = {
  all: 'All audiences',
  kids: 'Kid-friendly',
  mature: 'Mature',
  exclude: 'Exclude mature',
}
export type Audience = keyof typeof audiences

// Preserve the original category on each event for display and text searches.
export function categoryOf(label: string) {
  switch (label) {
    case 'Kids Activities':
    case 'For Kids':
      return 'Kid-friendly'
    case 'Adult-oriented':
    case 'Mature Audiences':
      return 'Mature'
    case 'None':
    case 'Miscellaneous':
      return 'Other'
    default:
      return label
  }
}

export function matchesExperience(e: Entry, audience: Audience, activities: string[]) {
  if (e.kind === 'art') return true
  const published = categoryOf(e.category)
  const has = (tag: string) => (e.kind === 'event' ? published === tag : e.program?.tags.includes(tag))
  if (audience === 'kids' && !has('Kid-friendly')) return false
  if (audience === 'mature' && !has('Mature')) return false
  if (audience === 'exclude' && (has('Mature') || e.program?.counts.Mature)) return false
  return !activities.length || activities.some(has)
}
