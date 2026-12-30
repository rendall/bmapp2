// Treat camp-submitted URLs as links only. Older guides include bare domains.
function website(value: unknown) {
  if (typeof value !== 'string') return
  // Some camps list two sites in the same field.
  const [text] = value.trim().split(/,?\s+(?:and\s+)?(?=https?:\/\/|www\.)/i, 1)
  if (!text || /[\r\n\t\\]/.test(text)) return
  const bare = !/^https?:\/\//i.test(text)
  if (bare && !/^[\w.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(text)) return
  const href = bare ? 'https://' + text : text
  if (!URL.canParse(href)) return
  const url = new URL(href)
  if (!url.hostname.includes('.') || url.username || url.password) return
  return url.href
}

export function listingContact(url: unknown, contactEmail: unknown) {
  const email = typeof contactEmail === 'string' ? contactEmail.trim() : ''
  return {
    website: website(url),
    // Only a single recipient, without mailto headers or a message body.
    email: /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(email) ? email : undefined,
  }
}

export async function fetchContact(year: number, id: string, signal: AbortSignal) {
  try {
    const response = await fetch('/data/contacts/' + year + '/' + encodeURIComponent(id), {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    })
    if (!response.ok) return
    const data = await response.json()
    if (!signal.aborted) return listingContact(data.website, data.email)
  } catch {
    // A missing connection or contact record should never block listing details.
  }
}
