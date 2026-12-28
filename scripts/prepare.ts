import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { archive, historyDir, legacy } from './source.ts'
import { normalize, photoIndex } from './normalize.ts'
import { years } from './cities.ts'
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
const manifest = selected.map((year) => {
  const raw = year === 2017 ? legacy() : archive(year)
  const data = normalize(raw, year)
  writeFileSync('public/data/photos/' + year + '.json', JSON.stringify(photoIndex(raw)))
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
  return { year, bytes: bytes.length, sha, url }
})
writeFileSync('src/catalogs.generated.json', JSON.stringify(manifest))
// Service workers may be serving a previous build when a new year is published.
writeFileSync('public/data/guides.json', JSON.stringify(manifest))
