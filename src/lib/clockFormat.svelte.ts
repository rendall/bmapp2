const key = 'bmapp.clockFormat'

function read24() {
  try {
    const saved = localStorage.getItem(key)
    if (saved === '12' || saved === '24') return saved === '24'
  } catch {
    // Fall back to the device preference.
  }
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === false
}

export const clockFormat = $state({ use24: read24() })

export function selectClock(use24: boolean) {
  clockFormat.use24 = use24
  try {
    localStorage.setItem(key, use24 ? '24' : '12')
  } catch {
    // The preference still applies for this session.
  }
}
