import { test, expect } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })

test('What’s next? uses a confirmed location and follows the selected trip offline', async ({
  page,
  context,
}, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await context.setOffline(true)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const sort = page.getByLabel('Sort results')
    await sort.selectOption('walk')
    await expect(page.getByText(/estimate travel time/)).toBeVisible()
    await button('Cancel').tap()
    await expect(sort).toHaveValue('time')
    await sort.selectOption('walk')
    await page.getByRole('application').press('Enter')
    await button('Yes').tap()
    await expect(sort).toHaveValue('walk')
    const trip = page.locator('.result-info .trip').first()
    await expect(trip).toContainText(/min walk|Here/)
    await button('Search').tap()
    await page.getByRole('searchbox').fill('coffee')
    await button('Done searching').tap()
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await expect(trip).toContainText('min walk')
    await expect(page.getByText('2026 is ready offline.', { exact: true })).toBeHidden()
    await page.screenshot({ path: info.outputPath('coffee-walk.png') })
    await sort.selectOption('bike')
    await expect(trip).toContainText('min bike')
    await button('Explore by time').tap()
    await page.getByRole('slider').fill('12')
    await button('Collapse time controls').tap()
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await expect(trip).toContainText('min bike')
    const first = page.locator('.result-info').first()
    const label = await first.locator('strong').innerText()
    await first.tap()
    await expect(page.locator('.details h1')).toHaveText(label)
    await button('Close details').tap()
    await expect(first.locator('strong')).toHaveText(label)
    await page.reload()
    await expect(sort).toHaveValue('bike')
    await expect(trip).toContainText(/min bike|Here/)
    await sort.selectOption('time')
    await expect(trip).toHaveCount(0)
  } finally {
    await site.stop()
  }
})
