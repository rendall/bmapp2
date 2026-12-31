import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('a single event changes only its map illustration, including offline at night', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/share/2026/c4BdxxxedEWQEdrxfzsV')
    await page.locator('.status.ready').waitFor()
    const pizza = page.getByRole('button', { name: 'Map: Pizza Disco Party!', exact: true })
    await expect(pizza.locator('svg.lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind')).toHaveText('Food')
    await page.context().setOffline(true)
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await expect(pizza.locator('svg.lucide-pizza')).toBeVisible()
    await expect(page.locator('.detail-kind')).toHaveText('Food')
    await expect(page.locator('.details h1')).toHaveText('Pizza Disco Party!')
  } finally {
    await site.stop()
  }
})
