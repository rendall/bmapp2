import { test, expect, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 808 }, isMobile: true, hasTouch: true })

const campPath = '/#/explore/2026/a1XVI00000FMhww2AD'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const fireArt = (page: Page) => page.locator('.venue-event').filter({ hasText: 'Fire Art Burn Out' })
const pane = (page: Page) => page.locator('.details')
const offset = (page: Page) => pane(page).evaluate((el) => el.scrollTop)
const map = (page: Page) => page.locator('.streets>g').getAttribute('transform')
const divider = (page: Page) =>
  page.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().height)
const length = (page: Page) => page.evaluate(() => history.length)

async function scrollToFireArt(page: Page) {
  return fireArt(page).evaluate((row) => {
    const panel = row.closest('.details')!
    panel.scrollTop += row.getBoundingClientRect().top - panel.getBoundingClientRect().top - 79
    return panel.scrollTop
  })
}

test('two visits to Disorient keep independent positions around Fire Art Burn Out offline', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + campPath)
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const firstLength = await length(page)
    const grip = page.locator('.grip button')
    await grip.press('ArrowUp')
    const campDivider = await divider(page)
    await button(page, 'Zoom in').tap()
    await page.locator('.frame').press('ArrowRight')
    const campMap = await map(page)
    const campScroll = await scrollToFireArt(page)
    expect(campScroll).toBeGreaterThan(1000)
    expect(await length(page)).toBe(firstLength)
    expect(page.url()).toBe(site.origin + campPath)

    await fireArt(page).locator('.venue-time').last().tap()
    await expect(pane(page).locator('h1')).toHaveText('Fire Art Burn Out')
    expect(await offset(page)).toBe(0)
    await expect(page.locator('.slot.matched')).toContainText('Friday')
    await grip.press('ArrowDown')
    await button(page, 'Zoom out').tap()
    const eventMap = await map(page)
    const eventDivider = await divider(page)
    expect(eventDivider).toBeLessThan(campDivider)
    const eventScroll = await pane(page).evaluate((el) => (el.scrollTop = 51))
    await page.locator('.detail-intro .link-row').tap()
    await expect(pane(page).locator('h1')).toHaveText('Disorient')
    expect(page.url()).toBe(site.origin + campPath)
    expect(await length(page)).toBe(firstLength + 2)
    expect(await offset(page)).toBe(0)
    expect(await map(page)).not.toBe(campMap)
    await pane(page).evaluate((el) => (el.scrollTop = 369))

    await button(page, 'Back').tap()
    await expect(pane(page).locator('h1')).toHaveText('Fire Art Burn Out')
    await expect(page.locator('.slot.matched')).toContainText('Friday')
    await expect.poll(() => offset(page)).toBe(eventScroll)
    await expect.poll(() => map(page)).toBe(eventMap)
    expect(await divider(page)).toBe(eventDivider)
    await page.goBack()
    await expect.poll(() => offset(page)).toBe(campScroll)
    await expect.poll(() => map(page)).toBe(campMap)
    expect(await divider(page)).toBe(campDivider)
    await expect(fireArt(page).locator('.link-row')).toBeInViewport()
    await page.goForward()
    await expect.poll(() => offset(page)).toBe(eventScroll)
    await page.goForward()
    await expect.poll(() => offset(page)).toBe(369)
    await page.reload()
    await pane(page).evaluate(async () => {
      await document.fonts.ready
      await new Promise(requestAnimationFrame)
    })
    await expect.poll(() => offset(page)).toBe(369)
    await button(page, 'Close details').tap()
    await expect(pane(page)).toHaveCount(0)
    await expect(page).toHaveURL(site.origin + '/#/explore/2026')
  } finally {
    await site.stop()
  }
})

