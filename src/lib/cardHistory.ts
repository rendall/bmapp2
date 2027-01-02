import type { Point, Slot } from './catalog.ts'

export type Layout = 'split' | 'list' | 'map'
export type MapView = Point & { zoom: number }
export type CardPosition = {
  direction?: number
  parent?: string
  sequence?: { key: string; index: number }
  layout?: Layout
  split?: number
  slot?: Slot
  scrollTop?: number
  defaultList?: boolean
  map?: MapView
}

// Native Back/Forward can switch entries in the middle of a throttled write.
// Only keep those unfinished writes until the browser revisits their entries.
const interrupted = new Map<string, CardPosition>()

export class CardVisit {
  readonly initial: CardPosition
  readonly key: string
  private readonly year: number
  private position: CardPosition
  private timer?: ReturnType<typeof setTimeout>
  private lastWrite = -Infinity
  private active = true

  constructor(year: number) {
    this.year = year
    const state = history.state
    const { visit, card } = state?.year === year ? state : {}
    this.key = visit ?? crypto.getRandomValues(new Uint32Array(2)).join('-')
    this.initial = interrupted.get(this.key) ?? card ?? {}
    this.position = this.initial
    if (interrupted.delete(this.key)) this.write()
  }

  // Leading and trailing writes keep long gestures inexpensive. The caller
  // flushes the last position before app navigation or a page reload.
  update(change: Partial<CardPosition>) {
    if (!this.active) return
    this.position = { ...this.position, ...change }
    if (this.timer !== undefined) return
    const delay = this.lastWrite + 400 - performance.now()
    if (delay <= 0) this.write()
    else this.timer = setTimeout(() => this.write(), delay)
  }

  private write() {
    clearTimeout(this.timer)
    this.timer = undefined
    this.lastWrite = performance.now()
    try {
      history.replaceState(
        { ...history.state, year: this.year, visit: this.key, card: this.position },
        '',
      )
    } catch (error) {
      // A browser can rate-limit replaceState or suspend the document on hide.
      if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
    }
  }

  flush() {
    if (this.timer !== undefined) this.write()
  }

  // At popstate the browser is already on the destination. Never write the
  // departing card's position into the new entry.
  leave() {
    this.active = false
    if (this.timer === undefined) return
    clearTimeout(this.timer)
    this.timer = undefined
    if (interrupted.size >= 16) interrupted.delete(interrupted.keys().next().value!)
    interrupted.set(this.key, this.position)
  }
}
