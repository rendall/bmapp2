import { test, expect } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 807, height: 382 }, isMobile: true, hasTouch: true })

test('landscape phones keep both panes and the map controls usable', async ({ page }) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await expect(page.getByText('6,195 results')).toBeVisible()
    await expect(page.locator('.result').nth(3)).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.topbar')).toHaveCSS('height', '38px')
    const toggle = page.locator('.topbar .toggle-controls')
    for (const [width, height] of [
      [807, 382],
      [500, 312],
      [568, 320],
      [649, 380],
      [667, 375],
      [760, 400],
      [761, 400],
      [932, 430],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(button('Expand map')).toBeVisible()
      await expect(button('Map layers')).toBeVisible()
      // A second tap at the same coordinates should always restore the controls.
      await expect(toggle).toHaveAccessibleName('Hide controls')
      const before = (await toggle.boundingBox())!
      const status = (await page.locator('.topbar .status').boundingBox())!
      expect(status.x + status.width).toBeLessThan(before.x)
      expect(before.x + before.width).toBeGreaterThanOrEqual(width - 12)
      const tapCorner = () =>
        page.touchscreen.tap(before.x + before.width / 2, before.y + before.height / 2)
      await tapCorner()
      await expect(toggle).toHaveAccessibleName('Show controls')
      expect(await toggle.boundingBox()).toEqual(before)
      await tapCorner()
      await expect(toggle).toHaveAccessibleName('Hide controls')
      // Closed controls should never cover each other or the lower clock labels.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const elements = [
                ...document.querySelectorAll('.timebar,.compass,.maptools,.layout,.labels text'),
              ].filter((el) => el.tagName !== 'text' || /^[567]:00$/.test(el.textContent!.trim()))
              const bounds = elements.map((el) => el.getBoundingClientRect())
              const map = document.querySelector('.map')!.getBoundingClientRect()
              const left = document.querySelector('.sidebar')!.getBoundingClientRect().right
              return bounds.every(
                (a, i) =>
                  a.left >= left &&
                  a.right <= map.right &&
                  a.top >= map.top &&
                  a.bottom <= map.bottom &&
                  bounds
                    .slice(i + 1)
                    .every(
                      (b) =>
                        a.right <= b.left || a.left >= b.right || a.top >= b.bottom || a.bottom <= b.top,
                    ),
              )
            }),
          { message: 'Check controls at ' + width },
        )
        .toBe(true)
      await button('Map layers').tap()
      await expect(button('Result pins')).toBeInViewport({ ratio: 1 })
      await button('Map layers').tap()
    }
    await button('Expand list').tap()
    await expect(toggle).toBeHidden()
    await expect(page.getByRole('application')).toBeHidden()
    await button('Show map').tap()
    await button('Expand map').tap()
    await expect(toggle).toBeHidden()
    await expect(page.getByRole('searchbox')).toBeHidden()
    await button('Show results').tap()
    await button('Explore by time').tap()
    await button('Tuesday, Aug 26').tap()
    await button('Collapse time controls').tap()
    await page.getByLabel('Sort results').selectOption('name')
    await button('Hide controls').tap()
    await button('Show controls').tap()
    await expect(page.getByLabel('Sort results')).toHaveValue('name')
    await expect(button('Events')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.applied')).toContainText('Tue')
  } finally {
    await site.stop()
  }
})

test('Show controls leaves the offline recovery link accessible', async ({ page }) => {
  const site = await serve()
  try {
    site.state.failure = 'corrupt-icon'
    await page.setViewportSize({ width: 667, height: 375 })
    await page.goto(site.origin + '/#/explore/2025')
    const fix = page.getByText('How to fix', { exact: true })
    await expect(fix).toBeVisible()
    await page.getByRole('button', { name: 'Hide controls' }).tap()
    const toggle = page.getByRole('button', { name: 'Show controls' })
    await expect(toggle).toBeVisible()
    const link = (await fix.boundingBox())!
    expect(link.x + link.width).toBeLessThan((await toggle.boundingBox())!.x)
    await fix.tap()
    await expect(page.getByRole('button', { name: 'Retry offline setup' })).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('rotate, scroll and pan behind results offline without losing your place', async ({
  page,
  context,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const results = page.getByRole('list', { name: 'Results' })
  const first = () =>
    results.evaluate((el) =>
      [...el.querySelectorAll('.result')]
        .find((row) => row.getBoundingClientRect().bottom > el.getBoundingClientRect().top + 1)
        ?.getAttribute('aria-posinset'),
    )
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await expect(page.getByText('6,195 results')).toBeVisible()
    await context.setOffline(true)
    await results.evaluate((el) => {
      el.scrollTop = el.querySelector('.result')!.clientHeight * 18
    })
    await expect.poll(first).toBe('19')
    await button('Hide controls').tap()
    await expect(page.locator('.topbar > :not(.toggle-controls):visible')).toHaveCount(0)
    await expect(page.getByRole('searchbox')).toBeHidden()
    await expect(page.locator('.maptools')).toBeHidden()
    await expect(results).toHaveCSS('height', '382px')
    await expect.poll(first).toBe('19')
    await page.mouse.move(600, 82)
    await page.mouse.down()
    await page.mouse.move(380, 82, { steps: 8 })
    await page.mouse.up()
    // The street geometry runs underneath the results, which still receive input.
    await expect
      .poll(() =>
        page
          .locator('.blocks')
          .evaluate(
            (el) =>
              el.getBoundingClientRect().left <
              document.querySelector('.sidebar')!.getBoundingClientRect().right,
          ),
      )
      .toBe(true)
    await results.evaluate((el) => {
      el.scrollTop += el.querySelector('.result')!.clientHeight * 4
    })
    await expect.poll(first).toBe('23')
    await page.locator('[aria-posinset="23"] .result-info').tap()
    await expect(page.locator('.details')).toHaveCSS('height', '344px')
    await button('Back').tap()
    await expect(button('Show controls')).toBeVisible()
    await expect.poll(first).toBe('23')
    await button('Show controls').tap()
    await page.setViewportSize({ width: 382, height: 807 })
    await expect(page.locator('.toggle-controls')).toBeHidden()
    await expect(page.locator('.grip span')).toBeVisible()
    await expect.poll(first).toBe('23')
    await page.setViewportSize({ width: 807, height: 382 })
    await expect(button('Hide controls')).toBeVisible()
    await expect.poll(first).toBe('23')
  } finally {
    await site.stop()
  }
})
