import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function choose(page: Page, kind: string) {
  await button(page, 'Filters').tap()
  await button(page, kind).tap()
  await button(page, 'Close filters').tap()
}

test('reopen offline at Now with active filters and independent sort choices', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T12:00:00-07:00'))
    await page.goto(site.origin)
    await page.locator('.status.ready').waitFor()
    const sort = page.getByLabel('Sort results')
    const options = sort.locator('option')
    await expect(options).toHaveText([
      'Discover',
      'Name',
      'Start time',
      'What’s next? · Walk',
      'What’s next? · Bike',
    ])
    await sort.selectOption('name')
    await choose(page, 'All')
    await expect(sort).toHaveValue('time')
    await sort.selectOption('discover')
    await choose(page, 'Camps')
    await expect(options).toHaveText(['Discover', 'Name', 'Distance'])
    await sort.selectOption('name')
    await button(page, 'Explore by time').tap()
    await page.getByRole('slider').fill('24')
    await button(page, 'Collapse time controls').tap()
    await expect(button(page, 'Remove Events')).toBeVisible()
    await expect(sort).toHaveValue('name')
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('espresso')
    await button(page, 'Filters').tap()
    await button(page, 'Art').tap()
    await button(page, 'Close filters').tap()
    await expect(options).toHaveText(['Relevance', 'Name', 'Distance'])
    await expect(sort).toHaveValue('discover')
    await button(page, 'Filters').tap()
    await button(page, 'Camps').tap()
    await page.getByLabel('Everything', { exact: true }).check()
    await page.getByLabel('Show past events').check()
    await page.getByLabel('Food', { exact: true }).check()
    // Close the app with Filters still open.
    await context.setOffline(true)
    await page.close()
    const next = await context.newPage()
    await next.clock.setFixedTime(new Date('2026-09-02T13:00:00-07:00'))
    await next.goto(site.origin)
    await expect(button(next, 'Remove Camps')).toBeVisible()
    await expect(button(next, 'Remove Food')).toBeVisible()
    await expect(button(next, 'Remove Show past events')).toBeVisible()
    await expect(next.getByRole('button', { name: /Remove search/ })).toHaveCount(0)
    await expect(next.getByRole('button', { name: /Remove time/ })).toBeVisible()
    const saved = next.getByLabel('Sort results')
    await expect(saved).toHaveValue('name')
    await button(next, 'Filters').tap()
    await expect(next.getByLabel('Everything', { exact: true })).toBeChecked()
    await button(next, 'Clear filters').tap()
    await button(next, 'Close filters').tap()
    await expect(saved).toHaveValue('discover')
    await choose(next, 'Events')
    await expect(saved).toHaveValue('name')
    await button(next, 'Explore by time').tap()
    await expect(next.getByRole('slider')).toHaveValue('20')
    await next.getByRole('slider').fill('0')
    await button(next, 'Collapse time controls').tap()
    await next.reload()
    await expect(button(next, 'Remove Events')).toBeVisible()
    await expect(button(next, 'Remove Food')).toHaveCount(0)
    await expect(button(next, 'Remove Show past events')).toHaveCount(0)
    await expect(saved).toHaveValue('name')
  } finally {
    await site.stop()
  }
})

test('Distance asks for a point, respects Cancel, and follows a moved or removed marker', async ({
  page,
  context,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    const sort = page.getByLabel('Sort results')
    const frame = page.getByRole('application')
    const first = page.locator('.result-info').first()
    await choose(page, 'Art')
    await sort.selectOption('name')
    await button(page, 'Expand list').tap()
    await sort.selectOption('distance')
    await expect(frame).toBeFocused()
    await button(page, 'Cancel').tap()
    await expect(sort).toHaveValue('name')
    await expect(frame).toBeHidden()
    await sort.selectOption('distance')
    await frame.press('Enter')
    await page.getByRole('dialog').getByText('Cancel').tap()
    await expect(sort).toHaveValue('name')
    await expect(frame).toBeHidden()
    await sort.selectOption('distance')
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 160, y: 350 }] })
    await expect(page.getByRole('dialog', { name: 'Set your location here?' })).toBeVisible()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
    await button(page, 'Yes').tap()
    await expect(sort).toHaveValue('distance')
    await expect(frame).toBeHidden()
    await button(page, 'Show map').tap()
    await expect(first.locator('.distance')).toBeVisible()
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    const original = await first.getAttribute('id')
    await page.reload()
    await expect(sort).toHaveValue('distance')
    await expect(first).toHaveAttribute('id', original!)
    await choose(page, 'Camps')
    await expect(sort).toHaveValue('discover')
    await sort.selectOption('distance')
    await expect(sort).toHaveValue('distance')
    await expect(page.locator('.distance-prompt')).toHaveCount(0)
    await choose(page, 'Art')
    await expect(sort).toHaveValue('distance')
    await frame.press('Enter')
    await button(page, 'Yes').tap()
    await expect(first).not.toHaveAttribute('id', original!)
    await button(page, 'Your location').tap()
    await button(page, 'Remove').tap()
    await expect(sort).toHaveValue('discover')
    await expect(page.locator('.distance')).toHaveCount(0)
    await page.setViewportSize({ width: 820, height: 390 })
    await sort.selectOption('distance')
    await expect(frame).toBeFocused()
    await frame.press('Escape')
    await expect(sort).toHaveValue('discover')
    await expect(sort).toBeFocused()
  } finally {
    await site.stop()
  }
})

