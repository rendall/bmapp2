export interface Edition {
  year: number
  bytes: number
  sha: string
  url: string
}

// Only accept same-origin yearly catalogs in the format this client understands.
export function editions(bundled: Edition[], extra: unknown): Edition[] {
  const byYear = new Map(bundled.map((e) => [e.year, e]))
  if (Array.isArray(extra))
    for (const e of extra) {
      if (
        e &&
        Number.isInteger(e.year) &&
        e.year >= 2000 &&
        e.year < 10000 &&
        Number.isSafeInteger(e.bytes) &&
        e.bytes > 0 &&
        e.bytes <= 50_000_000 &&
        typeof e.sha === 'string' &&
        /^[a-f0-9]{64}$/.test(e.sha) &&
        e.url === '/data/' + e.year + '.json' &&
        !byYear.has(e.year)
      )
        byYear.set(e.year, { year: e.year, bytes: e.bytes, sha: e.sha, url: e.url })
    }
  return [...byYear.values()].sort((a, b) => b.year - a.year)
}

export async function publishedEditions() {
  const response = await fetch('/data/guides.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) return []
  return editions([], await response.json())
}

export function openingYear(
  list: Edition[],
  installed: number[],
  preferred: number | undefined,
  linked: number,
) {
  const known = (y: number) => list.some((e) => e.year === y)
  if (known(linked)) return linked
  if (preferred && installed.includes(preferred) && known(preferred)) return preferred
  const saved = installed.filter(known)
  return saved.length ? Math.max(...saved) : Math.max(...list.map((e) => e.year))
}
