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

export function activityOf(event: Entry) {
  const category = categoryOf(event.category)
  return category === 'Kid-friendly' || category === 'Mature' ? (event.activity ?? 'Other') : category
}

export function programTags(counts: Record<string, number>, total: number) {
  const largest = Math.max(...Object.values(counts))
  // Retain tied leaders and substantial secondary categories. Never assign
  // an identity on the strength of a single session or a catch-all label.
  return Object.keys(counts)
    .filter(
      (tag) =>
        tag !== 'Other' && counts[tag] >= 2 && (counts[tag] === largest || counts[tag] * 4 >= total),
    )
    .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b, 'en'))
}

// Keep the organizer's audience evidence and published totals intact. Rank
// activities independently for programs with reviewed listings, so a hidden
// mature session can't supply the only matching activity at a mixed camp.
export function campTags(camp: Entry, hosted: Entry[], audience: Audience) {
  if (!hosted.some((e) => e.activity)) return camp.program?.tags ?? []
  const counts: Record<string, number> = Object.create(null)
  let total = 0
  for (const event of hosted) {
    const sessions = event.times?.length ?? 0
    if (!sessions || !matchesAudience(event, audience)) continue
    const activity = activityOf(event)
    counts[activity] = (counts[activity] ?? 0) + sessions
    total += sessions
  }
  const audienceTags =
    camp.program?.tags.filter((tag) => tag === 'Mature' || tag === 'Kid-friendly') ?? []
  return [...audienceTags, ...programTags(counts, total)]
}

function matchesAudience(event: Entry, audience: Audience) {
  const category = categoryOf(event.category)
  if (audience === 'kids') return category === 'Kid-friendly'
  if (audience === 'mature') return category === 'Mature'
  return audience === 'all' || category !== 'Mature'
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
  if (e.kind === 'event')
    return matchesAudience(e, audience) && (!activities.length || activities.includes(activityOf(e)))
  if (audience === 'kids' && !e.program?.tags.includes('Kid-friendly')) return false
  if (audience === 'mature' && !e.program?.tags.includes('Mature')) return false
  if (
    audience === 'exclude' &&
    hosted?.length &&
    !hosted.some((event) => visibleAtVenue(event, audience))
  )
    return false
  return (
    !activities.length || campTags(e, hosted ?? [], audience).some((tag) => activities.includes(tag))
  )
}
