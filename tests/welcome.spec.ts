import { expect, test } from '@playwright/test'
import { serve } from './server.ts'
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
test('Welcome Home is alone at midnight, with opt-in photos, a tour, and search offline', async ({
  page,
}, info) => {
  const site = await serve({ photos: true })
  const external: string[] = []
  try {
    await page.clock.setFixedTime(new Date('2026-08-30T00:00:00-07:00'))
    page.on('request', (req) => {
      if (!req.url().startsWith(site.origin)) external.push(req.url())
    })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await expect(page.locator('.man.greeting')).toHaveText('Welcome Home')
    await expect(page.locator('.pin')).toHaveCount(0)
    await expect(page.locator('.results')).toHaveAttribute('aria-busy', 'false')
    await page.screenshot({ path: info.outputPath('opening.png') })
    await expect(page.getByText('https://burningman.widen.net', { exact: true })).toBeVisible()
    await page.getByText('Full image URLs').tap()
    await expect(page.getByLabel('Image URLs')).toHaveValue(/^https:\/\/burningman.widen.net/)
    await expect(page.locator('.greeting .tour')).toContainText('MB')
    expect(external).toEqual([])
    await page.context().setOffline(true)
    await page.getByText('Turn on photographs').tap()
    await expect(page.getByText('Turn off photographs')).toBeVisible()
    await page.getByText('A quick way to get started').tap()
    await page.getByText('Find coffee').tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
    await page.locator('.man').tap()
    await expect(page.locator('.welcome-detail')).toBeVisible()
    await page.goBack()
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})
test('the real clock hands off from welcome to live to farewell offline', async ({ page }, info) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-02-01T10:00:00-08:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await expect(page.getByText('Explore the city')).toBeVisible()
    await page.context().setOffline(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await page.locator('.man span').evaluate((e) => e.getAnimations().length)).toBe(0)
    async function wake(date: string) {
      await page.clock.setFixedTime(new Date(date + '-07:00'))
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    }
    await wake('2026-09-02T10:00:00')
    await expect(page.locator('.result-info').first()).toBeVisible()
    await expect(page.locator('article.greeting')).toHaveCount(0)
    await wake('2026-09-07T00:01:00')
    await expect(page.getByText('Explore the week')).toBeVisible()
    await page.screenshot({ path: info.outputPath('closing.png') })
    await page.getByText('Explore the week').tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('Back returns to the previous listing and Explore the city closes the whole stack', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await page.locator('.result-info').first().tap()
    const details = page.locator('.details #listing-title')
    await expect(details).toBeVisible()
    const name = await details.textContent()
    await page.locator('.man').press('Enter')
    await page.getByRole('button', { name: /Back/ }).tap()
    await expect(details).toHaveText(name!)
    await page.locator('.man').press('Enter')
    await page.getByText('Explore the city').tap()
    await expect(page.locator('.details')).toHaveCount(0)
    await expect(page.locator('.result-info').first()).toBeVisible()
  } finally {
    await site.stop()
  }
})