test('desktop Distance follows the current guide’s marker without losing the saved sort', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(site.origin + '/#/explore/2017')
    const ready = page.locator('.status.ready')
    await ready.waitFor()
    const sort = page.getByLabel('Sort results')
    await button(page, 'Camps').click()
    await sort.selectOption('distance')
    const map = page.getByRole('application')
    await expect(map).toBeFocused()
    await map.press('Enter')
    await button(page, 'Yes').click()
    await expect(sort).toHaveValue('distance')
    await expect(page.locator('.result-info .distance').first()).toBeVisible()
    await ready.click()
    await button(page, 'Download 2026').click()
    await expect(button(page, 'Camps')).toHaveAttribute('aria-pressed', 'true')
    await expect(sort).toHaveValue('discover')
    await expect(page.locator('.distance-prompt')).toHaveCount(0)
    await expect(page.locator('.result-info .distance')).toHaveCount(0)
    await ready.click()
    await button(page, 'Open').click()
    await expect(sort).toHaveValue('distance')
    await expect(page.locator('.result-info .distance').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('only single-type place lists drop their category line', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    const rows = page.locator('.results .result')
    for (const [kind, label] of [
      ['art', 'Art'],
      ['camp', 'Camps'],
    ]) {
      await choose(page, label)
      await expect(rows.first()).toHaveClass(new RegExp(kind))
      await expect(rows.locator('.event-line')).toHaveCount(0)
      await expect(rows.first().locator('.badge')).toBeVisible()
    }
    await choose(page, 'Events')
    await expect(rows.first().locator('.eyebrow')).toHaveText(/\S/)
    await choose(page, 'All')
    await page.getByLabel('Sort results').selectOption('discover')
    for (const kind of ['art', 'camp'])
      await expect(page.locator('.result.' + kind + ' .eyebrow').first()).toHaveText(kind)
  } finally {
    await site.stop()
  }
})

test('artwork filters combine, persist, and switch to artwork venues on the timeline', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-08-01T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button(page, 'Filters').tap()
    await button(page, 'Art').tap()
    await page.getByLabel('With events', { exact: true }).check()
    await expect(button(page, 'Show 42 artworks')).toBeVisible()
    await page.getByLabel('With audio', { exact: true }).check()
    await button(page, 'Show 19 artworks').tap()
    await page.reload()
    await expect(page.getByText('19 results', { exact: true })).toBeVisible()
    await button(page, 'Remove With events').tap()
    await expect(page.getByText('85 results', { exact: true })).toBeVisible()
    await button(page, 'Filters').tap()
    await button(page, 'Events').tap()
    await expect(page.getByLabel('With audio', { exact: true })).toHaveCount(0)
    const types = page.getByRole('group', { name: 'Types of events' })
    const food = types.getByLabel('Food', { exact: true })
    await page.getByLabel('Only at artwork', { exact: true }).check()
    await food.check()
    await expect(button(page, 'Show 2 sessions')).toBeVisible()
    await food.uncheck()
    await button(page, 'Show 131 sessions').tap()
    await expect(button(page, 'Remove With audio')).toHaveCount(0)
    await button(page, 'Explore by time').tap()
    await page.getByRole('slider').fill('288')
    await expect(page.getByRole('slider')).toHaveAccessibleDescription('84 sessions')
    await button(page, 'Collapse time controls').tap()
    await expect(page.getByText('84 sessions', { exact: true }).first()).toBeVisible()
    await button(page, 'Remove At artwork').tap()
    await expect(page.getByText('84 sessions', { exact: true })).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('desktop art filters drop an unavailable audio choice in older guides', async ({ page }) => {
  const site = await serve()
  try {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto(site.origin + '/#/explore/2026')
    const ready = page.locator('.status.ready')
    await ready.waitFor()
    await button(page, 'Art').click()
    await button(page, 'Experience Filters').click()
    await page.getByLabel('With audio', { exact: true }).check()
    await button(page, 'Show 85 artworks').click()
    await ready.click()
    await button(page, 'Download 2017').click()
    await expect(page.getByText('306 results', { exact: true })).toBeVisible()
    await expect(button(page, 'Remove With audio')).toHaveCount(0)
    await button(page, 'Experience Filters').click()
    await expect(page.getByLabel('With audio', { exact: true })).toHaveCount(0)
    await page.getByLabel('With events', { exact: true }).check()
    await button(page, 'Close filters').click()
    await button(page, 'Remove With events').click()
    await expect(page.getByText('306 results', { exact: true })).toBeVisible()
  } finally {
    await site.stop()
  }
})
