import { expect, test, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'Europe/Helsinki',
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slider = (page: Page) => page.getByRole('slider', { name: 'Playa time' })
const pin = (page: Page, name: string) => page.locator('.pin[title*="' + name + '"]')
const results = (page: Page) => page.locator('.results[aria-busy=false]')

async function open(page: Page, origin: string, year = 2026) {
  await page.goto(origin + '/#/explore/' + year)
  await page.locator('.status.ready').waitFor()
  await page.context().setOffline(true)
  await button(page, 'Explore by time').tap()
}

async function select(page: Page, step: number) {
  await slider(page).fill(String(step))
  await results(page).waitFor()
}

// Read the actual top of the viewport, ignoring the virtual list's overscan.
function first(page: Page) {
  return results(page).evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return document
      .elementFromPoint(rect.left + rect.width / 2, rect.top + 55)
      ?.closest('.result')
      ?.querySelector('strong')?.textContent
  })
}

test('land at the next start, scroll up to the shortest running session and down into the future', async ({
  page,
}) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    await select(page, 3 * 96 + 57)
    await button(page, 'Collapse time controls').tap()
    await expect(button(page, 'Wed 2:15 PM')).toBeVisible()
    await expect(page.getByText('3,702 sessions')).toBeVisible()
    await expect.poll(() => first(page)).toBe('Cameltopia Hump Day Party')
    await expect(pin(page, 'Cameltopia')).toHaveCount(1)
    await expect(page.getByText(/Starting soon|Already underway/)).toHaveCount(0)
    const list = results(page)
    await list.evaluate((el) => {
      el.scrollTop -= el.querySelector('.result')!.clientHeight
    })
    await expect.poll(() => first(page)).toBe('Connect Deeper Because It Feels Good')
    await page.setViewportSize({ width: 807, height: 382 })
    await button(page, 'Hide controls').tap()
    await expect.poll(() => first(page)).toBe('Connect Deeper Because It Feels Good')
    await expect(slider(page)).toBeInViewport()
    await slider(page).press('ArrowRight')
    await expect.poll(() => first(page)).toBe('Watts and Harps')
    await expect(
      page.getByRole('list', { name: 'Wednesday, Sep 2 2:30 PM' }).getByRole('listitem').first(),
    ).toHaveAttribute('aria-setsize', '9')
    await list.evaluate((el) => {
      el.scrollTop += 9 * el.querySelector('.result')!.clientHeight + 36
    })
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await expect(pin(page, 'Watts and Harps')).toHaveCount(0)
    await slider(page).press('ArrowRight')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:45 PM')
    await list.evaluate((el) => {
      el.scrollTop -= el.querySelector('.result')!.clientHeight
    })
    await expect.poll(() => first(page)).toBe('Watts and Harps')
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => first(page)).toBe('Watts and Harps')
  } finally {
    await site.stop()
  }
})

test('drag across midnight in both directions with one touch and no day selection', async ({ page }) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    const r = (await slider(page).boundingBox())!
    const touch = await page.context().newCDPSession(page)
    async function gesture(type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) {
      await touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: r.x + x, y: r.y + y }],
      })
    }
    const mid = r.width / 2
    await gesture('touchStart', 10, 16)
    await gesture('touchMove', mid, 16)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Thursday, Sep 3, 12:00 AM')
    await gesture('touchMove', mid, -27)
    for (const [delta, text] of [
      [-8, 'Wednesday, Sep 2, 11:45 PM'],
      [8, 'Thursday, Sep 3, 12:15 AM'],
      [-8, 'Wednesday, Sep 2, 11:45 PM'],
    ] as const) {
      await gesture('touchMove', mid + delta, -27)
      await expect(slider(page)).toHaveAttribute('aria-valuetext', text)
      await expect(slider(page)).toHaveValue(delta < 0 ? '383' : '385')
    }
    await gesture('touchEnd')
    await expect(button(page, 'Wed 11:45 PM')).toBeVisible()
    await expect(page.getByRole('heading', { name: '11:45 PM Wednesday, Sep 2' })).toBeInViewport()
    await results(page).evaluate((el) => {
      el.scrollTop += 2 * el.querySelector('.result')!.clientHeight + 36
    })
    await expect.poll(() => first(page)).toBe('Midnight Tacos')
    await expect(page.getByRole('heading', { name: '12:00 AM Thursday, Sep 3' })).toBeInViewport()
    await slider(page).press('Home')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Aug 30, 12:00 AM')
    await slider(page).press('End')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Sep 6, 11:45 PM')
  } finally {
    await site.stop()
  }
})

