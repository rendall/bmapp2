import { createHash } from 'node:crypto'
import { test, expect, chromium, type Page } from '@playwright/test'
import { serve } from './server.ts'
import { existsSync, readFileSync } from 'node:fs'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const yoga = 'Yoga Chill Yes Please.'
const ready = (p: Page) => p.getByRole('button', { name: /Offline ready/ })
const search = (p: Page) => p.getByRole('searchbox')
const list = (p: Page) => p.getByRole('list', { name: 'Results' })
const row = (p: Page, title: string) => list(p).getByText(title, { exact: true })
const mapView = (p: Page) => p.locator('.streets>g').getAttribute('transform')
const discover = (p: Page) => p.getByLabel('Sort results').selectOption('discover')
async function load(p: Page, url: string) {
  // These scenarios use the original 2017 data and mixed Discover list.
  const response = await p.goto(url + '/#/explore/2017')
  await discover(p)
  await expect(ready(p)).toBeVisible()
  await expect(p.getByText('4,979 results')).toBeVisible()
  return response
}

test('install with host-modified HTML and relaunch offline at a direct link', async ({}, info) => {
  const site = await serve({ injectComment: true })
  const path = info.outputPath('profile')
  const options = {
    executablePath,
    timezoneId: 'Europe/Helsinki',
    viewport: { width: 1366, height: 900 },
  }
  let context = await chromium.launchPersistentContext(path, options)
  const errors: string[] = []
  try {
    let page = await context.newPage()
    page.on('pageerror', (err) => errors.push(err.message))
    const online = await load(page, site.origin)
    expect(await online?.text()).toContain('<!-- Added by hosting provider -->')
    const cdp = await context.newCDPSession(page)
    const manifest = await cdp.send('Page.getAppManifest')
    expect(manifest.errors).toEqual([])
    expect(JSON.parse(manifest.data!).display).toBe('standalone')
    expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([])
    await search(page).fill('yoga')
    await expect(page.getByText('207 results')).toBeVisible()
    const pins = () =>
      page.locator('.pin').evaluateAll((nodes) => nodes.map((el) => el.getAttribute('title')))
    const before = await pins()
    await list(page).evaluate((el) => (el.scrollTop = 920))
    await expect.poll(pins).not.toEqual(before)
    await list(page).evaluate((el) => (el.scrollTop = 120))
    await expect.poll(pins).toContain(yoga)
    await page.getByRole('button', { name: 'Zoom in' }).click()
    const zoomed = await mapView(page)
    const pos = await list(page).evaluate((el) => el.scrollTop)
    await page.getByRole('button', { name: 'Map: ' + yoga, exact: true }).click()
    await expect(page.getByRole('heading', { name: yoga })).toBeVisible()
    const direct = page.url()
    await page.getByRole('button', { name: 'Yes Please 8:00 & E' }).click()
    await expect(page.getByRole('heading', { name: 'Yes Please', exact: true })).toBeVisible()
    await expect(page.locator('.details').getByText('8:00 & E', { exact: true })).toBeVisible()
    await expect(page.getByText(/Events here/)).toBeVisible()
    await page.locator('.detail-body .link-row').filter({ hasNotText: yoga }).first().click()
    await expect(
      page
        .locator('.details')
        .getByText(/Schedule/)
        .first(),
    ).toBeVisible()
    await page.goBack()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByRole('heading', { name: yoga })).toBeVisible()
    await expect(page.getByText('Tuesday, Aug 29')).toBeVisible()
    await expect(page.getByText('Thursday, Aug 31')).toBeVisible()
    await expect(page.getByText('10:00 AM – 11:15 AM')).toHaveCount(2)
    await page.getByRole('button', { name: /Save Thursday/ }).click()
    await expect(page.getByRole('button', { name: /Unsave Thursday/ })).toBeVisible()
    await page.goBack()
    await expect(search(page)).toHaveValue('yoga')
    await expect.poll(() => list(page).evaluate((el) => el.scrollTop)).toBe(pos)
    await expect.poll(() => mapView(page)).toBe(zoomed)
    await row(page, yoga).click()
    await expect(page.getByRole('heading', { name: yoga })).toBeVisible()
    await context.close()
    await site.stop()
    await expect(fetch(site.origin)).rejects.toThrow()
    context = await chromium.launchPersistentContext(path, { ...options, offline: true })
    page = await context.newPage()
    page.on('pageerror', (err) => errors.push(err.message))
    const response = await page.goto(direct)
    expect(response?.fromServiceWorker()).toBe(true)
    expect(await response?.text()).toBe(readFileSync('dist/index.html', 'utf8'))
    expect(await page.evaluate(() => navigator.onLine)).toBe(false)
    await expect(page.getByRole('heading', { name: yoga })).toBeVisible()
    await expect(ready(page)).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.getByText('Thursday, Aug 31')).toBeVisible()
    await expect(page.getByText('Tuesday, Aug 29')).toHaveCount(0)
    await expect(page.locator('.itinerary').getByText(yoga, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Explore', exact: true }).click()
    await discover(page)
    await search(page).fill('yoga')
    await expect(page.getByText('207 results')).toBeVisible()
    const home = await mapView(page)
    await page.getByRole('button', { name: 'Zoom in' }).click()
    expect(await mapView(page)).not.toBe(home)
    await page.getByRole('button', { name: 'Reset map' }).click()
    await page.getByRole('button', { name: 'Map: ' + yoga, exact: true }).click()
    await expect(page.getByRole('button', { name: /Unsave Thursday/ })).toBeVisible()
    const root = await page.goto(site.origin + '/?offline-check')
    expect(root?.fromServiceWorker()).toBe(true)
    await expect(page.getByText('4,979 results')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await context.close()
    await site.stop()
  }
})

test('reject a corrupt app file and retry without losing the guide or saved items', async ({ page }) => {
  const site = await serve({ injectComment: true })
  try {
    site.state.failure = 'corrupt-icon'
    await page.goto(site.origin + '/#/explore/2017')
    await expect(page.getByText('4,979 results')).toBeVisible()
    await discover(page)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await page.getByRole('button', { name: /Check setup/ }).click()
    await expect(page.getByRole('alert')).toContainText('BMApp may need internet to reopen')
    await expect(page.getByRole('alert')).toContainText('Your 2017 guide is saved')
    await page.getByRole('button', { name: 'Keep browsing' }).click()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await page.getByRole('button', { name: /How to fix/ }).click()
    site.state.failure = ''
    await page.getByRole('button', { name: 'Retry offline setup' }).click()
    await expect(page.getByRole('heading', { name: '2017 is ready offline' })).toBeVisible()
    await site.stop()
    await page.context().setOffline(true)
    await page.reload()
    await expect(ready(page)).toBeVisible()
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    expect(site.state.count).toBe(1)
  } finally {
    await site.stop()
  }
})

test('missing catalog, corrupt and interrupted updates, preserved data and retry', async ({ page }) => {
  const site = await serve()
  try {
    site.state.failure = 'missing'
    await page.goto(site.origin + '/#/explore/2017')
    await expect(page.locator('.boot').getByText(/HTTP 404/)).toBeVisible()
    await expect(ready(page)).toHaveCount(0)
    site.state.failure = ''
    await page.getByRole('button', { name: 'Retry download' }).click()
    await expect(ready(page)).toBeVisible()
    await discover(page)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await ready(page).click()
    site.state.failure = 'corrupt'
    await page.getByRole('button', { name: 'Update 2017' }).click()
    await expect(page.getByText(/incomplete or damaged/)).toBeVisible()
    site.state.failure = 'cut'
    await page.getByRole('button', { name: 'Retry download' }).click()
    await expect(page.getByText(/interrupted|ended early/)).toBeVisible()
    site.state.failure = 'stall'
    await page.getByRole('button', { name: 'Retry download' }).click()
    await expect(page.getByRole('progressbar')).toBeVisible()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByText(/Download canceled/)).toBeVisible()
    await page.reload()
    await discover(page)
    await expect(page.getByText('4,979 results')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await ready(page).click()
    site.state.failure = ''
    await page.getByRole('button', { name: 'Update 2017' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('switch years offline and retain separate maps and bookmarks across removal', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    const rings = page.locator('.roads path.major').last()
    const old = await rings.getAttribute('d')
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await ready(page).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Download 2025' }).click()
    await expect(page.getByText('6,195 results')).toBeVisible()
    expect(await rings.getAttribute('d')).not.toBe(old)
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.getByText('No saved items yet')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: /Black Rock City 2025/ })).toBeVisible()
    await ready(page).click()
    await page.getByRole('button', { name: 'Remove 2017' }).click()
    await page.getByRole('button', { name: 'Remove guide' }).click()
    await page.getByRole('button', { name: 'Download 2017' }).click()
    await expect(page.getByText('4,979 results')).toBeVisible()
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    expect(await rings.getAttribute('d')).toBe(old)
    await site.stop()
    await context.setOffline(true)
    await ready(page).click()
    await page.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(page.getByText('6,195 results')).toBeVisible()
    await expect(rings).not.toHaveAttribute('d', old!)
    await ready(page).click()
    await page.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(page.getByText('4,979 results')).toBeVisible()
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await expect(rings).toHaveAttribute('d', old!)
  } finally {
    await site.stop()
  }
})

test('phone filters, time slider, no invented locations, linked artwork and touch map', async ({
  browser,
}) => {
  const site = await serve()
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    timezoneId: 'America/Los_Angeles',
  })
  const page = await context.newPage()
  try {
    await load(page, site.origin)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const detail = page.getByRole('region', { name: 'Details' })
    await button('Events').tap()
    await button('Experience Filters').tap()
    await page.getByRole('checkbox', { name: 'Care/Support' }).tap()
    await button('Apply filters').tap()
    await expect(page.getByText('143 results')).toBeVisible()
    await button('Clear experience filters').tap()
    await button('All').tap()
    await button('Explore by time').tap()
    await button('Wednesday, Aug 30').tap()
    const slider = page.getByRole('slider')
    for (let i = 0; i < 10; i++) await slider.press('ArrowRight')
    await expect(page.getByText('453 results')).toBeVisible()
    await expect(slider).toHaveAttribute('aria-valuetext', '2:30 PM')
    await button('All week').tap()
    await search(page).fill('Awesomeball')
    await row(page, 'Awesomeball - Be The Ball!').tap()
    await expect(detail.getByText(/No verified/)).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(0)
    await button('Back').tap()
    await search(page).fill('Julius Sings')
    await row(page, 'Julius Sings').tap()
    await detail.getByRole('button', { name: /The Pier/ }).tap()
    await expect(detail.getByRole('heading', { name: 'The Pier' })).toBeVisible()
    await expect(detail.getByText('Julius Sings')).toBeVisible()
    await button('Close details').tap()
    await button('Clear search').tap()
    await expect(page.getByText('4,979 results')).toBeVisible()
    await button('Expand list').tap()
    await expect(button('Show map')).toBeVisible()
    await button('Show map').tap()
    await expect(page.locator('.pin')).toHaveCount(3)
    await button('Expand map').tap()
    await expect(button('Show results')).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(3)
    // The full-size canvas appears before ResizeObserver recenters the drawing.
    await expect
      .poll(() =>
        page.locator('.man').evaluate((el) => {
          const rect = el.parentElement!.getBoundingClientRect()
          const mark = el.getBoundingClientRect()
          return Math.abs((mark.top + mark.height / 2 - rect.top) / rect.height - 0.5)
        }),
      )
      .toBeLessThan(0.1)
    const start = await mapView(page)
    const cdp = await context.newCDPSession(page)
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: number[][]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
    await touch('touchStart', [[150, 280]])
    await touch('touchStart', [
      [150, 280],
      [230, 280],
    ])
    await touch('touchMove', [
      [95, 280],
      [285, 280],
    ])
    await touch('touchEnd', [])
    await expect.poll(() => mapView(page)).not.toBe(start)
    const after = await mapView(page)
    await touch('touchStart', [[185, 230]])
    await touch('touchMove', [[255, 260]])
    // Hold before releasing so Chromium interprets the pan as a drag, not a fling.
    await page.waitForTimeout(200)
    await touch('touchMove', [[256, 260]])
    await touch('touchEnd', [])
    await expect.poll(() => mapView(page)).not.toBe(after)
    await button('Reset map').tap()
    await expect.poll(() => mapView(page)).toBe(start)
    await button('Show results').tap()
    await cdp.detach()
    await button('Expand map').tap()
    await button('Saved').tap()
    await expect(page.getByText('My itinerary')).toBeInViewport()
    await button('Explore').tap()
    await expect(search(page)).toBeInViewport()
    for (const [width, height] of [
      [320, 568],
      [667, 375],
      [375, 667],
      [412, 915],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await expect(search(page)).toBeInViewport()
    }
  } finally {
    await context.close()
    await site.stop()
  }
})

