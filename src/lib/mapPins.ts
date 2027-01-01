import type { Entry, Point } from './catalog.ts'
import { sessionAt } from './schedule.ts'

// A timed pin ranges from a faint future fill to solid (underway).
// Zero is reserved for events whose last session has actually ended.
const stops = [
  [0, 0.94],
  [1, 0.84],
  [6, 0.56],
  [18, 0.36],
  [30, 0.225],
  [48, 0.12],
  [72, 0.07],
]
function fill(hours: number) {
  if (hours <= 0) return 1
  for (let i = 1; i < stops.length; i++) {
    const [x, y] = stops[i - 1]
    const [next, value] = stops[i]
    if (hours <= next) return y + ((hours - x) / (next - x)) * (value - y)
  }
  return stops[stops.length - 1][1]
}

export function mapPins(matches: Entry[], now: number, at: number, showPast: boolean, ongoing = false) {
  const pins: Entry[] = []
  const fills = new Map<Entry, number>()
  for (const entry of matches) {
    if (!entry.point) continue
    if (ongoing && (entry.kind !== 'event' || !entry.times?.length)) continue
    if (entry.times?.length) {
      // Looking ahead can remove a match, but can never turn it gray early.
      const slot = sessionAt(entry, Math.max(at, now))
      if (ongoing && (!slot || slot.start > at)) continue
      if (slot) fills.set(entry, fill((slot.start - at) / 3_600_000))
      else if (showPast && (at <= now || !sessionAt(entry, now))) fills.set(entry, 0)
      else continue
    }
    pins.push(entry)
  }
  return { pins, fills }
}

// A place counts once. Repeating events count once per remaining session.
// Only a wholly past group falls back to counting its ended sessions.
export function pinStack(
  items: Entry[],
  cutoff: number,
  fills?: ReadonlyMap<Entry, number>,
  visible?: ReadonlyMap<Entry, unknown>,
  ongoing = false,
) {
  // Detail and Saved maps have no Explore timeline.
  if (!fills) return { lead: items[0], count: items.length }
  let remaining = 0
  let past = 0
  let lead = items[0]
  let best = -1
  let bestTime = Infinity
  for (const entry of items) {
    const value = fills.get(entry)
    const ended = value === 0
    const times = entry.times
    let when = Infinity
    if (!times?.length) remaining++
    else if (ended) {
      past += times.length
      when = -times.at(-1)!.end
    } else {
      for (const slot of times) {
        if (slot.end <= cutoff || (ongoing && slot.start > cutoff)) continue
        remaining++
        when = Math.min(when, Math.max(slot.start, cutoff))
      }
    }
    // A visible match gets the face unless it would turn a live stack gray.
    // Break ties by next start (most recent end for an all-past stack).
    const priority =
      (visible?.has(entry) ? 4 : 0) + (ended ? 0 : value === 1 ? 7 : value !== undefined ? 6 : 5)
    if (priority > best || (priority === best && when < bestTime)) {
      lead = entry
      best = priority
      bestTime = when
    }
  }
  return { lead, count: remaining || past }
}

interface PinNode extends Point {
  items: Entry[]
  sites: number
  distance: number
  children?: [PinNode, PinNode]
}

// One leaf per coordinate, regardless of how many listings or sessions share it.
// Pair the closest neighbors first, within progressively larger spatial buckets.
// Each pass keeps unpaired nodes and replaces pairs with their common parent.
export function pinTree(pins: Entry[]) {
  const sites = new Map<string, PinNode>()
  for (const entry of pins) {
    if (!entry.point) continue
    const { x, y } = entry.point
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    const key = x + ',' + y
    const site = sites.get(key)
    if (site) site.items.push(entry)
    else sites.set(key, { x, y, items: [entry], sites: 1, distance: 0 })
  }
  let level = [...sites.values()].sort((a, b) => a.x - b.x || a.y - b.y)
  for (let radius = 16; level.length > 1; radius *= 1.35) {
    const cells = new Map<number, PinNode[]>()
    // Feet within Black Rock City fit comfortably in a signed 16-bit cell index.
    const cell = (x: number, y: number) => x * 65536 + y
    const pairs: { a: PinNode; b: PinNode; d: number }[] = []
    for (const a of level) {
      const col = Math.floor(a.x / radius)
      const row = Math.floor(a.y / radius)
      for (let x = col - 1; x <= col + 1; x++) {
        for (let y = row - 1; y <= row + 1; y++) {
          const bucket = cells.get(cell(x, y))
          if (!bucket) continue
          for (const b of bucket) {
            const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
            if (d <= radius * radius) pairs.push({ a, b, d })
          }
        }
      }
      const key = cell(col, row)
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(a)
    }
    const used = new Set<PinNode>()
    const next: PinNode[] = []
    for (const { a, b, d } of pairs.sort((u, v) => u.d - v.d)) {
      if (used.has(a) || used.has(b)) continue
      used.add(a)
      used.add(b)
      const sites = a.sites + b.sites
      next.push({
        x: (a.x * a.sites + b.x * b.sites) / sites,
        y: (a.y * a.sites + b.y * b.sites) / sites,
        sites,
        items: b.items.concat(a.items),
        children: [b, a],
        // A parent must open before either of its children can open.
        distance: Math.max(Math.sqrt(d), a.distance, b.distance),
      })
    }
    level = next.concat(level.filter((n) => !used.has(n)))
  }
  return level[0]
}

interface ProjectedPin extends Point {
  items: Entry[]
  opacity: number
}

// Cut the same tree at every zoom. In the transition band, interpolate in
// city coordinates so reversing a pinch retraces the same path. A zero band
// gives exact centroids at rest and skips motion for reduced-motion users.
export function pinSplit(radius: number, band = 0) {
  return (distance: number) =>
    band ? Math.max(0, Math.min(1, (distance - radius + band) / (2 * band))) : Number(distance > radius)
}

export function projectPins(
  root: PinNode | undefined,
  split: (distance: number) => number,
  face?: (items: Entry[]) => Entry,
) {
  const result: ProjectedPin[] = []
  function visit(node: PinNode, x: number, y: number, opacity: number) {
    const progress = split(node.distance)
    if (!node.children || progress === 0) {
      result.push({ x, y, items: node.items, opacity })
      return
    }
    // Keep the parent's illustration visible on the branch that inherits it.
    const lead = progress < 1 ? (face?.(node.items) ?? node.items[0]) : undefined
    for (const child of node.children) {
      const fade = lead && !child.items.includes(lead) ? progress : 1
      visit(child, x + (child.x - node.x) * progress, y + (child.y - node.y) * progress, opacity * fade)
    }
  }
  if (root) visit(root, root.x, root.y, 1)
  return result
}
