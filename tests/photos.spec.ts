import { test, expect, type Page, type Route } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { serve } from './server.ts'

const temple = 'a2IVI000000yWeZ2AU'
const halloween = 'a1XVI000009eAzZ2AU'
const papillon = 'a2Id0000000UpvtEAC'
const photos = (year: number) => JSON.parse(readFileSync('dist/data/photos/' + year + '.json', 'utf8'))
const image = readFileSync('dist/icon-192.png')

async function setPhotos(page: Page, enabled: boolean) {
  await page.getByRole('button', { name: 'BMApp settings' }).click()
  const toggle = page.getByRole('switch', { name: 'Show photographs', exact: true })
  await expect(toggle).toHaveAttribute('aria-checked', String(!enabled))
  await toggle.press('Space')
  await expect(toggle).toHaveAttribute('aria-checked', String(enabled))
  if (!enabled) await expect(page.locator('.details img')).toHaveCount(0)
  await page.getByRole('button', { name: 'Close settings' }).click()
}

test('older installs with no preference stay off, including after offline changes', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const picture = page.locator('.details img')
  const lookups: string[] = []
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/data/photos/')) lookups.push(r.url())
  })
  await context.route(/^https:/, async (route) => {
    requests.push(route.request().url())
    await route.fulfill({
      contentType: 'image/png',
      body: image,
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  const art = site.origin + '/#/explore/2025/' + temple
  const camp = site.origin + '/#/explore/2025/' + halloween
  const heading = (name: string) => page.getByRole('heading', { name })
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    // Simulate the missing key left behind by a previous version's opt-out.
    await page.evaluate(() => localStorage.removeItem('bmapp.showPhotos'))
    await page.goto(art.replace('/#', '/?upgrade#'))
    await page.locator('.status.ready').waitFor()
    await expect(heading('Temple of the Deep')).toBeVisible()
    await page.goto(camp)
    await expect(heading('Halloween Camp')).toBeVisible()
    await page.reload()
    await expect(heading('Halloween Camp')).toBeVisible()
    await expect(picture).toHaveCount(0)
    expect(lookups).toEqual([])
    expect(requests).toEqual([])

    await setPhotos(page, true)
    await expect(picture).toBeVisible()
    expect(requests).toEqual([photos(2025)[halloween]])
    await setPhotos(page, false)
    await page.goto(art)
    await expect(heading('Temple of the Deep')).toBeVisible()
    await page.reload()
    await expect(heading('Temple of the Deep')).toBeVisible()
    await expect(picture).toHaveCount(0)
    expect(lookups).toHaveLength(1)
    expect(requests).toHaveLength(1)

    await context.setOffline(true)
    await setPhotos(page, true)
    await page.reload()
    await expect(heading('Temple of the Deep')).toBeVisible()
    await setPhotos(page, false)
    await context.setOffline(false)
    await page.goto(camp)
    await expect(heading('Halloween Camp')).toBeVisible()
    await expect(picture).toHaveCount(0)
    expect(lookups).toHaveLength(1)
    expect(requests).toHaveLength(1)
  } finally {
    await site.stop()
  }
})

test('photos from a display-only host stay online and never enter the offline library', async ({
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
    if (!req.serviceWorker()) requests.push(req.url())
    expect(req.headers().referer).toBeUndefined()
    await route.fulfill({
      contentType: broken ? 'text/plain' : 'image/png',
      body: broken ? 'Not found' : image,
      status: broken ? 404 : 200,
      headers: {
        'cache-control': 'public, max-age=86400',
        'access-control-allow-origin': 'https://different.example',
      },
    })
  })
  const open = async (id: string, year = 2025) => {
    await page.goto(site.origin + '/#/explore/' + year + '/' + id)
    await expect(ready).toBeVisible()
  }
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await expect(ready).toBeVisible()
    await page.getByRole('button', { name: 'Filters', exact: true }).click()
    await page.getByRole('button', { name: 'Art', exact: true }).click()
    await page.getByRole('button', { name: 'Close filters' }).click()
    await page.getByRole('searchbox').fill('Temple of the Deep')
    await expect(page.locator('#row-' + temple)).toBeVisible()
    await expect(page.locator('.pin').first()).toBeVisible()
    // A free-text location has no venue to look up.
    await open('3uEefd6vnUPyXTd9L6fE')
    await expect(page.getByRole('heading', { name: 'Pizza Hunt' })).toBeVisible()
    expect(lookups).toEqual([])
    expect(requests).toEqual([])
    await open(temple)
    await expect(page.locator('.details h1 + img')).toBeVisible()
    await expect(picture).toHaveAttribute('alt', 'Temple of the Deep')
    await expect(picture).toHaveAttribute('src', index[temple])
    expect(requests).toEqual([index[temple]])
    await open(halloween)
    await expect(picture).toHaveAttribute('alt', 'Halloween Camp')
    await expect(picture).toBeVisible()
    await expect(page.locator('.details h1 + img + .description')).toBeVisible()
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
    await expect(page.locator('.details h1 + .description')).toBeVisible()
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

test('one venue photo follows an event between the venue button and expanded details', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const requests: string[] = []
  await context.route(/^https:/, async (route) => {
    requests.push(route.request().url())
    await route.fulfill({
      contentType: 'image/png',
      body: image,
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  const details = page.locator('.details')
  const photo = details.locator('img')
  const caption = details.locator('figcaption')
  const venue = details.locator('.link-row').first()
  const grip = page.locator('.grip button')
  const open = async (id: string, year = 2025) => {
    await page.goto(site.origin + '/#/explore/' + year + '/' + id)
    await page.locator('.status.ready').waitFor()
  }
  try {
    await page.setViewportSize({ width: 412, height: 915 })
    await open('XnKVHSDq2bWtK3zibXph')
    await expect(venue).toContainText('Temple of the Deep')
    await expect(photo).toBeVisible()
    await expect(photo).toHaveAttribute('alt', 'Temple of the Deep')
    await expect(caption).toBeHidden()
    const thumb = (await photo.boundingBox())!
    const row = (await venue.boundingBox())!
    expect(thumb.y).toBeGreaterThan(row.y)
    expect(thumb.y + thumb.height).toBeLessThan(row.y + row.height)
    await expect(details.locator('.slot')).toBeInViewport({ ratio: 1 })

    await grip.click()
    await expect(caption).toBeVisible()
    await expect(caption).toHaveText('Artwork · Temple of the Deep')
    const full = (await photo.boundingBox())!
    expect(full.width).toBeGreaterThan(thumb.width)
    expect(full.y + full.height).toBeLessThan((await details.locator('.description').boundingBox())!.y)
    await grip.click()
    await expect(caption).toBeHidden()
    await page.setViewportSize({ width: 667, height: 375 })
    await expect(photo).toHaveCSS('height', '53px')
    expect(requests).toEqual([photos(2025)[temple]])
    // The entire thumbnail is a target for opening the venue.
    const rotated = (await photo.boundingBox())!
    await page.mouse.click(rotated.x + rotated.width / 2, rotated.y + rotated.height / 2)
    await expect(details.locator('h1')).toHaveText('Temple of the Deep')

    await open('4c8Eto62mkwK49H4T466')
    await grip.click()
    await expect(caption).toBeVisible()
    await expect(caption).toHaveText('Host camp · Vines Without Borders')
    await expect(photo).toHaveAttribute('src', /^blob:/)
    await context.setOffline(true)
    await page.reload()
    await expect(photo).toBeVisible()
    await expect(photo).toHaveAttribute('alt', 'Vines Without Borders')
    await expect(venue).toContainText('Vines Without Borders')
    await expect(details.locator('.slot')).toHaveCount(3)
    await context.setOffline(false)
    await expect(caption).toBeVisible()
    await open('78ZvNxSeeZQbaeHuughD')
    await expect(venue).toContainText('HeeBeeGeeBee Healers')
    await expect(photo).toHaveCount(0)
    await expect(venue.locator('svg').first()).toBeVisible()
    await open('6CNzGAz4vS6xsoU8Aqwb', 2017)
    await expect(photo).toHaveAttribute('alt', 'The Pier')
    await expect(photo).toHaveAttribute('src', /^blob:/)
    await open('mSiUrA3Swqp2iAfpcqBc', 2026)
    await expect(photo).toHaveAttribute('alt', 'Playa Penguins')
    await expect(photo).toHaveAttribute('src', /^blob:/)
    await setPhotos(page, false)
    await expect(caption).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('a failed index does not block details and images can be saved without a service worker', async ({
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
    await expect(picture).toBeVisible()
  } finally {
    await context.close()
    await site.stop()
  }
})

test('opting out in another tab stops a pending lookup and discards a late image', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const picture = page.locator('.details img')
  const settings = await context.newPage()
  const pending: Route[] = []
  const images: Route[] = []
  await page.route(
    '**/data/photos/2025.json',
    (route) => {
      pending.push(route)
    },
    { times: 1 },
  )
  await context.route(/^https:/, (route) => {
    images.push(route)
  })
  try {
    await settings.goto(site.origin)
    await settings.locator('.status.ready').waitFor()
    await page.goto(site.origin + '/#/explore/2025/' + temple)
    await expect(page.getByRole('heading', { name: 'Temple of the Deep' })).toBeVisible()
    await expect.poll(() => pending.length).toBe(1)
    const aborted = page.waitForEvent('requestfailed', (req) => req.url().includes('/data/photos/'))
    await setPhotos(settings, false)
    await pending[0].fulfill({ json: photos(2025) })
    await aborted
    expect(images).toHaveLength(0)
    await expect(picture).toHaveCount(0)

    await setPhotos(settings, true)
    await expect.poll(() => images.length).toBe(1)
    await setPhotos(settings, false)
    await expect(picture).toHaveCount(0)
    await images[0].fulfill({ contentType: 'image/png', body: image })
    await page.getByRole('button', { name: 'BMApp settings' }).click()
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    await expect(picture).toHaveCount(0)
    expect(images).toHaveLength(1)
  } finally {
    await site.stop()
  }
})

test('unavailable preference storage keeps photos off without blocking the guide', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/data/photos/') || req.url().startsWith('https:'))
      if (!req.serviceWorker()) requests.push(req.url())
  })
  await context.route(/^https:/, (route) => route.abort())
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  })
  try {
    await page.goto(site.origin + '/#/explore/2025/' + halloween)
    await expect(page.getByRole('heading', { name: 'Halloween Camp' })).toBeVisible()
    await page.getByRole('button', { name: 'BMApp settings' }).click()
    await page.getByRole('switch').click()
    await expect(page.getByRole('alert')).toContainText('Photos are off')
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    await page.getByRole('button', { name: 'Close settings' }).click()
    await page.locator('.details').getByRole('button', { name: 'Save Halloween Camp' }).click()
    await expect(
      page.locator('.details').getByRole('button', { name: 'Unsave Halloween Camp' }),
    ).toBeVisible()
    expect(requests).toEqual([])
  } finally {
    await site.stop()
  }
})

test('photographs show measured bytes, survive offline relaunch, retry missing files and respect removal', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const links = photos(2025)
  const ids = [temple, halloween]
  const index = Object.fromEntries(ids.map((id) => [id, links[id]]))
  site.state.published.set('/data/photos/2025.json', Buffer.from(JSON.stringify(index)))
  const requests: string[] = []
  let missing = true
  await context.route(/^https:/, async (route) => {
    const url = route.request().url()
    requests.push(url)
    await route.fulfill({
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: missing && url === index[temple] ? Buffer.from('not an image') : image,
    })
  })
  const camp = site.origin + '/#/explore/2025/' + halloween
  const group = page.getByRole('group', { name: '2025 photographs' })
  const picture = page.locator('.details img')
  const manage = () => page.locator('.status.ready').click()
  const button = (name: string) => group.getByRole('button', { name, exact: true })
  try {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.addInitScript(() => {
      if (!localStorage.getItem('bmapp.showPhotos')) localStorage.setItem('bmapp.showPhotos', 'false')
    })
    await page.goto(camp)
    await manage()
    expect(requests).toEqual([])
    await button('Download photographs for 2025').click()
    await expect(group).toContainText('1/2 saved · ' + Math.ceil(image.length / 1000) + ' KB')
    await expect(button('Resume photographs for 2025')).toBeVisible()
    const before = requests.filter((u) => u === index[halloween]).length
    missing = false
    await button('Resume photographs for 2025').click()
    await expect(group).toContainText('2/2 saved · ' + Math.ceil((image.length * 2) / 1000) + ' KB')
    await expect(button('Refresh photographs for 2025')).toBeVisible()
    expect(requests.filter((u) => u === index[halloween])).toHaveLength(before)
    await context.setOffline(true)
    await page.reload()
    await expect(picture).toBeVisible()
    await expect(picture).toHaveAttribute('alt', 'Halloween Camp')
    await page.goto(site.origin + '/#/explore/2025/' + temple)
    await expect(picture).toHaveAttribute('alt', 'Temple of the Deep')
    await manage()
    await expect(group).toContainText('2/2 saved · ' + Math.ceil((image.length * 2) / 1000) + ' KB')
    await button('Remove photographs for 2025').click()
    await button('Remove photos').click()
    await expect(button('Download photographs for 2025')).toBeDisabled()
    await page.reload()
    await expect(page.locator('.status.ready')).toBeVisible()
    await expect(picture).toHaveCount(0)
    await context.setOffline(false)
    await expect(picture).toBeVisible()
    await context.setOffline(true)
    await expect(picture).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('pause and resume skip saved photos, refresh replaces changed photos and guide removal clears them', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const links = photos(2026)
  const items = Object.entries(links).slice(0, 5) as [string, string][]
  const publish = () =>
    site.state.published.set(
      '/data/photos/2026.json',
      Buffer.from(JSON.stringify(Object.fromEntries(items))),
    )
  publish()
  const requests: string[] = []
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  const first = items.at(-1)![1]
  await context.route(/^https:/, async (route) => {
    const url = route.request().url()
    requests.push(url)
    if (url !== first) await held
    await route
      .fulfill({
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: image,
      })
      .catch(() => {})
  })
  const group = page.getByRole('group', { name: '2026 photographs' })
  const button = (name: RegExp) => group.getByRole('button', { name })
  const manage = () => page.locator('.status.ready').click()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await manage()
    await button(/Download photographs/).click()
    await expect(group).toContainText('1/5 saved')
    await button(/Pause photo/).click()
    await expect(button(/Resume/)).toBeVisible()
    release()
    await page.reload()
    await manage()
    await button(/Resume/).click()
    await expect(button(/Refresh photographs/)).toBeVisible()
    expect(requests.filter((u) => u === first)).toHaveLength(1)
    items[1][1] += '&updated=1'
    publish()
    const before = requests.length
    await button(/Refresh photographs/).click()
    await expect.poll(() => requests.length).toBe(before + 1)
    await expect(button(/Refresh photographs/)).toBeVisible()
    expect(requests.at(-1)).toBe(items[1][1])
    await page.getByRole('button', { name: 'Remove 2026', exact: true }).click()
    await page.getByRole('button', { name: 'Remove guide', exact: true }).click()
    await page.getByRole('button', { name: 'Download 2026', exact: true }).click()
    await manage()
    await expect(button(/Download photographs/)).toBeVisible()
    await expect(button(/Remove photographs/)).toHaveCount(0)
  } finally {
    release()
    await site.stop()
  }
})

test('a display-only photograph opens once the first service worker takes control', async ({
  page,
  context,
}) => {
  const site = await serve({ photos: true })
  const url = photos(2025)[temple]
  try {
    await page.addInitScript(() => {
      localStorage.setItem('bmapp.showPhotos', 'true')
      const register = navigator.serviceWorker.register.bind(navigator.serviceWorker)
      const ready = new Promise<void>((resolve) =>
        window.addEventListener('allow-install', () => resolve(), { once: true }),
      )
      navigator.serviceWorker.register = async (...args) => {
        await ready
        return register(...args)
      }
    })
    await context.route(url, (route) =>
      route.fulfill({
        contentType: 'image/png',
        body: image,
        headers: { 'access-control-allow-origin': 'https://different.example' },
      }),
    )
    const rejected = page.waitForEvent('requestfailed', (req) => req.url() === url)
    await page.goto(site.origin + '/#/explore/2025/' + temple)
    await rejected
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(false)
    await page.evaluate(() => window.dispatchEvent(new Event('allow-install')))
    await expect(page.locator('.details img')).toBeVisible()
    await expect(page.locator('.details img')).toHaveAttribute('src', url)
  } finally {
    await site.stop()
  }
})
