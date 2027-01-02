import { expect, test, type Page } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'Europe/Helsinki',
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slider = (page: Page) => page.getByRole('slider', { name: 'Timeline' })
const pin = (page: Page, name: string) => page.locator('.pin.inView[title*="' + name + '"]')
const results = (page: Page) => page.locator('.results[aria-busy=false]')

async function open(page: Page, origin: string, year = 2026) {
  await page.goto(origin + '/#/explore/' + year)
  // Hash navigation can leave the previous guide's ready indicator visible.
  await button(page, 'Black Rock City ' + year + ', manage years').waitFor()
  await page.locator('.status.ready').waitFor()
  await page.context().setOffline(true)
  await button(page, 'Explore by time').tap()
}

async function select(page: Page, step: number) {
  await slider(page).fill(String(step))
  await results(page).waitFor()
}

async function touchTrack(page: Page, bounds: { x: number; y: number }) {
  const touch = await page.context().newCDPSession(page)
  return async (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x = 0, y = 0) => {
    const finished = type === 'touchEnd' || type === 'touchCancel'
    await touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: finished ? [] : [{ x: bounds.x + x, y: bounds.y + y }],
    })
    if (finished) await touch.detach()
  }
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

test('land at the next start, scroll up to the soonest ending session and down into the future', async ({
  page,
}) => {
  const site = await serve()
  try {
    await open(page, site.origin)
    await select(page, 3 * 96 + 57)
    await button(page, 'Collapse time controls').tap()
    await expect(button(page, 'Remove time Wed 2:15 PM')).toBeVisible()
    await expect(page.getByText('3,553 sessions')).toBeVisible()
    await expect.poll(() => first(page)).toBe('Cameltopia Hump Day Party')
    await expect(pin(page, 'Cameltopia')).toHaveCount(1)
    await expect(results(page).getByText(/Starting soon|Already underway/)).toHaveCount(0)
    const list = results(page)
    await list.evaluate((el) => {
      el.scrollTop -= el.querySelector('.result')!.clientHeight
    })
    await expect.poll(() => first(page)).toBe('AA Meeting (Alcoholics Anonymous)')
    await page.setViewportSize({ width: 807, height: 382 })
    await button(page, 'Hide controls').tap()
    await expect.poll(() => first(page)).toBe('AA Meeting (Alcoholics Anonymous)')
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

for (const viewport of [
  { width: 390, height: 844 },
  { width: 807, height: 382 },
]) {
  test('drag across midnight with one touch at ' + viewport.width + 'px', async ({ page }) => {
    await page.setViewportSize(viewport)
    const site = await serve()
    try {
      await open(page, site.origin)
      const r = (await slider(page).boundingBox())!
      expect(r.width).toBeGreaterThan(viewport.width - 60)
      const scroll = await results(page).evaluate((el) => el.scrollTop)
      const map = page.locator('.streets>g')
      const transform = await map.getAttribute('transform')
      const gesture = await touchTrack(page, r)
      const mid = r.width / 2
      await gesture('touchStart', 10, 16)
      await expect(page.getByText('Slide up to fine-tune')).toBeVisible()
      if (viewport.width > viewport.height) {
        await expect(page.locator('.timebar')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      }
      const count = page.locator('.time-count')
      await expect(count).toHaveText(/^[\d,]+ sessions$/)
      const openingCount = await count.textContent()
      await gesture('touchMove', mid, 16)
      await expect(count).not.toHaveText(openingCount!)
      await expect(count).toBeInViewport({ ratio: 1 })
      await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Thursday, Sep 3, 12:00 AM')
      await gesture('touchMove', mid, -27)
      await expect(page.getByText('15-minute steps')).toBeVisible()
      for (const [delta, text] of [
        [-8, 'Wednesday, Sep 2, 11:45 PM'],
        [8, 'Thursday, Sep 3, 12:15 AM'],
        [-8, 'Wednesday, Sep 2, 11:45 PM'],
      ] as const) {
        await gesture('touchMove', mid + delta, -27)
        await expect(slider(page)).toHaveAttribute('aria-valuetext', text)
        await expect(slider(page)).toHaveValue(delta < 0 ? '383' : '385')
      }
      expect(await results(page).evaluate((el) => el.scrollTop)).toBe(scroll)
      expect(await map.getAttribute('transform')).toBe(transform)
      const preview = await count.innerText()
      // End with a stationary finger. Chromium suppresses the next tap if the
      // rapid synthetic swipe looks like a fling, even on a captured pointer.
      await page.waitForTimeout(200)
      await gesture('touchMove', mid - 7, -27)
      await gesture('touchEnd')
      await expect(page.locator('.time-hint')).toBeHidden()
      await expect(button(page, 'Switch to Playa Time')).toBeVisible()
      if (viewport.width <= viewport.height) await expect(button(page, 'Search')).toBeVisible()
      await expect(page.locator('.time-label')).toContainText('Wed, Sep 2 · 11:45 PM')
      await expect(page.getByRole('heading', { name: '11:45 PM Wednesday, Sep 2' })).toBeInViewport()
      await button(page, 'Collapse time controls').tap()
      await expect(button(page, 'Explore by time')).toBeVisible()
      await expect(page.getByRole('heading', { name: preview, exact: true })).toBeVisible()
      await results(page).evaluate((el) => {
        el.scrollTop += 2 * el.querySelector('.result')!.clientHeight + 36
      })
      await expect.poll(() => first(page)).toBe('Midnight Tacos')
      await expect(page.getByRole('heading', { name: '12:00 AM Thursday, Sep 3' })).toBeInViewport()
      await button(page, 'Explore by time').tap()
      await expect(slider(page)).toHaveValue('383')
      await slider(page).press('Home')
      await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Aug 30, 12:00 AM')
      await slider(page).press('End')
      await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Sep 6, 11:45 PM')
    } finally {
      await site.stop()
    }
  })
}

test('the compact slider explains fine adjustment only during a touch', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:30:00-07:00'))
    await page.setViewportSize({ width: 500, height: 312 })
    await open(page, site.origin)
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Hide controls').tap()
    const hint = page.locator('.time-hint')
    await expect(hint).toBeHidden()
    for (const end of ['touchCancel', 'touchEnd'] as const) {
      const bounds = (await slider(page).boundingBox())!
      const gesture = await touchTrack(page, bounds)
      await gesture('touchStart', 10, 16)
      await expect(hint).toHaveText('Slide up to fine-tune')
      await expect(page.locator('.time-count')).toBeInViewport({ ratio: 1 })
      await expect(hint).toBeInViewport({ ratio: 1 })
      const box = (await hint.boundingBox())!
      expect(box.y + box.height).toBeLessThan(bounds.y)
      await gesture('touchMove', 10, -27)
      await expect(hint).toHaveText('15-minute steps')
      await gesture('touchMove', 18, -27)
      await expect(slider(page)).toHaveAttribute('aria-valuetext', 'In 15 minutes')
      await gesture(end)
      await expect(hint).toBeHidden()
      await expect(slider(page)).toHaveValue(end === 'touchCancel' ? '0' : '1')
    }
  } finally {
    await site.stop()
  }
})

test('the compact time picker combines the date and time, and spans both landscape panes', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-03T09:45:00-07:00'))
    await open(page, site.origin)
    await select(page, 9)
    const picker = page.locator('.timebar.expanded')
    await expect(picker.locator('strong')).toHaveText('In 2 hours 15 min')
    await expect(picker.locator('.time-label small')).toHaveText('Playa Time')
    await button(page, 'Switch to Default Time').tap()
    await expect(picker.locator('strong')).toHaveText('Thu, Sep 3 · 12:00 PM')
    await expect(slider(page)).toHaveValue('9')
    await button(page, 'Switch to Playa Time').tap()
    await expect(picker).not.toContainText(/Black Rock City|Playa time/)
    await expect(picker.getByRole('group', { name: 'Explore tools' }).getByRole('button')).toHaveCount(3)
    for (const [width, height] of [
      [320, 568],
      [500, 312],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(picker).toBeInViewport({ ratio: 1 })
      const option = picker.getByRole('checkbox', { name: /Only show events underway/ })
      await expect(option).toBeInViewport({ ratio: 1 })
      // Keep the original controls compact, allowing one touch row for Underway.
      expect(
        (await picker.boundingBox())!.height - (await picker.locator('.ongoing').boundingBox())!.height,
      ).toBeLessThan(100)
      expect(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
      await expect(button(page, 'Collapse time controls')).toBeInViewport({ ratio: 1 })
      const track = (await slider(page).boundingBox())!
      expect(track.x).toBeLessThan(32)
      expect(track.x + track.width).toBeGreaterThan(width - 32)
    }
    const track = (await slider(page).boundingBox())!
    await page.touchscreen.tap(track.x + 2, track.y + 16)
    await expect(slider(page)).toHaveValue('0')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await expect(button(page, 'Now')).toHaveCount(0)
    await expect(picker.locator('strong')).toHaveText('Now')
    await expect(picker.locator('.time-label small')).toHaveText('Playa Time')
    await page.touchscreen.tap(track.x + track.width - 2, track.y + 16)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday at 11:45 PM')
    await expect(picker.locator('strong')).toHaveText('Sunday at 11:45 PM')
    await slider(page).press('ArrowLeft')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday at 11:30 PM')
    await expect(button(page, 'All week')).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('Now follows the clock without a filter pill, while other times remain removable', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T11:15:00-07:00'))
    await open(page, site.origin)
    await button(page, 'Collapse time controls').tap()
    await expect(button(page, 'Remove Events')).toBeVisible()
    await expect(page.locator('.active-tag.time')).toHaveCount(0)
    await button(page, 'Remove Events').tap()
    await expect(page.getByRole('group', { name: 'Active filters' })).toHaveCount(0)
    await button(page, 'Explore by time').tap()
    await select(page, 4)
    await button(page, 'Collapse time controls').tap()
    await expect(button(page, 'Remove time In an hour')).toBeVisible()
    await page.setViewportSize({ width: 807, height: 382 })
    await button(page, 'Remove time In an hour').tap()
    await expect(page.getByRole('group', { name: 'Active filters' })).toHaveCount(0)
    await button(page, 'Explore by time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await select(page, 4)
    await button(page, 'Now').tap()
    await button(page, 'Collapse time controls').tap()
    await expect(page.locator('.active-tag.time')).toHaveCount(0)
    await page.setViewportSize({ width: 1280, height: 850 })
    await expect(page.locator('.applied')).toHaveCount(0)
    await button(page, 'Explore by time').tap()
    await select(page, 4)
    await expect(page.locator('.applied')).toContainText('In an hour')
    await button(page, 'Now').tap()
    await expect(page.locator('.applied')).toHaveCount(0)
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
    await expect(page.locator('.time-label small')).toHaveText('Playa Time')
    await expect(slider(page)).toHaveValue('0')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await select(page, 12)
    await expect(page.locator('.time-label strong')).toHaveText('In 3 hours')
    await expect(page.locator('.time-label small')).toHaveText('Playa Time')
    await resume('12:15')
    await expect(slider(page)).toHaveValue('8')
    await expect(page.locator('.time-label strong')).toHaveText('In 2 hours')
    await expect(page.locator('.time-label small')).toHaveText('Playa Time')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'In 2 hours')
    await button(page, 'Now').tap()
    await resume('14:15')
    await button(page, 'Refresh at Now').tap()
    await expect.poll(() => first(page)).toBe('Cameltopia Hump Day Party')
    await results(page).evaluate((el) => {
      el.scrollTop += 10 * el.querySelector('.result')!.clientHeight + 72
    })
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await resume('14:30')
    await expect(slider(page)).toHaveValue('0')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await button(page, 'Collapse time controls').tap()
    await expect(page.getByText('3,553 sessions')).toBeVisible()
    await button(page, 'Explore by time').tap()
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await page.setViewportSize({ width: 320, height: 568 })
    const bar = await page.locator('.timebar').boundingBox()
    expect(bar!.y + bar!.height).toBeLessThan((await results(page).boundingBox())!.y)
    await expect.poll(() => first(page)).toBe('EcoMeditation')
  } finally {
    await site.stop()
  }
})

test('Now starts at the current minute and reserves the entire track for the remaining week', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:17:30-07:00'))
    await open(page, site.origin)
    const track = slider(page)
    await expect(track).toHaveValue('0')
    await expect(track).toHaveAttribute('max', '422')
    await button(page, 'Switch to Default Time').tap()
    await track.press('ArrowLeft')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:17 PM')
    const bounds = (await track.boundingBox())!
    await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + 16)
    await expect(track).toHaveAttribute('aria-valuetext', 'Friday, Sep 4, 7:00 PM')
    await track.press('Home')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:17 PM')
    await track.press('ArrowRight')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:30 PM')
    await expect(button(page, 'Now')).toHaveAttribute('aria-pressed', 'false')
    await page.clock.setFixedTime(new Date('2026-09-02T14:38:00-07:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(track).toHaveValue('0')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:38 PM')
    await expect(button(page, 'Now')).toHaveAttribute('aria-pressed', 'true')
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Filters').tap()
    const past = page.getByRole('checkbox', { name: 'Show past events' })
    await expect(past).not.toBeChecked()
    await past.check()
    await button(page, 'Close filters').tap()
    await button(page, 'Explore by time').tap()
    await expect(track).toHaveAttribute('max', '767')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:38 PM')
    await select(page, 1)
    await expect(page.locator('.result.past').first()).toBeVisible()
    await expect(track).toHaveAttribute('aria-valuetext', 'Sunday, Aug 30, 12:15 AM')
    await expect(page.locator('.time-label strong')).toHaveText('Sun, Aug 30 · 12:15 AM')
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Filters').tap()
    await past.uncheck()
    await button(page, 'Close filters').tap()
    await button(page, 'Explore by time').tap()
    await expect(track).toHaveValue('0')
    await expect(track).toHaveAttribute('max', '421')
    await expect(track).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:38 PM')
    // With an odd number of steps the midpoint is between two stops.
    // A drag from there must still reach the live edge exactly.
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 16)
    await page.mouse.down()
    await page.mouse.move(bounds.x + 10, bounds.y + 16, { steps: 4 })
    await page.mouse.up()
    await expect(track).toHaveValue('0')
    await expect(button(page, 'Now')).toHaveAttribute('aria-pressed', 'true')
  } finally {
    await site.stop()
  }
})

