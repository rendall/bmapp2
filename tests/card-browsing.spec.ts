import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function start(page: Page, origin: string) {
  await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
  await page.goto(origin + '/#/explore/2026')
  await page.locator('.status.ready').waitFor()
  await page.context().setOffline(true)
  await button(page, 'Search').tap()
  await page.getByRole('searchbox').fill('coffee')
  await button(page, 'Done searching').tap()
  await page.getByLabel('Sort results').selectOption('discover')
  await expect(page.getByText('77 results', { exact: true })).toBeVisible()
}

test('ongoing filters, timeline and visible map pins stay in sync offline', async ({ page }, info) => {
  const site = await serve()
  try {
    await start(page, site.origin)
    const tap = (name: string) => button(page, name).tap()
    await expect(button(page, 'Map layers')).toHaveCount(0)
    await tap('Filters')
    await page.getByLabel('Only show pins for results visible in the list').check()
    await tap('Close filters')
    const pins = page.locator('.pin')
    await expect(pins.first()).toBeVisible()
    await expect(page.locator('.pin:not(.inView)')).toHaveCount(0)
    const titles = () => pins.evaluateAll((nodes) => nodes.map((el) => el.getAttribute('title')))
    const old = await titles()
    await page.locator('.results').evaluate((el) => (el.scrollTop = 950))
    await expect.poll(titles).not.toEqual(old)
    await expect(page.getByText('77 results', { exact: true })).toBeVisible()
    await tap('Expand map')
    await tap('Minimize map')
    await tap('Filters')
    await page.getByLabel('Only show pins for results visible in the list').uncheck()
    await tap('Close filters')
    await expect(page.locator('.pin:not(.inView)').first()).toBeVisible()
    await tap('Filters')
    await page.getByLabel('Show past events', { exact: true }).check()
    const active = page.getByRole('checkbox', { name: 'Only show events underway now', exact: true })
    await active.check()
    await expect(page.getByLabel('Show past events', { exact: true })).toBeDisabled()
    await page.screenshot({ path: info.outputPath('filters.png') })
    await tap('Close filters')
    await expect(button(page, 'Remove Underway now')).toBeVisible()
    await expect(page.locator('.pin.underway').first()).toBeVisible()
    await expect(page.locator('.pin:not(.underway)')).toHaveCount(0)
    await tap('Explore by time')
    await expect(active).toBeChecked()
    const slider = page.getByRole('slider', { name: 'Timeline' })
    await slider.fill('4')
    await expect(
      page.getByRole('checkbox', { name: 'Only show events underway in an hour', exact: true }),
    ).toBeChecked()
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await expect(page.locator('#timeline-count')).toHaveText(/\d+ results?/)
    const count = await page.locator('#timeline-count').textContent()
    await page.screenshot({ path: info.outputPath('time.png') })
    await tap('Collapse time controls')
    await expect(page.locator('.portrait-main h2')).toHaveText(count!)
    await tap('Remove Underway in an hour')
    await expect(button(page, 'Remove Show past events')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('swiping through search results replaces the card and tracks the selected row', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await start(page, site.origin)
    const names = await page.locator('.result-info strong').allTextContents()
    await page.locator('.result-info').first().tap()
    const title = page.locator('.details h1')
    await expect(title).toHaveText(names[0])
    await expect(button(page, 'Previous')).toBeDisabled()
    await expect(button(page, 'Back')).toHaveCount(0)
    const length = () => page.evaluate(() => history.length)
    const before = await length()
    const map = () => page.locator('.streets>g').getAttribute('transform')
    const view = await map()
    const touch = await page.context().newCDPSession(page)
    async function swipe(from: number, to: number) {
      const y = (await title.boundingBox())!.y + 10
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] })
      for (let i = 1; i <= 8; i++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: from + ((to - from) * i) / 8, y: y + 4 }],
        })
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    // A vertical movement with small horizontal drift is a scroll.
    const y = (await title.boundingBox())!.y + 65
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 170, y }] })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 155, y: y - 100 }],
    })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => page.locator('.details').evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    await expect(title).toHaveText(names[0])
    // A native vertical fling can still be coasting after touchend.
    await expect(async () => {
      await page.locator('.details').evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }))
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      )
      expect(await page.locator('.details').evaluate((el) => el.scrollTop)).toBe(0)
    }).toPass({ timeout: 6000 })
    await swipe(300, 90)
    await expect(title).toHaveText(names[1])
    await swipe(90, 300)
    await expect(title).toHaveText(names[0])
    for (let i = 1; i <= 5; i++) {
      await button(page, 'Next').tap()
      await expect(title).toHaveText(names[i])
    }

    await expect(page.locator('.card-navigation')).toContainText('6 of 77')
    await page.screenshot({ path: info.outputPath('card.png') })
    expect(await length()).toBe(before)
    const scale = (value: string | null) => value?.match(/scale\([^)]+\)/)?.[0]
    await expect
      .poll(() =>
        page
          .locator('.pin')
          .first()
          .evaluate((e) => {
            const a = e.getBoundingClientRect(),
              b = e.closest('.frame')!.getBoundingClientRect()
            return a.right >= b.left && a.left <= b.right && a.bottom >= b.top && a.top <= b.bottom
          }),
      )
      .toBe(true)
    expect(scale(await map())).toBe(scale(view))
    await page.keyboard.press('ArrowLeft')
    await expect(title).toHaveText(names[4])
    await page.goBack()
    await expect(title).toHaveCount(0)
    await expect(page.locator('.result.current strong')).toHaveText(names[4])
    await expect(page.locator('.result.current')).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: info.outputPath('return.png') })
  } finally {
    await site.stop()
  }
})

