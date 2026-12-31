import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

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
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Happy Hour Cocktails')
    await button('Done searching').tap()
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
