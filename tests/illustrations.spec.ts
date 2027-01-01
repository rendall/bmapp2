import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })

test('reviewed illustrations follow an event across offline views', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    for (const [name, icon] of [
      ['Barrel Aged Whisky Tasting', 'tumbler'],
      ['Tea with Alice', 'teapot'],
      ['Mobility Yoga Flow', 'yoga'],
      ['Dive Bar Karaoke @ Trash Panda Shipwreck', 'mic-vocal'],
    ]) {
      await button('Search').tap()
      await page.getByRole('searchbox').fill(name)
      await button('Done searching').tap()
      const row = page.locator('.result-info').filter({ hasText: name }).first()
      const svg = 'svg.lucide-' + icon
      await expect(row.locator(svg)).toBeVisible()
      await button('Save ' + name).tap()
      await row.tap()
      await expect(page.locator('.detail-kind ' + svg)).toBeVisible()
      await expect(page.locator('.pin ' + svg)).toBeVisible()
      await button('Close details').tap()
    }
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.getByRole('button', { name: /^Saved/ }).tap()
    for (const key of ['tumbler', 'teapot', 'yoga', 'mic-vocal'])
      await expect(page.locator('.plan-row .lucide-' + key)).toBeVisible()
  } finally {
    await site.stop()
  }
})
