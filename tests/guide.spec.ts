import { createHash } from 'node:crypto'
import { test, expect, chromium, type Page } from '@playwright/test'
import { appVersion } from '../scripts/app-version.ts'
import { serve } from './server.ts'
import { existsSync, readFileSync } from 'node:fs'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const yoga = 'Yoga Chill Yes Please.'
const ready = (p: Page) => p.getByRole('button', { name: /Offline ready/ })
const search = (p: Page) => p.getByRole('searchbox')
const list = (p: Page) =>
  p.getByRole('list', { name: 'Results' }).or(p.getByRole('region', { name: 'Results' }))
const row = (p: Page, title: string) => list(p).getByText(title, { exact: true })
const mapView = (p: Page) => p.locator('.streets>g').getAttribute('transform')
const discover = (p: Page) => p.getByLabel('Sort results').selectOption('discover')
async function load(p: Page, url: string) {
  // These scenarios use the original 2017 data and mixed Discover list.
  const response = await p.goto(url + '/#/explore/2017')
  await discover(p)
  await expect(ready(p)).toBeVisible()
  await expect(p.getByText('4,726 results')).toBeVisible()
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
    for (const path of ['/share/bmapp.jpg', '/share/bmapp-square.jpg']) {
      expect(await page.evaluate(async (url) => Boolean(await caches.match(url)), path)).toBe(false)
    }
    const cdp = await context.newCDPSession(page)
    const manifest = await cdp.send('Page.getAppManifest')
    expect(manifest.errors).toEqual([])
    expect(JSON.parse(manifest.data!).display).toBe('standalone')
    expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([])
    await search(page).fill('yoga')
    await expect(page.getByText('204 results')).toBeVisible()
    const anchors = (selector: string) =>
      page.locator(selector).evaluateAll((nodes) => nodes.map((el) => el.getAttribute('style')))
    const all = await anchors('.pin')
    const before = await anchors('.pin.inView')
    const yogaPin = () => page.locator('.pin[title*="Yoga Chill Yes Please."]')
    async function openYoga() {
      await yogaPin().click()
      if (await page.locator('.cluster').isVisible())
        await page.locator('.cluster .link-row').filter({ hasText: yoga }).click()
    }
    await list(page).evaluate((el) => (el.scrollTop = 920))
    await expect.poll(() => anchors('.pin.inView')).not.toEqual(before)
    expect(await anchors('.pin')).toEqual(all)
    await list(page).evaluate((el) => (el.scrollTop = 120))
    await expect(yogaPin()).toHaveClass(/inView/)
    await page.getByRole('button', { name: 'Zoom in' }).click()
    const zoomed = await mapView(page)
    const pos = await list(page).evaluate((el) => el.scrollTop)
    await openYoga()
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
    await expect(page.getByLabel('Sort results')).toHaveValue('discover')
    await search(page).fill('yoga')
    await expect(page.getByText('204 results')).toBeVisible()
    const home = await mapView(page)
    await page.getByRole('button', { name: 'Zoom in' }).click()
    expect(await mapView(page)).not.toBe(home)
    await page.getByRole('button', { name: 'Zoom out' }).click()
    await expect.poll(() => mapView(page)).toBe(home)
    await openYoga()
    await expect(page.getByRole('button', { name: /Unsave Thursday/ })).toBeVisible()
    const root = await page.goto(site.origin + '/?offline-check')
    expect(root?.fromServiceWorker()).toBe(true)
    await expect(page.getByText('4,726 results')).toBeVisible()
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
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,546 results')).toBeVisible()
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
    const downloads = page.getByRole('dialog', { name: 'Downloads' })
    await expect(downloads.locator('.dialog-content > .edition:first-child')).toBeVisible()
    await expect(downloads.getByText('In use')).toBeVisible()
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
    await expect(page.getByText('4,726 results')).toBeVisible()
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
    await page.getByRole('dialog').getByRole('button', { name: 'Download 2026' }).click()
    await expect(page.getByText('4,787 results')).toBeVisible()
    expect(await rings.getAttribute('d')).not.toBe(old)
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.getByText('No saved items yet')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: /Black Rock City 2026/ })).toBeVisible()
    await ready(page).click()
    await page.getByRole('button', { name: 'Remove 2017' }).click()
    await page.getByRole('button', { name: 'Remove guide' }).click()
    await page.getByRole('button', { name: 'Download 2017' }).click()
    await expect(page.getByText('4,726 results')).toBeVisible()
    await expect(page.getByLabel('Sort results')).toHaveValue('discover')
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    expect(await rings.getAttribute('d')).toBe(old)
    await site.stop()
    await context.setOffline(true)
    await ready(page).click()
    await page.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(page.getByText('4,787 results')).toBeVisible()
    await expect(rings).not.toHaveAttribute('d', old!)
    await ready(page).click()
    await page.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(page.getByText('4,726 results')).toBeVisible()
    await expect(page.getByLabel('Sort results')).toHaveValue('discover')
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
    await button('Filters').tap()
    await button('Events').tap()
    await page.getByRole('checkbox', { name: 'Care/Support' }).tap()
    await button('Close filters').tap()
    await expect(page.getByRole('heading', { name: '490 sessions', exact: true })).toBeVisible()
    await button('Remove Care/Support').tap()
    await button('Remove Events').tap()
    await page.getByLabel('Sort results').selectOption('time')
    await button('Explore by time').tap()
    const slider = page.getByRole('slider')
    await slider.fill(String(3 * 96 + 58))
    await expect(slider).toHaveAttribute('aria-valuetext', 'Wednesday, Aug 30, 2:30 PM')
    await button('Collapse time controls').tap()
    await expect(page.getByText('3,522 sessions')).toBeVisible()
    await button('Remove time Wed 2:30 PM').tap()
    await button('Remove Events').tap()
    await discover(page)
    await button('Search').tap()
    await search(page).fill('Awesomeball')
    await row(page, 'Awesomeball - Be The Ball!').tap()
    await expect(detail.getByText(/No verified/)).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(0)
    await button('Close details').tap()
    await button('Search').tap()
    await search(page).fill('Julius Sings')
    await row(page, 'Julius Sings').tap()
    await detail.getByRole('button', { name: /The Pier/ }).tap()
    await expect(detail.getByRole('heading', { name: 'The Pier' })).toBeVisible()
    await expect(detail.getByText('Julius Sings')).toBeVisible()
    await button('Close details').tap()
    await button('Remove search for Julius Sings').tap()
    await expect(page.getByText('4,726 results')).toBeVisible()
    await button('Expand list').tap()
    await expect(button('Show map')).toBeVisible()
    await button('Show map').tap()
    await expect(page.locator('.pin.inView').first()).toBeVisible()
    expect(await page.locator('.pin').count()).toBeGreaterThan(3)
    await button('Expand map').tap()
    await expect(button('Show results')).toBeVisible()
    await expect(page.locator('.pin.inView')).toHaveCount(0)
    expect(await page.locator('.pin').count()).toBeGreaterThan(3)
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
    await page.getByRole('application', { name: /City map/ }).press('Home')
    await expect.poll(() => mapView(page)).toBe(start)
    await button('Show results').tap()
    await cdp.detach()
    await button('Expand map').tap()
    await button('Saved').tap()
    await expect(page.getByText('My itinerary')).toBeInViewport()
    await button('Explore').tap()
    await expect(button('Search')).toBeInViewport()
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
      if ((await button('Search').isVisible()) && !(await search(page).isVisible()))
        await button('Search').tap()
      await expect(search(page)).toBeInViewport()
    }
  } finally {
    await context.close()
    await site.stop()
  }
})