test('an offline guide enters and leaves Burn week on Playa time', async ({ page }) => {
  const site = await serve()
  async function wake(date: string) {
    await page.clock.setFixedTime(new Date(date + '-07:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  }
  try {
    await page.clock.setFixedTime(new Date('2026-08-29T23:59:00-07:00'))
    await open(page, site.origin)
    await expect(button(page, 'Now')).toHaveCount(0)
    await wake('2026-08-30T00:01:00')
    await expect(page.locator('.time-label small')).toHaveText('Playa Time')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await wake('2026-09-06T23:55:00')
    await expect(slider(page)).toBeDisabled()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await wake('2026-09-07T00:00:00')
    await expect(button(page, 'Now')).toHaveCount(0)
    await expect(slider(page)).toBeEnabled()
    await expect(slider(page)).toHaveAttribute('max', '767')
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Explore the week').tap()
    await expect(page.getByText('7,830 results')).toBeVisible()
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
    await button(page, 'Search').tap()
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
    await button(page, 'Close details').tap()
    await expect(thu).toBeInViewport()
    await button(page, 'Explore by time').tap()
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Remove time Wed 2:30 PM').tap()
    await expect(page.getByText('5 sessions', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    const plan = page.locator('.itinerary')
    await expect(plan).toContainText('Thursday, Aug 28')
    await expect(plan).toContainText('2:30 PM')
    await expect(plan).toContainText(name)
  } finally {
    await site.stop()
  }
})

test('the 2026 Kid-friendly timeline counts sessions all the way to opening midnight', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:30:00-07:00'))
    await open(page, site.origin)
    await button(page, 'Filters').tap()
    await page.getByRole('checkbox', { name: 'Show past events' }).check()
    await page.getByRole('radio', { name: 'Kid-friendly' }).check()
    await button(page, 'Close filters').tap()
    await button(page, 'Explore by time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await button(page, 'Switch to Default Time').tap()
    await expect(slider(page)).toHaveValue('346')
    await select(page, 0)
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Close Welcome Home').tap()
    await expect(page.getByText('105 sessions')).toBeVisible()
    const firstSession = await first(page)
    await page.locator('.result .save').first().tap()
    await button(page, 'Explore by time').tap()
    const bounds = (await slider(page).boundingBox())!
    const drag = await touchTrack(page, bounds)
    await drag('touchStart', 10, 16)
    await expect(page.locator('.time-count')).toHaveText('105 sessions')
    const x = 10 + ((bounds.width - 20) * (4 * 96 + 51)) / 767
    await drag('touchMove', x, 16)
    await expect(page.locator('.time-count')).toHaveText('42 sessions')
    await expect(slider(page)).toHaveAccessibleDescription('42 sessions')
    // As in the midnight drag, finish stationary so the next tap isn't treated as stopping a fling.
    await page.waitForTimeout(200)
    await drag('touchMove', x, 17)
    await drag('touchEnd')
    await button(page, 'Collapse time controls').tap()
    await expect(page.getByRole('heading', { name: '42 sessions', exact: true })).toBeVisible()
    await button(page, 'Explore by time').tap()
    await select(page, 0)
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Close Welcome Home').tap()
    await expect(page.getByText('105 sessions')).toBeVisible()
    await expect.poll(() => first(page)).toBe(firstSession)
    await expect(page.locator('.result .save').first()).toHaveAccessibleName('Unsave ' + firstSession)
    for (const sort of ['name', 'discover']) {
      await page.getByLabel('Sort results').selectOption(sort)
      await expect(page.getByText('31 results')).toBeVisible()
    }
  } finally {
    await site.stop()
  }
})

test('Playa Time keeps complete event, venue and saved schedules offline while Explore hides finished sessions', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:30:00-07:00'))
    await open(page, site.origin)
    await button(page, 'Collapse time controls').tap()
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('Giant Ladder Ball')
    await button(page, 'Done searching').tap()
    await button(page, 'Expand list').tap()
    await expect(page.getByRole('heading', { name: '4 sessions', exact: true })).toBeVisible()
    await expect(page.locator('.result.past')).toHaveCount(0)
    await expect(page.locator('.result.underway')).toContainText('Ends tonight at 9 PM')
    await page.locator('.result-info').first().tap()
    const slots = page.locator('.slot')
    await expect(slots).toHaveCount(6)
    await expect(page.locator('.slot.past')).toHaveCount(2)
    await expect(page.locator('.slot.matched')).toContainText('Happening now')
    await expect(page.locator('.details')).not.toContainText(/Aug |Sep /)
    await slots
      .nth(1)
      .getByRole('button', { name: /Save session\. Started yesterday/ })
      .tap()
    await slots
      .nth(3)
      .getByRole('button', { name: /Save session\. Starts tomorrow/ })
      .tap()
    await button(page, 'Switch to Default Time').tap()
    await expect(page.locator('.slot.matched')).toContainText('Wednesday, Sep 2')
    await expect(page.locator('.slot .booked')).toHaveCount(2)
    await page.locator('.detail-intro .link-row').tap()
    const camp = page.locator('.venue-event').filter({ hasText: 'Giant Ladder Ball' })
    await expect(camp.locator('.venue-time')).toHaveCount(6)
    await expect(camp.locator('.past')).toHaveCount(2)
    await button(page, 'Switch to Playa Time').tap()
    await camp.locator('.venue-time').nth(3).tap()
    await expect(page.locator('.slot.matched')).toContainText('Starts tomorrow at 9 AM')
    await expect(page.locator('.slot.matched .booked')).toBeVisible()
    await button(page, 'Close details').tap()
    await expect(button(page, 'Remove search for Giant Ladder Ball')).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    await expect(page.locator('.plan-row')).toHaveCount(2)
    await expect(page.locator('.plan-row.past')).toContainText('Ended yesterday at 9 PM')
    await expect(page.locator('.itinerary')).not.toContainText(/Aug |Sep /)
    await button(page, 'Switch to Default Time').tap()
    await expect(page.locator('.itinerary')).toContainText('Tuesday, Sep 1')
    await page.locator('.plan-row.past .link-row').tap()
    await expect(page.locator('.slot.matched.past')).toContainText('Tuesday, Sep 1')
    await page.goto(site.origin + '/#/explore/2026/a2IVI000002iDrd2AE')
    await expect(page.locator('.detail-body h1')).toHaveText('3rd Eye Space')
    const artwork = page.locator('.venue-event').filter({ hasText: '3rd Eye Open House Happy Hours' })
    await expect(artwork.locator('.venue-time')).toHaveCount(7)
    await expect(artwork.locator('.venue-time.past')).toHaveCount(2)
    await button(page, 'Switch to Playa Time').tap()
    await expect(artwork).toContainText('Starts in 1 hour 30 min')
  } finally {
    await site.stop()
  }
})

test('mode choice survives relaunch and year changes, with a fixed opening Sunday in an inactive guide', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:30:00-07:00'))
    await open(page, site.origin)
    await button(page, 'Switch to Default Time').tap()
    await page.reload()
    await button(page, 'Explore by time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 2:30 PM')
    await button(page, 'Switch to Playa Time').tap()
    await page.context().setOffline(false)
    await open(page, site.origin, 2015)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday at midnight')
    await expect(button(page, 'Now')).toHaveCount(0)
    await expect(button(page, 'Refresh at Now')).toHaveCount(0)
    await select(page, 96 + 9 * 4)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Monday at 9 AM')
    await page.clock.setFixedTime(new Date('2026-09-05T05:30:00-07:00'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Monday at 9 AM')
    await button(page, 'Switch to Default Time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Monday, Aug 31, 9:00 AM')
    await slider(page).press('Home')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Aug 30, 12:00 AM')
  } finally {
    await site.stop()
  }
})

async function toggleDeveloper(page: Page, enable: boolean) {
  await button(page, 'BMApp settings').tap()
  if (enable) await expect(page.getByLabel('Burn week day')).toHaveCount(0)
  await button(page, 'About BMApp').tap()
  const toggle = page.getByRole('switch', { name: 'Developer mode' })
  await expect(toggle).toHaveAttribute('aria-checked', String(!enable))
  await toggle.tap()
  await button(page, enable ? 'Close developer mode panel' : 'Close About').tap()
}

async function simulate(page: Page, time: string, day = 'Wed, Sep 2') {
  await button(page, 'BMApp settings').tap()
  await button(page, 'Developer mode').tap()
  await page.getByLabel('Burn week day').selectOption({ label: day })
  await page.getByLabel('Black Rock City time').fill(time)
  await button(page, 'Set').tap()
  await expect(button(page, 'Reset simulated time')).toBeVisible()
}

test('simulated Now follows elapsed minutes offline across event, venue and Saved schedules', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.install({ time: new Date('2026-07-01T10:00:37Z') })
    await page.goto(site.origin + '/#/explore/2026/R3RNzgtkDY73NyAjhX4t')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await toggleDeveloper(page, true)
    await simulate(page, '12:00')
    const status = page.locator('.simulation-status')
    await expect(status).toContainText('Wed, Sep 2 · 12:00 PM')
    await expect(page.locator('.slot.past')).toHaveCount(2)
    await button(page, 'Save session. Happening now · Ends in 30 minutes').tap()
    await page.clock.fastForward(5 * 60000)
    await expect(status).toContainText('12:05 PM')
    await expect(page.locator('.slot').nth(2)).toContainText('Ends in 25 minutes')
    await page.locator('.detail-intro .link-row').tap()
    const talks = page.locator('.venue-event').filter({ hasText: 'Disorient Talks' })
    await expect(talks).toContainText('Happening now · Ends in 25 minutes')
    await button(page, 'Close details').tap()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    await expect(page.locator('.plan-row')).toContainText('Ends in 25 minutes')
    await page.clock.fastForward(25 * 60000)
    await expect(page.locator('.plan-row.past')).toContainText('Ended just now')
    await button(page, 'Reset simulated time').tap()
    await expect(status).toHaveCount(0)
    await expect(page.locator('.itinerary h3')).toContainText('Wednesday, Sep 2')
    await expect(page.locator('.plan-row.past')).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('browsing is independent of simulated Now, including after sleep and across midnight', async ({
  page,
}) => {
  const site = await serve()
  try {
    const start = Date.parse('2026-07-01T10:00:37Z')
    const wake = async (minutes: number) => {
      await page.clock.setFixedTime(new Date(start + minutes * 60000))
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    }
    await page.clock.setFixedTime(new Date(start))
    await open(page, site.origin)
    await toggleDeveloper(page, true)
    await simulate(page, '12:00')
    await expect(slider(page)).toHaveValue('0')
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await select(page, 12)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'In 3 hours')
    await wake(5)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'In about 3 hours')
    await expect(page.getByRole('heading', { name: 'Starts at 3:00 PM' })).toBeInViewport()
    await expect(page.locator('.result').filter({ hasText: 'EcoMeditation' }).first()).toContainText(
      'Ends in an hour',
    )
    await button(page, 'Switch to Default Time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 3:00 PM')
    await button(page, 'Now').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Wednesday, Sep 2, 12:05 PM')
    await button(page, 'Switch to Playa Time').tap()
    await simulate(page, '23:58')
    await wake(10)
    await expect(page.locator('.simulation-status')).toContainText('Thu, Sep 3 · 12:03 AM')
    await select(page, 1)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'In 12 minutes')
    await toggleDeveloper(page, false)
    await expect(page.locator('.simulation-status')).toHaveCount(0)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday at midnight')
    await button(page, 'Switch to Default Time').tap()
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Sunday, Aug 30, 12:00 AM')
  } finally {
    await site.stop()
  }
})

