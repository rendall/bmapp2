import test from 'node:test'
import assert from 'node:assert/strict'
import { agendaRows, gapLength } from '../src/lib/agenda.ts'
import { calendar } from '../src/lib/calendar.ts'
import type { Favorite } from '../src/lib/storage.ts'
const date = Date.parse('2026-09-02T00:00:00-07:00'),
  hour = 3600000
function plan(a: number, b: number): Favorite {
  const key = 'id' + a
  return {
    year: 2026,
    key,
    slot: { start: date + a * hour, end: date + b * hour },
    entry: {
      name: 'Coffee, tea; 🍩'.repeat(12),
      address: '6 & C',
      id: key,
      kind: 'event',
      description: '',
      category: 'Food',
    },
    note: 'private\ntext',
  }
}
test('agenda respects overnight boundaries, overlaps and open visits', () => {
  const rows = agendaRows(
    [plan(-3, 0), plan(-2, 1), plan(10, 11), plan(10.5, 12), plan(11, 11.5), plan(15, 15), plan(16, 18)],
    date,
  )
  assert.equal(rows.size, 6)
  assert.equal(rows.get('id10.5')?.overlap, true)
  assert.equal(gapLength(rows.get('id15')!.gap!), '3 hours')
  assert.equal(gapLength(rows.get('id16')!.gap!), '1 hour')
})
test('calendar is UTC, escaped and folded with opt-in private data', () => {
  const items = [plan(23, 26), { ...plan(15, 15), personal: true }]
  const out = calendar(items, 'https://example.com')
  assert.match(out, /DTSTART:20260903T060000Z\r\nDTEND:20260903T090000Z/)
  assert.ok(out.includes('Coffee\\, tea\\; 🍩'))
  assert.ok(out.includes('/share/2026/id23'))
  assert.doesNotMatch(out, /private|id15/)
  assert.ok(out.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  const full = calendar(items, 'https://example.com', true, true)
  assert.ok(full.includes('private\\ntext'))
  assert.equal(full.match(/DTEND/g)?.length, 1)
  assert.equal(full.match(/BEGIN:VEVENT/g)?.length, 2)
  assert.doesNotMatch(full, /share\/2026\/id15/)
})
