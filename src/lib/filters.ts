import type { Kind } from './catalog.ts'
import type { Audience } from './experience.ts'

export interface Filters {
  text: string
  kind: 'all' | Kind
  categories: string[]
  audience: Audience
  at: number | null
  sort: 'discover' | 'name' | 'time' | 'distance'
}
export const initial: Filters = {
  text: '',
  kind: 'all',
  categories: [],
  audience: 'all',
  at: null,
  sort: 'time',
}

type Sorts = Record<Filters['kind'], Filters['sort']>
interface Preferences {
  kind?: Filters['kind']
  categories: string[]
  showPast: boolean
  sorts: Sorts
}

const key = 'bmapp.browsing'

export function isPlace(kind: Filters['kind']) {
  return kind === 'camp' || kind === 'art'
}

export function readPreferences(activities: string[]): Preferences {
  const sorts: Sorts = { all: 'time', event: 'time', camp: 'discover', art: 'discover' }
  const prefs: Preferences = { categories: [], showPast: false, sorts }
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (typeof data?.kind === 'string' && Object.hasOwn(sorts, data.kind)) prefs.kind = data.kind
    if (Array.isArray(data?.categories))
      prefs.categories = activities.filter((activity) => data.categories.includes(activity))
    prefs.showPast = data?.showPast === true
    for (const kind of Object.keys(sorts) as Filters['kind'][]) {
      const sort = data?.sorts?.[kind]
      if (sort === 'name' || sort === 'discover' || sort === (isPlace(kind) ? 'distance' : 'time'))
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
