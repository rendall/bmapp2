const key = 'bmapp.interface'

function readExpanded() {
  try {
    return localStorage.getItem(key) !== 'compact'
  } catch {
    return true
  }
}

export const browsing = $state({ expanded: readExpanded() })

export function selectInterface(expanded: boolean) {
  browsing.expanded = expanded
  try {
    localStorage.setItem(key, expanded ? 'expanded' : 'compact')
  } catch {
    // The preference still applies for this session.
  }
}
