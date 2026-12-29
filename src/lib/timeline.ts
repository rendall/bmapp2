import type { SearchSection } from './schedule.ts'

export type Group = SearchSection & { top: number; bottom: number }

export function layoutGroups(results: SearchSection[], row: number, heading: number) {
  let top = 0
  return results.map(({ start, ids }) => {
    const bottom = top + heading + ids.length * row
    const section = { start, ids, top, bottom }
    top = bottom
    return section
  })
}

// Pin a session to its on-screen position during rotation and live clock
// updates. A change to the selected time deliberately picks a new position.
export function readingPosition(groups: Group[], scroll: number, row: number) {
  const group = groups.find((g) => g.bottom > scroll)
  if (!group) return
  const offset = scroll - group.top
  const index = Math.min(group.ids.length - 1, Math.floor(offset / row))
  return { start: group.start, id: group.ids[index], index, fraction: (offset - index * row) / row }
}

export function restorePosition(
  groups: Group[],
  position: ReturnType<typeof readingPosition>,
  row: number,
) {
  if (!position) return
  const { start } = position
  // If that entire start time expired during sleep, resume with its next neighbor.
  const group = groups.find((g) =>
    start === null ? g.start === null : g.start !== null && g.start >= start,
  )
  if (!group) return
  if (group.start !== start) return group.top
  const index = group.ids.indexOf(position.id)
  return (
    group.top +
    ((index < 0 ? Math.min(position.index, group.ids.length - 1) : index) + position.fraction) * row
  )
}

export function landing(groups: Group[], at: number | null, height: number) {
  if (at === null || groups[0]?.start == null) return 0
  return (
    groups.find((g) => g.start !== null && g.start >= at)?.top ??
    Math.max(0, (groups.find((g) => g.start === null)?.top ?? groups[groups.length - 1].bottom) - height)
  )
}

export function windowGroups(
  groups: Group[],
  scroll: number,
  height: number,
  row: number,
  heading: number,
  sticky: boolean,
) {
  const buffer = 5
  return groups
    .filter((g) => g.bottom > scroll - buffer * row && g.top < scroll + height + buffer * row)
    .map((g) => {
      const offset = scroll - g.top - heading
      const start = Math.min(
        g.ids.length,
        Math.max(0, Math.floor((offset + (sticky ? heading : 0)) / row)),
      )
      const end = Math.max(0, Math.ceil((offset + height) / row))
      return { ...g, first: start, end, from: Math.max(0, start - buffer), to: end + buffer }
    })
}