async function simulateFullStorage(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name === 'catalogs') throw new DOMException('Quota exhausted', 'QuotaExceededError')
      return put.call(this, value, key)
    }
  })
}

test('a storage quota failure leaves the installed guide and favorites intact', async ({ page }) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await ready(page).click()
    await simulateFullStorage(page)
    await page.getByRole('button', { name: 'Update 2017' }).click()
    await expect(page.getByText(/Storage is full/)).toBeVisible()
    await page.reload()
    await discover(page)
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await expect(page.getByText('4,726 results')).toBeVisible()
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

const [currentMajor, currentMinor] = appVersion.split('.').map(Number)
const nextMinor = currentMajor + '.' + (currentMinor + 1)
const nextMajor = currentMajor + 1 + '.0'

// Publish a second shell at the same origin. Give it a distinct document,
// module URL, integrity manifest and cache so a stale navigation is visible.
function publishApp(site: Awaited<ReturnType<typeof serve>>, release = nextMajor) {
  const page = readFileSync('dist/index.html', 'utf8')
  const script = page.match(/src="(\/assets\/index-[^"]+\.js)"/)![1]
  const newScript = '/assets/index-release-b.js'
  const html = page
    .replace(script, newScript)
    .replace('<title>', '<title>Release B · ')
    .replace(
      'name="application-version" content="' + appVersion + '"',
      'name="application-version" content="' + release + '"',
    )
  const hash = (value: string) => createHash('sha256').update(value).digest('base64')
  const worker = readFileSync('dist/sw.js', 'utf8')
    .replace(
      /bmapp-[a-f0-9]{16}/,
      'bmapp-' + createHash('sha256').update(release).digest('hex').slice(0, 16),
    )
    .replace('const appVersion = "' + appVersion + '"', 'const appVersion = "' + release + '"')
    .replace(JSON.stringify(page), JSON.stringify(html))
    .replace(hash(page), hash(html))
    .replace(script, newScript)
  site.state.published.set('/sw.js', Buffer.from(worker))
  site.state.published.set('/index.html', Buffer.from(html))
  site.state.published.set(newScript, readFileSync('dist' + script))
}

