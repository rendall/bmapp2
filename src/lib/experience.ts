import type { Entry } from './catalog.ts'

export const audiences = {
  all: 'Everything',
  kids: 'Kid-friendly',
  mature: 'Mature',
  exclude: 'Exclude mature',
}
export type Audience = keyof typeof audiences

const audienceKey = 'bmapp.audience'
export function readAudience(): Audience {
  try {
    const value = localStorage.getItem(audienceKey)
    if (value === 'all' || value === 'kids' || value === 'mature') return value
  } catch {
    // Storage can be disabled.
  }
  return 'exclude'
}

export function saveAudience(value: Audience) {
  try {
    localStorage.setItem(audienceKey, value)
  } catch {
    // Keep using the selected audience for this guide.
  }
}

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

// A venue shows its full program except for hidden mature listings.
export function visibleAtVenue(event: Entry, audience: Audience) {
  return (audience !== 'kids' && audience !== 'exclude') || categoryOf(event.category) !== 'Mature'
}

export function matchesExperience(
  e: Entry,
  audience: Audience,
  activities: string[],
  hosted: Entry[] | undefined,
) {
  if (e.kind === 'art') return true
  const published = categoryOf(e.category)
  const has = (tag: string) => (e.kind === 'event' ? published === tag : e.program?.tags.includes(tag))
  if (audience === 'kids' && !has('Kid-friendly')) return false
  if (audience === 'mature' && !has('Mature')) return false
  if (audience === 'exclude') {
    if (e.kind === 'event' && published === 'Mature') return false
    if (e.kind === 'camp' && hosted?.length && !hosted.some((event) => visibleAtVenue(event, audience)))
      return false
  }
  return !activities.length || activities.some(has)
}
