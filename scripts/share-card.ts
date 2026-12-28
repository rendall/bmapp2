// Run after `npm run build`. Netlify copies the checked-in screenshots as static files.
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { serve } from '../tests/server.ts'

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
const site = await serve()
try {
  // Use the same 378px-tall map and wordmark at both capture widths.
  const page = await browser.newPage({
    viewport: { width: 720, height: 436 },
    deviceScaleFactor: 5 / 3,
  })
  await page.goto(site.origin + '/#/explore/2025')
  await page.locator('.status.ready').waitFor()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Expand map').click()
  await button('Map layers').click()
  await button('Result pins').click()
  await button('Map layers').click()
  await page.mouse.move(0, 0)
  await page.locator('.notice').waitFor({ state: 'hidden' })
  await page.evaluate(() => document.fonts.ready)

  // Keep the app's own wordmark inside the map crop. Omit even the Center Camp
  // landmark, and keep the zoom controls clear of the street labels on square cards.
  await page.addStyleTag({
    content: `
      .topbar { --bar: 58px; }
      .brand { position: fixed; top: calc(var(--bar) + 10px); left: 30px; font-size: 22px; min-height: 0; }
      .brand img { width: 30px; height: 32px; }
      .landmark.center { display: none; }
      @media (max-width: 400px) {
        .brand { left: 12px; }
        .mapOnly .maptools { display: none; }
      }
    `,
  })
  const map = page.locator('.guide.mapOnly')
  if (await map.locator('.pin').count()) throw new Error('Result pins must be off for sharing')
  mkdirSync('public/share', { recursive: true })
  await map.screenshot({ path: 'public/share/bmapp.jpg', quality: 92 })
  await page.setViewportSize({ width: 378, height: 436 })
  await map.screenshot({ path: 'public/share/bmapp-square.jpg', quality: 92 })
} finally {
  await site.stop()
  await browser.close()
}
