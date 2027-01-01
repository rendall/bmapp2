import { expect, test, type Page } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const mode = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
const root = (page: Page) => page.locator('html')
const disorient = '/share/2026/a1XVI00000FMhww2AD'

test('System follows the device, explicit modes keep the current view and work offline', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(site.origin + disorient)
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    await expect(root(page)).toHaveAttribute('data-mode', 'dark')
    await expect(page.locator('.details h1')).toHaveText('Disorient')
    await button(page, 'Zoom in').tap()
    const map = page.locator('.streets>g')
    const view = await map.getAttribute('transform')
    const details = page.locator('.details')
    await details.evaluate((el) => (el.scrollTop = 800))
    await button(page, 'BMApp settings').tap()
    await expect(mode(page, 'System')).toBeChecked()
    await expect(page.getByRole('radio', { name: /PORNJ/ })).toHaveCount(0)
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(root(page)).toHaveAttribute('data-mode', 'light')
    await mode(page, 'Bioluminescence').tap()
    await page.emulateMedia({ colorScheme: 'dark' })
    await button(page, 'Close settings').tap()
    await expect(root(page)).toHaveAttribute('data-mode', 'bio')
    await expect(map).toHaveAttribute('transform', view!)
    expect(await details.evaluate((el) => el.scrollTop)).toBe(800)
    expect((await page.reload())?.fromServiceWorker()).toBe(true)
    await expect(page.locator('.details h1')).toHaveText('Disorient')
    await expect(root(page)).toHaveAttribute('data-mode', 'bio')
    await button(page, 'BMApp settings').tap()
    await mode(page, 'System').tap()
    await expect(root(page)).toHaveAttribute('data-mode', 'dark')
  } finally {
    await site.stop()
  }
})

test('the share handoff, launch screen before the bundle and feedback honor a saved night mode', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.addInitScript(() => localStorage.setItem('bmapp.mode', 'dark'))
    // Pause on each document before the redirect or Svelte can replace it.
    await page.route('**/share/2026/*', async (route) => {
      const response = await route.fetch()
      await route.fulfill({
        response,
        body: (await response.text()).replace(/<script>location.replace.*?<\/script>/, ''),
      })
    })
    await page.route('**/assets/index-*.js', (route) => route.abort())
    await page.goto(site.origin + disorient)
    const night = 'rgb(7, 5, 5)'
    await expect(page.locator('#open')).toHaveCSS('background-color', night)
    await page.locator('#open').tap()
    await expect(page.locator('#app:empty')).toHaveCSS('background-color', night)
    await page.goto(site.origin + '/feedback')
    await expect(page.locator('body')).toHaveCSS('background-color', night)
  } finally {
    await site.stop()
  }
})