async function stageMinor(page: Page, site: Awaited<ReturnType<typeof serve>>) {
  publishApp(site, nextMinor)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state))
    .toBe('installed')
  await page.getByRole('button', { name: 'BMApp settings' }).click()
  await page.getByRole('button', { name: 'About BMApp' }).click()
  await expect(page.getByText('BMApp ' + appVersion, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Update and restart' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Check for updates' }).click()
  await expect(page.getByRole('button', { name: 'Update and restart' })).toBeVisible()
  await page.getByRole('button', { name: 'Close About' }).click()
  await expect(page.locator('aside[aria-label="App update"]')).toHaveCount(0)
  await expect(page).not.toHaveTitle(/Release B/)
}

for (const [kind, version] of [
  ['minor', nextMinor],
  ['major', nextMajor],
]) {
  test('About can restart into a downloaded ' + kind + ' update offline', async ({ page, context }) => {
    const site = await serve()
    try {
      await page.goto(site.origin)
      await expect(ready(page)).toBeVisible()
      const route = page.url()
      await page.getByRole('button', { name: 'BMApp settings' }).click()
      await page.getByRole('button', { name: 'About BMApp' }).click()
      publishApp(site, version)
      await page.getByRole('button', { name: 'Check for updates' }).click()
      const restart = page.getByRole('button', { name: 'Update and restart' })
      await expect(restart).toBeEnabled()
      await context.setOffline(true)
      await restart.click()
      await expect(page).toHaveTitle(/Release B/)
      await expect(ready(page)).toBeVisible()
      await expect(page).toHaveURL(route)
      await page.getByRole('button', { name: 'BMApp settings' }).click()
      await page.getByRole('button', { name: 'About BMApp' }).click()
      await expect(page.getByText('BMApp ' + version, { exact: true })).toBeVisible()
      await expect(restart).toHaveCount(0)
    } finally {
      await site.stop()
    }
  })
}

test('minor updates stay quiet until all tabs close, then launch offline with the new version', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    const other = await context.newPage()
    await other.goto(site.origin)
    await expect(ready(other)).toBeVisible()
    await stageMinor(page, site)
    await context.setOffline(true)
    await page.close()
    await other.reload()
    await expect(ready(other)).toBeVisible()
    await expect(other).not.toHaveTitle(/Release B/)
    await expect(other.locator('aside[aria-label="App update"]')).toHaveCount(0)
    await other.close()
    const reopened = await context.newPage()
    expect((await reopened.goto(site.origin))?.fromServiceWorker()).toBe(true)
    await expect(reopened).toHaveTitle(/Release B/)
    await expect(ready(reopened)).toBeVisible()
    await reopened.getByRole('button', { name: 'BMApp settings' }).click()
    await reopened.getByRole('button', { name: 'About BMApp' }).click()
    await expect(reopened.getByText('BMApp ' + nextMinor, { exact: true })).toBeVisible()
    expect(site.state.count).toBe(1)
  } finally {
    await site.stop()
  }
})

