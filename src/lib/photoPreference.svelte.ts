// One choice for every year, resolved before opening a deep link.
const key = 'bmapp.showPhotos'

export class PhotoPreference {
  enabled = $state(false)
  failed = $state(false)

  initialize(firstVisit: boolean) {
    // Older versions removed the key when switched off. Preserve that choice
    // on devices with a guide history and record both states going forward.
    try {
      const saved = localStorage.getItem(key)
      if (saved === null) this.set(firstVisit)
      else this.enabled = saved === 'true'
    } catch {
      this.enabled = false
    }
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
      localStorage.setItem(key, String(enabled))
      this.enabled = enabled
      this.failed = false
    } catch {
      this.enabled = false
      this.failed = true
    }
  }
}
