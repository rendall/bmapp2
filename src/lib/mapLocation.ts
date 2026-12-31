import type { Point } from './catalog.ts'

// Published camp coordinates are in feet. Some guides only specify an intersection.
export function atCamp(point: Point, camp: Point) {
  return Math.hypot(point.x - camp.x, point.y - camp.y) <= 100
}

// Map offsets are only meaningful in the city plan that produced them.
const key = (year: number) => 'bmapp.mapLocation.' + year

export function readMapLocation(year: number): Point | undefined {
  try {
    const point = JSON.parse(localStorage.getItem(key(year)) ?? 'null')
    if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) return { x: point.x, y: point.y }
  } catch {
    // Unavailable storage must not block opening the map.
  }
}

export function storeMapLocation(year: number, point?: Point) {
  try {
    if (point) localStorage.setItem(key(year), JSON.stringify(point))
    else localStorage.removeItem(key(year))
    return true
  } catch {
    return false
  }
}