test('a later major update replaces a waiting minor update without closing the app', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    await stageMinor(page, site)
    publishApp(site, currentMajor + 1 + '.3')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('button', { name: 'Update BMApp', exact: true })).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('restart two tabs once on a verified app update and finish an in-flight download', async ({}, info) => {
  test.setTimeout(80000)
  const site = await serve()
  const profile = info.outputPath('installed')
  const launch = (offline = false) =>
    chromium.launchPersistentContext(profile, {
      executablePath,
      offline,
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
  let context = await launch()
  try {
    let page = await context.newPage()
    const update = (p: Page) => p.getByRole('button', { name: 'Update BMApp', exact: true })
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    await page.getByRole('button', { name: 'BMApp settings' }).click()
    await page.getByRole('radio', { name: 'Dark', exact: true }).click()
    await page.getByRole('button', { name: 'Close settings' }).click()
    await ready(page).click()
    await page.getByRole('button', { name: 'Download 2017' }).click()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,546 results')).toBeVisible()
    await discover(page)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.locator('.itinerary').getByText('Picklebackers')).toBeVisible()
    const route = page.url()
    const other = await context.newPage()
    await other.goto(site.origin)
    await expect(ready(other)).toBeVisible()
    await expect(update(other)).toHaveCount(0)

    await context.setOffline(true)
    publishApp(site)
    await context.setOffline(false)
    await expect(update(page)).toBeVisible()
    await expect(update(other)).toBeVisible()
    await page.reload()
    await expect(update(page)).toBeVisible()
    await expect(page).not.toHaveTitle(/Release B/)
    let release!: () => void
    const blocked = new Promise<void>((resolve) => (release = resolve))
    await other.route('**/data/2017.json', async (route) => {
      await blocked
      await route.continue()
    })
    await ready(other).click()
    const pending = other.waitForRequest('**/data/2017.json')
    await other.getByRole('button', { name: 'Update 2017' }).click()
    await pending
    await expect(other.getByRole('progressbar')).toBeVisible()
    const navigations: string[] = []
    for (const tab of [page, other]) tab.on('domcontentloaded', () => navigations.push(tab.url()))
    await update(page).click()
    await expect(page).toHaveTitle(/Release B/)
    await expect(other.getByRole('progressbar')).toBeVisible()
    release()
    await expect(other).toHaveTitle(/Release B/)
    for (const tab of [page, other]) {
      await expect(ready(tab)).toBeVisible()
      await expect(tab.locator('html')).toHaveAttribute('data-mode', 'dark')
      await expect(update(tab)).toHaveCount(0)
      await expect(tab.getByRole('button', { name: /Black Rock City 2017/ })).toBeVisible()
      await tab.getByRole('button', { name: 'BMApp settings' }).click()
      await tab.getByRole('button', { name: 'About BMApp' }).click()
      await expect(tab.getByText('BMApp ' + nextMajor, { exact: true })).toBeVisible()
    }
    expect(navigations).toHaveLength(2)
    expect(page.url()).toBe(route)
    expect(site.state.count).toBe(3)
    await context.close()
    await site.stop()
    context = await launch(true)
    page = await context.newPage()
    expect((await page.goto(route))?.fromServiceWorker()).toBe(true)
    await expect(page).toHaveTitle(/Release B/)
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
    await expect(ready(page)).toBeVisible()
    await expect(page.locator('.itinerary').getByText('Picklebackers')).toBeVisible()
    await ready(page).click()
    await expect(page.getByRole('button', { name: 'Update 2026' })).toBeVisible()
  } finally {
    await context.close()
    await site.stop()
  }
})

test('a major update waits for the audio download in each tab', async ({ page, context }) => {
  const site = await serve()
  let release!: () => void
  const blocked = new Promise<void>((resolve) => (release = resolve))
  const update = (p: Page) => p.getByRole('button', { name: 'Update BMApp', exact: true })
  try {
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    const other = await context.newPage()
    await other.goto(site.origin)
    await expect(ready(other)).toBeVisible()
    await page.route('https://raw.githubusercontent.com/**', async (route) => {
      await blocked
      await route.abort()
    })
    await context.setOffline(true)
    publishApp(site)
    await context.setOffline(false)
    await expect(update(other)).toBeVisible()
    await expect(update(page)).toBeVisible()
    await ready(page).click()
    const pending = page.waitForRequest('https://raw.githubusercontent.com/**')
    await page.getByRole('button', { name: /Download audio tour for 2026/ }).click()
    await pending
    await page.getByRole('button', { name: 'Close downloads' }).click()
    await expect(update(page)).toBeDisabled()
    await update(other).click()
    await expect(other).toHaveTitle(/Release B/)
    await expect(page).not.toHaveTitle(/Release B/)
    await ready(page).click()
    await page.getByRole('button', { name: 'Pause audio download for 2026' }).click()
    await expect(page).toHaveTitle(/Release B/)
    await expect(ready(page)).toBeVisible()
  } finally {
    release()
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
    await page.getByRole('button', { name: 'BMApp settings' }).click()
    await page.getByRole('button', { name: 'About BMApp' }).click()
    await page.getByRole('button', { name: 'Check for updates' }).click()
    await expect(page.getByRole('button', { name: 'Retry app update' })).toBeVisible()
    await expect(page.getByText('Couldn’t update BMApp.', { exact: false })).toBeVisible()
    site.state.failure = ''
    await page.getByRole('button', { name: 'Retry app update' }).click()
    await expect(page.getByText('BMApp is up to date.')).toBeVisible()
    await page.keyboard.press('Escape')
    await site.stop()
    await context.setOffline(true)
    const response = await page.reload()
    expect(response?.fromServiceWorker()).toBe(true)
    await expect(ready(page)).toBeVisible()
    await discover(page)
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
    // The default audience keeps mixed camps and hides their mature listings.
    await search(page).fill('Black Rock Cinemas')
    await row(page, 'Black Rock Cinemas').click()
    await expect(page.locator('.venue-event')).toHaveCount(6)
    await expect(page.getByText('Movies on the Playa: Trashterpiece Theater')).toHaveCount(0)
    await press('Close details')
    await press('Clear search')
    await press('Experience Filters')
    await expect(page.getByLabel('Exclude mature', { exact: true })).toBeChecked()
    await page.getByLabel('Kid-friendly', { exact: true }).check()
    await press('Show 6 camps')
    await expect(page.getByText('6 results')).toBeVisible()
    await expect(row(page, 'Halloween Camp')).toBeVisible()
    await search(page).fill('Black Rock Cinemas')
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Map: Black Rock Cinemas' })).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(1)
    await row(page, 'Black Rock Cinemas').click()
    await expect(page.getByText('Kid-friendly · Mature')).toBeVisible()
    await expect(page.getByText(/Based on 22 listed sessions/)).toBeVisible()
    await expect(page.getByText(/Mature events are hidden/)).toBeVisible()
    await press('Close details')
    await press('Clear search')
    await press('Events')
    await expect(page.getByText('74 sessions')).toBeVisible()
    await press('Art')
    await expect(page.getByText('341 results')).toBeVisible()
    await press('Camps')
    await expect(page.getByText('6 results')).toBeVisible()
    await press('Experience Filters')
    await page.getByLabel('Music/Party').check()
    await press('Close filters')
    await expect(page.getByText('2 results', { exact: true })).toBeVisible()
    await expect(row(page, 'Black Rock Migratory Bird Refuge')).toBeVisible()
    await expect(row(page, 'Entheos Community Village')).toBeVisible()
    await press('Events')
    await expect(page.getByText('No matches')).toBeVisible()
    await press('Clear experience filters')
    await expect(page.getByText('74 sessions')).toBeVisible()
    await expect(page.locator('.clear-experience')).toHaveCount(0)
    await press('Experience Filters')
    await press('Clear filters')
    await page.reload()
    await press('Experience Filters')
    await expect(page.getByLabel('Kid-friendly', { exact: true })).toBeChecked()
    await page.getByLabel('Everything', { exact: true }).check()
    await press('Close filters')
    await page.reload()
    await press('Experience Filters')
    await expect(page.getByLabel('Everything', { exact: true })).toBeChecked()
    await press('Close filters')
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
    await expect(page.getByRole('button', { name: /Black Rock City 2026/ })).toBeVisible()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,830 results')).toBeVisible()
    await expect(page.getByLabel('Sort results')).toHaveValue('time')
    const guide = JSON.parse(readFileSync('dist/data/2026.json', 'utf8'))
    const starts: number[] = guide.entries.flatMap(
      (e: { times?: { start: number }[] }) => e.times?.map((t) => t.start) ?? [],
    )
    const first = await page
      .getByRole('region', { name: 'Results' })
      .locator('.result-info')
      .evaluateAll((nodes) => nodes.map((n) => Number(n.id.split('-').at(-1))))
    expect(first.length).toBeGreaterThan(1)
    expect(first).toEqual(starts.sort((a, b) => a - b).slice(0, first.length))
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

test('a 2025 library upgrades to 2026 and keeps both itineraries offline', async ({ page, context }) => {
  const site = await serve()
  const event = 'Blend Your Own Pedal-Powered Drinks'
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const photoRequests: string[] = []
  page.on('request', (r) => {
    if (/\/data\/photos\/|widen\.net/.test(r.url())) photoRequests.push(r.url())
  })
  try {
    // A direct link installs only the requested guide. Launch normally with 2025 on disk.
    await page.goto(site.origin + '/#/explore/2025/a1XVI000009sqKb2AI')
    await expect(ready(page)).toBeVisible()
    await button('Save Disorient').click()
    await expect(button('Unsave Disorient')).toBeVisible()
    await page.goto(site.origin + '/?returning')
    await expect(button('Black Rock City 2026, manage years')).toBeVisible()
    // The header can already say 2026 while the previous offline year loads.
    const intro = page.locator('article.greeting').filter({ hasText: 'Black Rock City · 2026' })
    await intro.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,830 results')).toBeVisible()
    expect(site.state.count).toBe(2)
    await expect(page.locator('.streets rect')).toHaveCount(43)
    await expect(page.locator('.roads circle[r="100"]')).toHaveCount(11)
    await button('The Temple').click()
    await expect(page.getByRole('heading', { name: 'Temple of the Moon' })).toBeVisible()
    await button('Close details').click()
    await expect(ready(page)).toBeVisible()
    await site.stop()
    await context.setOffline(true)
    expect((await page.reload())?.fromServiceWorker()).toBe(true)
    await expect(ready(page)).toBeVisible()
    await button('Explore by time').click()
    const slider = page.getByRole('slider', { name: 'Timeline' })
    await slider.fill(String(5 * 96 + 52))
    await expect(slider).toHaveAttribute('aria-valuetext', 'Friday, Sep 4, 1:00 PM')
    await button('Collapse time controls').click()
    await search(page).fill('pedal-powered drinks')
    await expect(
      page.getByRole('list', { name: 'Friday, Sep 4 1:00 PM' }).getByText(event),
    ).toBeVisible()
    await button('Map: ' + event).click()
    await expect(page.locator('.detail-intro .link-row')).toContainText('Norms Garage')
    await page.getByRole('button', { name: /^Save Friday, Sep 4/ }).click()
    await expect(page.getByRole('button', { name: /^Unsave Friday, Sep 4/ })).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).click()
    await page.reload()
    const plan = page.locator('.itinerary')
    await expect(plan.getByText(event, { exact: true })).toBeVisible()
    await expect(plan.getByText('Friday, Sep 4')).toBeVisible()
    await expect(plan.getByText(/Monday, Aug 31|Tuesday, Sep 1/)).toHaveCount(0)
    await ready(page).click()
    await button('Open').click()
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(plan.getByText('Disorient', { exact: true })).toBeVisible()
    expect(photoRequests).toEqual([])
  } finally {
    await site.stop()
  }
})

function publishGuide(site: Awaited<ReturnType<typeof serve>>, year: number, revision = false) {
  // A new release in the network index only, without an app update.
  const next = JSON.parse(readFileSync('dist/data/2026.json', 'utf8'))
  next.year = next.city.year = year
  const bytes = Buffer.from(JSON.stringify(next) + (revision ? '\n' : ''))
  const url = '/data/' + year + '.json'
  const sha = createHash('sha256').update(bytes).digest('hex')
  site.state.published.set(url, bytes)
  const older = JSON.parse(readFileSync('dist/data/guides.json', 'utf8'))
  site.state.published.set(
    '/data/guides.json',
    Buffer.from(JSON.stringify([...older, { year, bytes: bytes.length, sha, url }])),
  )
}

test('automatically save a new guide on reconnect and remember later manual choices', async ({}, info) => {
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
  async function reopen(offline = true) {
    // Don't implicitly restore additional tabs from the previous session.
    await page.close()
    await context.close()
    context = await launch(offline)
    page = await context.newPage()
    expect((await page.goto(site.origin))?.fromServiceWorker()).toBe(true)
  }
  try {
    await page.goto(site.origin)
    await year(2026)
    await ready(page).click()
    await page.getByRole('button', { name: 'Download 2017' }).click()
    await year(2017)
    await discover(page)
    await page.getByRole('button', { name: 'Save Picklebackers', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unsave Picklebackers' })).toBeVisible()
    await page.reload()
    await year(2017)
    await reopen()
    await year(2017)
    publishGuide(site, 2027)
    site.state.failure = 'corrupt'
    await context.setOffline(false)
    await expect(
      page.getByRole('button', { name: /2027 isn’t saved. 2017 is ready offline/ }),
    ).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await year(2017)
    await reopen()
    await year(2017)
    await expect(page.getByText(/retry when you reconnect/)).toBeVisible()
    const second = await context.newPage()
    await second.goto(site.origin)
    await expect(ready(second)).toBeVisible()
    site.state.failure = ''
    await context.setOffline(false)
    await year(2027)
    await expect(page.getByRole('status').filter({ hasText: '2027 is ready offline' })).toBeVisible()
    await expect(second.getByRole('button', { name: /Black Rock City 2027/ })).toBeVisible()
    expect(site.state.count).toBe(4)
    await second.close()
    await reopen()
    await year(2027)
    await ready(page).click()
    await page.locator('.edition').filter({ hasText: '2017' }).getByText('Open').click()
    await year(2017)
    await page.getByRole('button', { name: /^Saved/ }).click()
    await expect(page.locator('.itinerary').getByText('Picklebackers', { exact: true })).toBeVisible()
    await reopen()
    await year(2017)
    publishGuide(site, 2027, true)
    const index = page.waitForResponse('**/data/guides.json')
    await context.setOffline(false)
    await index
    await year(2017)
    await ready(page).click()
    await page.getByRole('button', { name: 'Remove 2027' }).click()
    await page.getByRole('button', { name: 'Remove guide' }).click()
    await expect(page.getByRole('button', { name: 'Download 2027' })).toBeVisible()
    await reopen(false)
    await year(2017)
    expect(site.state.count).toBe(4)
    publishGuide(site, 2028)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await year(2028)
    expect(site.state.count).toBe(5)
  } finally {
    await context.close()
    await site.stop()
  }
})

test('a failed automatic save leaves the previous year open and retries on launch', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    await simulateFullStorage(page)
    publishGuide(site, 2027)
    let release!: () => void
    const blocked = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/data/2027.json', async (route) => {
      await blocked
      await route.continue()
    })
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('button', { name: /Downloading 2027/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Black Rock City 2026/ })).toBeVisible()
    release()
    await page.getByRole('button', { name: /2027 isn’t saved/ }).click()
    await expect(page.getByRole('alert')).toContainText('Storage is full')
    await expect(page.getByRole('alert')).toContainText('2026 is still ready offline')
    await page.reload()
    await expect(page.getByRole('button', { name: /Black Rock City 2027/ })).toBeVisible()
    await expect(ready(page)).toBeVisible()
    expect(site.state.count).toBe(3)
  } finally {
    await site.stop()
  }
})

