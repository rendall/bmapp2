export interface Edition {
  year: number
  bytes: number
  sha: string
  url: string
  version?: string
  majorNote?: string
}

export interface Installed {
  sha: string
  version?: string
}

export function validVersion(version: unknown): version is string {
  return typeof version === 'string' && /^[1-9]\d{0,5}\.(0|[1-9]\d{0,5})$/.test(version)
}

export function major(version = '1.0') {
  return Number(version.split('.')[0])
}

export function compareVersions(a = '1.0', b = '1.0') {
  return major(a) - major(b) || Number(a.split('.')[1]) - Number(b.split('.')[1])
}

export function installedVersion(saved: Installed, edition: Edition) {
  // Before versioning, the only identifier on disk was the content digest.
  return saved.version ?? (saved.sha === edition.sha ? edition.version : undefined)
}

export function revision(saved: Installed, edition: Edition, currentBurn: boolean, skipped?: string) {
  const version = installedVersion(saved, edition)
  if (version ? compareVersions(edition.version, version) <= 0 : saved.sha === edition.sha) return
  if (currentBurn) {
    if (major(edition.version) <= major(version) || major(skipped) >= major(edition.version))
      return 'manual'
    return 'major'
  }
  return skipped === edition.version ? 'manual' : 'historical'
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
        (e.version === undefined || validVersion(e.version)) &&
        (e.majorNote === undefined || (typeof e.majorNote === 'string' && e.majorNote.length <= 240)) &&
        (!byYear.has(e.year) || compareVersions(e.version, byYear.get(e.year)?.version) > 0)
      )
        byYear.set(e.year, {
          year: e.year,
          bytes: e.bytes,
          sha: e.sha,
          url: e.url,
          version: e.version ?? '1.0',
          majorNote: e.majorNote,
        })
    }
  return [...byYear.values()].sort((a, b) => b.year - a.year)
}

export async function publishedEditions() {
  const response = await fetch('/data/guides.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error('Guide check failed')
  const rows = await response.json()
  const index = editions([], rows)
  if (!index.length || index.length !== rows.length) throw new Error('Invalid guide index')
  return index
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
