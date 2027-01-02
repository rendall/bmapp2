import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

async function open(page: Page, origin: string) {
  await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
  await page.goto(origin + '/#/explore/2026')
  await page.locator('.status.ready').waitFor()
  await page.context().setOffline(true)
}

test('Expanded keeps the search and timeline together and dates underway groups', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const slider = page.getByRole('slider', { name: 'Timeline' })
    const search = page.getByRole('searchbox')
    await expect(slider).toBeInViewport()
    await page.locator('.results[aria-busy=false]').evaluate((el) => (el.scrollTop = 0))
    await expect(page.getByRole('heading', { name: 'Underway now', exact: true })).toBeInViewport()
    await page.emulateMedia({ colorScheme: 'dark' })
    await search.fill('coffee')
    await search.press('Enter')
    await expect(search).toHaveValue('coffee')
    await expect(page.locator('.active-tag.phrase')).toHaveCount(0)
    await expect(page.locator('.results[aria-busy=false]')).toBeVisible()
    await page.locator('.results').evaluate((el) => (el.scrollTop = 0))
    await expect(slider).toHaveAccessibleDescription(/sessions$/)
    await page.screenshot({ path: info.outputPath('coffee.png') })
    await expect(search).not.toBeFocused()
    await page.getByRole('button', { name: 'Clear search' }).tap()
    await expect(search).toHaveValue('')
    await expect(search).not.toBeFocused()
    await slider.fill('104')
    await page.locator('.results[aria-busy=false]').evaluate((el) => (el.scrollTop = 0))
    await expect(
      page.getByRole('heading', { name: 'Underway tomorrow at noon', exact: true }),
    ).toBeInViewport()
    await page.screenshot({ path: info.outputPath('noon.png') })
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(slider).toBeInViewport()
      await expect(slider).toHaveValue('104')
      await expect(page.locator('.results')).toBeInViewport()
      await page.screenshot({ path: info.outputPath(width + '.png') })
    }
  } finally {
    await site.stop()
  }
})

test('clearing while typing or using the keyboard keeps Expanded search ready for input', async ({
  page,
}) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const search = page.getByRole('searchbox')
    const clear = page.getByRole('button', { name: 'Clear search' })
    await search.fill('yoga')
    await clear.tap()
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
    await search.fill('coffee')
    await search.press('Tab')
    await expect(clear).toBeFocused()
    await clear.press('Enter')
    await expect(search).toHaveValue('')
    await expect(search).toBeFocused()
  } finally {
    await site.stop()
  }
})

test('Interface switches immediately, persists offline and preserves the query', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const slider = page.getByRole('slider', { name: 'Timeline' })
    await page.getByRole('searchbox').fill('coffee')
    await slider.fill('4')
    await button('BMApp settings').tap()
    await expect(page.getByRole('radio', { name: /Expanded/ })).toBeChecked()
    await page.screenshot({ path: info.outputPath('settings.png') })
    await page.getByRole('radio', { name: /Compact/ }).check()
    await button('Close settings').tap()
    await expect(slider).toHaveCount(0)
    await expect(button('Remove search for coffee')).toBeVisible()
    await button('Explore by time').tap()
    await expect(slider).toHaveValue('4')
    await page.reload()
    await expect(button('Explore by time')).toBeVisible()
    await button('BMApp settings').tap()
    await page.getByRole('radio', { name: /Expanded/ }).check()
    await button('Close settings').tap()
    await expect(slider).toBeVisible()
    await page.reload()
    await expect(slider).toBeVisible()
    await button('Expand map').tap()
    await expect(slider).toBeInViewport()
    await button('Zoom in').tap()
    await button('Zoom out').tap()
    await page.screenshot({ path: info.outputPath('map.png') })
    await button('Minimize map').tap()
  } finally {
    await site.stop()
  }
})

