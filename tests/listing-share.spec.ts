import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { serve } from './server.ts'

const temple = 'a2IVI000000yWeZ2AU'
const halloween = 'a1XVI000009eAzZ2AU'
const wine = '4c8Eto62mkwK49H4T466'

test('crawlers get the right preview and year without running JavaScript', async ({ browser }) => {
  const site = await serve()
  const page = await browser.newPage({ javaScriptEnabled: false })
  const og = (tag: string) => page.locator('meta[property="og:' + tag + '"]')
  const map = site.origin + '/share/bmapp.jpg'
  try {
    for (const [year, id, name, detail, photo] of [
      [2026, 'a1XVI00000FMhww2AD', 'Disorient', 'Theme camp', true],
      [2026, 'a2IVI000002eFtd2AE', 'Playa Penguins', 'Art', true],
      [2025, 'a1XVI000009sqKb2AI', 'Disorient', 'Theme camp', true],
      [2025, temple, 'Temple of the Deep', 'Art by Miguel Arraiz', true],
      [2025, halloween, 'Halloween Camp', 'Theme camp', true],
      [2025, 'a1XVI000009swGL2AY', 'Avocado "Toast"', 'Theme camp', true],
      [2015, 'a2Id0000000UpvtEAC', 'Papillon', 'Art', true],
      [2025, wine, 'Wine Tasting 101', '3 sessions starting Mon, Aug 25 at 3:00 PM Playa time', false],
      [2025, 'a1XVI000008zamj2AA', 'Chair Camp', 'Theme camp', false],
    ] as const) {
      const url = site.origin + '/share/' + year + '/' + id
      const result = await page.goto(url + '?source=chat')
      expect(result?.status()).toBe(200)
      expect(result?.headers()['netlify-cdn-cache-control']).toContain('s-maxage')
      await expect(og('url')).toHaveAttribute('content', url)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url)
      await expect(og('title')).toHaveAttribute('content', name + ' · Burning Man ' + year)
      expect(await og('description').getAttribute('content')).toContain(detail)
      const index = JSON.parse(readFileSync('dist/data/photos/' + year + '.json', 'utf8'))
      const image = photo ? index[id] : map
      const alt = photo ? name : 'BMApp’s map of Black Rock City'
      // Signal Android keeps the last og:image when more than one is present.
      expect(await og('image').count()).toBe(1)
      await expect(og('image')).toHaveAttribute('content', image)
      await expect(og('image:alt')).toHaveAttribute('content', alt)
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image)
      await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', alt)
      for (const [key, value] of Object.entries({ type: 'image/jpeg', width: '1200', height: '630' })) {
        const tag = og('image:' + key)
        if (photo) await expect(tag).toHaveCount(0)
        else await expect(tag).toHaveAttribute('content', value)
      }
      await expect(page.getByRole('link')).toHaveAttribute('href', '/#/explore/' + year + '/' + id)
    }
    const head = await page.request.head(site.origin + '/share/2025/' + temple)
    expect(head.status()).toBe(200)
    expect(await head.text()).toBe('')
    for (const route of ['2025/missing', '2020/' + temple, '2025/invalid%2Fname']) {
      const missing = await page.goto(site.origin + '/share/' + route)
      expect(missing?.status()).toBe(404)
      await expect(og('image')).toHaveCount(0)
    }
  } finally {
    await page.close()
    await site.stop()
  }
})

test('links open the correct map entry, including offline, with no photo requests by default', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const photos: string[] = []
  await context.route(/^https:/, (route) => route.abort())
  page.on('request', (req) => {
    if (req.url().includes('/data/photos/') || req.url().startsWith('https:')) photos.push(req.url())
  })
  try {
    await page.goto(site.origin + '/share/2025/' + temple)
    await expect(page).toHaveURL(site.origin + '/#/explore/2025/' + temple)
    await expect(page.getByRole('heading', { name: 'Temple of the Deep' })).toBeVisible()
    await page.locator('.status.ready').waitFor()
    await expect(page.locator('.pin[title="Temple of the Deep"]')).toHaveCount(1)
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    await page.getByRole('button', { name: 'Share Temple of the Deep' }).click()
    await expect(page.getByText('Link copied')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      site.origin + '/share/2025/' + temple,
    )
    await context.setOffline(true)
    await page.goto(site.origin + '/share/2025/' + halloween)
    await expect(page).toHaveURL(site.origin + '/#/explore/2025/' + halloween)
    await expect(page.getByRole('heading', { name: 'Halloween Camp' })).toBeVisible()
    expect(photos).toEqual([])
  } finally {
    await site.stop()
  }
})

test('native sharing from Saved sends a public entry link, cancellation leaves the clipboard alone', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(site.origin + '/#/saved/2025/' + wine)
    const calls: ShareData[] = []
    await page.exposeFunction('recordShare', (data: ShareData) => calls.push(data))
    await page.evaluate(() => {
      const { recordShare } = window as typeof window & { recordShare(data: ShareData): Promise<void> }
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: () => {
            throw new Error('No clipboard')
          },
        },
      })
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          await recordShare(data)
          throw new DOMException('Canceled', 'AbortError')
        },
      })
    })
    const share = page.getByRole('button', { name: 'Share Wine Tasting 101' })
    await share.click()
    const url = site.origin + '/share/2025/' + wine
    await expect.poll(() => calls).toEqual([{ title: 'Wine Tasting 101 · Burning Man 2025', url }])
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    await share.click()
    const input = page.getByRole('textbox', { name: 'Share link' })
    await expect(input).toHaveValue(url)
    await expect(input).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Wine Tasting 101' })).toBeVisible()
  } finally {
    await site.stop()
  }
})
