// Run from BMApp with a local checkout of the independent audio branch.
// Only track metadata goes into the application bundle.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'

const cwd = process.argv[2] ?? '../bmapp-audio-source'
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim()
assert(!execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }).trim())
const years: Record<string, Record<string, [number, number, string]>> = {}
const root = join(cwd, 'bmapp-audio')
for (const year of readdirSync(root).filter((name) => /^20\d\d$/.test(name))) {
  const stops = JSON.parse(readFileSync(join(root, year, 'manifest.json'), 'utf8'))
  const guide = JSON.parse(readFileSync('public/data/' + year + '.json', 'utf8'))
  years[year] = {}
  for (const { id, kind } of guide.entries) {
    if (kind !== 'art' || !Object.hasOwn(stops, id)) continue
    assert(/^[a-zA-Z0-9_-]+$/.test(id))
    const { bytes, seconds, sha256 } = stops[id]
    const file = readFileSync(join(root, year, id + '.m4a'))
    assert.equal(file.length, bytes)
    assert.equal(createHash('sha256').update(file).digest('base64'), sha256)
    years[year][id] = [bytes, seconds, sha256]
  }
  console.log(year, Object.keys(years[year]).length, 'art stops')
}
writeFileSync('src/lib/tours.json', JSON.stringify({ revision, years }, null, 2) + '\n')