test('old deferred offers are not successful downloads and shared links stay on their entry', async ({
  page,
}) => {
  const site = await serve()
  try {
    await load(page, site.origin)
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open('bmapp')
        request.onsuccess = () => resolve(request.result)
      })
      const tx = db.transaction('preferences', 'readwrite')
      tx.objectStore('preferences').delete('handledYear')
      tx.objectStore('preferences').put(2025, 'deferred')
      await new Promise<void>((resolve) => (tx.oncomplete = () => resolve()))
      db.close()
    })
    await page.goto(site.origin + '/?visit#/explore/2017/5GNNQucEHnrYmUqXtFTv')
    await expect(page.getByRole('heading', { name: yoga })).toBeVisible()
    await expect(ready(page)).toBeVisible()
    expect(site.state.count).toBe(1)
    await page.goto(site.origin)
    await expect(page.getByText('4,787 results')).toBeVisible()
    await expect(page.getByRole('button', { name: /Black Rock City 2026/ })).toBeVisible()
    expect(site.state.count).toBe(2)
  } finally {
    await site.stop()
  }
})

test('2019 hometown searches find camps and their events online and after offline relaunch', async ({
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
      await discover(page)
      for (const kind of ['All', 'Camps']) {
        await page.getByRole('button', { name: kind, exact: true }).click()
        for (const [place, camp] of [
          ['Helsinki', 'Steam of Life'],
          ['Suomi', 'Steam of Life'],
          ['Ibiza', 'Diver UP Camp'],
          ['Balearic Islands', 'Diver UP Camp'],
        ]) {
          await search(page).fill(place)
          await expect(row(page, camp)).toHaveCount(1)
          await expect(row(page, camp)).toBeVisible()
          if (place === 'Suomi')
            await expect(row(page, 'Public Engraving Station')).toHaveCount(kind === 'All' ? 1 : 0)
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
        for (const name of ['BMApp settings', 'About BMApp']) {
          if (phone) await button(name).tap()
          else await button(name).press('Enter')
        }
        await expect(about).toContainText('created with love by XO')
        await expect(about).toContainText('There is no tracking')
        await expect(about).not.toContainText('not affiliated')
        await expect(about.getByRole('link', { name: repo })).toHaveAttribute('href', repo)
        await expect(about.getByRole('link', { name: /feedback\// })).toHaveAttribute(
          'href',
          '/feedback/',
        )
        await expect(about).toContainText('BMApp ' + appVersion)
        expect(await about.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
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
        if (phone) await button('Search').tap()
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
        if (phone) await button('Search').tap()
        await expect(search(page)).toHaveValue('food')
        await expect(button('Black Rock City 2026, manage years')).toBeVisible()
      } finally {
        await context.close()
        await site.stop()
      }
    },
  )
}

test('online feedback works before and after install, preserves a failed submission and sends city', async ({
  browser,
}) => {
  const site = await serve()
  const context = await browser.newContext({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  try {
    const feedback = site.origin + '/feedback'
    const fresh = await page.goto(feedback + '/')
    expect(fresh?.fromServiceWorker()).toBe(false)
    await expect(
      page.locator('form[name=feedback][data-netlify=true][netlify-honeypot=city]'),
    ).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(2)
    const city = page.locator('input[name=city]')
    await expect(city).toBeHidden()
    await expect(city).toHaveAttribute('autocomplete', 'off')
    await page.getByLabel('Message').focus()
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Email')).toBeFocused()
    await page.getByLabel('Email').fill('reader@example.com')
    await expect(city).toHaveValue('')
    // Even a bot-filled field must reach the host for Netlify to filter it.
    await city.evaluate((el: HTMLInputElement) => (el.value = 'Example'))
    await page.getByLabel('Message').fill('Honeypot test')
    await page.getByRole('button', { name: 'Send feedback' }).click()
    await expect(page.getByRole('status')).toContainText('sent')
    expect(site.state.posts[0].get('city')).toBe('Example')
    await page.goto(site.origin)
    await expect(ready(page)).toBeVisible()
    await page.reload()
    await expect(ready(page)).toBeVisible()
    expect(await page.evaluate(async () => Boolean(await caches.match('/feedback/index.html')))).toBe(
      false,
    )
    await page.getByRole('button', { name: 'Search', exact: true }).tap()
    await search(page).fill('food')
    await page.getByRole('button', { name: 'BMApp settings' }).tap()
    await page.getByRole('button', { name: 'About BMApp' }).tap()
    const opened = context.waitForEvent('page')
    await page.getByRole('link', { name: /feedback\// }).tap()
    const form = await opened
    await expect(form).toHaveURL(feedback + '/')
    await expect(form.getByRole('heading', { name: 'BMApp Feedback form' })).toBeVisible()
    expect(await form.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const topics = form.locator('details')
    await expect(topics).toHaveCount(5)
    await expect(form.locator('details[open]')).toHaveCount(0)
    for (const topic of await topics.all()) {
      await topic.locator('summary').tap()
      await expect(topic.locator('p')).toBeVisible()
      await topic.locator('summary').press('Enter')
      await expect(topic.locator('p')).toBeHidden()
    }
    const submit = form.getByRole('button', { name: /Send feedback|Try again/ })
    await submit.tap()
    expect(
      await form.getByLabel('Message').evaluate((el: HTMLTextAreaElement) => el.validity.valueMissing),
    ).toBe(true)
    const message = 'Love the map!\nQuestions & suggestions + a thank you ☀'
    await form.getByLabel('Message').fill(message)
    await context.setOffline(true)
    await submit.tap()
    await expect(form.getByRole('alert')).toContainText('Your message is still here')
    await expect(form.getByLabel('Message')).toHaveValue(message)
    await context.setOffline(false)
    site.state.failure = 'post'
    await submit.tap()
    await expect(form.getByRole('alert')).toContainText('Couldn’t confirm delivery')
    await expect(form.getByLabel('Message')).toHaveValue(message)
    await expect(form.getByRole('status')).toBeEmpty()
    site.state.failure = ''
    await submit.tap()
    await expect(form.getByRole('status')).toContainText('sent')
    expect(Object.fromEntries(site.state.posts.at(-1)!)).toEqual({
      'form-name': 'feedback',
      message,
      email: '',
      city: '',
    })
    const closed = form.waitForEvent('close')
    await form.getByRole('link', { name: /Back to BMApp/ }).tap()
    await closed
    await page.getByRole('button', { name: 'Close About' }).tap()
    await expect(search(page)).toHaveValue('food')
    await expect(ready(page)).toBeVisible()
  } finally {
    await context.close()
    await site.stop()
  }
})
