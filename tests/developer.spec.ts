import { expect, test, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const panel = (page: Page) => page.getByRole('dialog', { name: 'Developer mode' })
async function developer(page: Page, first = false) {
  await button(page, 'BMApp settings').tap()
  if (first) {
    await button(page, 'About BMApp').tap()
    await page.getByRole('switch', { name: 'Developer mode' }).tap()
  } else await button(page, 'Developer mode').tap()
  await expect(panel(page)).toBeVisible()
}

test('developer tools simulate all four updates offline with no writes, downloads or restarts', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const requests: string[] = []
    page.on('request', (req) => requests.push(req.url()))
    await developer(page, true)
    await button(page, 'Set').tap()
    await expect(page.locator('.simulation-status')).toBeVisible()
    await developer(page)
    await button(page, /Major guide/).tap()
    const guide = page.getByRole('complementary', { name: '2026 guide update' })
    await expect(guide).toContainText('v1.0 → v2.0')
    await button(page, 'Skip').tap()
    await expect(guide).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('bmapp.skip.2026'))).toBeNull()
    await page.locator('.status.ready').tap()
    await button(page, 'Check for updates').tap()
    await expect(guide).toContainText('Simulation')
    await button(page, 'Update now').tap()
    await developer(page)
    await button(page, /Minor guide/).tap()
    await expect(button(page, 'Check for updates')).toBeInViewport()
    await expect(button(page, 'Remove 2026')).toBeDisabled()
    await expect(button(page, 'Download 2017')).toBeDisabled()
    await expect(guide).toHaveCount(0)
    await button(page, 'Check for updates').tap()
    await expect(guide).toContainText('v1.0 → v1.1')
    await button(page, 'Update now').tap()
    await developer(page)
    await button(page, /Major app/).tap()
    await expect(page.getByLabel('App update', { exact: true })).toContainText('Simulation')
    await button(page, 'Update BMApp').tap()
    await developer(page)
    await page.setViewportSize({ width: 320, height: 568 })
    await button(page, /Minor app/).tap()
    await expect(button(page, 'Check for app updates')).toBeInViewport()
    await button(page, 'Check for app updates').tap()
    await expect(page.getByText(/after you close all BMApp windows/)).toBeVisible()
    await button(page, 'Close About').tap()
    await expect(button(page, 'Update BMApp')).toHaveCount(0)
    await expect(page.locator('.simulation-status')).toBeVisible()
    await page.locator('.status.ready').tap()
    await expect(page.locator('.edition').first()).toContainText('v1.0')
    expect(requests.filter((url) => url.includes('/data/') || url.endsWith('sw.js'))).toEqual([])
    expect(site.state.count).toBe(1)
  } finally {
    await site.stop()
  }
})

test('historical previews use a dot and can be reset independently or disabled', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + '/#/explore/2017')
    await page.locator('.status.ready').waitFor()
    await developer(page, true)
    await button(page, /Minor guide/).tap()
    await expect(page.locator('.status')).toHaveClass(/guide-dot/)
    await expect(page.locator('.guide-update:visible')).toHaveCount(0)
    await developer(page)
    await button(page, 'Reset update simulation').tap()
    await expect(page.locator('.status')).not.toHaveClass(/guide-dot/)
    await page.setViewportSize({ width: 820, height: 390 })
    await button(page, /Major guide/).tap()
    await page.locator('.status.guide-dot').tap()
    await expect(page.locator('dialog .guide-update')).toContainText('v1.0 → v2.0')
    await button(page, 'Close downloads').tap()
    await developer(page)
    await button(page, 'Turn off Developer mode').tap()
    await expect(page.locator('.status')).not.toHaveClass(/guide-dot/)
    await button(page, 'BMApp settings').tap()
    await expect(button(page, 'Developer mode')).toHaveCount(0)
  } finally {
    await site.stop()
  }
})