// Hold the actual map at a published city point, using its current scale and offset.
async function mark(page: Page, x: number, y: number, confirm = true) {
  const point = await page.locator('.streets>g').evaluate(
    (el, [x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform((el as SVGGElement).getScreenCTM()!)
      return { x: p.x, y: p.y }
    },
    [x, y],
  )
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  await page.getByRole('dialog', { name: /(Set|Move) your location here\?/ }).waitFor()
  await page.mouse.up()
  await button(page, confirm ? 'Yes' : 'Cancel').tap()
}

for (const [year, choice, scheme, result, x, y] of [
  [2026, 'System', 'light', 'pornj-day', -2423, 1242],
  [2017, 'System', 'dark', 'pornj-night', 2415, -647],
  [2025, 'Bioluminescence', 'light', 'pornj-night', 2479, -326],
] as const) {
  test(`only confirming a location at Disorient unlocks both modes once, offline in ${year}`, async ({
    page,
  }) => {
    const site = await serve()
    try {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto(site.origin + '/#/explore/' + year)
      await page.locator('.status.ready').waitFor()
      await page.context().setOffline(true)
      await button(page, 'BMApp settings').tap()
      await mode(page, choice).tap()
      await button(page, 'Close settings').tap()
      const original = choice === 'System' ? scheme : 'bio'
      const clear = async () => {
        await button(page, 'Your location').tap()
        await button(page, 'Remove').tap()
      }
      if (year === 2026) {
        await mark(page, x, y, false)
        await expect(root(page)).toHaveAttribute('data-mode', original)
        await mark(page, -2401, 1049) // Northwest Mist, about 194 ft away
        await expect(root(page)).toHaveAttribute('data-mode', original)
        await clear()
      }
      await mark(page, x, y)
      await expect(root(page)).toHaveAttribute('data-mode', result)
      await button(page, 'BMApp settings').tap()
      await expect(mode(page, result === 'pornj-day' ? 'PORNJ by day' : 'PORNJ by night')).toBeChecked()
      await mode(page, 'Light').tap()
      await button(page, 'Close settings').tap()
      await clear()
      await mark(page, x, y)
      await expect(root(page)).toHaveAttribute('data-mode', 'light')
      await page.reload()
      await button(page, 'BMApp settings').tap()
      await expect(mode(page, 'Light')).toBeChecked()
      await expect(page.getByRole('radio', { name: /PORNJ/ })).toHaveCount(2)
      if (year === 2026) {
        for (const [width, height] of [
          [320, 640],
          [390, 844],
          [820, 390],
        ]) {
          await page.setViewportSize({ width, height })
          expect(
            await page.locator('.appearance label').evaluateAll((labels) =>
              labels.every((el) => {
                const text = document.createRange()
                text.selectNodeContents(el.lastChild!)
                return text.getClientRects().length === 1 && el.scrollWidth <= el.clientWidth
              }),
            ),
          ).toBe(true)
        }
      }
    } finally {
      await site.stop()
    }
  })
}

test('the mystery button silently resets both PORNJ modes for another visit offline', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const mystery = button(page, 'Does this button even do anything?')
    const choices = page.getByRole('radio', { name: /PORNJ/ })
    await mark(page, -2423, 1242)
    await expect(root(page)).toHaveAttribute('data-mode', 'pornj-night')
    await button(page, 'BMApp settings').tap()
    await expect(mystery).toHaveCount(0)
    await button(page, 'About BMApp').tap()
    await page.getByRole('switch', { name: 'Developer mode' }).tap()
    await mystery.tap()
    await expect(root(page)).toHaveAttribute('data-mode', 'dark')
    await expect(mystery).toBeVisible()
    await button(page, 'Close developer mode panel').tap()
    await page.reload()
    await button(page, 'BMApp settings').tap()
    await expect(mode(page, 'System')).toBeChecked()
    await expect(choices).toHaveCount(0)
    await button(page, 'Close settings').tap()
    await button(page, 'Your location').tap()
    await button(page, 'Remove').tap()
    await mark(page, -2423, 1242)
    await button(page, 'BMApp settings').tap()
    await expect(choices).toHaveCount(2)
    await mode(page, 'Bioluminescence').tap()
    await button(page, 'About BMApp').tap()
    await page.getByRole('switch', { name: 'Developer mode' }).tap()
    await mystery.tap()
    await button(page, 'Close developer mode panel').tap()
    await button(page, 'BMApp settings').tap()
    await expect(mode(page, 'Bioluminescence')).toBeChecked()
    await expect(choices).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('Torille rewards confirmed Finnish camp visits once across offline restarts', async ({
  page,
}, testInfo) => {
  const site = await serve()
  try {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const search = async (text: string) => {
      await button(page, 'Search').tap()
      await page.getByRole('searchbox').fill(text)
      await button(page, 'Done searching').tap()
    }
    await button(page, 'Filters').tap()
    await button(page, 'Camps').tap()
    await button(page, 'Close filters').tap()
    await search('Arctic Court')
    const flags = page.locator('.result-info strong').filter({ hasText: '🇫🇮' })
    const toast = page.locator('.location-hint [lang="fi"]')
    await mark(page, -177, 4715, false)
    await mark(page, 3039, 2132)
    await expect(button(page, 'Your location')).toBeVisible()
    await expect(flags).toHaveCount(0)
    await expect(toast).toHaveCount(0)
    await page.reload()
    await page.locator('.status.ready').waitFor()
    await search('Finland')
    await expect(page.locator('.result-info strong')).toHaveCount(2)
    await mark(page, -177, 4715)
    await expect(toast).toHaveText('🇫🇮 Torille! Perkeleen voima on nyt sinun!')
    await expect(root(page)).toHaveAttribute('data-mode', 'dark')
    await expect(flags).toHaveCount(2)
    await expect(page.locator('.pin.camp b')).toHaveText(['🇫🇮', '🇫🇮'])
    await page.screenshot({ path: testInfo.outputPath('Torille.png') })
    await button(page, 'Zoom in').tap()
    await expect(toast).toBeVisible()
    await button(page, 'Dismiss celebration').tap()
    await expect(toast).toHaveCount(0)
    await flags.filter({ hasText: 'Arctic Court' }).tap()
    await expect(page.locator('.details h1')).toHaveText('Arctic Court 🇫🇮')
    await page.reload()
    await expect(page.locator('.details h1')).toHaveText('Arctic Court 🇫🇮')
    await button(page, 'Close details').tap()
    await search('Finnish')
    await expect(flags).toHaveCount(2)
    await mark(page, 3039, 2132)
    await expect(button(page, 'Your location')).toBeVisible()
    await expect(toast).toHaveCount(0)
    await button(page, 'BMApp settings').tap()
    await button(page, 'About BMApp').tap()
    await page.getByRole('switch', { name: 'Developer mode' }).tap()
    await button(page, 'Does this button even do anything?').tap()
    await expect(flags).toHaveCount(0)
    await expect(page.locator('.pin.camp b').filter({ hasText: '🇫🇮' })).toHaveCount(0)
  } finally {
    await site.stop()
  }
})
