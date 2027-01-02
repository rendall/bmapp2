import { test } from 'node:test'
import assert from 'node:assert/strict'
import { relativeTime, timeDisplay } from '../src/lib/time.ts'

const instant = (local: string) => Date.parse('2026-09-' + local + ':00-07:00')
const now = instant('02T14:30')
test('Playa Time uses the Black Rock City calendar and six hours of relative time on both sides', () => {
  for (const [local, label] of [
    ['01T16:00', 'Yesterday at 4 PM'],
    ['02T08:30', '6 hours ago'],
    ['02T10:00', '4 hours 30 min ago'],
    ['02T13:30', 'An hour ago'],
    ['02T14:15', '15 minutes ago'],
    ['02T14:30', 'Now'],
    ['02T14:45', 'In 15 minutes'],
    ['02T15:30', 'In an hour'],
    ['02T17:30', 'In 3 hours'],
    ['02T18:00', 'In 3 hours 30 min'],
    ['02T20:30', 'In 6 hours'],
    ['02T22:00', 'Tonight at 10 PM'],
    ['03T00:00', 'Tonight at midnight'],
    ['03T09:00', 'Tomorrow at 9 AM'],
    ['04T15:00', 'Friday at 3 PM'],
  ])
    assert.equal(relativeTime(instant(local), now), label)
})

test('Playa Time keeps minutes below an hour and rounds halfway up to the next quarter', () => {
  const view = timeDisplay(now, true)
  for (const [minutes, label] of [
    [55, '55 minutes'],
    [59, '59 minutes'],
    [60, 'an hour'],
    [61, 'about an hour'],
    [67.5, 'about 1 hour 15 min'],
    [112.5, 'about 2 hours'],
    [127.49, 'about 2 hours'],
    [127.5, 'about 2 hours 15 min'],
    [142.49, 'about 2 hours 15 min'],
    [142.5, 'about 2 hours 30 min'],
    [157.5, 'about 2 hours 45 min'],
    [235, 'about 4 hours'],
    [240, '4 hours'],
    [247, 'about 4 hours'],
    [248, 'about 4 hours 15 min'],
    [255, '4 hours 15 min'],
    [270, '4 hours 30 min'],
    [285, '4 hours 45 min'],
  ] as const) {
    const distance = minutes * 60000
    assert.equal(view.full(now + distance), 'Starts in ' + label)
    assert.equal(view.end({ start: now, end: now + distance }), 'Ends in ' + label)
    assert.equal(view.full(now - distance), 'Started ' + label + ' ago')
    assert.equal(view.end({ start: now - 86400000, end: now - distance }), 'Ended ' + label + ' ago')
  }
})

test('midnight does not interrupt a nearby countdown or end an overnight session', () => {
  const start = instant('02T23:45'),
    end = instant('03T00:15')
  assert.equal(relativeTime(end, start), 'In 30 minutes')
  assert.equal(relativeTime(start, end), '30 minutes ago')
  assert.equal(relativeTime(instant('03T03:40'), start), 'In about 4 hours')
  for (const mode of [true, false]) {
    const slot = { start, end }
    assert.equal(timeDisplay(start, mode).state(slot), 'Happening now')
    assert.equal(timeDisplay(end - 60000, mode).ended(slot), false)
    assert.equal(timeDisplay(end, mode).state(slot), 'Ended')
  }
})

test('Playa Time distinguishes finished midnight sessions from the next one', () => {
  const view = timeDisplay(instant('03T17:04'), true)
  const session = (day: string) => ({
    start: instant(day + 'T00:00'),
    end: instant(day + 'T12:00'),
  })
  assert.equal(view.start(session('01')), 'Started Tuesday at midnight')
  assert.equal(view.start(session('02')), 'Started yesterday at midnight')
  assert.equal(view.summary(session('03')), 'Started midnight this morning · Ended about 5 hours ago')
  assert.equal(view.start(session('04')), 'Starts tonight at midnight')
})

test('the chosen time cannot change the status of an occurrence', () => {
  const view = timeDisplay(now, true)
  const slot = { start: instant('02T14:00'), end: instant('02T15:15') }
  assert.equal(view.summary(slot), 'Happening now · Ends in 45 minutes')
  assert.equal(view.row(slot, true), 'Ends in 45 minutes')
  assert.equal(view.end({ ...slot, end: now }), 'Ended just now')
  assert.equal(view.when(instant('03T12:00')), 'Tomorrow at noon')
  assert.equal(view.when(instant('02T20:31')), 'Tonight at 8:31 PM')
  assert.equal(view.row({ start: instant('02T18:00'), end: instant('02T19:30') }, true), '1h 30m')
})