test('Expanded hides the timeline for Camps and Art and restores the time for Events and All', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const slider = page.getByRole('slider', { name: 'Timeline' })
    const results = page.locator('.results[aria-busy=false]')
    async function choose(kind: string) {
      await button('Filters').tap()
      await button(kind).tap()
      await button('Close filters').tap()
      await expect(results).toBeVisible()
    }
    await slider.fill('104')
    for (const kind of ['Camps', 'Art']) {
      await choose(kind)
      await expect(button('Remove ' + kind)).toBeVisible()
      await expect(slider).toHaveCount(0)
      await page.screenshot({ path: info.outputPath(kind + '.png') })
      await button('Expand map').tap()
      await expect(slider).toHaveCount(0)
      await button('Minimize map').tap()
    }
    await choose('Events')
    await expect(slider).toBeInViewport()
    await expect(slider).toHaveValue('104')
    await results.evaluate((el) => (el.scrollTop = 0))
    await expect(
      page.getByRole('heading', { name: 'Underway tomorrow at noon', exact: true }),
    ).toBeInViewport()
    await choose('All')
    await expect(slider).toBeInViewport()
    await expect(slider).toHaveValue('104')
  } finally {
    await site.stop()
  }
})

test('scrubbing previews the matching count, then Now restores live time', async ({ page }) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const slider = page.getByRole('slider', { name: 'Timeline' })
    const count = page.locator('.portrait-main h2')
    await expect(count).toHaveText(/sessions$/)
    const before = await count.innerText()
    const box = (await slider.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect(page.getByText('Slide up to fine-tune')).toBeVisible()
    await expect(count).toHaveText(/sessions$/)
    const projected = await count.innerText()
    expect(projected).not.toBe(before)
    await expect(slider).toHaveAccessibleDescription(projected)
    await page.mouse.up()
    await expect(count).toHaveText(projected)
    await page.getByRole('button', { name: 'Return to Now' }).tap()
    await expect(slider).toHaveValue('0')
    await expect(count).toHaveText(before)
  } finally {
    await site.stop()
  }
})

test('list arrows restore the split and reading position offline', async ({ page }, info) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const list = page.locator('.results[aria-busy=false]')
    const height = () => page.locator('.sidebar').evaluate((el) => el.clientHeight)
    const split = await height()
    await list.evaluate((el) => (el.scrollTop = 850))
    const offset = () => list.evaluate((el) => el.scrollTop)
    await expect.poll(offset).toBe(850)
    await page.screenshot({ path: info.outputPath('split.png') })
    await button('Maximize list').tap()
    await expect(button('Expand map')).toBeHidden()
    await expect(button('Restore split view')).toBeInViewport({ ratio: 1 })
    await expect.poll(height).toBe(await page.locator('.guide').evaluate((el) => el.clientHeight))
    await page.screenshot({ path: info.outputPath('max.png') })
    await button('Restore split view').tap()
    await expect.poll(height).toBe(split)
    await expect.poll(offset).toBeCloseTo(850, 0)
    await button('Expand map').tap()
    await expect(button('Maximize list')).toBeHidden()
    await button('Show results').tap()
    await expect(button('Maximize list')).toBeInViewport({ ratio: 1 })
  } finally {
    await site.stop()
  }
})

test('Tibetan Sound Bath shows weekdays in Playa Time and dates in Default Time outside Burn week', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026/AnqyBdmyVkeoJa42tQ3z')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const first = page.locator('.slot').first()
    await expect(first.locator('strong')).toHaveText('Monday, Aug 31')
    await button('Switch to Playa Time').tap()
    await expect(first.locator('strong')).toHaveText('Starts Monday at 1 PM')
    await expect(first).toContainText('Ends Monday at 3 PM')
    await expect(page.locator('.slot').nth(1).locator('strong')).toHaveText('Starts Tuesday at 1 PM')
    await expect(page.locator('.slot').filter({ hasText: /Aug|Sep/ })).toHaveCount(0)
    await page.emulateMedia({ colorScheme: 'dark' })
    await first.scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('playa-bath.png') })
    await button('Switch to Default Time').tap()
    await expect(first.locator('strong')).toHaveText('Monday, Aug 31')
    await expect(first).toContainText('1:00 PM – 3:00 PM')
    await button('Switch to Playa Time').tap()
    await button('Close details').tap()
    await expect(page.locator('.fixed-time')).not.toContainText('Aug')
    await expect(page.getByRole('slider', { name: 'Timeline' })).toHaveAttribute(
      'aria-valuetext',
      'Sunday at midnight',
    )
  } finally {
    await site.stop()
  }
})