test('a storage quota failure leaves the installed guide and favorites intact', async ({ page }) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await ready(page).click()
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        if (this.name === 'catalogs') throw new DOMException('Quota exhausted', 'QuotaExceededError')
        return put.call(this, value, key)
      }
    })
    await page.getByRole('button', { name: 'Update 2017' }).click()
    await expect(page.getByText(/Storage is full/)).toBeVisible()
    await page.reload()
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await expect(page.getByText('4,979 results')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('itinerary orders saved occurrences, removes one date independently and keeps the camp', async ({
  page,
}) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    await row(page, yoga).click()
    for (const name of [/Save Thursday/, /Save Tuesday/]) {
      await page.getByRole('button', { name }).click()
      await expect(
        page.getByRole('button', { name: new RegExp(name.source.replace('Save', 'Unsave')) }),
      ).toBeVisible()
    }
    await page.getByRole('button', { name: /Yes Please 8:00/ }).click()
    await page.getByRole('button', { name: 'Save Yes Please', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Yes Please' })).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).click()
    const plan = page.locator('.itinerary')
    await expect(plan.locator('h3')).toHaveText([
      'Tuesday, Aug 29',
      'Thursday, Aug 31',
      'Places & unscheduled',
    ])
    await plan
      .getByRole('button', { name: 'Remove ' + yoga, exact: true })
      .first()
      .click()
    await expect(plan.locator('h3')).toHaveText(['Thursday, Aug 31', 'Places & unscheduled'])
  } finally {
    await site.stop()
  }
})

test('an incomplete service worker update cannot evict the previous shell', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    site.state.failure = 'shell'
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.update()
      const worker = reg.installing
      if (!worker) return 'already gone'
      return new Promise<string>((resolve) => {
        worker.onstatechange = () => {
          if (worker.state === 'redundant' || worker.state === 'installed') resolve(worker.state)
        }
      })
    })
    expect(['redundant', 'already gone']).toContain(state)
    await site.stop()
    await context.setOffline(true)
    const response = await page.reload()
    expect(response?.fromServiceWorker()).toBe(true)
    await expect(ready(page)).toBeVisible()
    await search(page).fill('Yoga Chill')
    await expect(row(page, yoga)).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('experience choices follow the view, with independent event and camp evidence, even offline', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await expect(ready(page)).toBeVisible()
    const marks = page.locator('.streets rect')
    await expect(marks).toHaveCount(43)
    await expect(marks.first()).toHaveCSS('pointer-events', 'none')
    await site.stop()
    await context.setOffline(true)
    await page.reload()
    await expect(ready(page)).toBeVisible()
    const press = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await press('Camps')
    await press('Experience Filters')
    await page.getByLabel('Kid-friendly', { exact: true }).check()
    await press('Apply filters')
    await expect(page.getByText('3 results')).toBeVisible()
    await expect(row(page, 'Halloween Camp')).toBeVisible()
    await search(page).fill('Black Rock Cinemas')
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Map: Black Rock Cinemas' })).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(1)
    await row(page, 'Black Rock Cinemas').click()
    await expect(page.getByText('Also hosts mature events')).toBeVisible()
    await expect(page.getByText(/Mature events are hidden/)).toBeVisible()
    await press('Back')
    await press('Clear search')
    await press('Events')
    await expect(page.getByText('39 results')).toBeVisible()
    await press('Art')
    await expect(page.getByText('341 results')).toBeVisible()
    await press('Camps')
    await expect(page.getByText('3 results')).toBeVisible()
    await press('Experience Filters')
    await page.getByLabel('Music/Party').check()
    await press('Apply filters')
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await expect(row(page, 'Black Rock Migratory Bird Refuge')).toBeVisible()
    await press('Events')
    await expect(page.getByText('No matches')).toBeVisible()
    await press('Clear experience filters')
    await expect(marks).toHaveCount(43)
  } finally {
    await site.stop()
  }
})

