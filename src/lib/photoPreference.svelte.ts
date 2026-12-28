// One choice for every year. Read synchronously before opening a deep link,
// and only treat an explicit opt-in as permission to contact photo hosts.
const key = 'bmapp.showPhotos'

export class PhotoPreference {
  enabled = $state(false)
  failed = $state(false)

  constructor() {
    this.refresh()
  }

  refresh() {
    // A failed opt-out must stay off in this tab, even on reconnect.
    if (this.failed) return
    try {
      this.enabled = localStorage.getItem(key) === 'true'
    } catch {
      this.enabled = false
    }
  }

  set(enabled: boolean) {
    try {
      if (enabled) localStorage.setItem(key, 'true')
      else localStorage.removeItem(key)
      this.enabled = enabled
      this.failed = false
    } catch {
      this.enabled = false
      this.failed = true
    }
  }
}
