// Service worker installation finishes only after all app files have been verified.
// Leave the active version in control until someone accepts the restart.
export class AppUpdates {
  build = $state('')
  waiting = $state.raw<ServiceWorker>()
  checking = $state(false)
  failed = $state(false)
  restarting = $state(false)
  replaced = $state(false)
  private registration?: ServiceWorkerRegistration

  listen() {
    const workers = navigator.serviceWorker
    if (!workers) return
    let previous = workers.controller
    const changed = () => {
      // The first install also claims open pages. It doesn't need a reload.
      if (previous && workers.controller !== previous) this.replaced = true
      previous = workers.controller
    }
    workers.addEventListener('controllerchange', changed)
    return () => {
      workers.removeEventListener('controllerchange', changed)
      this.registration?.removeEventListener('updatefound', this.observe)
    }
  }

  watch = (registration: ServiceWorkerRegistration) => {
    this.registration?.removeEventListener('updatefound', this.observe)
    this.registration = registration
    registration.addEventListener('updatefound', this.observe)
    this.observe()
    if (registration.active) void this.check()
  }

  private observe = () => {
    const registration = this.registration!
    const worker = registration.installing
    if (registration.waiting) this.waiting = registration.waiting
    if (!worker || !registration.active) return
    this.checking = true
    const changed = () => {
      if (worker.state === 'installing') return
      worker.removeEventListener('statechange', changed)
      this.checking = false
      this.failed = worker.state === 'redundant'
      this.waiting = registration.waiting ?? undefined
    }
    worker.addEventListener('statechange', changed)
    changed()
  }

  async check() {
    const registration = this.registration
    if (!navigator.onLine || !registration?.active || this.checking || this.waiting) return
    this.failed = false
    this.checking = true
    try {
      await registration.update()
    } catch {
      this.failed = true
    } finally {
      if (!registration.installing) this.checking = false
    }
  }

  activate() {
    const worker = this.registration?.waiting
    if (worker) {
      this.restarting = true
      worker.postMessage('activate-update')
    }
  }
}