test('the test clock shows Exodus, resets on request and stays in one guide', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T14:30:00-07:00'))
    await open(page, site.origin)
    await toggleDeveloper(page, true)
    await simulate(page, '23:59', 'Sun, Sep 6')
    await page.clock.setFixedTime(new Date('2026-09-02T14:31:00-07:00'))
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
    const status = page.locator('.simulation-status')
    await expect(status).toContainText('Mon, Sep 7 · 12:00 AM')
    await expect(page.getByText('Explore the week')).toBeVisible()
    await button(page, 'Close Until Next Time').tap()
    await expect(page.locator('.result-info').first()).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('bmapp.greeting.2026'))).toBeNull()
    await button(page, 'Reset simulated time').tap()
    await expect(status).toHaveCount(0)
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Now')
    await simulate(page, '00:00', 'Sun, Aug 30')
    await expect(status).toContainText('Sun, Aug 30 · 12:00 AM')
    await page.context().setOffline(false)
    await open(page, site.origin, 2017)
    await expect(status).toHaveCount(0)
    await simulate(page, '12:00', 'Wed, Aug 30')
    await expect(status).toContainText('Wed, Aug 30 · 12:00 PM')
    await page.reload()
    await page.locator('.status.ready').waitFor()
    await expect(status).toHaveCount(0)
    await button(page, 'BMApp settings').tap()
    await expect(page.getByLabel('Burn week day')).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('a live start stays in place, updating until it ends or the reader refreshes at Now', async ({
  page,
}) => {
  const site = await serve()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.clock.install({ time: new Date('2026-09-02T14:30:00-07:00') })
    await open(page, site.origin)
    const watts = page.locator('.result').filter({ hasText: 'Watts and Harps' }).first()
    await expect.poll(() => first(page)).toBe('Watts and Harps')
    await expect(page.getByRole('heading', { name: 'Starts now' })).toBeInViewport()
    const before = (await watts.boundingBox())!.y
    await page.clock.fastForward(60000)
    await expect(watts).toContainText('Ends in 29 minutes')
    await expect(page.getByRole('heading', { name: 'Underway' })).toBeInViewport()
    expect((await watts.boundingBox())!.y).toBe(before)
    await button(page, 'Refresh at Now').tap()
    await expect(page.getByRole('heading', { name: 'Starts in 29 minutes' })).toBeInViewport()
    await expect.poll(() => first(page)).toBe('EcoMeditation')
    await results(page).evaluate((el) => {
      el.scrollTop -= 2 * el.querySelector('.result')!.clientHeight
    })
    await expect.poll(() => first(page)).toBe('Watts and Harps')
    const soonest = page
      .locator('.result')
      .filter({ hasText: 'Connect Deeper Because It Feels Good' })
      .first()
    await expect(soonest).toBeInViewport()
    await expect(soonest).toContainText('Ends in 14 minutes')
    await page.clock.fastForward(14 * 60000)
    await expect(soonest).toHaveClass(/past/)
    await expect(soonest).toContainText('Ended just now')
    await expect(watts).toContainText('Ends in 15 minutes')
    await expect(page.getByRole('heading', { name: 'Starts in 15 minutes' })).toBeInViewport()
    await button(page, 'Refresh at Now').tap()
    await results(page).waitFor()
    await expect(soonest).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await site.stop()
  }
})

