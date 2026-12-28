import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { serve } from './server.ts'

const temple = 'a2IVI000000yWeZ2AU'
const halloween = 'a1XVI000009eAzZ2AU'
const papillon = 'a2Id0000000UpvtEAC'
const photos = (year: number) => JSON.parse(readFileSync('dist/data/photos/' + year + '.json', 'utf8'))
const image = readFileSync('dist/icon-192.png')

test('online detail photos never enter the offline library, including saved entries', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const index = photos(2025)
  const requests: string[] = []
  const lookups: string[] = []
  const picture = page.locator('.details img')
  const ready = page.getByRole('button', { name: /Offline ready/ })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().includes('/data/photos/')) lookups.push(r.url())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  let broken = false
  // Deliberately cacheable response with no CORS permission, as an image host might serve.
  await context.route(/^https:/, async (route) => {
    const req = route.request()
    requests.push(req.url())
    expect(req.headers().referer).toBeUndefined()
    await route.fulfill({
      contentType: broken ? 'text/plain' : 'image/png',
      body: broken ? 'Not found' : image,
      status: broken ? 404 : 200,
      headers: { 'cache-control': 'public, max-age=86400' },
    })
  })
  const open = async (id: string, year = 2025) => {
    await page.goto(site.origin + '/#/explore/' + year + '/' + id)
    await expect(ready).toBeVisible()
  }
  try {
    await page.goto(site.origin)
    await expect(ready).toBeVisible()
    await open('6Fzgz5paNv8ZbedcCQRw')
    await expect(page.getByRole('heading', { name: 'Meowiokie' })).toBeVisible()
    expect(lookups).toEqual([])
    expect(requests).toEqual([])
    await open(temple)
    await expect(picture).toBeVisible()
    await expect(picture).toHaveAttribute('alt', 'Temple of the Deep')
    await expect(picture).toHaveAttribute('src', index[temple])
    expect(requests).toEqual([index[temple]])
    await open(halloween)
    await expect(picture).toHaveAttribute('alt', 'Halloween Camp')
    await expect(picture).toBeVisible()
    expect(requests).toEqual([index[temple], index[halloween]])
    expect(lookups).toHaveLength(1)
    await page.locator('.details').getByRole('button', { name: 'Save Halloween Camp' }).click()
    await expect(
      page.locator('.details').getByRole('button', { name: 'Unsave Halloween Camp' }),
    ).toBeVisible()
    const keys = await page.evaluate(async () => {
      const cachesForApp = await Promise.all((await caches.keys()).map((key) => caches.open(key)))
      return (await Promise.all(cachesForApp.map((c) => c.keys()))).flat().map((r) => r.url)
    })
    expect(keys.every((url) => url.startsWith(site.origin + '/') && !url.includes('/data/'))).toBe(true)
    await context.setOffline(true)
    await expect(picture).toHaveCount(0)
    await page.reload()
    await expect(ready).toBeVisible()
    await expect(
      page.locator('.details').getByRole('button', { name: 'Unsave Halloween Camp' }),
    ).toBeVisible()
    await expect(picture).toHaveCount(0)
    expect(lookups).toHaveLength(1)
    expect(requests).toHaveLength(2)
    await context.setOffline(false)
    await expect(picture).toBeVisible()
    expect(requests.at(-1)).toBe(index[halloween])
    expect(requests).toHaveLength(3)
    broken = true
    await open(temple)
    await expect.poll(() => requests.length).toBe(4)
    await expect(picture).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Temple of the Deep' })).toBeVisible()
    await open('a2IVI000001kTUf2AM')
    await expect(page.getByRole('heading', { name: 'Accessible' })).toBeVisible()
    await expect(picture).toHaveCount(0)
    expect(requests).toHaveLength(4)
    broken = false
    await open(papillon, 2015)
    await expect(picture).toHaveAttribute('alt', 'Papillon')
    await expect(picture).toBeVisible()
    expect(requests.at(-1)).toBe(photos(2015)[papillon])
    expect(errors).toEqual([])
  } finally {
    await site.stop()
  }
})

test('a failed index does not block details and an uncontrolled page uses a temporary image', async ({
  browser,
}) => {
  const site = await serve({ photos: true })
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  const picture = page.locator('.details img')
  try {
    await page.route('**/data/photos/2025.json', (route) => route.fulfill({ status: 503 }), { times: 1 })
    await page.route(photos(2025)[temple], (route) =>
      route.fulfill({
        contentType: 'image/png',
        body: image,
        headers: { 'access-control-allow-origin': '*' },
      }),
    )
    const failed = page.waitForResponse('**/data/photos/2025.json')
    await page.goto(site.origin + '/#/explore/2025/' + temple)
    expect((await failed).status()).toBe(503)
    await expect(page.getByRole('heading', { name: 'Temple of the Deep' })).toBeVisible()
    await expect(picture).toHaveCount(0)
    await context.setOffline(true)
    await context.setOffline(false)
    await expect(picture).toBeVisible()
    await expect(picture).toHaveAttribute('src', /^blob:/)
    await context.setOffline(true)
    await expect(picture).toHaveCount(0)
  } finally {
    await context.close()
    await site.stop()
  }
})
