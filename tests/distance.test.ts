import type { Entry, Point } from '../src/lib/catalog.ts'
import { initial, SearchEngine } from '../src/lib/search.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceLabel, localeUnits, mapScale } from '../src/lib/distance.ts'

test('distance defaults use the region, including when a language spans regions', () => {
  assert.equal(localeUnits('en-US-u-ms-metric'), 'metric')
  assert.equal(localeUnits('en-CA-u-ms-ussystem'), 'imperial')
  for (const locale of ['en-US', 'es-US', 'en-GB', 'en-LR', 'my-MM'])
    assert.equal(localeUnits(locale), 'imperial')
  for (const locale of ['fi-FI', 'en-CA', 'en-AU', 'es-ES', 'fr', 'invalid_locale'])
    assert.equal(localeUnits(locale), 'metric')
})

test('straight-line distances use the same feet-based coordinates as the map', () => {
  const here = { x: -300, y: 1200 }
  assert.equal(distanceLabel(undefined, here, 'metric'), undefined)
  assert.equal(distanceLabel(here, undefined, 'imperial'), undefined)
  assert.equal(distanceLabel(here, here, 'imperial'), '< 50 ft')
  assert.equal(distanceLabel(here, here, 'metric'), '< 10 m')
  const there = { x: 209, y: 522 }
  assert.equal(distanceLabel(here, there, 'imperial'), '850 ft')
  assert.equal(distanceLabel(there, here, 'metric'), '260 m')
  assert.equal(distanceLabel(here, { x: 4980, y: 1200 }, 'imperial'), '1 mi')
  assert.equal(distanceLabel(here, { x: 2967, y: 1200 }, 'metric'), '1 km')
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format
  assert.equal(distanceLabel(here, { x: 2340, y: 1200 }, 'imperial'), number(0.5) + ' mi')
  assert.equal(distanceLabel(here, { x: 4980, y: 1200 }, 'metric'), number(1.6) + ' km')
})

test('the scale bar measures a round distance in the selected system', () => {
  assert.deepEqual(mapScale(0.15, 'imperial'), { width: 75, label: '500 ft' })
  const metric = mapScale(0.15, 'metric')
  assert.equal(metric.label, '200 m')
  assert.ok(Math.abs(metric.width * 0.3048 - 30) < 0.001)
})

test('place sorting uses raw distances, alphabetical ties and keeps unmapped matches last', () => {
  for (const kind of ['camp', 'art'] as const) {
    const place = (name: string, point?: Point): Entry => ({
      kind,
      name,
      id: name,
      category: kind,
      description: '',
      address: '',
      point,
    })
    const engine = new SearchEngine([
      place('Absent'),
      place('East', { x: 103, y: 4 }),
      place('Far', { x: 106, y: 0 }),
      place('Beside', { x: 100, y: 5 }),
      place('Here', { x: 100, y: 0 }),
      place('Unknown'),
    ])
    const filters = { ...initial, kind, sort: 'distance' as const }
    const ordered = (x: number) => engine.search(filters, { x, y: 0 })
    assert.deepEqual(ordered(100), ['Here', 'Beside', 'East', 'Far', 'Absent', 'Unknown'])
    assert.deepEqual(ordered(106), ['Far', 'East', 'Here', 'Beside', 'Absent', 'Unknown'])
  }
})
