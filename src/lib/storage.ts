import { openDB, type DBSchema } from 'idb'
import { validate, type Catalog, type Entry, type Slot, bookmarkId } from './catalog.ts'
import { compareVersions, type Installed, type Edition } from './editions.ts'
export interface Favorite {
  key: string
  year: number
  entry: Entry
  slot?: Slot
  note?: string
  personal?: boolean
  visitId?: string
}
interface Library extends DBSchema {
  catalogs: { key: number; value: { bytes: Uint8Array<ArrayBuffer>; sha: string } }
  preferences: { key: string; value: number | Edition[] | Installed | boolean | Blob }
  saved: { key: [number, string]; value: Favorite }
}
export const openLibrary = () =>
  openDB<Library>('bmapp', 1, {
    upgrade(db) {
      db.createObjectStore('catalogs')
      db.createObjectStore('preferences')
      db.createObjectStore('saved')
    },
  })
export type LibraryDB = Awaited<ReturnType<typeof openLibrary>>
// The visitor can close the app immediately after switching years or saving.
export async function selectYear(db: LibraryDB, year: number) {
  const tx = db.transaction('preferences', 'readwrite', { durability: 'strict' })
  await Promise.all([tx.store.put(year, 'selected'), tx.done])
}

// Older installs have no marker. Seed it from saved catalogs, never from an
// announced or deferred year. Keep it even if the user later removes a guide.
export async function handledYear(db: LibraryDB) {
  const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
  const preferences = tx.objectStore('preferences')
  const previous = await preferences.get('handledYear')
  if (typeof previous === 'number') return previous
  const installed = await tx.objectStore('catalogs').getAllKeys()
  const latest = Math.max(0, ...installed)
  if (latest) await Promise.all([preferences.put(latest, 'handledYear'), tx.done]).catch(() => {})
  return latest
}

export async function savedFor(db: LibraryDB, year: number) {
  const entries = await db.getAll('saved', IDBKeyRange.bound([year, ''], [year, '\uffff']))
  return new Map(entries.map((f) => [f.key, f]))
}
export async function toggle(db: LibraryDB, year: number, entry: Entry, slot?: Slot) {
  const key = bookmarkId(entry.id, slot?.start)
  const tx = db.transaction('saved', 'readwrite', { durability: 'strict' })
  const saved = await tx.store.get([year, key])
  if (saved) await tx.store.delete([year, key])
  else await tx.store.put({ key, year, entry, slot }, [year, key])
  await tx.done
  return !saved
}

async function parse(bytes: Uint8Array<ArrayBuffer>, sha: string, year: number): Promise<Catalog> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const actual = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
  if (sha !== actual) throw new Error('The catalog is incomplete or damaged.')
  return validate(JSON.parse(new TextDecoder().decode(bytes)), year)
}
// Keep the small version records beside the index so checking all guides
// doesn't read megabytes of catalogs. Backfill pre-versioning installs once.
export async function installedGuides(db: LibraryDB, bundled: Edition[]) {
  const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
  const catalogs = tx.objectStore('catalogs')
  const preferences = tx.objectStore('preferences')
  const installed: Record<number, Installed> = {}
  for (const year of await catalogs.getAllKeys()) {
    const key = 'installed:' + year
    const saved = await preferences.get(key)
    if (saved && typeof saved === 'object' && 'sha' in saved) installed[year] = saved
    else {
      const { sha } = (await catalogs.get(year))!
      const version = bundled.find((e) => e.year === year && e.sha === sha)?.version
      installed[year] = { sha, version }
      await preferences.put(installed[year], key)
    }
  }
  await tx.done
  return installed
}

// Separate keys let us list audio without loading any blobs, and remove it
// atomically with its guide without upgrading the database under open tabs.
export const audioPrefix = (year: number) => 'audio:' + year + ':'
export const audioRange = (year: number) =>
  IDBKeyRange.bound(audioPrefix(year), audioPrefix(year) + '\uffff')
export const retainKey = (year: number) => 'retainAudio:' + year

export const photoPrefix = (year: number) => 'photo:' + year + ':'
export const photoChoice = (year: number) => 'retainPhotos:' + year
export function photoRange(year: number, id?: string) {
  const prefix = photoPrefix(year) + (id ? id + ':' : '')
  return IDBKeyRange.bound(prefix, prefix + '\uffff')
}

