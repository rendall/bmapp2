import { test, expect } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({ viewport: { width: 807, height: 382 }, isMobile: true, hasTouch: true })

test('landscape phones keep both panes and the map controls usable', async ({ page }) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^(Close Welcome Home|Explore the week)$/ }).click()
    await expect(page.getByText('9,705 results')).toBeVisible()
    await expect(page.locator('.result').nth(4)).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.topbar')).toHaveCSS('height', '38px')
    await button('Save Opening Night').tap()
    await expect(button('Saved 1')).toBeVisible()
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
      await expect(button('Map layers')).toHaveCount(0)
      await expect(button('Search')).toBeVisible()
      const tools = page.getByRole('group', { name: 'Explore tools' })
      await expect(tools.getByRole('button')).toHaveCount(3)
      for (const [i, name] of ['Search', 'Explore by time', 'Filters'].entries()) {
        await expect(tools.getByRole('button').nth(i)).toHaveAccessibleName(name)
      }
      await expect(button('Art')).toBeHidden()
      await expect(page.getByRole('region', { name: 'Results' })).toHaveCSS('height', height - 38 + 'px')
      const fits = await page.locator('.topbar').evaluate((header) => {
        const row = header.getBoundingClientRect()
        const buttons = [...header.querySelectorAll('button,select')]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width)
          .sort((a, b) => a.left - b.left)
        return buttons.every(
          (r, i) =>
            r.left >= (buttons[i - 1]?.right ?? row.left) &&
            r.right <= row.right &&
            r.top >= row.top &&
            r.bottom <= row.bottom,
        )
      })
      expect(fits, 'Single header at ' + width).toBe(true)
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
    }
    await button('Expand list').tap()
    await expect(toggle).toBeHidden()
    await expect(page.getByRole('application')).toBeHidden()
    await button('Explore by time').tap()
    await page.getByRole('slider').fill('12')
    await button('Collapse time controls').tap()
    await expect(button('Remove time Sun 3:00 AM')).toBeVisible()
    await button('Show map').tap()
    await button('Expand map').tap()
    await expect(toggle).toBeHidden()
    await expect(page.getByRole('searchbox')).toBeHidden()
    await button('Show results').tap()
    await button('Explore by time').tap()
    await page.getByRole('slider', { name: 'Timeline' }).fill(String(2 * 96 + 48))
    await button('Collapse time controls').tap()
    await page.getByLabel('Sort results').selectOption('name')
    await button('Hide controls').tap()
    await button('Show controls').tap()
    await expect(page.getByLabel('Sort results')).toHaveValue('name')
    await expect(button('Remove Events')).toBeVisible()
    await expect(button('Remove time Tue 12:00 PM')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('landscape search expands in place and retains the query across categories and rotation', async ({
  page,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const search = page.getByRole('searchbox')
  try {
    await page.setViewportSize({ width: 568, height: 320 })
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await expect(search).toBeHidden()
    await button('Search').tap()
    await expect(search).toBeFocused()
    await search.fill('yoga')
    await expect(page.getByText('357 results')).toBeVisible()
    await expect(page.locator('.results')).toHaveCSS('height', '282px')
    await button('Done searching').tap()
    await expect(search).toBeHidden()
    for (const kind of ['Camps', 'Art']) {
      await button('Filters').tap()
      await button(kind).tap()
      await expect(button(kind)).toHaveAttribute('aria-pressed', 'true')
      await button('Close filters').tap()
      await expect(button('Remove ' + kind)).toBeVisible()
      await expect(button('Remove search for yoga')).toBeVisible()
    }
    await button('Remove Art').tap()
    await button('Hide controls').tap()
    await page.keyboard.press('/')
    await expect(search).toBeFocused()
    await expect(search).toHaveValue('yoga')
    await search.press('Enter')
    await expect(button('Search')).toBeVisible()
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(button('Remove search for yoga')).toBeVisible()
    await button('Search').tap()
    await expect(search).toHaveValue('yoga')
    await button('Done searching').tap()
    await page.setViewportSize({ width: 807, height: 382 })
    await button('Search').tap()
    await button('Clear search').tap()
    await expect(search).toBeFocused()
    await search.press('Escape')
    await expect(search).toBeHidden()
    await expect(page.getByText('9,705 results')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('time remains adjustable offline with the header hidden', async ({ page, context }) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const slider = page.getByRole('slider', { name: 'Timeline' })
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    await button('Hide controls').tap()
    await button('Explore by time').tap()
    await slider.fill(String(2 * 96 + 48))
    await button('Collapse time controls').tap()
    await expect(slider).toBeInViewport({ ratio: 1 })
    await slider.press('ArrowRight')
    await expect(slider).toHaveAttribute('aria-valuetext', 'Tuesday, Aug 26, 12:15 PM')
    await page.setViewportSize({ width: 500, height: 312 })
    await expect(slider).toBeInViewport({ ratio: 1 })
    await slider.press('ArrowRight')
    await expect(slider).toHaveAttribute('aria-valuetext', 'Tuesday, Aug 26, 12:30 PM')
    await button('Show controls').tap()
    await expect(button('Remove Events')).toBeVisible()
    await button('Explore by time').tap()
    await expect(slider).toHaveAttribute('aria-valuetext', 'Tuesday, Aug 26, 12:30 PM')
    await button('Collapse time controls').tap()
    await button('Remove time Tue 12:30 PM').tap()
    await button('Remove Events').tap()
    await expect(page.getByRole('group', { name: 'Active filters' })).toBeHidden()
    await button('Filters').tap()
    await expect(button('All')).toHaveAttribute('aria-pressed', 'true')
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
  const results = page.getByRole('region', { name: 'Results' })
  const first = () =>
    results.evaluate((el) =>
      [...el.querySelectorAll('.result')]
        .find(
          (row) =>
            row.getBoundingClientRect().bottom >
            el.getBoundingClientRect().top + el.querySelector('.group-heading')!.clientHeight + 1,
        )
        ?.getAttribute('aria-posinset'),
    )
  try {
    await page.goto(site.origin + '/#/explore/2025')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^(Close Welcome Home|Explore the week)$/ }).click()
    await expect(page.getByText('9,705 results')).toBeVisible()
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
    await expect(page.locator('.details')).toHaveCSS('height', '295px')
    await button('Close details').tap()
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

test('expanded time picker leaves both ways back from the full map reachable', async ({ page }) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button('Explore by time').tap()
    await page.getByRole('slider').fill(String(4 * 96 + 47))
    for (const [width, height] of [
      [807, 382],
      [500, 312],
    ]) {
      await page.setViewportSize({ width, height })
      const bounds = (await button('Expand map').boundingBox())!
      const tapCorner = () =>
        page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
      await tapCorner()
      await expect(button('Minimize map')).toBeVisible()
      expect(await button('Minimize map').boundingBox()).toEqual(bounds)
      await expect(button('Show results')).toBeVisible()
      await tapCorner()
      await expect(button('Expand map')).toBeVisible()
      await tapCorner()
      await button('Show results').tap()
      await expect(button('Expand map')).toBeVisible()
      await expect(page.getByRole('slider')).toHaveValue(String(4 * 96 + 47))
    }
  } finally {
    await site.stop()
  }
})

test('rotating with a query keeps the same tools, paused time and independent pills', async ({
  page,
  context,
}) => {
  const site = await serve()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const pills = page.getByRole('group', { name: 'Active filters' }).locator('button')
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.setViewportSize({ width: 382, height: 807 })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Yoga')
    await page.setViewportSize({ width: 807, height: 382 })
    await expect(page.getByRole('searchbox')).toHaveValue('Yoga')
    await button('Explore by time').tap()
    await expect(page.getByRole('searchbox')).toBeHidden()
    const slider = page.getByRole('slider')
    await slider.fill('519')
    expect((await slider.boundingBox())!.y).toBeGreaterThan(300)
    await button('Filters').tap()
    await expect(slider).toBeHidden()
    await button('Camps').tap()
    await button('Close filters').tap()
    await expect(pills).toHaveText(['Yoga', 'Fri 9:45 AM · Paused', 'Camps'])
    await button('Remove Camps').tap()
    await button('Explore by time').tap()
    await expect(slider).toHaveValue('519')
    await button('Search').tap()
    await expect(slider).toBeHidden()
    await expect(page.getByRole('searchbox')).toHaveValue('Yoga')
    await button('Done searching').tap()
    await page.setViewportSize({ width: 382, height: 807 })
    await expect(pills).toHaveText(['Yoga', 'Fri 9:45 AM'])
  } finally {
    await site.stop()
  }
})
