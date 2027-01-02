import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

// Measure the panel relative to the space beneath the header and any notices.
const share = (page: Page) =>
  page
    .locator('.sidebar')
    .evaluate(
      (panel) =>
        panel.getBoundingClientRect().height / panel.parentElement!.getBoundingClientRect().height,
    )

async function drag(page: Page, fraction: number, cancel = false) {
  const grip = (await page.locator('.grip button').boundingBox())!
  const guide = (await page.locator('.guide').boundingBox())!
  const cdp = await page.context().newCDPSession(page)
  const x = grip.x + grip.width / 2
  const y = grip.y + grip.height / 2
  const target = guide.y + guide.height * (1 - fraction) + grip.height / 2
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let step = 1; step <= 5; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + ((target - y) * step) / 5 }],
      })
    }
    // Before release, the handle should have followed the finger.
    await expect.poll(() => share(page)).toBeCloseTo(fraction, 2)
    // Let the finger settle so Chromium won't treat the next tap as stopping a fling.
    await page.waitForTimeout(200)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 1, y: target }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: cancel ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    })
  } finally {
    await cdp.detach()
  }
}

test('the portrait split follows the finger and survives reading several items offline', async ({
  page,
  context,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const details = page.getByRole('region', { name: 'Details' })
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^(Close Welcome Home|Explore the week)$/ }).click()
    await context.setOffline(true)
    await drag(page, 0.75)
    await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
    await button('Maximize list').tap()
    await expect.poll(() => share(page)).toBe(1)
    await button('Restore split view').tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
    await page.locator('.result-info').filter({ hasText: 'Opening Night' }).tap()
    await expect(details.getByRole('heading', { name: 'Opening Night' })).toBeVisible()
    await expect(details.locator('h1 + .description')).toContainText('A welcome home human glowstick')
    await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
    await details.getByRole('button', { name: /Future Turtles/ }).tap()
    await expect(details.getByRole('heading', { name: 'Future Turtles' })).toBeVisible()
    await expect(details.locator('h1 + .description')).toContainText('The Future Turtles offer')
    await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
    await button('Back').tap()
    await expect(details.getByRole('heading', { name: 'Opening Night' })).toBeVisible()
    await drag(page, 0.64)
    await page.goBack()
    await expect(details).toBeHidden()
    await expect.poll(() => share(page)).toBeCloseTo(0.64, 2)

    await drag(page, 1)
    await expect(button('Show map')).toBeVisible()
    const list = page.getByRole('region', { name: 'Results' })
    await list.evaluate((el) => (el.scrollTop = 13 * el.querySelector('.result')!.clientHeight))
    const scrollTop = await list.evaluate((el) => el.scrollTop)
    for (const pos of [14, 15]) {
      await list.locator('[aria-posinset="' + pos + '"] .result-info').tap()
      await expect(details).toBeVisible()
      await expect(page.getByRole('application')).toBeHidden()
      await expect.poll(() => share(page)).toBe(1)
      if (pos === 14) await page.goBack()
      else await button('Close details').tap()
      await expect(details).toBeHidden()
      await expect.poll(() => share(page)).toBe(1)
      await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(scrollTop)
    }
    await button('Show map').tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.64, 2)
  } finally {
    await site.stop()
  }
})

test('drag cancellation, mouse, keys, rotation and the map shortcut respect the chosen split', async ({
  page,
}) => {
  const site = await serve()
  const grip = page.locator('.grip button')
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    const before = await share(page)
    await drag(page, 0.7, true)
    await expect.poll(() => share(page)).toBeCloseTo(before, 2)
    const bounds = (await grip.boundingBox())!
    const area = (await page.locator('.guide').boundingBox())!
    const x = bounds.x + bounds.width / 2
    await page.mouse.move(x, bounds.y + bounds.height / 2)
    await page.mouse.down()
    await page.mouse.move(x, area.y + area.height * 0.5 + bounds.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect.poll(() => share(page)).toBeCloseTo(0.5, 2)
    await grip.press('ArrowUp')
    await expect.poll(() => share(page)).toBeCloseTo(0.6, 2)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('.browse')).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => share(page)).toBeCloseTo(0.6, 2)
    await grip.tap()
    await expect.poll(() => share(page)).toBe(1)
    await grip.tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.6, 2)
    await drag(page, 0.04)
    await page.getByRole('button', { name: 'Show results' }).tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.6, 2)
    await page.setViewportSize({ width: 320, height: 568 })
    await drag(page, 0.79)
    await page.getByRole('button', { name: 'Explore by time' }).tap()
    const picker = page.locator('.timebar.expanded')
    await expect(picker).toBeInViewport({ ratio: 1 })
    const underway = picker.locator('.ongoing')
    await expect(underway).toBeInViewport({ ratio: 1 })
    expect((await picker.boundingBox())!.height - (await underway.boundingBox())!.height).toBeLessThan(
      100,
    )
    await page.locator('.time-track').tap()
    await expect(page.getByRole('slider', { name: 'Timeline' })).not.toHaveValue('0')
    await page.getByRole('button', { name: 'Collapse time controls' }).tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.79, 2)
  } finally {
    await site.stop()
  }
})

