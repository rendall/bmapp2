import { SvelteMap } from 'svelte/reactivity'
import type { Entry } from './catalog.ts'
import { photoURL } from './photos.ts'
import { photoPrefix, photoRange, photoChoice, type LibraryDB, problem } from './storage.ts'
import bundled from '../catalogs.generated.json'

let db: LibraryDB
const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('bmapp-photos') : undefined
const albums = new SvelteMap<number, Album>()
export function connectPhotos(library: LibraryDB) {
  db = library
}
export function album(year: number) {
  let item = albums.get(year)
  if (!item) {
    item = new Album(year)
    albums.set(year, item)
  }
  return item
}
export function downloadingPhotos() {
  return Array.from(albums.values()).some((a) => a.controller)
}
export function pausePhotos() {
  for (const a of albums.values()) a.controller?.abort()
}
if (channel)
  channel.onmessage = ({ data }) => {
    const item = albums.get(data.year)
    if (data.removed) item?.reset()
    else if (item) void item.refresh()
  }

export async function photoIndex(year: number, signal: AbortSignal) {
  const response = await fetch('/data/photos/' + year + '.json', {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!response.ok) throw new Error('Photo index unavailable. Try again.')
  const links: unknown = await response.json()
  if (!links || typeof links !== 'object' || Array.isArray(links))
    throw new Error('Invalid photo index.')
  const items = new Map<string, string>()
  for (const [id, value] of Object.entries(links)) {
    const url = photoURL(value)
    if (!url || !/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Invalid photograph link.')
    items.set(id, url)
  }
  if (!items.size) throw new Error('No photographs available for this year.')
  return items
}

export type Photo = Blob | { year: number; id: string; url: string }

export function photoLookup(year: number, connected: boolean, signal: AbortSignal) {
  let index: ReturnType<typeof photoIndex> | undefined
  return async (entry: Entry): Promise<Photo | undefined> => {
    if (entry.kind === 'event' || (entry.kind === 'camp' && year < 2025)) return
    const id = entry.id
    const copy = await db.get('preferences', photoRange(year, id)).catch(() => undefined)
    if (copy instanceof Blob) return copy
    if (!connected || signal.aborted) return
    try {
      index ??= photoIndex(year, signal)
      const url = (await index).get(id)
      if (!signal.aborted && url) return { year, id, url }
    } catch {
      index = undefined
    }
  }
}

async function fetchPhoto(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
  })
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/'))
    throw new Error('Photo unavailable')
  const blob = await response.blob()
  if (!blob.size) throw new Error('Empty image')
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  try {
    await image.decode()
  } finally {
    URL.revokeObjectURL(image.src)
  }
  return blob
}

export async function viewPhoto(photo: Photo, signal: AbortSignal) {
  if (photo instanceof Blob) return photo
  const blob = await fetchPhoto(photo.url, signal)
  signal.throwIfAborted()
  const item = album(photo.year)
  try {
    await item.save(photo.id, photo.url, blob, signal, false)
  } catch {
    if (!signal.aborted) item.message = 'Couldn’t save this photograph. Check available storage.'
  }
  return blob
}

