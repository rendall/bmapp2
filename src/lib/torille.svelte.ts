import type { Entry, Point } from './catalog.ts'
import { visitFinland, type Progress } from './finland.ts'

const key = 'bmapp.torille'

function read(): Progress {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (value === true) return true
    if (value && typeof value === 'object' && Object.values(value).every(Array.isArray)) return value
  } catch {
    // The visit can still count for this session.
  }
  return {}
}

let progress = $state.raw(read())

function save(next: Progress) {
  progress = next
  try {
    if (next === true || Object.keys(next).length) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
  } catch {
    // Keep the new state in memory.
  }
}

export function forgetVisits(year: number) {
  if (progress === true || !progress[year]) return
  const rest = { ...progress }
  delete rest[year]
  save(rest)
}

export function resetTorille() {
  save({})
}

// One set per open guide. Only the completed unlock carries across years.
export class Torille {
  camps = $state.raw<Entry[]>([])

  celebrating = $state(false)

  get unlocked() {
    return progress === true
  }

  flagged(entry: Entry) {
    return progress === true && entry.kind === 'camp' && this.camps.some((camp) => camp.id === entry.id)
  }

  name(entry: Entry) {
    return this.flagged(entry) ? entry.name + '\u00a0🇫🇮' : entry.name
  }

  visit(year: number, point: Point) {
    const next = visitFinland(progress, year, this.camps, point)
    if (next === progress) return false
    save(next)
    return next === true
  }
}

window.addEventListener('storage', (event) => {
  if (!event.key || event.key === key) progress = read()
})
