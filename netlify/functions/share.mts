import { readFile } from 'node:fs/promises'
import { appearanceScript, launchStyles } from '../../scripts/launch.ts'
import { clock, shortDate, weekday, type Catalog, type Entry } from '../../src/lib/catalog.ts'
import { photoURL } from '../../src/lib/photos.ts'
import { shareLink } from '../../src/lib/sharing.ts'

export const config = {
  path: '/share/:year/:id',
  method: ['GET', 'HEAD'],
}

// Reuse the published catalogs. Keep only the most recent year in a warm function.
async function loadGuide(year: number) {
  const [data, images] = await Promise.all([
    readFile('public/data/' + year + '.json', 'utf8'),
    readFile('public/data/photos/' + year + '.json', 'utf8').catch(() => '{}'),
  ])
  const { entries }: Catalog = JSON.parse(data)
  const photos: Record<string, string> = JSON.parse(images)
  return { entries: new Map(entries.map((entry) => [entry.id, entry])), photos }
}

let recent: { year: number; guide: ReturnType<typeof loadGuide> } | undefined

function escape(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function summary(entry: Entry) {
  let label = entry.kind === 'camp' ? 'Theme camp' : entry.kind === 'art' ? 'Art' : 'Event'
  if (entry.kind === 'art' && entry.artist) label += ' by ' + entry.artist
  if (entry.kind === 'event' && entry.times?.length) {
    const { start } = entry.times[0]
    const date = weekday(start) + ', ' + shortDate(start) + ' at ' + clock(start) + ' Playa time'
    label = entry.times.length === 1 ? date : entry.times.length + ' sessions starting ' + date
  }
  const text = [label, entry.description].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim()
  return text.length <= 180 ? text : text.slice(0, 180).replace(/\s+\S*$/, '') + '…'
}

function preview(origin: string, year: number, entry: Entry, image?: string) {
  const link = shareLink(origin, year, entry)
  const title = escape(link.title)
  const url = escape(link.url)
  const description = escape(summary(entry))
  const photo = entry.kind === 'event' ? undefined : photoURL(image)
  const imageURL = escape(photo ?? origin + '/share/bmapp.jpg')
  const alt = photo ? escape(entry.name) : 'BMApp’s map of Black Rock City'
  const target = '/#/explore/' + year + '/' + encodeURIComponent(entry.id)
  // Signal Android keeps the last og:image. Offer exactly one image and
  // include the known dimensions only when the map is the chosen image.
  const mapTags = photo
    ? ''
    : `<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffe6bc">
<script>${appearanceScript}</script>
<title>${title}</title>
<link rel="canonical" href="${url}">
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BMApp">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${imageURL}">
${mapTags}
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${imageURL}">
<meta name="twitter:image:alt" content="${alt}">
<style>
${launchStyles('share')}
#open {
  display: grid;
  place-items: center;
  color: #a23a1c;
  font: 600 16px/1.3 system-ui, sans-serif;
  text-decoration: none;
}
.night #open { color: #ffab84 }
#open:focus-visible { outline: 3px solid currentColor; outline-offset: -5px }
#open span {
  transform: translateY(77px);
  text-decoration: underline 1px;
  text-underline-offset: 4px;
  animation: welcome 300ms ease-out 1.5s backwards;
}
@keyframes welcome { from { opacity: 0 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) {
  #open span { animation-duration: 0s }
}
</style>
</head>
<body>
<a id="open" href="${target}" aria-label="Welcome Home. Open ${title} in BMApp"><span>Welcome Home</span></a>
<script>location.replace(document.getElementById('open').href)</script>
</body>
</html>`
}

export default async function share(request: Request) {
  const { origin, pathname } = new URL(request.url)
  const path = /^\/share\/(\d{4})\/([A-Za-z0-9_-]+)\/?$/.exec(pathname)
  const missing = () =>
    new Response('<a href="/">Listing unavailable. Open BMApp</a>', {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  if (!path) return missing()
  const year = Number(path[1])
  const id = path[2]
  if (recent?.year !== year) recent = { year, guide: loadGuide(year) }
  const { guide } = recent
  try {
    const { entries, photos } = await guide
    const entry = entries.get(id)
    if (!entry) return missing()
    return new Response(request.method === 'HEAD' ? null : preview(origin, year, entry, photos[id]), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60',
        'Netlify-CDN-Cache-Control': 'public, s-maxage=3600',
      },
    })
  } catch (error) {
    if (recent?.guide === guide) recent = undefined
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing()
    throw error
  }
}
