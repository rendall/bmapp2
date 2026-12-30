import { active, clock, fullDay, shortDate, span, weekday, zone, type Slot } from './catalog.ts'

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'always' })
const dayName = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'long' }).format
const localDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const hour = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' })
  .format

// Calendar distance is measured in Black Rock City. Durations use the actual
// interval between instants, including across midnight.
function calendarDay(t: number) {
  const values = Object.fromEntries(localDate.formatToParts(t).map((part) => [part.type, part.value]))
  return Date.UTC(+values.year, +values.month - 1, +values.day) / 86400000
}

function elapsed(minutes: number) {
  const distance = Math.abs(minutes)
  if (distance === 0) return 'Now'
  if (distance === 60) return minutes > 0 ? 'In an hour' : 'An hour ago'
  if (distance < 60 || distance % 60 === 0) {
    const text =
      distance < 60 ? relative.format(minutes, 'minute') : relative.format(minutes / 60, 'hour')
    return text[0].toUpperCase() + text.slice(1)
  }
  const h = Math.floor(distance / 60)
  const rest = distance % 60
  const length = rest === 30 ? h + '½ hours' : h + ' hr ' + rest + ' min'
  return minutes > 0 ? 'In ' + length : length + ' ago'
}

function spokenClock(t: number) {
  const value = clock(t)
  if (value === '12:00 AM') return 'midnight'
  if (value === '12:00 PM') return 'noon'
  return value.replace(':00 ', ' ')
}

function nearby(t: number, at: number) {
  const minutes = Math.round((t - at) / 60000)
  if (Math.abs(minutes) <= 360) return elapsed(minutes)
}

export function relativeTime(t: number, now: number) {
  const label = nearby(t, now)
  if (label) return label
  const delta = calendarDay(t) - calendarDay(now)
  const time = spokenClock(t)
  if (delta === 1 && time === 'midnight') return 'Tonight at midnight'
  if (delta === 0 && Number(hour(t)) >= 18) return 'Tonight at ' + time.replace(' PM', '')
  if (delta === 0 && time === 'midnight') return 'Midnight this morning'
  const day = delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' : delta === -1 ? 'Yesterday' : dayName(t)
  return day + ' at ' + time
}

function duration(slot: Slot) {
  const minutes = Math.round((slot.end - slot.start) / 60000)
  const h = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [h && h + 'h', rest && rest + 'm'].filter(Boolean).join(' ')
}

export function timeDisplay(now: number, playa: boolean) {
  const when = (t: number) => relativeTime(t, now)
  const day = (t: number) => {
    if (!playa) return fullDay(t)
    const delta = calendarDay(t) - calendarDay(now)
    return delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' : delta === -1 ? 'Yesterday' : dayName(t)
  }
  const compact = (t: number) => (playa ? when(t) : weekday(t) + ' ' + clock(t))
  const stamp = (t: number) => (playa ? when(t) : weekday(t) + ', ' + shortDate(t) + ' · ' + clock(t))
  const full = (t: number) => (playa ? when(t) : fullDay(t) + ' ' + clock(t))
  const ended = (s: Slot) => s.end <= now
  const state = (s: Slot) => (ended(s) ? 'Ended' : active(s, now) ? 'Happening now' : '')
  const start = (s: Slot) => (active(s, now) ? 'Happening now' : when(s.start))
  const end = (s: Slot, at = now) => {
    if (s.end === now) return 'Ended just now'
    // A pinned selection can be days from Now. Name the weekday instead of saying “tonight”.
    const label =
      at === now ? when(s.end) : (nearby(s.end, at) ?? dayName(s.end) + ' at ' + spokenClock(s.end))
    return (
      (ended(s) ? 'Ended ' : 'Ends ') +
      (/^(In |Today |Tonight |Tomorrow |Yesterday )/.test(label)
        ? label[0].toLowerCase() + label.slice(1)
        : label)
    )
  }
  const summary = (s: Slot) => {
    if (!playa) return fullDay(s.start) + ' · ' + span(s)
    return start(s) + ' · ' + end(s)
  }
  const row = (s: Slot, grouped: boolean, at = now) => {
    if (!playa) return grouped ? span(s) : compact(s.start)
    if (ended(s)) return grouped ? 'Ended · ' + duration(s) : end(s)
    if (active(s, at)) return end(s, at)
    return grouped ? duration(s) : when(s.start)
  }
  return { now, playa, when, day, compact, stamp, full, ended, state, start, end, summary, row }
}
export type TimeDisplay = ReturnType<typeof timeDisplay>
