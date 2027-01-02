import { hometownPlaces } from './hometowns.ts'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { archive, historyDir, legacy } from './source.ts'
import { normalize, photoIndex } from './normalize.ts'
import { listingContact } from '../src/lib/contact.ts'
import { validVersion } from '../src/lib/editions.ts'
import { years } from './cities.ts'
// Only change a year's version when publishing new guide data.
// Carry the major release note forward through that major's minor releases.
const releases: Record<
  number,
  { version: string; majorNote?: string; welcome?: string; farewell?: string }
> = {
  2015: { version: '1.1' },
  2016: { version: '1.1' },
  2017: { version: '1.1' },
  2018: { version: '1.1' },
  2019: { version: '1.1' },
  2022: { version: '1.1' },
  2023: { version: '1.1' },
  2024: { version: '1.1' },
  2025: { version: '1.1' },
  2026: {
    version: '1.3',
    welcome:
      'Start with a cup of coffee, or listen to the story of Resonance Tree on the art tour. Save a few ideas and leave room for surprises.',
  },
}
const selected = process.env.BMAPP_LEGACY_ONLY === '1' ? [2017] : years
if (selected.length > 1)
  execFileSync(
    'python3',
    [
      'scripts/bmapp_history.py',
      '--dest',
      historyDir,
      '--years',
      ...selected.filter((y) => y !== 2017).map(String),
    ],
    { stdio: ['ignore', 'inherit', 'inherit'] },
  )
mkdirSync('public/data/photos', { recursive: true })
mkdirSync('generated/contacts', { recursive: true })
const unreviewed = new Set<string>()
const manifest = selected.map((year) => {
  const raw = year === 2017 ? legacy() : archive(year)
  const data = normalize(raw, year)
  for (const camp of data.entries)
    if (camp.kind === 'camp' && camp.hometown && !hometownPlaces(camp.hometown))
      unreviewed.add(camp.hometown)
  const photos = photoIndex(raw)
  writeFileSync('public/data/photos/' + year + '.json', JSON.stringify(photos))
  const contacts = Object.fromEntries(
    [...raw.camps, ...(raw.arts ?? raw.art ?? [])].map((row) => [
      row.uid,
      listingContact(row.url, row.contact_email),
    ]),
  )
  writeFileSync('generated/contacts/' + year + '.json', JSON.stringify(contacts))
  const bytes = Buffer.from(JSON.stringify(data))
  const sha = createHash('sha256').update(bytes).digest('hex')
  const url = '/data/' + year + '.json'
  writeFileSync('public' + url, bytes)
  console.log(
    year,
    data.entries.length,
    'entries,',
    data.entries.filter((e) => e.point).length,
    'mapped,',
    data.entries.reduce((n, e) => n + (e.times?.length || 0), 0),
    'occurrences,',
    bytes.length,
    'bytes',
  )
  const release = releases[year] ?? { version: '1.0' }
  if (!validVersion(release.version) || (release.majorNote?.length ?? 0) > 240)
    throw new Error('Invalid release for ' + year)
  return {
    year,
    bytes: bytes.length,
    sha,
    url,
    ...release,
    photoCount: Object.keys(photos).length,
    photoOrigins: [...new Set(Object.values(photos).map((url) => new URL(url).origin))].sort(),
  }
})
writeFileSync('src/catalogs.generated.json', JSON.stringify(manifest))
// Service workers may be serving a previous build when a new year is published.
writeFileSync('public/data/guides.json', JSON.stringify(manifest))
if (unreviewed.size)
  console.warn('Review new camp hometowns in scripts/hometowns.json:', [...unreviewed].sort())
