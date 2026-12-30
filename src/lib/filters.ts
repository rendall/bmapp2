import type { Kind } from './catalog.ts'
import type { Audience } from './experience.ts'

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
