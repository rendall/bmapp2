import { appVersion } from './app-version.ts'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// Include hashed workers, font subsets, icons and all emitted chunks. Catalogs
// live in IndexedDB. The feedback form and link preview images are online only.
const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(
    (file) =>
      file.isFile() &&
      file.name !== 'sw.js' &&
      !/^dist\/(data|feedback|share)(\/|$)/.test(file.parentPath),
  )
  .map((file) => {
    const path = file.parentPath + '/' + file.name
    return {
      url: path.slice(4),
      integrity: 'sha256-' + createHash('sha256').update(readFileSync(path)).digest('base64'),
    }
  })
  .sort((a, b) => a.url.localeCompare(b.url, 'en'))
// Hosts can rewrite HTML after the build. Ship the original page with its worker
// so offline navigation always references this version's scripts and styles.
const indexHTML = readFileSync('dist/index.html', 'utf8')
const source =
  'const appVersion = ' +
  JSON.stringify(appVersion) +
  '\n' +
  'const indexHTML = ' +
  JSON.stringify(indexHTML) +
  '\n' +
  readFileSync('scripts/service-worker.js', 'utf8')
const version = createHash('sha256')
  .update(JSON.stringify(assets) + source)
  .digest('hex')
  .slice(0, 16)
writeFileSync(
  'dist/sw.js',
  'const version = "bmapp-' + version + '"\nconst assets = ' + JSON.stringify(assets) + '\n' + source,
)
console.log('Offline shell:', assets.length, 'files,', version)

// Count the worker as well as everything it caches. PNGs and WOFF2 fonts
// are already compressed. Each text file is a separate HTTP response.
let bytes = 0
let compressed = 0
for (const { url } of [...assets, { url: '/sw.js' }]) {
  const file = readFileSync('dist' + url)
  bytes += file.length
  compressed += /\.(png|woff2)$/.test(url) ? file.length : gzipSync(file, { level: 9 }).length
}
console.log(`Shell including worker: ${bytes} bytes, ${compressed} bytes with gzip`)