test('first launch uses the newest year and chronological results, with Discover still selectable', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    await expect(page.getByRole('button', { name: /Black Rock City 2025/ })).toBeVisible()
    await expect(page.getByText('6,195 results')).toBeVisible()
    await expect(page.getByLabel('Sort results')).toHaveValue('time')
    const guide = JSON.parse(readFileSync('dist/data/2025.json', 'utf8'))
    const starts = new Map<string, number>(
      guide.entries.map((e: { id: string; times?: { start: number }[] }) => [
        e.id,
        e.times?.[0]?.start ?? Infinity,
      ]),
    )
    const first = await list(page)
      .locator('.result-info')
      .evaluateAll((nodes) => nodes.map((n) => n.id.slice(4)))
    expect(first.length).toBeGreaterThan(1)
    expect(first.map((id) => starts.get(id))).toEqual(
      [...starts.values()].sort((a, b) => a - b).slice(0, first.length),
    )
    await discover(page)
    await expect(list(page).locator('.camp').first()).toBeVisible()
    await search(page).fill('food')
    await expect(page.getByLabel('Sort results').locator('option:checked')).toHaveText('Relevance')
    await page.getByLabel('Sort results').selectOption('name')
    await page.getByLabel('Sort results').selectOption('time')
    await expect(page.getByLabel('Sort results')).toHaveValue('time')
  } finally {
    await site.stop()
  }
})

