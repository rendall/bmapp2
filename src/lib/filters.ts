import type { Pace } from './reach.ts'
import type { Kind } from './catalog.ts'
import type { Audience } from './experience.ts'

export const featureLabels = {
  audio: 'With audio',
  events: 'With events',
  atArt: 'At artwork',
}
export type Feature = keyof typeof featureLabels

export function featureOptions(kind: Filters['kind'], hasTour: boolean): Feature[] {
  if (kind === 'art') return hasTour ? ['audio', 'events'] : ['events']
  return kind === 'event' ? ['atArt'] : []
}

export interface Filters {
  text: string
  kind: 'all' | Kind
  features: Feature[]
  categories: string[]
  audience: Audience
  ongoing: boolean
  at: number | null
  sort: 'discover' | 'name' | 'time' | 'distance' | Pace
}
export function isTrip(sort: Filters['sort']): sort is Pace {
  return sort === 'walk' || sort === 'bike'
}
export function needsOrigin(sort: Filters['sort']) {
  return sort === 'distance' || isTrip(sort)
}
export const initial: Filters = {
  text: '',
  kind: 'all',
  features: [],
  categories: [],
  audience: 'all',
  ongoing: false,
  at: null,
  sort: 'time',
}

type Sorts = Record<Filters['kind'], Filters['sort']>
interface Preferences {
  kind?: Filters['kind']
  features: Feature[]
  categories: string[]
  showPast: boolean
  ongoing: boolean
  sorts: Sorts
}

const key = 'bmapp.browsing'

export function isPlace(kind: Filters['kind']) {
  return kind === 'camp' || kind === 'art'
}

export function readPreferences(activities: string[], hasTour: boolean): Preferences {
  const sorts: Sorts = { all: 'time', event: 'time', camp: 'discover', art: 'discover' }
  const prefs: Preferences = { features: [], categories: [], showPast: false, ongoing: false, sorts }
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (typeof data?.kind === 'string' && Object.hasOwn(sorts, data.kind)) prefs.kind = data.kind
    if (prefs.kind && Array.isArray(data?.features))
      prefs.features = featureOptions(prefs.kind, hasTour).filter((key) => data.features.includes(key))
    if (Array.isArray(data?.categories))
      prefs.categories = activities.filter((activity) => data.categories.includes(activity))
    prefs.ongoing = data?.ongoing === true
    prefs.showPast = data?.showPast === true
    for (const kind of Object.keys(sorts) as Filters['kind'][]) {
      const sort = data?.sorts?.[kind]
      if (
        sort === 'name' ||
        sort === 'discover' ||
        sort === (isPlace(kind) ? 'distance' : 'time') ||
        (kind === 'event' && isTrip(sort))
      )
        sorts[kind] = sort
    }
  } catch {
    // Invalid or unavailable storage leaves the normal browsing defaults.
  }
  return prefs
}

export function savePreferences(prefs: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch {
    // The current guide still remembers the choices in memory.
  }
}