test('Back and Forward cancel an unfinished divider drag before restoring a card', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin + campPath)
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const grip = page.locator('.grip button')
    const campSplit = await divider(page)
    const campScroll = await scrollToFireArt(page)
    await fireArt(page).locator('.link-row').tap()
    await expect(pane(page).locator('h1')).toHaveText('Fire Art Burn Out')
    await grip.press('ArrowUp')
    const eventSplit = await divider(page)
    expect(eventSplit).toBeGreaterThan(campSplit)

    async function startDrag() {
      const { x, y, width, height } = (await grip.boundingBox())!
      const before = await divider(page)
      await page.mouse.move(x + width / 2, y + height / 2)
      await page.mouse.down()
      await page.mouse.move(x + width / 2, y + height / 2 - 90, { steps: 3 })
      await expect.poll(() => divider(page)).toBeGreaterThan(before + 80)
    }

    await startDrag()
    await page.goBack()
    await expect(pane(page).locator('h1')).toHaveText('Disorient')
    expect(await divider(page)).toBe(campSplit)
    await page.mouse.up()
    expect(await divider(page)).toBe(campSplit)
    expect(await offset(page)).toBe(campScroll)

    await startDrag()
    await page.goForward()
    await expect(pane(page).locator('h1')).toHaveText('Fire Art Burn Out')
    expect(await divider(page)).toBe(eventSplit)
    await page.mouse.up()
    expect(await divider(page)).toBe(eventSplit)
  } finally {
    await site.stop()
  }
})

test('interacting with a card replaces its history entry and Close returns straight to the search', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button(page, 'Filters').tap()
    await button(page, 'Camps').tap()
    await button(page, 'Close filters').tap()
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('Disorient')
    await button(page, 'Done searching').tap()
    const result = page
      .locator('.result-info')
      .filter({ has: page.getByText('Disorient', { exact: true }) })
    await result.tap()
    const original = await length(page)
    const top = await scrollToFireArt(page)
    await button(page, 'Zoom in').tap()
    await page.locator('.frame').press('ArrowDown')
    await page.locator('.grip button').press('ArrowUp')
    await expect.poll(() => page.evaluate(() => history.state.card?.scrollTop)).toBe(top)
    expect(await length(page)).toBe(original)
    await fireArt(page).locator('.link-row').tap()
    await expect(pane(page).locator('h1')).toHaveText('Fire Art Burn Out')
    await page.locator('.detail-intro .link-row').tap()
    await expect.poll(() => offset(page)).toBe(0)
    await button(page, 'Close details').tap()
    await expect(pane(page)).toHaveCount(0)
    await expect(result).toBeVisible()
    await result.tap()
    await expect.poll(() => offset(page)).toBe(0)
    expect(await length(page)).toBe(original)
    await page.goBack()
    await expect(result).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('browser traversal during a fast pan keeps the last view with the right visit', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-07-01T10:00:00Z'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.getByRole('button', { name: /^Explore the (city|week)$/ }).click()
    const historyLength = await length(page)
    const results = page.locator('.results[aria-busy=false]')
    const listTop = () => results.evaluate((el) => el.scrollTop)
    await page.locator('.grip button').press('ArrowUp')
    await button(page, 'Zoom in').tap()
    await page.locator('.frame').press('ArrowRight')
    await expect(results.locator('.measure')).toHaveCSS('height', '96px')
    await results.evaluate((el) => (el.scrollTop = 342))
    const original = await map(page)
    const split = await divider(page)
    await expect.poll(() => page.evaluate(() => history.state?.card?.scrollTop)).toBe(342)
    expect(await length(page)).toBe(historyLength)
    await page.reload()
    await expect.poll(listTop).toBe(342)
    await expect.poll(() => map(page)).toBe(original)
    await expect.poll(() => divider(page)).toBe(split)
    await page.locator('.result-info').nth(3).tap()
    await expect(pane(page)).toBeVisible()
    await page.locator('.frame').evaluate((el) => {
      for (let i = 0; i < 12; i++)
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    const moved = await map(page)
    await page.goBack()
    await expect.poll(() => map(page)).toBe(original)
    await expect.poll(listTop).toBe(342)
    await page.goForward()
    await expect.poll(() => map(page)).toBe(moved)
    expect(await length(page)).toBe(historyLength + 1)
  } finally {
    await site.stop()
  }
})
