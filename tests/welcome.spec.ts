import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { serve } from './server.ts'
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
test('Welcome Home is alone at midnight, with photos on, a tour, and search offline', async ({
  page,
}, info) => {
  const site = await serve({ photos: true })
  const external: string[] = []
  try {
    await page.clock.setFixedTime(new Date('2026-08-30T00:00:00-07:00'))
    page.on('request', (req) => {
      if (!req.url().startsWith(site.origin)) external.push(req.url())
    })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await expect(page.locator('.man.greeting')).toHaveText('Welcome Home')
    await expect(page.locator('.pin')).toHaveCount(0)
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await expect(page.getByRole('button', { name: 'Close Welcome Home' })).toBeInViewport()
    await expect(page.getByText('Explore the city')).toHaveCount(0)
    await expect(page.getByText(/tapping the Man/)).toBeInViewport({ ratio: 1 })
    await expect(page.locator('article.greeting')).toContainText('About BMApp')
    await expect(page.getByText('2026 is ready offline.', { exact: true })).toBeHidden()
    await page.screenshot({ path: info.outputPath('opening.png') })
    await expect(page.getByText('https://burningman.widen.net', { exact: true })).toBeVisible()
    await page.getByText('Full image URLs').tap()
    await expect(page.getByLabel('Image URLs')).toHaveValue(/^https:\/\/burningman.widen.net/)
    await expect(page.locator('.greeting .tour')).toContainText('MB')
    expect(external).toEqual([])
    await page.context().setOffline(true)
    await expect(page.getByText('Download all photos for offline use')).toBeDisabled()
    await page.getByText('Turn off photographs').tap()
    await expect(page.getByText('Download all photos for offline use')).toHaveCount(0)
    await page.getByText('Turn on photographs').tap()
    await expect(page.getByText('Turn off photographs')).toBeVisible()
    await page.getByText('A quick way to get started').tap()
    await page.getByText('Find coffee').tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
    await page.locator('.man').tap()
    await expect(page.locator('.welcome-detail')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})
test('Welcome Home downloads only on request and shares offline progress with Offline guides', async ({
  page,
  context,
}, info) => {
  const site = await serve({ photos: true })
  const links = JSON.parse(readFileSync('dist/data/photos/2026.json', 'utf8'))
  const items = Object.entries(links).slice(0, 2)
  site.state.published.set(
    '/data/photos/2026.json',
    Buffer.from(JSON.stringify(Object.fromEntries(items))),
  )
  const requests: string[] = []
  const image = readFileSync('dist/icon-192.png')
  let fail = true
  await context.route(/^https:/, async (route) => {
    const url = route.request().url()
    requests.push(url)
    await route.fulfill({
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: fail && url === items[0][1] ? Buffer.from('broken') : image,
    })
  })
  try {
    await page.clock.setFixedTime(new Date('2026-08-30T00:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    const off = page.getByRole('button', { name: 'Turn off photographs' })
    const download = page.getByRole('button', { name: 'Download all photos for offline use' })
    await page.getByRole('button', { name: 'Maximize list' }).tap()
    await page.getByRole('heading', { name: 'Mature events' }).evaluate((el) => el.scrollIntoView())
    await expect(off).toBeInViewport({ ratio: 1 })
    await expect(download).toBeInViewport({ ratio: 1 })
    expect((await off.boundingBox())!.y).toBe((await download.boundingBox())!.y)
    await expect(page.getByText('2026 is ready offline.', { exact: true })).toBeHidden()
    await page.screenshot({ path: info.outputPath('photos.png') })
    expect(requests).toEqual([])
    await download.tap()
    await expect(
      page.locator('article.greeting').getByText('1 unavailable. Resume to retry.'),
    ).toBeVisible()
    await expect(page.locator('article.greeting')).toContainText('1/2 saved')
    fail = false
    await page.getByText('Resume photo download').tap()
    await expect(page.getByText('All photos saved offline')).toBeVisible()
    expect(requests).toHaveLength(3)
    await context.setOffline(true)
    await page.reload()
    await page.locator('.status.ready').waitFor()
    await expect(page.getByText('All photos saved offline')).toBeVisible()
    await page.locator('.status.ready').tap()
    await expect(page.getByRole('group', { name: '2026 photographs' })).toContainText('2/2 saved')
  } finally {
    await site.stop()
  }
})

test('the mature events tip changes Audience in place and remembers it offline', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-02-01T10:00:00-08:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const show = button('Click here to include mature events')
    const hide = button('Exclude mature')
    await page.getByRole('heading', { name: 'Mature events' }).evaluate((el) => el.scrollIntoView())
    await page.screenshot({ path: info.outputPath('mature-events.png') })
    await show.tap()
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await expect(hide).toBeInViewport()
    await hide.tap()
    await expect(show).toBeInViewport()
    await show.tap()
    await page.reload()
    await expect(hide).toBeVisible()
    await button('Close Welcome Home').tap()
    await button('Filters').tap()
    await expect(page.getByLabel('Everything', { exact: true })).toBeChecked()
    await page.getByLabel('Kid-friendly', { exact: true }).check()
    await button('Close filters').tap()
    await page.locator('.man').tap()
    await expect(page.locator('.welcome-detail')).toBeVisible()
    await expect(show).toHaveCount(0)
    await expect(hide).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('the real clock hands off from welcome to live to farewell offline', async ({ page }, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-02-01T10:00:00-08:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await expect(page.getByRole('button', { name: 'Close Welcome Home' })).toBeVisible()
    await page.context().setOffline(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await page.locator('.man span').evaluate((e) => e.getAnimations().length)).toBe(0)
    async function wake(date: string) {
      await page.clock.setFixedTime(new Date(date + '-07:00'))
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    }
    await wake('2026-09-02T10:00:00')
    await expect(page.locator('.result-info').first()).toBeVisible()
    await expect(page.locator('article.greeting')).toHaveCount(0)
    await wake('2026-09-07T00:01:00')
    await expect(page.getByText('Explore the week')).toBeVisible()
    await page.screenshot({ path: info.outputPath('closing.png') })
    await page.getByText('Explore the week').tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('Back returns to the previous listing and closing Welcome Home closes the whole stack', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await page.locator('.result-info').first().tap()
    const details = page.locator('.details #listing-title')
    await expect(details).toBeVisible()
    const name = await details.textContent()
    await page.locator('.man').press('Enter')
    await page.getByRole('button', { name: /Back/ }).tap()
    await expect(details).toHaveText(name!)
    await page.locator('.man').press('Enter')
    await page.getByRole('button', { name: 'Close Welcome Home' }).tap()
    await expect(page.locator('.details')).toHaveCount(0)
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('leaving Until Next Time for Welcome Home does not bring it back on close or reload', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-10T12:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const farewell = page.getByRole('heading', { name: 'Until Next Time' })
    await expect(farewell).toBeVisible()
    await page.locator('article.greeting').getByRole('button', { name: 'Welcome Home' }).tap()
    await expect(page.getByRole('heading', { name: 'Welcome Home' })).toBeVisible()
    await page.getByRole('button', { name: 'Close Welcome Home' }).tap()
    await expect(page.locator('.welcome-detail')).toHaveCount(0)
    await expect(farewell).toHaveCount(0)
    await expect(page.locator('.result-info').first()).toBeVisible()
    await page.reload()
    await expect(page.locator('.result-info').first()).toBeVisible()
    await expect(farewell).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('Welcome Home can be dismissed and reopened from the Man', async ({ page }, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-04-15T12:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    const close = page.getByRole('button', { name: 'Close Welcome Home' })
    await close.tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
    await page.locator('.man').tap()
    await expect(page.getByRole('heading', { name: 'Welcome Home' })).toBeVisible()
    await expect(close).toHaveCount(1)
    await page.getByRole('button', { name: 'Maximize list' }).tap()
    await expect(page.getByText('2026 is ready offline.', { exact: true })).toBeHidden()
    await page.screenshot({ path: info.outputPath('welcome-card.png') })
    await close.tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('an offline relaunch after the farewell opens the guide, even without an explicit dismissal', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-10T12:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await expect(page.getByRole('heading', { name: 'Until Next Time' })).toBeInViewport()
    await page.context().setOffline(true)
    await page.reload()
    await expect(page.locator('.result-info').first()).toBeVisible()
    await expect(page.locator('article.greeting')).toHaveCount(0)
  } finally {
    await site.stop()
  }
})
