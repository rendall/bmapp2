import type { Entry, Point } from './catalog.ts'

// The small, synchronous first-paint script is shared by all three entry pages.
declare function readAppearance(): Mode
declare function applyAppearance(mode: Mode): void

export const modes = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  bio: 'Bioluminescence',
  'pornj-day': 'PORNJ by day',
  'pornj-night': 'PORNJ by night',
}
export type Mode = keyof typeof modes

const unlockKey = 'bmapp.pornj'
function unlocked() {
  try {
    return localStorage.getItem(unlockKey) === '1'
  } catch {
    return false
  }
}

export const appearance = $state({ mode: readAppearance(), unlocked: unlocked() })

export function selectMode(mode: Mode) {
  appearance.mode = mode
  applyAppearance(mode)
  try {
    localStorage.setItem('bmapp.mode', mode)
  } catch {
    // The choice still applies for this session.
  }
}

export function resetDisorient() {
  appearance.unlocked = false
  if (appearance.mode.startsWith('pornj')) selectMode('system')
  try {
    localStorage.removeItem(unlockKey)
  } catch {
    // The reset still applies for this session.
  }
}

export function checkDisorient(point: Point, entries: Iterable<Entry>) {
  if (appearance.unlocked) return
  // Published locations are in feet. Older guides may only have an intersection.
  for (const { kind, name, point: camp } of entries) {
    if (kind !== 'camp' || name.trim().toLowerCase() !== 'disorient' || !camp) continue
    const distance = Math.hypot(point.x - camp.x, point.y - camp.y)
    if (!Number.isFinite(distance) || distance > 100) continue
    appearance.unlocked = true
    try {
      localStorage.setItem(unlockKey, '1')
    } catch {
      // Keep the unlock in memory, like the choice itself.
    }
    selectMode(document.documentElement.classList.contains('night') ? 'pornj-night' : 'pornj-day')
    return
  }
}

window.addEventListener('storage', ({ key }) => {
  if (!key || key === unlockKey) appearance.unlocked = unlocked()
  if (!key || key === 'bmapp.mode' || key === unlockKey) {
    appearance.mode = readAppearance()
    applyAppearance(appearance.mode)
  }
})
