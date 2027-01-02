import { shareLink } from './sharing.ts'
import type { Favorite } from './storage.ts'
const timestamp = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '')
const escape = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[,;]/g, '\\$&')
// RFC 5545 counts bytes including the continuation space. Never split a code point.
function fold(line: string) {
  const encoder = new TextEncoder()
  let out = '',
    length = 0
  for (const char of line) {
    const count = encoder.encode(char).length
    if (length + count > 75) {
      out += '\r\n '
      length = 1
    }
    out += char
    length += count
  }
  return out
}
export function calendar(plans: Favorite[], origin: string, notes = false, personal = false) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BMApp//Black Rock City//EN']
  const stamp = timestamp(Date.now())
  for (const { slot, entry, year, note, personal: local, key } of plans) {
    if (!slot || (local && !personal)) continue
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + year + '-' + encodeURIComponent(key) + '@bmapp2.netlify.app',
      'DTSTAMP:' + stamp,
      'DTSTART:' + timestamp(slot.start),
    )
    if (slot.end > slot.start) lines.push('DTEND:' + timestamp(slot.end))
    lines.push('SUMMARY:' + escape(entry.name))
    if (entry.address) lines.push('LOCATION:' + escape(entry.address))
    if (!local) lines.push('URL:' + shareLink(origin, year, entry).url)
    if (notes && note) lines.push('DESCRIPTION:' + escape(note))
    lines.push('END:VEVENT')
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