test('Expanded folds controls as the sheet shrinks and restores them at the chosen time', async ({
  page,
}, info) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const slider = page.getByRole('slider', { name: 'Timeline' })
  const search = page.getByRole('searchbox')
  const grip = button('Expand list')
  async function resize(fraction: number) {
    await drag(page, fraction)
    await expect.poll(() => share(page)).toBeCloseTo(fraction, 2)
    await expect(grip).toBeInViewport({ ratio: 1 })
  }
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.setViewportSize({ width: 393, height: 772 })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await button('BMApp settings').tap()
    await page.getByRole('radio', { name: /Expanded/ }).check()
    await button('Close settings').tap()
    await search.fill('coffee')
    await search.press('Enter')
    await slider.fill('104')
    await expect(button('Remove Events')).toBeVisible()

    await resize(0.4)
    await expect(slider).toBeHidden()
    await expect(page.getByLabel('Sort results')).toBeVisible()
    await resize(0.32)
    await expect(page.getByLabel('Sort results')).toBeHidden()
    await button('Remove Events').focus()
    await expect(grip).toBeInViewport({ ratio: 1 })
    await resize(0.27)
    await expect(button('Remove Events')).toBeHidden()
    await expect(search).toBeVisible()
    await resize(0.2)
    await expect(search).toBeHidden()
    await expect(page.locator('.results')).toBeVisible()
    await resize(0.11)
    await expect(page.locator('.results')).toBeHidden()
    await page.screenshot({ path: info.outputPath('handle.png') })
    await drag(page, 0.04)
    await button('Show results').tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.11, 2)
    await resize(0.65)
    await expect(slider).toHaveValue('104')
    await expect(search).toHaveValue('coffee')
    await expect(button('Remove Events')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('a short split keeps the grip and a scrollable result after focusing the filter pills', async ({
  page,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const grip = button('Expand list')
  const results = page.locator('.results[aria-busy=false]')
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.setViewportSize({ width: 393, height: 772 })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Ice')
    await button('Explore by time').tap()
    await page.getByRole('slider').fill(String(3 * 96 + 57))
    await button('Collapse time controls').tap()
    await expect(page.getByRole('heading', { name: '344 sessions' })).toBeVisible()

    await drag(page, 0.37)
    await button('Remove Events').focus()
    await expect(button('Remove Events')).toBeFocused()
    await expect(grip).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.grip span')).toBeInViewport({ ratio: 1 })
    await expect.poll(() => results.evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(36 + 88)
    const before = await results.evaluate((el) => el.scrollTop)
    await results.evaluate((el) => el.scrollBy(0, 160))
    await expect.poll(() => results.evaluate((el) => el.scrollTop)).toBeGreaterThan(before)

    // At 11% the old 79px sheet scrolled the handle out of reach when
    // a pill received focus. Try focusing that same DOM node after folding.
    await drag(page, 0.11)
    await page.locator('.active-tag[aria-label="Remove Events"]').evaluate((el) => el.focus())
    await expect.poll(() => share(page)).toBeCloseTo(0.11, 2)
    await expect(page.locator('.sidebar')).toHaveJSProperty('scrollTop', 0)
    await expect(grip).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.grip span')).toBeInViewport({ ratio: 1 })
    await grip.press('ArrowDown')
    await button('Show results').tap()
    await expect(grip).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(grip).toBeInViewport({ ratio: 1 })
    await drag(page, 0.7)
    await expect.poll(() => share(page)).toBeCloseTo(0.7, 2)
    await expect(results).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('the same tap or Results restores the split and reading position offline', async ({
  page,
  context,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const list = page.locator('.results[aria-busy=false]')
  const position = () => list.evaluate((el) => el.scrollTop)
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^(Close Welcome Home|Explore the week)$/ }).click()
    await context.setOffline(true)
    const phone = await context.newCDPSession(page)
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } })
    await drag(page, 0.75)
    for (const pickerOpen of [false, true]) {
      if (pickerOpen) {
        await button('Explore by time').tap()
        await page.getByRole('slider').fill(String(4 * 96 + 47))
        await expect(page.locator('.time-label')).toContainText('Thu, Sep 3 · 11:45 AM')
      }
      await list.evaluate((el) => {
        el.scrollTop += el.querySelector('.result')!.clientHeight * 9
      })
      const before = await position()
      expect(before).toBeGreaterThan(0)
      const bounds = (await button('Expand map').boundingBox())!
      const tapCorner = () =>
        page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
      for (const shortcut of [false, true]) {
        await tapCorner()
        await expect(button('Minimize map')).toBeVisible()
        expect(await button('Minimize map').boundingBox()).toEqual(bounds)
        await expect(button('Show results')).toBeInViewport({ ratio: 1 })
        if (pickerOpen) {
          const picker = (await page.locator('.timebar').boundingBox())!
          const results = (await button('Show results').boundingBox())!
          expect(picker.y + picker.height).toBeLessThan(results.y)
        }
        await expect(list).toBeHidden()
        if (shortcut) await button('Show results').tap()
        else await tapCorner()
        await expect(button('Expand map')).toBeVisible()
        await expect(button('Show results')).toHaveCount(0)
        await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
        await expect.poll(position).toBe(before)
        if (pickerOpen) await expect(page.getByRole('slider')).toHaveValue(String(4 * 96 + 47))
      }
    }
  } finally {
    await site.stop()
  }
})