export async function removeCatalog(db: LibraryDB, year: number) {
  const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
  const prefs = tx.objectStore('preferences')
  if ((await prefs.count(photoRange(year))) || (await prefs.get(photoChoice(year))) === true)
    await prefs.put(false, photoChoice(year))
  if ((await prefs.count(audioRange(year))) || (await prefs.get(retainKey(year))) === true)
    await prefs.put(false, retainKey(year))
  await Promise.all([
    tx.objectStore('catalogs').delete(year),
    prefs.delete(photoRange(year)),
    prefs.delete('photoCount:' + year),
    prefs.delete(audioRange(year)),
    tx.objectStore('preferences').delete('installed:' + year),
    tx.done,
  ])
}

export async function readCatalog(db: LibraryDB, year: number) {
  const record = await db.get('catalogs', year)
  if (record) return { data: await parse(record.bytes, record.sha, year), sha: record.sha }
}
export async function download(
  db: LibraryDB,
  edition: Edition,
  editions: Edition[],
  signal: AbortSignal,
  progress: (percent: number) => void,
  updating = false,
) {
  const { year, bytes: size, sha, url } = edition
  const response = await fetch(url, { cache: 'no-store', signal })
  if (!response.ok || !response.body)
    throw new Error('Catalog unavailable (HTTP ' + response.status + ').')
  const bytes = new Uint8Array(size)
  const reader = response.body.getReader()
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > size) {
      await reader.cancel()
      throw new Error('The download does not match this app version.')
    }
    bytes.set(value, total - value.length)
    progress(Math.floor((95 * total) / size))
  }
  if (total !== size) throw new Error('The download ended early.')
  const data = await parse(bytes, sha, year)
  signal.throwIfAborted()
  // Never delete a working catalog to make space. A failed transaction rolls back.
  const tx = db.transaction(['catalogs', 'preferences'], 'readwrite', { durability: 'strict' })
  const preferences = tx.objectStore('preferences')
  const previous = await preferences.get('handledYear')
  const key = 'installed:' + year
  const prior = await preferences.get(key)
  if (updating && !(await tx.objectStore('catalogs').count(year)))
    throw new Error('This guide has been removed.')
  if (
    prior &&
    typeof prior === 'object' &&
    'sha' in prior &&
    prior.version &&
    compareVersions(prior.version, edition.version) > 0
  )
    throw new Error('A newer guide is already installed.')
  signal.throwIfAborted()
  await Promise.all([
    tx.objectStore('catalogs').put({ bytes, sha }, year),
    preferences.put(Math.max(year, typeof previous === 'number' ? previous : 0), 'handledYear'),
    preferences.put({ sha, version: edition.version }, key),
    !updating && preferences.put(year, 'selected'),
    preferences.put(editions, 'editions'),
    tx.done,
  ])
  progress(100)
  return { data, sha }
}
export function problem(err: unknown) {
  if (err instanceof DOMException && err.name === 'QuotaExceededError')
    return 'Storage is full. Free space on this device and retry.'
  if (err instanceof DOMException && err.name === 'AbortError') return 'Download canceled.'
  if (err instanceof TypeError || (err instanceof DOMException && err.name === 'TimeoutError'))
    return 'Connection interrupted. Go online and retry.'
  return err instanceof Error ? err.message : 'Could not access device storage.'
}

export async function prepareOffline(watch: (registration: ServiceWorkerRegistration) => void) {
  if (!import.meta.env.PROD) throw new Error('Use the production build for offline mode.')
  if (!('serviceWorker' in navigator)) throw new Error('Offline mode needs HTTPS and service workers.')
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('Could not confirm offline access. Stay online and retry.')),
      30000,
    ),
  )
  const install = async () => {
    const result = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    watch(result)
    // ready never rejects. Report a failed first install promptly, but let a
    // working active version answer the verification request during updates.
    const worker = result.installing
    if (!result.active && worker) {
      await new Promise<void>((resolve, reject) => {
        const checkState = () => {
          if (worker.state === 'redundant')
            reject(new Error('BMApp needs internet to reopen. Stay online and retry offline setup.'))
          else if (worker.state === 'activated') resolve()
          else return
          worker.removeEventListener('statechange', checkState)
        }
        worker.addEventListener('statechange', checkState)
        checkState()
      })
    }
    const registration = await navigator.serviceWorker.ready
    const channel = new MessageChannel()
    const ready = new Promise<string>((resolve, reject) => {
      channel.port1.onmessage = ({ data }) =>
        data
          ? resolve(typeof data === 'string' ? data : '')
          : reject(new Error('Offline files are missing. Reconnect and retry.'))
    })
    registration.active?.postMessage('verify', [channel.port2])
    return ready
  }
  return Promise.race([install(), timeout])
}
