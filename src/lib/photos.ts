import type { Entry } from './catalog.ts'

// Only the thumbnail hosts used by the archives. Some early records use HTTP
// or put a placeholder such as "processing" in thumbnail_url.
const hosts = new Set([
  'burningman.widen.net',
  'embed.widencdn.net',
  'galleries.burningman.org',
  'surveygizmoresponseuploads.s3.amazonaws.com',
  'i.imgur.com',
  'imgur.com',
  'lh3.googleusercontent.com',
])

export function photoURL(value: unknown) {
  if (typeof value !== 'string' || !URL.canParse(value)) return
  const url = new URL(value)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !hosts.has(url.host) ||
    url.username ||
    url.password
  )
    return
  url.protocol = 'https:'
  return url.href
}

// Share only the URL lookup while this guide is open. Never put it in a
// catalog or a favorite. A failed request can be retried on the next visit.
export function photoLookup(year: number, signal: AbortSignal) {
  let index: Promise<Record<string, string>> | undefined
  return async (entry: Entry) => {
    if (entry.kind === 'event' || (entry.kind === 'camp' && year < 2025)) return
    try {
      index ??= fetch('/data/photos/' + year + '.json', {
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      }).then((response) => {
        if (!response.ok) throw new Error('Photo index unavailable')
        return response.json()
      })
      const links = await index
      if (!signal.aborted) return photoURL(links[entry.id])
    } catch {
      index = undefined
    }
  }
}
