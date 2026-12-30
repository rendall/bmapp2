// Also inlined in the guide and share handoff so the first frame needs no network.
const deviceDark = matchMedia('(prefers-color-scheme: dark)')
const papers = {
  light: '#fffefa',
  dark: '#070505',
  bio: '#0e101c',
  'pornj-day': '#fffbf6',
  'pornj-night': '#1c0918',
}

function applyAppearance(choice) {
  deviceDark.onchange = choice === 'system' ? () => applyAppearance('system') : null
  const root = document.documentElement
  const mode = choice === 'system' ? (deviceDark.matches ? 'dark' : 'light') : choice
  root.dataset.mode = mode
  root.classList.toggle('night', mode !== 'light' && mode !== 'pornj-day')
  root.style.setProperty('--paper', papers[mode])
  document.querySelector('meta[name="theme-color"]').content = papers[mode]
}

function readAppearance() {
  try {
    const mode = localStorage.getItem('bmapp.mode')
    if (
      Object.hasOwn(papers, mode) &&
      (!mode.startsWith('pornj') || localStorage.getItem('bmapp.pornj') === '1')
    )
      return mode
  } catch {
    // Use the device setting when storage is disabled.
  }
  return 'system'
}

applyAppearance(readAppearance())