test('portrait tools keep the query, time and filter pills independent offline', async ({
  page,
  context,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const pills = page.getByRole('group', { name: 'Active filters' }).locator('button')
  const top = () => page.locator('.results').evaluate((el) => el.getBoundingClientRect().top)
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    const empty = await top()
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Yoga')
    const editing = await top()
    await button('Explore by time').tap()
    await page.getByRole('slider').fill('519')
    const extraRow = await page.locator('.timebar .ongoing').boundingBox()
    expect(await top()).toBe(editing + extraRow!.height)
    await button('Search').tap()
    await expect(page.getByRole('searchbox')).toHaveValue('Yoga')
    await button('Done searching').tap()
    await expect(pills).toHaveText(['Yoga', 'Fri 9:45 AM', 'Events'])
    await expect(page.getByRole('heading', { name: '40 sessions', exact: true })).toBeVisible()
    expect(await top()).toBe(editing)
    await button('Filters').tap()
    await button('Camps').tap()
    await expect(page.locator('.portrait-main h2')).toHaveText('45 results')
    await button('Show 45 camps').tap()
    await expect(pills).toHaveText(['Yoga', 'Fri 9:45 AM · Paused', 'Camps'])
    await expect(page.getByText('45 results')).toBeVisible()
    await button('Filters').tap()
    await button('Events').tap()
    await button('Close filters').tap()
    await expect(page.getByRole('heading', { name: '40 sessions', exact: true })).toBeVisible()
    await button('Remove search for Yoga').tap()
    await expect(page.getByText('1,471 sessions')).toBeVisible()
    await button('Remove Events').tap()
    await expect(pills).toHaveText(['Fri 9:45 AM'])
    await button('Remove time Fri 9:45 AM').tap()
    await expect(pills).toHaveCount(0)
    await expect(page.getByText('7,830 results')).toBeVisible()
    expect(await top()).toBe(empty)
    expect(empty).toBeLessThan(editing)
  } finally {
    await site.stop()
  }
})

