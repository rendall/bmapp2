import { test, expect } from '@playwright/test'
import { serve } from './server.ts'

for (const locale of ['fi-FI', 'en-US']) {
  test(
    'clock preference overrides ' + locale + ' offline and keeps the selected time',
    async ({ browser }) => {
      const site = await serve()
      const page = await browser.newPage({
        locale,
        viewport: { width: 375, height: 812 },
        isMobile: true,
      })
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const [before, after] = locale === 'fi-FI' ? ['14:30', '2:30 PM'] : ['2:30 PM', '14:30']
      try {
        await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
        await page.goto(site.origin + '/#/explore/2026')
        await page.locator('.status.ready').waitFor()
        await page.context().setOffline(true)
        await button('Explore by time').click()
        const slider = page.getByRole('slider')
        await slider.fill('346')
        await expect(slider).toHaveAttribute('aria-valuetext', new RegExp(before))
        await button('BMApp settings').click()
        const option = page.getByRole('radio', { name: new RegExp(after) })
        await option.check()
        await button('Close settings').click()
        await expect(slider).toHaveValue('346')
        await expect(slider).toHaveAttribute('aria-valuetext', new RegExp(after))
        await page.reload()
        await button('BMApp settings').click()
        await expect(option).toBeChecked()
      } finally {
        await page.close()
        await site.stop()
      }
    },
  )
}