test('Playa Time names both sides of the event without changing the slider label', () => {
  const time = timeDisplay(now, true)
  const start = instant('02T15:15')
  const session = { start, end: instant('02T16:00') }
  assert.equal(time.full(now), 'Starts now')
  assert.equal(time.full(start), 'Starts in 45 minutes')
  assert.equal(time.stamp(start), 'In 45 minutes')
  assert.equal(time.row(session, false), 'Starts in 45 minutes')
  assert.equal(time.summary(session), 'Starts in 45 minutes · Ends in 1 hour 30 min')
  assert.equal(time.full(instant('02T22:00')), 'Starts tonight at 10 PM')
  assert.equal(time.full(instant('04T15:00')), 'Starts Friday at 3 PM')
  assert.equal(timeDisplay(start, true).row(session, true), 'Ends in 45 minutes')
  assert.equal(timeDisplay(instant('02T23:45'), true).full(instant('03T00:00')), 'Starts in 15 minutes')
})

test('a projected end uses the selected time in Explore without changing the guide clock', () => {
  const view = timeDisplay(instant('02T10:45'), true)
  const talks = { start: instant('02T11:30'), end: instant('02T12:30') }
  assert.equal(view.row(talks, true, instant('02T11:00')), '1h')
  assert.equal(view.row(talks, true, talks.start), 'Ends in an hour')
  assert.equal(view.row(talks, true, instant('02T12:00')), 'Ends in 30 minutes')
  assert.equal(view.row(talks, true, instant('02T12:15')), 'Ends in 15 minutes')
  assert.equal(view.summary(talks), 'Starts in 45 minutes · Ends in 1 hour 45 min')
  assert.equal(view.ended(talks), false)
  assert.equal(timeDisplay(talks.end, true).row(talks, true, talks.start), 'Ended just now')
})

test('24-hour clocks use Black Rock City midnight and keep relative durations', () => {
  const slot = { start: instant('02T23:45'), end: instant('03T00:00') }
  for (const playa of [false, true]) {
    const view = timeDisplay(now, playa, true)
    assert.equal(view.span(slot), '23:45 – Thu 00:00')
    assert.equal(view.clock(instant('03T12:00')), '12:00')
    assert.equal(view.clock(instant('03T08:30')), '08:30')
  }
  const time = timeDisplay(now, true, true)
  assert.equal(time.full(slot.start), 'Starts tonight at 23:45')
  assert.equal(time.full(slot.end), 'Starts tonight at midnight')
  assert.equal(time.full(now + 600000), 'Starts in 10 minutes')
})

test('Playa Time names noon and midnight in both formats without changing nearby countdowns', () => {
  const slot = { start: instant('02T21:00'), end: instant('03T00:00') }
  for (const use24 of [false, true]) {
    const view = timeDisplay(now, true, use24)
    assert.equal(
      view.summary(slot),
      'Starts tonight at ' + (use24 ? '21:00' : '9 PM') + ' · Ends tonight at midnight',
    )
    assert.equal(view.stamp(instant('02T00:00')), 'Midnight this morning')
    assert.equal(view.compact(instant('03T12:00')), 'Tomorrow at noon')
    assert.equal(view.headingClock(slot.end), 'midnight')
    assert.equal(view.headingClock(instant('03T12:00')), 'noon')
    assert.equal(timeDisplay(instant('02T23:45'), true, use24).end(slot), 'Ends in 15 minutes')
  }
  const time = timeDisplay(now, true, true)
  assert.equal(time.full(instant('03T00:15')), 'Starts tomorrow at 00:15')
  assert.equal(time.full(instant('03T12:15')), 'Starts tomorrow at 12:15')
  assert.equal(timeDisplay(now, false, true).headingClock(slot.end), '00:00')
})

test('outside Burn week Playa Time uses weekdays without treating opening day as today', () => {
  const opening = Date.parse('2026-08-30T00:00:00-07:00')
  const bath = {
    start: Date.parse('2026-08-31T13:00:00-07:00'),
    end: Date.parse('2026-08-31T15:00:00-07:00'),
  }
  const playa = timeDisplay(opening, true, false, false)
  assert.equal(playa.summary(bath), 'Starts Monday at 1 PM · Ends Monday at 3 PM')
  assert.equal(playa.day(bath.start), 'Monday')
  assert.equal(playa.stamp(opening), 'Sunday at midnight')
  assert.equal(playa.start({ start: opening, end: opening + 3600000 }), 'Starts Sunday at midnight')
  assert.equal(playa.underway(bath.start, false), 'Monday at 1 PM')
  const military = timeDisplay(opening, true, true, false)
  assert.equal(military.compact(bath.start), 'Monday at 13:00')
  assert.equal(military.full(instant('02T12:00')), 'Starts Wednesday at noon')
  assert.equal(
    timeDisplay(opening, false, false, false).summary(bath),
    'Monday, Aug 31 · 1:00 PM – 3:00 PM',
  )
})
