import {
  active,
  clock as clock12,
  clock24,
  fullDay,
  shortDate,
  span as range,
  weekday,
  zone,
  type Slot,
} from './catalog.ts'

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
  if (distance < 60) {
    const whole = Math.round(distance)
    if (!whole) return 'Now'
    const text = relative.format(minutes > 0 ? whole : -whole, 'minute')
    return text[0].toUpperCase() + text.slice(1)
  }
  // Round the interval once so the midpoint is exactly 7½ minutes in either direction.
  const quarters = Math.round(distance / 15)
  const hours = Math.floor(quarters / 4)
  const remainder = (quarters % 4) * 15
  const whole = hours === 1 ? '1 hour' : hours + ' hours'
  const length = quarters === 4 ? 'an hour' : remainder ? whole + ' ' + remainder + ' min' : whole
  const label = distance === quarters * 15 ? length : 'about ' + length
  return minutes > 0 ? 'In ' + label : label[0].toUpperCase() + label.slice(1) + ' ago'
}

function namedClock(value: string) {
  if (value === '12:00 AM' || value === '00:00') return 'midnight'
  if (value === '12:00 PM' || value === '12:00') return 'noon'
  return value
}

function playaClock(value: string) {
  return namedClock(value).replace(':00 ', ' ')
}

export function relativeTime(t: number, now: number, clock = clock12) {
  const minutes = (t - now) / 60000
  if (Math.abs(minutes) <= 360) return elapsed(minutes)
  const delta = calendarDay(t) - calendarDay(now)
  const time = playaClock(clock(t))
  if (delta === 1 && time === 'midnight') return 'Tonight at midnight'
  if (delta === 0 && Number(hour(t)) >= 18) return 'Tonight at ' + time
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

function phrase(verb: string, label: string) {
  // Keep the capitals on weekdays and AM/PM.
  return (
    verb +
    ' ' +
    label.replace(/^(In |Today |Tonight |Tomorrow |Yesterday |Now$|An |About |Midnight )/, (s) =>
      s.toLowerCase(),
    )
  )
}

export function timeDisplay(now: number, playa: boolean, use24 = false, inSeason = true) {
  const clock = use24 ? clock24 : clock12
  const span = (slot: Slot) => range(slot, clock)
  // Outside Burn week the clock is parked at the start of the guide.
  // Use weekdays in Playa Time without calling that day "today".
  const when = (t: number) => {
    if (inSeason) return relativeTime(t, now, clock)
    return playa
      ? dayName(t) + ' at ' + playaClock(clock(t))
      : fullDay(t) + ' at ' + namedClock(clock(t))
  }
  const day = (t: number) => {
    if (!playa) return fullDay(t)
    if (!inSeason) return dayName(t)
    const delta = calendarDay(t) - calendarDay(now)
    return delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' : delta === -1 ? 'Yesterday' : dayName(t)
  }
  const compact = (t: number) => (playa ? when(t) : weekday(t) + ' ' + clock(t))
  const stamp = (t: number) => (playa ? when(t) : weekday(t) + ', ' + shortDate(t) + ' · ' + clock(t))
  const full = (t: number) => {
    if (!playa) return fullDay(t) + ' ' + clock(t)
    return phrase(t < now ? 'Started' : 'Starts', when(t))
  }
  const happening = (s: Slot) => inSeason && active(s, now)
  const ended = (s: Slot) => s.end <= now
  const state = (s: Slot) => (ended(s) ? 'Ended' : happening(s) ? 'Happening now' : '')
  const start = (s: Slot) => (happening(s) ? 'Happening now' : full(s.start))
  const end = (s: Slot) => {
    if (inSeason && s.end === now) return 'Ended just now'
    return phrase(ended(s) ? 'Ended' : 'Ends', when(s.end))
  }
  const summary = (s: Slot) => {
    if (!playa) return fullDay(s.start) + ' · ' + span(s)
    return start(s) + ' · ' + end(s)
  }
  const row = (s: Slot, grouped: boolean, at = now) => {
    if (!playa) return grouped ? span(s) : compact(s.start)
    // Only the remaining time at a future stop uses the slider as its origin.
    // Whether the session has ended always comes from the guide clock.
    if (grouped && at > now && active(s, at)) return phrase('Ends', relativeTime(s.end, at, clock))
    if (happening(s) || ended(s)) return end(s)
    return grouped ? duration(s) : full(s.start)
  }
  return {
    now,
    playa,
    clock,
    underway: (at: number, live: boolean) =>
      live && at === now
        ? 'now'
        : playa && live && at > now
          ? when(at)
              .replace(/^In /, 'in ')
              .replace(/^Today/, 'today')
              .replace(/^Tonight/, 'tonight')
              .replace(/^Tomorrow/, 'tomorrow')
          : (playa || live ? dayName(at) : shortDate(at)) +
            ' at ' +
            (playa ? playaClock(clock(at)) : clock(at)),
    headingClock: (t: number) => (playa ? namedClock(clock(t)) : clock(t)),
    span,
    when,
    day,
    compact,
    stamp,
    full,
    ended,
    state,
    start,
    end,
    summary,
    row,
  }
}
export type TimeDisplay = ReturnType<typeof timeDisplay>
