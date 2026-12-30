import type { Point } from './catalog.ts'

export type Units = 'imperial' | 'metric'
export const unitsKey = 'bmapp.distanceUnits'

export function localeUnits(locale: string): Units {
  try {
    const tag = new Intl.Locale(locale)
    // Some devices provide an explicit Unicode measurement-system preference.
    const system = tag.toString().match(/-ms-(metric|ussystem|uksystem)(?:-|$)/)?.[1]
    if (system) return system === 'metric' ? 'metric' : 'imperial'
    const region = tag.maximize().region
    // Use miles in the UK too, since these are travel distances.
    if (region && ['US', 'GB', 'LR', 'MM'].includes(region)) return 'imperial'
  } catch {
    // An unrecognized language tag shouldn't prevent opening a guide.
  }
  return 'metric'
}

export function readUnits(): Units {
  try {
    const stored = localStorage.getItem(unitsKey)
    if (stored === 'imperial' || stored === 'metric') return stored
  } catch {
    // The preference can still be changed for this session.
  }
  return localeUnits(navigator.language)
}

const metersPerFoot = 0.3048
const feetPerMile = 5280
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format

// Both points are in the same year's city grid, in feet from the Golden Spike.
export function distanceLabel(from: Point | undefined, to: Point | undefined, units: Units) {
  if (!from || !to) return
  const feet = Math.hypot(to.x - from.x, to.y - from.y)
  if (!Number.isFinite(feet)) return
  if (units === 'imperial') {
    if (feet < 50) return '< 50 ft'
    if (feet < feetPerMile / 2) return number(Math.round(feet / 50) * 50) + ' ft'
    return number(feet / feetPerMile) + ' mi'
  }
  const meters = feet * metersPerFoot
  if (meters < 10) return '< 10 m'
  const rounded = Math.round(meters / 10) * 10
  if (rounded < 1000) return number(rounded) + ' m'
  return number(meters / 1000) + ' km'
}

// Choose a round scale bar label and draw its exact width in map pixels.
export function mapScale(pixelsPerFoot: number, units: Units) {
  const metric = units === 'metric'
  const pixelsPerUnit = metric ? pixelsPerFoot / metersPerFoot : pixelsPerFoot
  const steps = metric ? [10, 20, 50, 100, 200, 500, 1000] : [50, 100, 200, 500, 1000, 2000]
  const size = steps.filter((n) => n * pixelsPerUnit < 100).at(-1) ?? steps[0]
  const label = metric && size === 1000 ? '1 km' : number(size) + (metric ? ' m' : ' ft')
  return { width: size * pixelsPerUnit, label }
}