test('Now follows Playa time after sleep, respects scrolling and releases a pinned time', async ({
  page,
}) => {
  const site = await serve()
  async function resume(time: string) {
    await page.clock.setFixedTime(new Date('2026-09-02T' + time + ':00-07:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await results(page).waitFor()
  }
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T11:15:00-07:00'))
    await open(page, site.origin)
    await button(page, 'Now').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 11:15 AM')
    await select(page, 3 * 96 + 57)
    await expect(page.locator('.time-label')).toContainText('In 3 hours')
    await resume('12:15')
    await expect(page.locator('.time-label')).toContainText('In 2 hours')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:15 PM')
    await button(page, 'Now').tap()
    await resume('14:15')
    await expect.poll(() => first(page)).toBe('Cameltopia Hump Day Party')
    await results(page).evaluate((el) => {
      el.scrollTop += 10 * el.querySelector('.result')!.clientHeight + 72
    })
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await resume('14:30')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:30 PM')
    await expect(page.getByText('3,691 sessions')).toBeVisible()
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await page.setViewportSize({ width: 320, height: 568 })
    const bar = await page.locator('.timebar').boundingBox()
    expect(bar!.y + bar!.height).toBeLessThan((await results(page).boundingBox())!.y)
    await expect.poll(() => first(page)).toBe('EcoMeditation')
  } finally {
    await site.stop()
  }
})

test('the chosen occurrence drives the pin, hint, details and saved plan offline', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T11:15:00-07:00'))
    await open(page, site.origin, 2025)
    await expect(button(page, 'Now')).toHaveCount(0)
    await select(page, 3 * 96 + 58)
    await button(page, 'Collapse time controls').tap()
    const search = page.getByRole('searchbox')
    await search.fill('Wine Tasting 101')
    await expect(page.getByText('1 session', { exact: true })).toBeVisible()
    await expect(pin(page, 'Wine Tasting 101')).toHaveCount(1)
    await expect(page.getByRole('list', { name: 'Wednesday, Aug 27 3:00 PM' })).toBeInViewport()
    const name = 'Chill at our Jungle!!'
    await search.fill(name)
    await expect(page.locator('.repeat')).toHaveText(['Also Thu & Fri', 'Also Fri', 'Last chance'])
    const thu = page.getByRole('list', { name: 'Thursday, Aug 28 2:30 PM' })
    await thu.getByRole('button', { name: 'Save ' + name }).tap()
    await expect(thu.getByRole('button', { name: 'Unsave ' + name })).toBeVisible()
    await thu.locator('.result-info').tap()
    await expect(page.locator('.results.sticky .group-heading').first()).toBeHidden()
    const matched = page.locator('.slot.matched')
    await expect(matched).toContainText('Thursday, Aug 28')
    await expect(matched).toContainText('2:30 PM')
    await expect(page.locator('.slot .booked')).toHaveCount(1)
    await expect(matched.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Back').tap()
    await expect(thu).toBeInViewport()
    await button(page, 'Explore by time').tap()
    await button(page, 'All week').tap()
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    const plan = page.locator('.itinerary')
    await expect(plan).toContainText('Thursday, Aug 28')
    await expect(plan).toContainText('2:30 PM')
    await expect(plan).toContainText(name)
  } finally {
    await site.stop()
  }
})
