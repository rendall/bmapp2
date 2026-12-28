// Run `npm run share-card` to refresh the checked-in JPEG.
// The release build copies the image without launching Chromium.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { polar } from '../src/lib/geometry.ts'
import { cityFor } from './cities.ts'

const city = cityFor(2025)
const font = readFileSync(
  'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
).toString('base64')
const mark = readFileSync('public/mark.svg').toString('base64')

// Look toward 12 o'clock over the streets. Keep the title in the central square
// for messengers that crop a landscape card down to a small thumbnail.
function point(hour: number, radius: number) {
  const { x, y } = polar(hour, radius)
  const depth = 1 - y / 16500
  return [600 + (0.1 * x) / depth, 440 + (0.027 * y) / depth].join(',')
}
const ring = (radius: number, reverse = false) =>
  Array.from({ length: 161 }, (_, i) => point(reverse ? 10 - i / 20 : 2 + i / 20, radius)).join(' ')
const esplanade = city.radii[0]
const outer = city.radii.at(-1)!
const streets = city.radii.map((r) => 'M' + ring(r))
for (let i = 8; i <= 40; i++) {
  const start = i % 2 === 0 ? esplanade : city.quarter
  streets.push('M' + point(i / 4, start) + 'L' + point(i / 4, outer))
}

function pin(x: number, y: number, color: string, symbol: string) {
  return `<g transform="translate(${x} ${y})">
    <ellipse rx="25" ry="6" fill="#6c331d" opacity=".27"/>
    <path d="M0 0C-8-13-41-42-41-66a41 41 0 1 1 82 0C41-42 8-13 0 0Z" fill="${color}" stroke="#fff9ee" stroke-width="6" stroke-linejoin="round"/>
    <g transform="translate(0 -66)" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${symbol}</g>
  </g>`
}

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(`<!doctype html><style>
    @font-face { font-family: DM; font-weight: 100 1000; src: url(data:font/woff2;base64,${font}); }
    body { margin: 0; background: linear-gradient(#f6c190, #ffe3b5 44%, #ffebba 58%, #eeb36a 58%, #fff0cb 79%, #fac884); color: #2b211c; font-family: DM; }
    header { position: absolute; width: 100%; top: 46px; text-align: center; }
    h1 { margin: 0; display: flex; justify-content: center; align-items: center; gap: 20px; font-size: 124px; font-weight: 900; line-height: 1; letter-spacing: -.058em; }
    h1 img { width: 111px; margin-top: 5px; }
    p { margin: 23px 0 0; font-size: 33px; line-height: 1.15; font-weight: 680; letter-spacing: -.037em; }
    svg { display: block; }
  </style>
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="light"><stop stop-color="#fff5b2"/><stop offset="1" stop-color="#ffe9ac" stop-opacity="0"/></radialGradient>
      <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#f34d21"/><stop offset="1" stop-color="#ffb22f"/></linearGradient>
      <clipPath id="stripes"><path d="M420 245h360v62H420zM420 311h360v15H420zM420 332h360v12H420zM420 351h360v14H420z"/></clipPath>
      <linearGradient id="blocks" x2="0" y2="1"><stop stop-color="#ce7849"/><stop offset="1" stop-color="#ac4a2c"/></linearGradient>
      <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" stitchTiles="stitch"/></filter>
    </defs>
    <ellipse cx="600" cy="369" rx="480" ry="310" fill="url(#light)"/>
    <g fill="#fff5d5" opacity=".8">
      <path d="M-50 183l159-8 43-9 37 2 45 12 61 5H-50ZM130 263l102-6 28-5 41 8 103 4z"/>
      <path d="M850 232l83-8 54-14 40 4 25 9 170 8zM762 288l103-10 48 5 112 6zM956 105l146-12 41 6 109 4z"/>
    </g>
    <circle cx="600" cy="374" r="118" fill="url(#sun)" clip-path="url(#stripes)"/>
    <path fill="#e69c6d" d="M0 332l68-6 58 7 28-4 54 7 25-2 36 7 55-2 102 13 83 2 87 7 84-5 26 1 83-12 17 2 63-8 55-3 78-14 54 7 74-11 70 8V366H0Z"/>
    <path fill="#c97751" d="M0 337l38-5 31 5 70 4 51-4 75 13 65 4 93 9 147 2H0ZM665 365l98-7 32-6 57 1 66-13 64 1 48-9 24 2 61-12 85 10V365Z"/>
    <path fill="#a75438" d="M0 340l35 2 51 9 63-2 46 7 96 9H0ZM860 365l120-11 26 1 51-11 32 2 47-8 64 1V365Z"/>
    <path fill="#fff4c2" opacity=".85" d="M369 369h433l-157 5-64 4ZM445 388l228-9 88 4zM540 398l97-6 44 3z"/>
    <path fill="url(#blocks)" d="M${ring(outer)}L${ring(esplanade, true)}Z"/>
    <g fill="none" stroke="#ffe2a8" stroke-linejoin="round">
      <path d="${streets.join(' ')}" stroke-width="3.6"/>
      <path d="M${ring(esplanade)}" stroke-width="6"/>
      ${city.plazas.map(([h, r]) => `<ellipse transform="translate(${point(h, r)})" rx="17" ry="7" stroke-width="4" fill="#c76b39"/>`).join('')}
      <ellipse cx="600" cy="539" rx="52" ry="20" stroke-width="6" fill="#bf582d"/>
    </g>
    <g stroke="#c97743" fill="none" stroke-width="2.5" stroke-dasharray="11 9">
      <path d="M350 440H850M600 401v118"/>
    </g>
    <ellipse cx="600" cy="440" rx="28" ry="10" stroke="#c97743" stroke-width="3" fill="#ffe1a1"/>
    ${pin(356, 496, '#008779', '<path d="M-18 15 4-18M18 15-4-18M-20 15H20M-6 15 0 4 6 15"/>')}
    ${pin(600, 485, '#ed5029', '<rect x="-17" y="-15" width="34" height="32" rx="4"/><path d="M-9-20v9M9-20v9M-17-4h34M-7 4h.3M1 4h.3M9 4h.3M-7 11h.3M1 11h.3"/>')}
    ${pin(844, 520, '#8350cd', '<path d="M0-20 10-4H-10ZM-18 4h13v13h-13Z"/><circle cx="11" cy="10" r="7"/>')}
    <rect width="1200" height="630" opacity=".16" filter="url(#paper)" style="mix-blend-mode:multiply"/>
  </svg>
  <header><h1><img src="data:image/svg+xml;base64,${mark}">BMApp</h1><p>Your offline guide to Black Rock City</p></header>`)
  await page.evaluate(() => document.fonts.ready)
  mkdirSync('public/share', { recursive: true })
  await page.screenshot({ path: 'public/share/bmapp.jpg', quality: 90 })
} finally {
  await browser.close()
}
