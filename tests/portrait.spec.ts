import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'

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
    await context.setOffline(true)
    await drag(page, 0.75)
    await expect.poll(() => share(page)).toBeCloseTo(0.75, 2)
    await page.locator('.result-info').first().tap()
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
    const list = page.getByRole('list', { name: 'Results' })
    await list.evaluate((el) => (el.scrollTop = 13 * el.querySelector('.result')!.clientHeight))
    const scrollTop = await list.evaluate((el) => el.scrollTop)
    for (const pos of [14, 15]) {
      await list.locator('[aria-posinset="' + pos + '"] .result-info').tap()
      await expect(details).toBeVisible()
      await expect(page.getByRole('application')).toBeHidden()
      await expect.poll(() => share(page)).toBe(1)
      await button(pos === 14 ? 'Back' : 'Close details').tap()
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
    expect((await picker.boundingBox())!.height).toBeLessThan(100)
    await page.locator('.time-track').tap()
    await expect(page.getByRole('slider', { name: 'Playa time' })).not.toHaveValue('0')
    await page.getByRole('button', { name: 'Collapse time controls' }).tap()
    await expect.poll(() => share(page)).toBeCloseTo(0.79, 2)
  } finally {
    await site.stop()
  }
})
