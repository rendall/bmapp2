import { expect, test, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'Europe/Helsinki',
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const soon = (page: Page) => page.getByRole('button', { name: /^Starting soon,/ })
const slider = (page: Page) => page.getByRole('slider', { name: 'Playa time' })
const pin = (page: Page, name: string) => page.locator('.pin[title*="' + name + '"]')

async function wednesday(page: Page, origin: string) {
  await page.goto(origin + '/#/explore/2025')
  await page.locator('.status.ready').waitFor()
  await page.context().setOffline(true)
  await button(page, 'Explore by time').tap()
  await button(page, 'Wednesday, Aug 27').tap()
  for (let i = 0; i < 10; i++) await slider(page).press('ArrowRight')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '2:30 PM')
  await expect(page.getByText('491 active')).toBeVisible()
  await button(page, 'Collapse time controls').tap()
}

test('the 2025 time groups and map follow the disclosure and slider offline in both orientations', async ({
  page,
}) => {
  const site = await serve()
  try {
    await wednesday(page, site.origin)
    const toggle = soon(page)
    await expect(page.getByRole('heading', { name: 'Starting now 16' })).toBeVisible()
    await expect(toggle).toHaveAccessibleName('Starting soon, 106 events in the next 30 minutes')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('heading', { name: 'Already underway 475' })).toBeAttached()
    await toggle.evaluate((el) => el.scrollIntoView({ block: 'start' }))
    const upcoming = pin(page, 'Wine Tasting 101')
    const ongoing = pin(page, 'Ask a Trans Person Hour')
    await expect(ongoing).toHaveCount(1)
    await expect(upcoming).toHaveCount(0)
    await toggle.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('491 active')).toBeVisible()
    await expect(ongoing).toHaveCount(0)
    await expect(upcoming).toHaveCount(1)
    await expect(button(page, 'Wed 2:30 PM')).toBeVisible()
    const first = page.getByRole('list', { name: 'Starting soon' }).getByRole('listitem').first()
    await expect(first).toContainText('Wed 3:00 PM')
    await expect(first).toContainText('Last chance')
    await page.setViewportSize({ width: 807, height: 382 })
    await button(page, 'Hide controls').tap()
    await expect(slider(page)).toBeInViewport()
    await expect(upcoming).toHaveCount(1)
    // The pinned heading covers the previous row once it has scrolled out.
    await page.locator('.results').evaluate((el) => {
      el.scrollTop += el.querySelector('.result')!.clientHeight
    })
    await expect(upcoming).toHaveCount(0)
    await expect(pin(page, 'Black Metal Yoga')).toHaveCount(1)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(button(page, 'Wed 2:30 PM')).toBeVisible()
    await expect(upcoming).toHaveCount(0)
    await expect(pin(page, 'Black Metal Yoga')).toHaveCount(1)
    await page.setViewportSize({ width: 807, height: 382 })
    await expect(slider(page)).toBeInViewport()
    await toggle.press('Space')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(ongoing).toHaveCount(1)
    await expect(pin(page, 'Black Metal Yoga')).toHaveCount(0)
    await slider(page).press('ArrowRight')
    await slider(page).press('ArrowRight')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', '3:00 PM')
    await expect(page.getByRole('heading', { name: 'Starting now 106' })).toBeInViewport()
    await expect(upcoming).toHaveCount(1)
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  } finally {
    await site.stop()
  }
})

test('an upcoming-only search shows and saves the matching occurrence offline', async ({ page }) => {
  const site = await serve()
  try {
    await wednesday(page, site.origin)
    const search = page.getByRole('searchbox')
    await search.fill('Chill at our Jungle!!')
    await expect(page.locator('.repeat')).toHaveText('Also Thu & Fri')
    const name = 'Wine Tasting 101'
    await search.fill(name)
    await expect(page.getByText('0 active')).toBeVisible()
    await expect(page.locator('.pin')).toHaveCount(0)
    await expect(soon(page)).toHaveAccessibleName('Starting soon, 1 event in the next 30 minutes')
    await soon(page).tap()
    await expect(pin(page, name)).toHaveCount(1)
    await button(page, 'Save ' + name).tap()
    await expect(button(page, 'Unsave ' + name)).toBeVisible()
    const heading = page.locator('.results.sticky .group-heading')
    await expect(heading).toBeInViewport()
    await page.locator('.result-info').tap()
    await expect(heading).toBeHidden()
    const matched = page.locator('.slot.matched')
    await expect(matched).toContainText('Starting soon')
    await expect(matched).toContainText('Wednesday, Aug 27')
    await expect(matched).toContainText('3:00 PM')
    await expect(page.locator('.slot .booked')).toHaveCount(1)
    await expect(matched.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Back').tap()
    await expect(heading).toBeInViewport()
    await expect(soon(page)).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('button', { name: /^Saved/ }).tap()
    const plan = page.locator('.itinerary')
    await expect(plan).toContainText('Wednesday, Aug 27')
    await expect(plan).toContainText('3:00 PM')
    await expect(plan).toContainText(name)
  } finally {
    await site.stop()
  }
})
