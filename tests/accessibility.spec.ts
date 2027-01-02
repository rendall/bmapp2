import { test, expect } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

for (const [width, height] of [
  [390, 844],
  [807, 382],
  [1280, 800],
]) {
  test('timeline keyboard focus and spoken minutes at ' + width, async ({ page }) => {
    const site = await serve()
    try {
      await page.setViewportSize({ width, height })
      await page.clock.setFixedTime(new Date('2026-09-04T17:05:00-07:00'))
      await page.goto(site.origin + '/#/explore/2026')
      await page.locator('.status.ready').waitFor()
      await page.context().setOffline(true)
      const trigger = page.getByRole('button', { name: 'Explore by time' })
      const slider = page.getByRole('slider', { name: 'Timeline' })
      await trigger.press('Enter')
      await expect(slider).toBeFocused()
      await slider.fill('17')
      for (const mins of [15, 30, 45]) {
        await expect(slider).toHaveAttribute('aria-valuetext', 'In about 4 hours ' + mins + ' minutes')
        await page.keyboard.press('ArrowRight')
      }
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(slider).toBeFocused()
      await page.getByRole('button', { name: 'Collapse time controls' }).press('Enter')
      await expect(trigger).toBeFocused()
      const map = page.locator('.frame')
      await map.press('ArrowLeft')
      await map.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Set your location here?' })
      await expect(dialog).toHaveAccessibleDescription(/from the Man toward/)
      await page.keyboard.press('Escape')
      await expect(map).toBeFocused()
    } finally {
      await site.stop()
    }
  })
}
