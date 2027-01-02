import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('an unmapped coffee result explains the missing pin and keeps the map view offline', async ({
  page,
}, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-08-30T18:59:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const search = page.getByRole('searchbox')
    await search.fill('coffee')
    await search.press('Enter')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const hint = page.locator('.map').getByRole('status').filter({ hasText: 'Location unknown' })
    const result = page.locator('.result-info').filter({ hasText: "Pretty Cool Tarot & Paco's Coffee" })
    await expect(result).toBeVisible()
    await button('Zoom in').tap()
    await page.locator('.frame').press('ArrowRight')
    const streets = page.locator('.streets > g')
    const view = await streets.getAttribute('transform')
    await result.tap()
    await expect(hint).toBeInViewport()
    await expect(page.locator('.pin')).toHaveCount(0)
    await expect(streets).toHaveAttribute('transform', view!)
    await expect(page.locator('.details')).toContainText('Center Camp Canopy')
    await page.screenshot({ path: info.outputPath('location-unknown.png') })

    await button('Next').tap()
    await expect(hint).toHaveCount(0)
    await expect(page.locator('.pin')).toHaveCount(1)
    await button('Previous').tap()
    await expect(hint).toBeVisible()
    await button('Close details').tap()
    await expect(hint).toHaveCount(0)
    await expect(streets).toHaveAttribute('transform', view!)
    await expect(page.locator('.pin').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('a single event keeps its illustration, including offline at night', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/share/2026/c4BdxxxedEWQEdrxfzsV')
    await page.locator('.status.ready').waitFor()
    const pizza = page.getByRole('button', { name: 'Map: Pizza Disco Party!', exact: true })
    await expect(pizza.locator('svg.lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind .lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind')).toHaveText('Food')
    await page.context().setOffline(true)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await expect(pizza.locator('svg.lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind .lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind')).toHaveText('Food')
    await expect(page.locator('.details h1')).toHaveText('Pizza Disco Party!')
  } finally {
    await site.stop()
  }
})

test('Happy Hour Cocktails uses a martini in results, on the map, in details and Saved', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.getByRole('searchbox').fill('Happy Hour Cocktails')
    const row = page.locator('.result-info').filter({ hasText: 'Happy Hour Cocktails' })
    await expect(row.locator('.badge .lucide-martini')).toBeVisible()
    await button('Save Happy Hour Cocktails').tap()
    await row.tap()
    await expect(button('Map: Happy Hour Cocktails').locator('.lucide-martini')).toBeVisible()
    await expect(page.locator('.detail-kind .lucide-martini')).toBeVisible()
    await expect(page.locator('.details .lucide-calendar-days')).toBeAttached()
    await button('Close details').tap()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    await expect(page.locator('.plan-row .lucide-martini')).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('service pins and the calendar fallback remain available offline', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    for (const [id, icon] of [
      ['a1XVI00000FSXmn2AH', 'snowflake'],
      ['a1XVI00000FSXmo2AH', 'snowflake'],
      ['a1XVI00000FSXmp2AH', 'snowflake'],
      ['a1XVI00000FSXmq2AH', 'tent'],
      ['a1XVI00000FSXnb2AH', 'info'],
      ['xGA3jbnYYNdUuxtNzzpk', 'calendar-days'],
    ]) {
      await page.goto(site.origin + '/#/explore/2026/' + id)
      await expect(page.locator('.detail-kind .lucide-' + icon)).toBeVisible()
      await expect(page.locator('.pin .lucide-' + icon)).toBeVisible()
    }
  } finally {
    await site.stop()
  }
})

test('coffee stays mapped offline as the list scrolls and the simulated clock moves', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.getByRole('searchbox').fill('coffee')
    await page.getByLabel('Sort results').selectOption('discover')
    await expect(page.getByText('77 results', { exact: true })).toBeVisible()
    const anchor = (selector: string) =>
      page.locator(selector).evaluateAll((nodes) => nodes.map((el) => el.getAttribute('style')))
    const all = await anchor('.pin')
    const visible = await anchor('.pin.inView')
    expect(all.length).toBeGreaterThan(visible.length)
    expect(visible.length).toBeGreaterThan(0)
    await page.locator('.results').evaluate((el) => (el.scrollTop = 950))
    await expect.poll(() => anchor('.pin.inView')).not.toEqual(visible)
    expect(await anchor('.pin')).toEqual(all)
    await button('Filters').tap()
    await page.getByLabel('Show past events').check()
    await button('Close filters').tap()
    await expect(page.getByText('92 results', { exact: true })).toBeVisible()
    const search = page.getByRole('searchbox')
    await search.fill('Coffee on the Coals of the Man')
    const single = button('Map: Coffee on the Coals of the Man')
    await expect(single.locator('.lucide-coffee')).toBeVisible()
    await expect(single.locator('.back')).toHaveCount(0)
    await search.fill('Fierce & Frothy Coffee Bar')
    const double = button('Map: Fierce & Frothy Coffee Bar')
    await expect(double.locator('.back')).toHaveCount(1)
    await expect(double).toHaveAccessibleDescription('Underway, 2 sessions remaining')
    await search.fill('Tiny Cup, Big News')
    const ended = button('Map: Tiny Cup, Big News')
    await expect(ended).toHaveAccessibleDescription('Ended')
    await expect(ended.locator('span')).toHaveCSS('border-top-style', 'dashed')
    await button('Remove Show past events').tap()
    await expect(ended).toHaveCount(0)
    await search.fill('Wake up with Cold Brew Coffee')
    const repeat = button('Map: Wake up with Cold Brew Coffee')
    await expect(repeat.locator('.back')).toHaveCount(2)
    await expect(repeat).toHaveAccessibleDescription('Underway, 5 sessions remaining')
    await page.clock.setFixedTime(new Date('2026-09-02T14:00:00-07:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(repeat).toHaveAccessibleDescription('Upcoming, 4 sessions remaining')
  } finally {
    await site.stop()
  }
})
