import { test, expect, type Page, type Locator } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function center(el: Locator) {
  const box = (await el.boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2]
}
async function touches(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  return (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...points: number[][]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
}

test('mark, move and clear a point offline, keeping the same zoom when returning to it', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const tap = (name: string) => button(page, name).tap()
    const touch = await touches(page)
    const marker = page.locator('.my-location')
    const map = page.locator('.frame')
    const scale = async () =>
      (await page.locator('.streets>g').getAttribute('transform'))!.split('scale(')[1]
    async function hold(x: number, y: number, name: string) {
      await touch('touchStart', [x, y])
      await touch('touchMove', [x + 3, y - 1])
      await expect(page.getByRole('dialog', { name })).toBeVisible()
      await touch('touchEnd')
    }
    await tap('Set your location')
    await expect(page.getByText(/Press and hold anywhere/)).toBeVisible()
    await hold(107, 312, 'Set your location here?')
    await tap('Cancel')
    await expect(marker).toHaveCount(0)
    await hold(107, 312, 'Set your location here?')
    await tap('Yes')
    await expect.poll(() => center(marker)).toEqual([107, 312])
    await hold(224, 147, 'Move your location here?')
    await tap('Cancel')
    expect(await center(marker)).toEqual([107, 312])
    await hold(224, 147, 'Move your location here?')
    await tap('Yes')
    await expect.poll(() => center(marker)).toEqual([224, 147])
    await page.reload()
    await marker.waitFor()
    await expect.poll(() => center(marker)).toEqual([224, 147])
    await tap('Zoom in')
    await tap('Zoom in')
    await touch('touchStart', [162, 188])
    // Ease to a stop before lifting the finger. A single-frame swipe can
    // cause Chromium to consume the next tap to cancel a fling.
    for (const x of [198, 246, 288, 318, 328, 330]) {
      await touch('touchMove', [x, 188])
      await page.waitForTimeout(35)
    }
    await touch('touchEnd')
    const zoom = await scale()
    const distance = async () => {
      const [x, y] = await center(map)
      const [a, b] = await center(marker)
      return Math.hypot(x - a, y - b)
    }
    expect(await distance()).toBeGreaterThan(100)
    await tap('Return to your location')
    await expect.poll(distance).toBeLessThan(1)
    expect(await scale()).toBe(zoom)
    await page.setViewportSize({ width: 820, height: 390 })
    await tap('Return to your location')
    await expect.poll(distance).toBeLessThan(1)
    await marker.tap()
    await expect(page.getByRole('dialog', { name: 'Remove your location?' })).toBeVisible()
    await tap('Cancel')
    await marker.tap()
    await tap('Remove')
    await expect(marker).toHaveCount(0)
    await page.reload()
    await expect(button(page, 'Set your location')).toBeVisible()
    await expect(marker).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('drag, pinch and touch cancellation interrupt a hold and holding a result does not open it', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    const touch = await touches(page)
    const dialog = page.getByRole('dialog')
    const ring = page.locator('.hold-ring')
    await touch('touchStart', [161, 194])
    await expect(ring).toHaveCount(1)
    await touch('touchMove', [192, 190])
    await expect(ring).toHaveCount(0)
    await touch('touchEnd')
    await touch('touchStart', [125, 233])
    await touch('touchStart', [125, 233], [232, 256])
    await touch('touchMove', [112, 230], [248, 260])
    await expect(ring).toHaveCount(0)
    await touch('touchEnd')
    await touch('touchStart', [105, 194])
    await touch('touchCancel')
    await expect(ring).toHaveCount(0)
    await page.waitForTimeout(1100)
    await expect(dialog).toHaveCount(0)
    const pin = page.locator('.pin[aria-label^="Map:"]').first()
    await touch('touchStart', await center(pin))
    await expect(dialog).toHaveAccessibleName('Set your location here?')
    await touch('touchEnd')
    await button(page, 'Cancel').tap()
    await expect(page).toHaveURL(/#\/explore\/2026$/)
    await pin.tap()
    await expect(button(page, 'Close details')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('keyboard marking stays specific to a guide and removing that guide clears its location', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2017')
    const guides = page.locator('.status.ready')
    await guides.waitFor()
    const map = page.getByRole('application', { name: /City map/ })
    await map.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    // Escape hides the native dialog before its close handler clears the pending point.
    await expect(page.locator('#marker-question')).toHaveCount(0)
    await map.press('Enter')
    await button(page, 'Yes').click()
    await expect(button(page, 'Your location')).toBeVisible()
    await guides.click()
    await page.getByRole('button', { name: 'Download 2026' }).click()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,830 results')).toBeVisible()
    await expect(button(page, 'Set your location')).toBeVisible()
    await guides.click()
    await page.getByRole('button', { name: 'Remove 2017' }).click()
    await button(page, 'Remove guide').click()
    await page.getByRole('button', { name: 'Download 2017' }).click()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    await expect(page.getByText('7,546 results')).toBeVisible()
    await expect(button(page, 'Set your location')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('blocked storage still allows a temporary point and explains why it cannot be saved', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage blocked', 'SecurityError')
        },
      })
    })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await page.locator('.frame').press('Enter')
    await button(page, 'Yes').click()
    await expect(button(page, 'Your location')).toBeVisible()
    await expect(page.getByText('Couldn’t save this change on your device.')).toBeVisible()
    await page.reload()
    await expect(button(page, 'Set your location')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('zooming out progressively returns a displaced city to its original center', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const map = page.locator('.frame')
    const offset = () =>
      page
        .locator('.streets>g')
        .evaluate((g) => (g as SVGGElement).transform.baseVal.getItem(0).matrix.e)
    const home = await offset()
    await map.press('ArrowLeft')
    await map.press('ArrowLeft')
    const displaced = await offset()
    expect(displaced).toBeGreaterThan(home)
    await button(page, 'Zoom out').tap()
    expect(await offset()).toBeGreaterThan(home)
    expect(await offset()).toBeLessThan(displaced)
    await button(page, 'Zoom out').tap()
    expect(await offset()).toBeCloseTo(home)
    await map.press('Home')
    await map.press('ArrowLeft')
    const touch = await touches(page)
    await touch('touchStart', [80, 190], [300, 190])
    await touch('touchMove', [120, 190], [260, 190])
    await touch('touchMove', [160, 190], [220, 190])
    await touch('touchEnd')
    await expect(button(page, 'Zoom out')).toBeDisabled()
    expect(await offset()).toBeCloseTo(home)
    await touch('touchStart', [150, 190])
    await touch('touchMove', [190, 190])
    await touch('touchEnd')
    await expect.poll(offset).toBeGreaterThan(home)
  } finally {
    await site.stop()
  }
})

test('coffee stacks retrace a pinch and respect reduced motion offline', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('coffee')
    await button(page, 'Done searching').tap()
    await page.getByLabel('Sort results').selectOption('discover')
    await expect(page.getByText('77 results', { exact: true })).toBeVisible()
    await button(page, 'Filters').tap()
    await page.getByLabel('Show past events').check()
    await button(page, 'Close filters').tap()
    await expect(page.getByText('92 results', { exact: true })).toBeVisible()
    const touch = await touches(page)
    const snapshot = () =>
      page.locator('button.pin').evaluateAll((nodes) =>
        nodes.map((node) => {
          const { style, title } = node as HTMLElement
          return [
            title,
            Math.round(parseFloat(style.left)),
            Math.round(parseFloat(style.top)),
            Math.round(100 * Number(style.opacity || 1)),
          ]
        }),
      )
    const spacing = () =>
      page
        .locator('.frame')
        .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--offset')))
    const home = await snapshot()
    const start = () => touch('touchStart', [140, 240], [250, 240])
    const spread = () => touch('touchMove', [110, 240], [280, 240])
    await start()
    await spread()
    await expect.poll(spacing).toBeGreaterThan(2)
    const midway = await snapshot()
    expect(midway.some((pin) => Number(pin[3]) < 100)).toBe(true)
    await touch('touchMove', [70, 240], [320, 240])
    await expect.poll(spacing).toBeGreaterThan(2.5)
    await spread()
    await expect.poll(snapshot).toEqual(midway)
    await touch('touchMove', [140, 240], [250, 240])
    await touch('touchEnd')
    await expect.poll(snapshot).toEqual(home)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await start()
    await spread()
    await expect.poll(spacing).toBeGreaterThan(2)
    expect((await snapshot()).every((pin) => pin[3] === 100)).toBe(true)
    await touch('touchEnd')
  } finally {
    await site.stop()
  }
})