test('the last Helsinki result clears the system bar even when only the maximum inset is reported', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    const height = 889
    const navigation = 48
    const usable = height - navigation
    await page.setViewportSize({ width: 411, height })
    const phone = await context.newCDPSession(page)
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    await page.getByRole('button', { name: 'Search', exact: true }).tap()
    await page.getByRole('searchbox').fill('Helsinki')
    await expect(
      page.getByText('Authentic Finnish sauna & "loyly"', { exact: true }).first(),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Filters', exact: true }).tap()
    await page.getByRole('button', { name: 'Camps', exact: true }).tap()
    await page.getByRole('button', { name: 'Close filters', exact: true }).tap()
    await expect(page.getByText('2 results')).toBeVisible()
    const camp = page.locator('.result.camp').last()
    await expect(camp).toContainText('Arctic Court')
    for (const bottom of [navigation, 0]) {
      await phone.send('Emulation.setSafeAreaInsetsOverride', {
        insets: { top: 36, bottom, bottomMax: navigation },
      })
      await expect
        .poll(() => page.locator('.results').evaluate((el) => el.getBoundingClientRect().bottom))
        .toBeCloseTo(usable, 0)
      await expect(camp).toBeInViewport({ ratio: 1 })
      expect(await camp.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(usable)
    }
    const five = page.locator('.labels text').filter({ hasText: /^5:00$/ })
    await expect
      .poll(async () => {
        const label = (await five.boundingBox())!
        const zoom = (await page.locator('.zooms').boundingBox())!
        return zoom.y - label.y - label.height
      })
      .toBeGreaterThan(0)
    await camp.locator('.save').tap()
    await camp.locator('.result-info').tap()
    await expect(page.locator('.details')).toBeVisible()
    expect(
      await page.locator('.details').evaluate((el) => el.getBoundingClientRect().bottom),
    ).toBeLessThanOrEqual(usable)
  } finally {
    await site.stop()
  }
})

test('filters apply while open and every dismissal keeps the selection', async ({ page }) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await button('Filters').tap()
    const dialog = page.getByRole('dialog', { name: 'Filters' })
    const summary = page.locator('.portrait-main h2')
    const food = dialog.getByRole('checkbox', { name: 'Food', exact: true })
    await button('Events').tap()
    await expect(dialog.getByRole('button', { name: /^Show [\d,]+ sessions$/ })).toBeInViewport()
    await dialog.getByRole('radio', { name: 'Kid-friendly' }).check()
    await expect(button('Show 105 sessions')).toBeInViewport({ ratio: 1 })
    await expect(summary).toHaveText('105 sessions')
    await food.check()
    await expect(button('Show 0 sessions')).toBeVisible()
    await expect(summary).toHaveText('0 sessions')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByText('No matches')).toBeVisible()
    await button('Filters').tap()
    await expect(food).toBeChecked()
    await button('Clear filters').tap()
    await expect(dialog).toBeVisible()
    await expect(food).not.toBeChecked()
    await expect(dialog.getByRole('radio', { name: 'Kid-friendly' })).toBeChecked()
    await expect(button('All')).toHaveAttribute('aria-pressed', 'true')
    await button('Events').tap()
    await page.touchscreen.tap(5, 5)
    await expect(dialog).toBeHidden()
    await expect(summary).toHaveText('105 sessions')
  } finally {
    await site.stop()
  }
})

test('the filter panel stays put and all six activities keep both audiences offline', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await page.reload()
    await page.getByRole('button', { name: 'Filters', exact: true }).tap()
    const dialog = page.getByRole('dialog', { name: 'Filters' })
    const events = dialog.getByRole('button', { name: 'Events', exact: true })
    await events.tap()
    await page.evaluate(() => document.fonts.ready)
    const panel = await dialog.boundingBox()
    const show = await events.boundingBox()
    const kids = dialog.getByLabel('Kid-friendly', { exact: true })
    expect((await kids.boundingBox())!.y).toBeLessThan(show!.y)
    await kids.check()
    for (const name of ['Camps', 'Art', 'All', 'Events']) {
      await dialog.getByRole('button', { name, exact: true }).tap()
      expect(await dialog.boundingBox()).toEqual(panel)
      expect(await events.boundingBox()).toEqual(show)
      await expect(kids).toBeChecked()
      expect(await kids.isDisabled()).toBe(name === 'Art')
    }
    const count = dialog.locator('.primary')
    await expect(count).toHaveText('Show 105 sessions')
    await dialog.getByLabel('Arts & Crafts').check()
    await expect(count).toHaveText('Show 28 sessions')
    const options = dialog.getByRole('group', { name: 'Types of events' }).getByRole('checkbox')
    await expect(options).toHaveCount(6)
    for (const box of await options.all()) await box.check()
    await expect(count).toHaveText('Show 105 sessions')
    await dialog.getByLabel('Mature', { exact: true }).check()
    await expect(count).toHaveText('Show 242 sessions')
    for (const box of await options.all()) await box.uncheck()
    await expect(count).toHaveText('Show 242 sessions')
    await dialog.getByLabel('Beverages').check()
    await expect(count).toHaveText('Show 13 sessions')
  } finally {
    await site.stop()
  }
})