test('Back returns to the new event in the parent camp and Close returns to its list', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button(page, 'Filters').tap()
    await button(page, 'Camps').tap()
    await button(page, 'Close filters').tap()
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('Disorient')
    await button(page, 'Done searching').tap()
    await page.locator('.result-info').getByText('Disorient', { exact: true }).tap()
    const events = page.locator('.venue-event .link-row')
    await events.first().waitFor()
    const names = await events.allTextContents()
    await events.first().tap()
    for (let i = 1; i <= 4; i++) await button(page, 'Next').tap()
    await expect(page.locator('.details h1')).toHaveText(names[4])
    await button(page, 'Back').tap()
    await expect(page.locator('.details h1')).toHaveText('Disorient')
    await expect(page.locator('.current-child')).toHaveText(names[4])
    await expect(page.locator('.current-child')).toBeInViewport({ ratio: 1 })
    await page.locator('.current-child').tap()
    await button(page, 'Close details').tap()
    await expect(page.locator('.details')).toHaveCount(0)
    await expect(page.getByText('Disorient', { exact: true }).first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('Next follows separate dates of the same event in the timeline and Saved', async ({ page }) => {
  const site = await serve()
  try {
    await start(page, site.origin)
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('Wake up with Cold Brew Coffee')
    await button(page, 'Done searching').tap()
    await page.getByLabel('Sort results').selectOption('time')
    await expect(page.getByText('5 sessions', { exact: true })).toBeVisible()
    await page.locator('.result-info').first().tap()
    const slot = page.locator('.slot.matched')
    const first = await slot.locator('strong').innerText()
    await slot.getByRole('button').tap()
    await button(page, 'Next').tap()
    await expect(slot.locator('strong')).not.toHaveText(first)
    const second = await slot.locator('strong').innerText()
    await slot.getByRole('button').tap()
    await button(page, 'Close details').tap()
    await button(page, 'Saved 2').tap()
    await page.locator('.plan-row .link-row').first().tap()
    await expect(slot.locator('strong')).toHaveText(first)
    await button(page, 'Next').tap()
    await expect(slot.locator('strong')).toHaveText(second)
    await expect(button(page, 'Next')).toBeDisabled()
    await button(page, 'Close details').tap()
    await expect(page.locator('.plan-row').nth(1)).toHaveClass(/current/)
  } finally {
    await site.stop()
  }
})
