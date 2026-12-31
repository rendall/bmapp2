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
