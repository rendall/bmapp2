import { day, type Slot } from './catalog.ts'
import type { Favorite } from './storage.ts'

// The guide supplies Pacific midnights. Burn week has no daylight-saving transition.
export const dayOf = (t: number, opening: number) => opening + Math.floor((t - opening) / day) * day
export function onDay(slot: Slot, date: number) {
  return slot.start < date + day && (slot.start >= date || slot.end > date)
}
export function agendaRows(plans: Favorite[], date: number) {
  const blocks = new Map<string, { gap?: Slot; overlap: boolean }>()
  let through: number | undefined
  for (const { key, slot } of plans) {
    if (!slot || !onDay(slot, date)) continue
    const overlap = through !== undefined && slot.start < through
    const gap =
      through !== undefined && slot.start > through ? { start: through, end: slot.start } : undefined
    blocks.set(key, { gap, overlap })
    through = Math.max(through ?? date, slot.end)
  }
  return blocks
}
export function gapLength(slot: Slot) {
  const minutes = (slot.end - slot.start) / 60000
  const hours = Math.floor(minutes / 60)
  return [
    hours ? hours + (hours === 1 ? ' hour' : ' hours') : '',
    minutes % 60 ? (minutes % 60) + ' min' : '',
  ]
    .filter(Boolean)
    .join(' ')
}
