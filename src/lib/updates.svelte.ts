// Compare the running page with the actual installed worker, even offline.
// A newer deploy on the server might not have finished installing here.
export const appVersion = document.querySelector<HTMLMetaElement>(
  'meta[name="application-version"]',
)?.content
const major = (version: string) => Number(version.split('.')[0])

export class AppUpdates {
  build = $state('')
  private waiting = $state.raw<ServiceWorker>()
  private pendingVersion = $state('')
  private reading?: ServiceWorker
  majorReady = $derived(!!appVersion && major(this.pendingVersion) > major(appVersion))
  quietReady = $derived(!!this.waiting && !this.majorReady)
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

  private readWaitingVersion() {
    const worker = this.registration?.waiting ?? undefined
    if (worker === this.waiting && (this.pendingVersion || this.reading === worker)) return
    this.waiting = worker
    this.pendingVersion = ''
    if (!worker) return

    const channel = new MessageChannel()
    this.reading = worker
    const close = () => {
      channel.port1.close()
      if (this.reading === worker) this.reading = undefined
    }
    const timeout = setTimeout(close, 5000)
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timeout)
      close()
      // A newer installation may have replaced this worker while it replied.
      if (worker === this.registration?.waiting && typeof data === 'string') this.pendingVersion = data
    }
    try {
      worker.postMessage('app-version', [channel.port2])
    } catch {
      // The worker may have been replaced while the page was suspended.
      clearTimeout(timeout)
      close()
    }
  }

  private observe = () => {
    const registration = this.registration!
    const worker = registration.installing
    this.readWaitingVersion()
    if (!worker || !registration.active) return
    this.checking = true
    const changed = () => {
      if (worker.state === 'installing') return
      worker.removeEventListener('statechange', changed)
      this.checking = false
      this.failed = worker.state === 'redundant'
      this.readWaitingVersion()
    }
    worker.addEventListener('statechange', changed)
    changed()
  }

  async check() {
    // Retry an unanswered message locally, even without a connection.
    this.readWaitingVersion()
    const registration = this.registration
    if (!navigator.onLine || !registration?.active || this.checking || this.restarting) return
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
    if (worker && worker === this.waiting && !this.restarting) {
      this.restarting = true
      worker.postMessage('activate-update')
    }
  }
}
