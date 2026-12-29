import type { City, Point } from './catalog.ts'

// City coordinates are feet from the Golden Spike. Twelve o'clock is up.
export function polar(hours: number, radius: number): Point {
  const angle = (hours * Math.PI) / 6
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}
export const street = (i: number) => (i === 0 ? 'Esplanade' : String.fromCharCode(64 + i))

export function plazaRadius(city: City, distance: number) {
  return city.year >= 2018 || (city.year === 2015 && distance > 4000) ? 100 : 125
}

function hours(value: string) {
  const match = /^(\d{1,2}):([0-5]\d)(?: Portal)?$/.exec(value)
  if (match && +match[1] <= 12) return +match[1] + Number(match[2]) / 60
}

// Only structured intersections and named plaza clock addresses are geocoded.
// Free text, ambiguous crossings and missing values stay in the list.
export function campPoint(city: City, front: string, cross: string): Point | undefined {
  const rings = city.radii.map((_, i) => street(i))
  for (const [road, time] of [
    [front, cross],
    [cross, front],
  ]) {
    const index = rings.indexOf(road)
    const h = hours(time)
    if (index >= 0 && h !== undefined && h >= 2 && h <= 10) return polar(h, city.radii[index])
  }
  const clock = hours(cross)
  if (clock === undefined) return
  let center: Point | undefined
  let radius = 125
  if (front === 'Center Camp Plaza' || /^Rod['’]s (Ring )?Road$/.test(front)) {
    center = polar(6, city.center)
    radius = front === 'Center Camp Plaza' ? (city.year <= 2018 ? 330 : 320) : city.rod
  } else {
    const plaza = /^(\d{1,2}:\d\d) (?:(Public|[BGI]) )?Plaza$/.exec(front)
    if (!plaza) return
    const h = hours(plaza[1])
    const match = city.plazas.find(
      ([time, dist]) =>
        time === h &&
        (plaza[2] === 'Public'
          ? dist > 4000
          : plaza[2]
            ? dist === city.radii[rings.indexOf(plaza[2])]
            : time === 3 || time === 9
              ? dist < 4000
              : dist > 4000),
    )
    if (match) {
      center = polar(...match)
      radius = plazaRadius(city, match[1])
    }
  }
  if (center && radius) {
    const offset = polar(clock, radius)
    return { x: center.x + offset.x, y: center.y + offset.y }
  }
}
