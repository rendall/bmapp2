import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'en-US' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const units = (page: Page, name: string) => page.getByRole('radio', { name: new RegExp(name) })

test('changing units and moving the dot update distances offline without changing the list', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const row = page.locator('.result-info').first()
    await expect(row).toBeVisible()
    const ids = () => page.locator('.result-info').evaluateAll((rows) => rows.map((row) => row.id))
    const original = await ids()
    const first = row.locator('.distance')
    await expect(first).toHaveCount(0)
    const mark = async () => {
      await page.locator('.frame').press('Enter')
      await button(page, 'Yes').tap()
    }
    await mark()
    await expect(first).toBeVisible()
    await expect(first).toContainText(/ (mi|ft)$/)
    const miles = await first.innerText()
    await button(page, 'Zoom in').tap()
    await page.locator('.frame').press('ArrowRight')
    expect(await first.innerText()).toBe(miles)
    await button(page, 'BMApp settings').tap()
    await expect(units(page, 'Freedom units')).toBeChecked()
    await units(page, 'Sensible units').tap()
    await expect(first).toContainText(/ (km|m)$/)
    await expect(page.locator('.scale')).toContainText(/ (km|m)$/)
    await button(page, 'Close settings').tap()
    const metric = await first.innerText()
    await mark()
    await expect.poll(() => first.innerText()).not.toBe(metric)
    expect(await ids()).toEqual(original)
    await expect(page.getByLabel('Sort results')).toHaveValue('time')
    await page.reload()
    await expect(page.locator('.result-info').first().locator('.distance')).toContainText(/ (km|m)$/)
    await page.setViewportSize({ width: 820, height: 390 })
    await button(page, 'BMApp settings').tap()
    await expect(units(page, 'Sensible units')).toBeChecked()
    await expect(button(page, 'About BMApp')).toBeInViewport()
    await units(page, 'Playa Time').tap()
    await button(page, 'Close settings').tap()
    await button(page, 'Your location').tap()
    await button(page, 'Remove').tap()
    await expect(page.locator('.distance')).toHaveCount(0)
    await row.tap()
    await expect(button(page, 'Switch to Default Time')).toBeVisible()
    await button(page, 'Switch to Default Time').tap()
    await button(page, 'BMApp settings').tap()
    await expect(units(page, 'Default Time')).toBeChecked()
  } finally {
    await site.stop()
  }
})

test('Finnish locale, saved items, venues and artwork share units and omit unplaced destinations', async ({
  browser,
}) => {
  const site = await serve()
  const page = await browser.newPage({
    locale: 'fi-FI',
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await page.addInitScript(() =>
      localStorage.setItem('bmapp.mapLocation.2026', JSON.stringify({ x: -2423, y: 1242 })),
    )
    const guide = site.origin + '/#/explore/2026/'
    await page.goto(guide + '6EQ4iTJjwmTmVcZ7HwnP')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const distance = page.locator('.details .distance')
    await expect(distance).toContainText('< 10 m')
    await page.locator('.slot .outline').first().tap()
    await page.locator('.detail-intro .link-row').tap()
    await expect(page.locator('.details h1')).toHaveText('Disorient')
    await expect(distance).toContainText('< 10 m')
    await button(page, 'Save Disorient').tap()
    await button(page, 'BMApp settings').tap()
    await expect(units(page, 'Sensible units')).toBeChecked()
    await units(page, 'Freedom units').tap()
    await button(page, 'Close settings').tap()
    await expect(distance).toContainText('< 50 ft')
    await page.getByRole('button', { name: /^Saved/ }).tap()
    await expect(page.locator('.plan-row .distance')).toHaveCount(2)
    await expect(page.locator('.plan-row .distance').first()).toContainText('< 50 ft')
    await page.goto(guide + 'a2IVI000002Womv2AC')
    await expect(page.locator('.details h1')).toHaveText('Electric Dandelion')
    await expect(distance).toContainText(/ mi$/)
    await page.goto(guide + 'a2IVI000002hnM52AI')
    await expect(page.locator('.details h1')).toContainText('BRC Wheels on Meals')
    await expect(distance).toHaveCount(0)
    await expect(page.locator('.details .address')).toContainText('Mobile')
  } finally {
    await page.context().close()
    await site.stop()
  }
})
