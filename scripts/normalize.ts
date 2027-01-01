import { hometownPlaces } from './hometowns.ts'
import { photoURL } from '../src/lib/photos.ts'
import { illustrations2026 } from './illustrations2026.ts'
import { activities2026 } from './activities2026.ts'
import { categoryOf } from '../src/lib/experience.ts'
import { classifyCamps } from './programs.ts'
import { TZDateMini } from '@date-fns/tz'
import { day, validate, zone, type Entry, type Slot, type Kind } from '../src/lib/catalog.ts'
import { campPoint, polar } from '../src/lib/geometry.ts'
import { campLocation2026, cityFor } from './cities.ts'

interface RawEntry {
  uid: string
  year: number | string
  title?: string
  name?: string
  description?: string | null
  event_type?: { label: string }
  artist?: string
  images?: ({ thumbnail_url?: string | null } | null)[] | null
  url?: string | null
  contact_email?: string | null
  hometown?: string
  hosted_by_camp?: string
  located_at_art?: string
  other_location?: string
  location_string?: string
  location?: {
    frontage?: string
    intersection?: string
    string?: string
    distance?: number
    hour?: number
    minute?: number
    gps_latitude?: number
    gps_longitude?: number
  }
  occurrence_set?: { start_time: string; end_time: string }[]
}
export interface Raw {
  camps: RawEntry[]
  arts?: RawEntry[]
  art?: RawEntry[]
  events: RawEntry[]
}

// Build a separate online index. Artwork in the original 2017 file is "arts".
export function photoIndex(raw: Raw) {
  const photos: Record<string, string> = Object.create(null)
  for (const row of [...(raw.arts ?? raw.art ?? []), ...raw.camps]) {
    if (!Array.isArray(row.images)) continue
    for (const image of row.images) {
      const url = photoURL(image?.thumbnail_url)
      if (url) {
        photos[row.uid] = url
        break
      }
    }
  }
  return photos
}

export function localTime(iso: string) {
  const naive = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)$/.exec(iso)
  if (naive) {
    const [, y, m, d, h, mi, s] = naive.map(Number)
    return +new TZDateMini(y, m - 1, d, h, mi, s, zone)
  }
  if (!/(Z|[-+]\d\d:\d\d)$/.test(iso)) throw new Error('Unknown timestamp ' + iso)
  return Date.parse(iso)
}
function midnight(t: number) {
  const dt = new TZDateMini(t, zone)
  dt.setHours(0, 0, 0, 0)
  return +dt
}

export function normalize(raw: Raw, year: number) {
  const city = cityFor(year)
  const entries: Entry[] = []
  const places = new Map<string, Entry>()
  const seen = new Map<string, RawEntry>()
  const starts: number[] = [],
    ends: number[] = []
  function add(rows: RawEntry[], kind: Kind) {
    if (!Array.isArray(rows) || !rows.length) throw new Error('Missing ' + kind + ' data')
    for (const r of rows) {
      if (Number(r.year) !== year) throw new Error('Incorrect year')
      const id = r.uid
      if (seen.has(id)) {
        if (JSON.stringify(seen.get(id)) !== JSON.stringify(r)) throw new Error('Conflicting ID ' + id)
        continue
      }
      seen.set(id, r)
      const e: Entry = {
        id,
        kind,
        name: (r.title || r.name || '').trim(),
        description: r.description?.trim() || '',
        address: '',
        category: kind === 'camp' ? 'Camp' : kind === 'art' ? 'Art' : r.event_type?.label || 'Other',
      }
      entries.push(e)
      if (kind === 'event') {
        if (year === 2026 && illustrations2026.has(id)) e.illustration = illustrations2026.get(id)
        const label = categoryOf(e.category)
        if (year === 2026 && (label === 'Mature' || label === 'Kid-friendly'))
          e.activity = activities2026.get(id)
        const linked = places.get(r.hosted_by_camp || r.located_at_art || '')
        const venue = linked?.kind === (r.hosted_by_camp ? 'camp' : 'art') ? linked : undefined
        e.venue = venue?.id
        e.address = venue?.address || r.other_location?.trim() || ''
        e.point = venue?.point
        const slots: Slot[] = []
        for (const o of r.occurrence_set ?? []) {
          const start = localTime(o.start_time)
          let end = localTime(o.end_time)
          if (!Number.isFinite(start + end)) throw new Error('Bad time for ' + id)
          // Early archives often write the same date on both sides of midnight.
          if (end < start && midnight(start) === midnight(end) && end + day - start <= 12 * 3600000) {
            end += day
            e.note = 'Overnight end inferred from the listed hours.'
          }
          if (end <= start || new TZDateMini(start, zone).getFullYear() !== year) {
            e.note = 'Some dates in the archive are invalid and were omitted.'
            continue
          }
          if (slots.some((s) => s.start === start && s.end === end)) continue
          slots.push({ start, end })
          starts.push(start)
          ends.push(end)
        }
        e.times = slots.sort((a, b) => a.start - b.start)
      } else {
        places.set(id, e)
        const loc = r.location
        e.artist = r.artist?.trim() || undefined
        e.hometown = r.hometown?.trim() || undefined
        const label = (r.location_string || loc?.string || '').trim()
        e.address = label === '&' ? '' : label
        if (kind === 'camp') {
          if (e.hometown) {
            const ids = hometownPlaces(e.hometown)
            if (ids?.length) e.places = ids
          }
          if (year === 2026) e.point = campLocation2026(loc?.gps_latitude, loc?.gps_longitude)
          e.point ??= campPoint(city, loc?.frontage || '', loc?.intersection || '')
        } else if (
          loc?.distance &&
          loc.distance > 0 &&
          loc.hour != null &&
          loc.minute != null &&
          loc.hour >= 0 &&
          loc.hour <= 12 &&
          loc.minute >= 0 &&
          loc.minute < 60
        ) {
          e.point = polar(loc.hour + loc.minute / 60, loc.distance)
        }
      }
    }
  }
  add(raw.camps, 'camp')
  add(raw.arts ?? raw.art ?? [], 'art')
  add(raw.events, 'event')
  classifyCamps(entries)
  // Use the contiguous festival week around the median, ignoring isolated
  // out-of-season submissions for slider bounds only.
  const median = starts.sort((a, b) => a - b)[Math.floor(starts.length / 2)]
  const firstDay = midnight(starts.find((t) => t >= median - 7 * day)!)
  const lastDay = midnight(Math.max(...ends.filter((t) => t <= median + 7 * day)) - 1)
  return validate({ version: 1, year, city, entries, firstDay, lastDay }, year)
}
