import { test } from 'node:test'
import assert from 'node:assert/strict'
import { relativeTime, timeDisplay } from '../src/lib/time.ts'

const instant = (local: string) => Date.parse('2026-09-' + local + ':00-07:00')
const now = instant('02T14:30')
test('Playa Time uses the Black Rock City calendar and six hours of relative time on both sides', () => {
  for (const [local, label] of [
    ['01T16:00', 'Yesterday at 4 PM'],
    ['02T08:30', '6 hours ago'],
    ['02T10:00', '4½ hours ago'],
    ['02T14:15', '15 minutes ago'],
    ['02T14:30', 'Now'],
    ['02T14:45', 'In 15 minutes'],
    ['02T15:30', 'In an hour'],
    ['02T17:30', 'In 3 hours'],
    ['02T18:00', 'In 3½ hours'],
    ['02T20:30', 'In 6 hours'],
    ['02T22:00', 'Tonight at 10'],
    ['03T00:00', 'Tonight at midnight'],
    ['03T09:00', 'Tomorrow at 9 AM'],
    ['04T15:00', 'Friday at 3 PM'],
  ])
    assert.equal(relativeTime(instant(local), now), label)
})
test('midnight does not interrupt a nearby countdown or end an overnight session', () => {
  const start = instant('02T23:45'),
    end = instant('03T00:15')
  assert.equal(relativeTime(end, start), 'In 30 minutes')
  assert.equal(relativeTime(start, end), '30 minutes ago')
  for (const mode of [true, false]) {
    const slot = { start, end }
    assert.equal(timeDisplay(start, mode).state(slot), 'Happening now')
    assert.equal(timeDisplay(end - 60000, mode).ended(slot), false)
    assert.equal(timeDisplay(end, mode).state(slot), 'Ended')
  }
})

test('the chosen time cannot change the status of an occurrence', () => {
  const view = timeDisplay(now, true)
  const slot = { start: instant('02T14:00'), end: instant('02T15:15') }
  assert.equal(view.summary(slot), 'Happening now · Ends in 45 minutes')
  assert.equal(view.row(slot, true), 'Ends in 45 minutes')
  assert.equal(view.end({ ...slot, end: now }), 'Ended just now')
  assert.equal(view.when(instant('03T12:00')), 'Tomorrow at noon')
  assert.equal(view.when(instant('02T20:31')), 'Tonight at 8:31')
  assert.equal(view.row({ start: instant('02T18:00'), end: instant('02T19:30') }, true), '1h 30m')
})

test('Explore counts down from the selection but only the guide clock can mark a session past', () => {
  const view = timeDisplay(now, true)
  const night = { start: instant('02T23:00'), end: instant('03T00:15') }
  assert.equal(view.row(night, true, instant('02T23:45')), 'Ends in 30 minutes')
  assert.equal(view.row(night, false, instant('03T00:00')), 'Ends in 15 minutes')
  assert.equal(view.summary(night), 'Tonight at 11 · Ends tomorrow at 12:15 AM')

  const long = { start: now, end: instant('04T18:00') }
  assert.equal(view.row(long, true, instant('04T09:00')), 'Ends Friday at 6 PM')
  assert.equal(view.row(long, true, instant('04T12:00')), 'Ends in 6 hours')
  assert.equal(view.ended(long), false)
  assert.equal(timeDisplay(night.end, true).row(night, true, night.start), 'Ended · 1h 15m')
})