test('discover a new guide on reconnect, defer, retry and cold launch both years offline', async ({}, info) => {
  test.setTimeout(80000)
  const site = await serve()
  const profile = info.outputPath('returning')
  const launch = (offline: boolean) =>
    chromium.launchPersistentContext(profile, {
      executablePath,
      offline,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
  let context = await launch(false)
  let page = await context.newPage()
  const year = async (y: number) => {
    await expect(ready(page)).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp('Black Rock City ' + y) })).toBeVisible()
  }
  async function reopen() {
    await context.close()
    context = await launch(true)
    page = await context.newPage()
    expect((await page.goto(site.origin))?.fromServiceWorker()).toBe(true)
  }
  try {
    await page.goto(site.origin)
    await year(2025)
    await page.getByRole('button', { name: 'Camps', exact: true }).click()
    await search(page).fill('Halloween Camp')
    await page.getByRole('button', { name: 'Save Halloween Camp', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Halloween Camp' })).toBeVisible()
    await context.setOffline(true)
    // Publish a fixture through the network index only, without rebuilding the app.
    const next = JSON.parse(readFileSync('dist/data/2025.json', 'utf8'))
    next.year = next.city.year = 2027
    const bytes = Buffer.from(JSON.stringify(next))
    const url = '/data/2027.json'
    const sha = createHash('sha256').update(bytes).digest('hex')
    site.state.published.set(url, bytes)
    site.state.published.set(
      '/data/guides.json',
      Buffer.from(JSON.stringify([{ year: 2027, bytes: bytes.length, sha, url }])),
    )
    await context.setOffline(false)
    await expect(page.getByText('The 2027 guide is available')).toBeVisible()
    const prompt = await page.getByRole('complementary', { name: 'New guide' }).boundingBox()
    const expand = await page.getByRole('button', { name: 'Expand map' }).boundingBox()
    expect(expand!.y).toBeGreaterThanOrEqual(prompt!.y + prompt!.height)
    await page.getByRole('button', { name: 'Keep using 2025' }).click()
    await expect(page.getByText(/2027 isn’t downloaded/)).toBeVisible()
    expect(site.state.count).toBe(1)
    await reopen()
    await year(2025)
    await expect(page.getByText(/2027 isn’t downloaded/)).toBeVisible()
    await context.setOffline(false)
    site.state.failure = 'corrupt'
    await page.getByRole('button', { name: 'Download 2027' }).click()
    await expect(page.getByRole('alert')).toContainText('2025 is still ready offline')
    site.state.failure = ''
    await page.getByRole('button', { name: 'Retry download' }).click()
    await year(2027)
    await expect(page.getByRole('status').filter({ hasText: '2027 is ready offline' })).toBeVisible()
    await site.stop()
    await reopen()
    await year(2027)
    await ready(page).click()
    await page.getByRole('button', { name: 'Open', exact: true }).click()
    await year(2025)
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.locator('.itinerary').getByText('Halloween Camp', { exact: true })).toBeVisible()
    await reopen()
    await year(2025)
  } finally {
    await context.close()
    await site.stop()
  }
})