class Album {
  readonly saved = new SvelteMap<string, { size: number; url: string }>()
  bytes = $derived(Array.from(this.saved.values()).reduce((sum, item) => sum + item.size, 0))
  controller = $state.raw<AbortController>()
  message = $state('')
  requested = $state(false)
  total = $state(0)
  complete = $derived(this.saved.size > 0 && this.saved.size === this.total && !this.message)
  size = $derived(
    this.bytes < 1e6 ? Math.ceil(this.bytes / 1000) + ' KB' : (this.bytes / 1e6).toFixed(1) + ' MB',
  )
  progress = $derived(
    this.saved.size.toLocaleString() + (this.total ? '/' + this.total.toLocaleString() : '') + ' saved',
  )
  private version = 0
  private initialCount: number
  constructor(readonly year: number) {
    this.total = this.initialCount = bundled.find((e) => e.year === year)?.photoCount ?? 0
    void this.refresh()
  }
  async refresh() {
    const version = ++this.version
    try {
      const tx = db.transaction('preferences')
      const [keys, choice, total] = await Promise.all([
        tx.store.getAllKeys(photoRange(this.year)),
        tx.store.get(photoChoice(this.year)),
        tx.store.get('photoCount:' + this.year),
      ])
      if (version !== this.version) return
      this.requested = choice === true
      this.total = typeof total === 'number' ? total : this.initialCount
      this.saved.clear()
      // Keep byte counts and source URLs in keys so listing the album never loads image data.
      for (const key of keys) {
        const suffix = key.slice(photoPrefix(this.year).length)
        const [id, size] = suffix.split(':', 2)
        this.saved.set(id, { size: Number(size), url: suffix.slice(id.length + size.length + 2) })
      }
    } catch {
      this.message = 'Couldn’t check saved photographs.'
    }
  }
  async save(id: string, url: string, blob: Blob, signal: AbortSignal, bulk: boolean) {
    signal.throwIfAborted()
    const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
    const prefs = tx.objectStore('preferences')
    const choice = await prefs.get(photoChoice(this.year))
    if (choice === false || !(await tx.objectStore('catalogs').count(this.year))) {
      if (bulk) throw new Error('Photo download stopped.')
      return
    }
    signal.throwIfAborted()
    const key = photoPrefix(this.year) + id + ':' + blob.size + ':' + url
    await Promise.all([prefs.delete(photoRange(this.year, id)), prefs.put(blob, key), tx.done])
    this.saved.set(id, { url, size: blob.size })
    if (!bulk) channel?.postMessage({ year: this.year })
  }
  async download() {
    if (this.controller) return
    const ctrl = (this.controller = new AbortController())
    const { signal } = ctrl
    this.message = ''
    try {
      const links = await photoIndex(this.year, signal)
      signal.throwIfAborted()
      const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
      if (!(await tx.objectStore('catalogs').count(this.year))) return
      const prefs = tx.objectStore('preferences')
      signal.throwIfAborted()
      await Promise.all([
        prefs.put(true, photoChoice(this.year)),
        prefs.put(links.size, 'photoCount:' + this.year),
        tx.done,
      ])
      await this.refresh()
      const queue = Array.from(links).filter(([id, url]) => this.saved.get(id)?.url !== url)
      let missing = 0
      const worker = async () => {
        while (queue.length && !signal.aborted) {
          const [id, url] = queue.pop()!
          let blob: Blob
          try {
            blob = await fetchPhoto(url, signal)
          } catch {
            if (!navigator.onLine) {
              ctrl.abort()
              return
            }
            missing++
            continue
          }
          await this.save(id, url, blob, signal, true)
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (signal.aborted) return
      if (missing) this.message = missing + ' unavailable. Resume to retry.'
      // Only prune retired IDs after a successful index fetch.
      const stale = Array.from(this.saved.keys()).filter((id) => !links.has(id))
      if (stale.length) {
        const clear = db.transaction('preferences', 'readwrite')
        await Promise.all([
          ...stale.map((id) => clear.store.delete(photoRange(this.year, id))),
          clear.done,
        ])
      }
    } catch (e) {
      if (!signal.aborted) {
        ctrl.abort()
        this.message = problem(e)
      }
    } finally {
      await this.refresh()
      this.controller = undefined
      channel?.postMessage({ year: this.year })
    }
  }
  reset() {
    this.controller?.abort()
    this.version++
    this.saved.clear()
    this.requested = false
    this.total = this.initialCount
    this.message = ''
  }
  removed() {
    this.reset()
    channel?.postMessage({ year: this.year, removed: true })
  }
  async remove() {
    this.controller?.abort()
    try {
      const tx = db.transaction('preferences', 'readwrite')
      await Promise.all([
        tx.store.put(false, photoChoice(this.year)),
        tx.store.delete(photoRange(this.year)),
        tx.store.delete('photoCount:' + this.year),
        tx.done,
      ])
      this.removed()
    } catch {
      this.message = 'Couldn’t remove photographs. Try again.'
    }
  }
}
