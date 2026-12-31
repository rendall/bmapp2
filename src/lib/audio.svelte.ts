import { audioPrefix, audioRange, retainKey, problem, type LibraryDB } from './storage.ts'
import type { Entry } from './catalog.ts'
import index from './tours.json'

const base =
  import.meta.env.VITE_AUDIO_BASE_URL ||
  'https://raw.githubusercontent.com/rendall/bmapp2/' + index.revision + '/bmapp-audio'
const years: Record<number, Record<string, (string | number)[]>> = index.years
let db: LibraryDB
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('bmapp-audio') : undefined

export function connectAudio(library: LibraryDB) {
  db = library
  for (const tour of Object.values(tours)) void tour.refresh()
}

class Track {
  constructor(
    readonly year: number,
    readonly id: string,
    readonly bytes: number,
    readonly seconds: number,
    readonly digest: string,
  ) {}
  get key() {
    return audioPrefix(this.year) + this.id + ':' + this.digest
  }
  get saved() {
    return tours[this.year].saved.has(this.key)
  }
  available(connected: boolean) {
    return connected || this.saved
  }
  async fetch(signal: AbortSignal) {
    const response = await fetch(base + '/' + this.year + '/' + this.id + '.m4a', {
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
    if (!response.ok) throw new Error('Recording unavailable. Try again later.')
    const bytes = await response.arrayBuffer()
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (bytes.byteLength !== this.bytes || btoa(String.fromCharCode(...hash)) !== this.digest)
      throw new Error('Incomplete recording. Try again.')
    return new Blob([bytes], { type: 'audio/mp4' })
  }
}

class Tour {
  tracks: Track[]
  requested = $state(false)
  saved = $state.raw(new Set<string>())
  missing = $derived.by(() => this.tracks.filter((t) => !this.saved.has(t.key)))
  remaining = $derived(this.missing.reduce((sum, t) => sum + t.bytes, 0))
  controller = $state.raw<AbortController>()
  message = $state('')
  private version = 0

  constructor(readonly year: number) {
    this.tracks = Object.entries(years[year]).map(
      ([id, [bytes, seconds, digest]]) =>
        new Track(year, id, Number(bytes), Number(seconds), String(digest)),
    )
  }
  track(id: string) {
    return this.tracks.find((track) => track.id === id)
  }
  async refresh() {
    const version = ++this.version
    try {
      const tx = db.transaction('preferences')
      const [keys, retain] = await Promise.all([
        tx.store.getAllKeys(audioRange(this.year)),
        tx.store.get(retainKey(this.year)),
      ])
      if (version === this.version) {
        this.saved = new Set(keys)
        this.requested = retain === true
      }
    } catch {
      this.message = 'Couldn’t check downloaded audio.'
    }
  }
  private changed() {
    channel?.postMessage(this.year)
    return this.refresh()
  }
  async recording(track: Track, signal: AbortSignal, bulk = false) {
    const copy = await db.get('preferences', track.key)
    if (copy instanceof Blob) return copy
    const blob = await track.fetch(signal)
    signal.throwIfAborted()
    try {
      // Check the guide and deletion choice inside the write transaction.
      // Even a late response from another tab must respect Remove audio.
      const tx = db.transaction(['catalogs', 'preferences'], 'readwrite')
      const prefs = tx.objectStore('preferences')
      const retain = await prefs.get(retainKey(this.year))
      if (retain === false || !(await tx.objectStore('catalogs').count(this.year))) {
        if (bulk) throw new Error('Audio download stopped.')
        return blob
      }
      signal.throwIfAborted()
      const prefix = audioPrefix(this.year) + track.id + ':'
      await Promise.all([
        prefs.delete(IDBKeyRange.bound(prefix, prefix + '\uffff')),
        prefs.put(blob, track.key),
        tx.done,
      ])
      await this.changed()
    } catch (e) {
      if (bulk || signal.aborted) throw e
      this.message = 'Couldn’t save this recording. Check available storage.'
    }
    return blob
  }
  async download() {
    if (this.controller) return
    const controller = (this.controller = new AbortController())
    const { signal } = controller
    this.message = ''
    try {
      await db.put('preferences', true, retainKey(this.year))
      await this.refresh()
      const queue = this.missing.slice()
      const worker = async () => {
        while (queue.length && !signal.aborted) {
          await this.recording(queue.shift()!, signal, true)
        }
      }
      await Promise.all([worker(), worker(), worker()])
    } catch (error) {
      if (!signal.aborted) this.message = problem(error)
      controller.abort()
    } finally {
      if (this.controller === controller) this.controller = undefined
    }
  }
  stop() {
    this.controller?.abort()
    if (player.track?.year === this.year) player.close()
    this.message = ''
  }
  async remove() {
    this.stop()
    try {
      const tx = db.transaction('preferences', 'readwrite')
      await Promise.all([
        tx.store.delete(audioRange(this.year)),
        tx.store.put(false, retainKey(this.year)),
        tx.done,
      ])
      await this.changed()
    } catch {
      this.message = 'Couldn’t remove the audio. Try again.'
    }
  }
}

export const tours: Record<number, Tour> = Object.fromEntries(
  Object.keys(years).map((y) => [y, new Tour(Number(y))]),
)
if (channel)
  channel.onmessage = ({ data }) => {
    if (db) void tours[data]?.refresh()
  }

// One element survives navigation between artwork, the map and Saved.
class Player {
  track = $state.raw<Track>()
  name = $state('')
  loading = $state(false)
  playing = $state(false)
  position = $state(0)
  error = $state('')
  private artist = ''
  private audio = new Audio()
  private request?: AbortController
  private url?: string
  constructor() {
    const a = this.audio
    a.onplay = () => (this.playing = true)
    a.onpause = () => (this.playing = false)
    a.ontimeupdate = () => (this.position = a.currentTime)
    a.onended = () => this.close()
    a.onerror = () => {
      if (this.url) this.error = 'This device couldn’t play the recording.'
    }
  }
  close() {
    this.request?.abort()
    this.audio.pause()
    this.audio.removeAttribute('src')
    this.audio.load()
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = undefined
    this.track = undefined
    this.loading = this.playing = false
    this.position = 0
    this.error = ''
    if (navigator.mediaSession) navigator.mediaSession.metadata = null
  }
  async toggle(track: Track, entry?: Entry) {
    if (this.track === track && this.url && !this.error) {
      if (this.playing) this.audio.pause()
      else await this.resume()
      return
    }
    this.close()
    const { signal } = (this.request = new AbortController())
    if (entry) {
      this.name = entry.name
      this.artist = entry.artist || 'BMApp'
    }
    this.track = track
    this.loading = true
    try {
      const blob = await tours[track.year].recording(track, signal)
      if (signal.aborted) return
      this.audio.src = this.url = URL.createObjectURL(blob)
      if (navigator.mediaSession && typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: this.name,
          artist: this.artist,
          album: track.year + ' Art Discovery Audio Guide',
        })
      }
      await this.resume()
    } catch (e) {
      if (!signal.aborted) this.error = problem(e)
    } finally {
      if (!signal.aborted) this.loading = false
    }
  }
  private async resume() {
    const url = this.url
    try {
      await this.audio.play()
    } catch (e) {
      if (this.url === url && !(e instanceof DOMException && e.name === 'NotAllowedError'))
        this.error = 'Couldn’t play the recording. Try again.'
    }
  }
  seek(seconds: number) {
    this.audio.currentTime = seconds
  }
}
export const player = new Player()