test('2019 hometown searches find their camps in All and Camps online and after offline relaunch', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2019')
    await expect(ready(page)).toBeVisible()
    for (const offline of [false, true]) {
      if (offline) {
        await site.stop()
        await context.setOffline(true)
        expect((await page.reload())?.fromServiceWorker()).toBe(true)
      }
      for (const kind of ['All', 'Camps']) {
        await page.getByRole('button', { name: kind, exact: true }).click()
        for (const [place, camp] of [
          ['Helsinki', 'Steam of Life'],
          ['Ibiza', 'Diver UP Camp'],
        ]) {
          await search(page).fill(place)
          await expect(row(page, camp)).toHaveCount(1)
          await expect(row(page, camp)).toBeVisible()
        }
      }
    }
  } finally {
    await site.stop()
  }
})

for (const phone of [false, true]) {
  test(
    'About BMApp preserves Explore and Saved offline on ' + (phone ? 'phone' : 'desktop'),
    async ({ browser }) => {
      const site = await serve()
      const context = await browser.newContext({
        hasTouch: phone,
        isMobile: phone,
        viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 },
        permissions: ['clipboard-read', 'clipboard-write'],
      })
      const page = await context.newPage()
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const about = page.getByRole('dialog', { name: 'About BMApp' })
      const repo = 'https://github.com/rendall/bmapp2'
      async function readAbout() {
        if (phone) await button('About BMApp').tap()
        else await button('About BMApp').press('Enter')
        await expect(about).toContainText('Created by XO')
        await expect(about).toContainText('open source')
        await expect(about).toContainText('not affiliated')
        await expect(about.getByRole('link', { name: /Explore the code/ })).toHaveAttribute('href', repo)
        await expect(about.getByLabel('Repository address', { exact: true })).toHaveValue(repo)
        await button('Copy repository address').click()
        await expect(about.getByRole('status')).toHaveText('Address copied')
        await expect(page.evaluate(() => navigator.clipboard.readText())).resolves.toBe(repo)
        if (phone) await button('Close About').tap()
        else await page.keyboard.press('Escape')
        await expect(about).toBeHidden()
      }
      try {
        await page.goto(site.origin)
        await expect(ready(page)).toBeVisible()
        await site.stop()
        await context.setOffline(true)
        await page.reload()
        await expect(ready(page)).toBeVisible()
        await search(page).fill('food')
        await expect(list(page).locator('.result-info').first()).toBeVisible()
        await list(page).evaluate((el) => (el.scrollTop = 280))
        await expect.poll(() => list(page).evaluate((el) => el.scrollTop)).toBe(280)
        await button('Zoom in').click()
        const zoomed = await mapView(page)
        await readAbout()
        await expect(search(page)).toHaveValue('food')
        expect(await list(page).evaluate((el) => el.scrollTop)).toBe(280)
        expect(await mapView(page)).toBe(zoomed)
        await button('Saved').click()
        const path = page.url()
        await readAbout()
        expect(page.url()).toBe(path)
        await expect(page.getByRole('heading', { name: 'My itinerary' })).toBeVisible()
        await button('Explore').click()
        await expect(search(page)).toHaveValue('food')
        await expect(button('Black Rock City 2025, manage years')).toBeVisible()
      } finally {
        await context.close()
        await site.stop()
      }
    },
  )
}