test('opening Sunday coffee pins preview Wednesday during a drag and reset on cancel', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-08-30T00:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await button(page, 'Search').tap()
    await page.getByRole('searchbox').fill('coffee')
    await results(page).waitFor()
    await expect(page.locator('.pin.timed').first()).toBeVisible()
    // The number of stacks varies with screen size. All 87 mapped matches must survive.
    const pins = page.locator('.pin.timed')
    const listings = await pins.evaluateAll((nodes) =>
      nodes.reduce((sum, pin) => {
        const label = pin.getAttribute('aria-label') ?? ''
        return sum + (label.startsWith('Map: ') ? 1 : Number.parseInt(label, 10))
      }, 0),
    )
    expect(listings).toBe(87)
    await expect(pins.locator('b')).toHaveCount(0)
    await expect(pins.locator('.back.far').first()).toBeVisible()
    await expect(page.locator('.pin.underway')).toHaveCount(0)
    await button(page, 'Done searching').tap()
    await button(page, 'Explore by time').tap()
    const bounds = (await slider(page).boundingBox())!
    const drag = await touchTrack(page, bounds)
    await drag('touchStart', 10, 16)
    await drag('touchMove', 10 + ((bounds.width - 20) * 330) / 767, 16)
    await expect(page.locator('.pin.underway').first()).toBeVisible()
    await drag('touchCancel')
    await expect(page.locator('.pin.underway')).toHaveCount(0)
    await expect(slider(page)).toHaveValue('0')
  } finally {
    await site.stop()
  }
})
