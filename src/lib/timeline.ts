import { rowStart, type SearchSection } from './schedule.ts'

export type Group = SearchSection & { top: number; bottom: number }

export function layoutGroups(results: SearchSection[], row: number, heading: number) {
  let top = 0
  return results.map((group) => {
    const bottom = top + heading + group.ids.length * row
    const section = { ...group, top, bottom }
    top = bottom
    return section
  })
}

// As the clock advances, fold starts into the single Underway section in
// place. Only an explicit query re-sorts the rows or drops ended sessions.
export function advance(sections: SearchSection[], now: number) {
  const first = sections[0]?.start === 'underway' ? 1 : 0
  let end = first
  while (end < sections.length) {
    const { start } = sections[end]
    if (typeof start !== 'number' || start >= now) break
    end++
  }
  if (end === first) return sections
  const groups = sections.slice(0, end)
  const running: SearchSection = {
    start: 'underway',
    ids: groups.flatMap((g) => g.ids),
    starts: groups.flatMap((g) => g.ids.map((_, i) => rowStart(g, i)!)),
  }
  return [running, ...sections.slice(end)]
}

// Pin a session to its on-screen position during rotation and live clock
// updates. A change to the selected time deliberately picks a new position.
export function readingPosition(groups: Group[], scroll: number, row: number) {
  const group = groups.find((g) => g.bottom > scroll)
  if (!group) return
  const offset = scroll - group.top
  const index = Math.min(group.ids.length - 1, Math.floor(offset / row))
  return {
    start: rowStart(group, index),
    id: group.ids[index],
    index,
    fraction: (offset - index * row) / row,
  }
}

export function restorePosition(
  groups: Group[],
  position: ReturnType<typeof readingPosition>,
  row: number,
) {
  if (!position) return
  const { start } = position
  const running = groups[0]
  if (running?.start === 'underway') {
    const index = running.ids.findIndex((id, i) => id === position.id && running.starts[i] === start)
    if (index >= 0) return (index + position.fraction) * row
  }
  if (running?.start === null && running.starts) {
    const index = running.ids.indexOf(position.id)
    if (index >= 0) return (index + position.fraction) * row
  }
  const group = groups.find((g) =>
    start === null ? g.start === null : typeof g.start === 'number' && g.start >= start,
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
    groups.find((g) => typeof g.start === 'number' && g.start >= at)?.top ??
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
      const end = Math.min(g.ids.length, Math.max(0, Math.ceil((offset + height) / row)))
      return { ...g, first: start, end, from: Math.max(0, start - buffer), to: end + buffer }
    })
}
