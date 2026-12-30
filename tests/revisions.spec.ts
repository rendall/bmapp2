import { test, expect, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { serve } from './server.ts'
import type { Edition } from '../src/lib/editions.ts'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
type Site = Awaited<ReturnType<typeof serve>>
function publish(site: Site, versions: Record<number, string>) {
  const catalog: Edition[] = JSON.parse(readFileSync('dist/data/guides.json', 'utf8'))
  for (const e of catalog) {
    if (!versions[e.year]) continue
    e.version = versions[e.year]
    e.majorNote = 'Camp placements are available.'
    const bytes = Buffer.from(readFileSync('dist' + e.url, 'utf8') + '\n')
    e.bytes = bytes.length
    e.sha = createHash('sha256').update(bytes).digest('hex')
    site.state.published.set(e.url, bytes)
  }
  site.state.published.set('/data/guides.json', Buffer.from(JSON.stringify(catalog)))
}
const ready = (p: Page) => p.locator('.status.ready')
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function resume(p: Page) {
  const index = p.waitForResponse('**/data/guides.json')
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await index
}
test('major updates are optional and skipped revisions remain available manually across restarts', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await ready(page).waitFor()
    publish(site, { 2026: '2.0' })
    await resume(page)
    const banner = page.getByRole('complementary', { name: '2026 guide update' })
    await expect(banner).toContainText('Camp placements are available.')
    await button(page, 'Skip').click()
    publish(site, { 2026: '2.3' })
    await page.reload()
    await ready(page).click()
    await button(page, 'Check for updates').click()
    await expect(page.locator('dialog .guide-update')).toContainText('v1.1 → v2.3')
    expect(site.state.count).toBe(1)
    await button(page, 'Close downloads').click()
    await expect(banner).toHaveCount(0)
    publish(site, { 2026: '3.0' })
    await resume(page)
    site.state.failure = 'cut'
    await button(page, 'Update now').click()
    await expect(page.getByRole('alert')).toContainText('is still ready offline')
    await expect(page.locator('dialog .guide-update')).toContainText('v1.1 → v3.0')
    site.state.failure = ''
    await button(page, 'Retry download').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(banner).toHaveCount(0)
    await page.context().setOffline(true)
    await page.reload()
    await ready(page).click()
    await expect(page.locator('.edition').first()).toContainText('v3.0')
    await button(page, 'Check for updates').click()
    await expect(page.getByText(/Couldn’t check guides/)).toBeVisible()
  } finally {
    await site.stop()
  }
})

test('only the open historical guide gets a dot and updating another year preserves the selection', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await ready(page).click()
    await button(page, 'Download 2017').click()
    await expect(page.locator('.year')).toContainText('2017')
    publish(site, { 2026: '1.2', 2017: '1.2', 2018: '2.0' })
    await resume(page)
    await expect(ready(page)).toHaveAccessibleName(/Guide update available/)
    await expect(page.locator('.guide-update:visible')).toHaveCount(0)
    await ready(page).click()
    await expect(page.locator('dialog .guide-update')).toHaveCount(1)
    await button(page, 'Skip').click()
    await page.reload()
    await ready(page).waitFor()
    await expect(ready(page)).not.toHaveClass(/guide-dot/)
    await ready(page).click()
    await button(page, 'Check for updates').click()
    await expect(page.locator('dialog .guide-update')).toHaveCount(2)
    await page.getByLabel('2026 guide update').getByText('Update now').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.year')).toContainText('2017')
    await ready(page).click()
    await expect(page.locator('.edition').first()).toContainText('v1.2')
    await button(page, 'Close downloads').click()
    await page.goto(site.origin)
    await expect(page.locator('.year')).toContainText('2017')
    publish(site, { 2026: '2.0', 2017: '1.3' })
    await resume(page)
    await expect(page.getByRole('complementary', { name: '2026 guide update' })).toContainText('2026')
    await expect(ready(page)).toHaveClass(/guide-dot/)
    await ready(page).click()
    await button(page, 'Remove 2026').click()
    await button(page, 'Remove guide').click()
    await expect(button(page, 'Download 2026')).toBeVisible()
    await page.reload()
    await ready(page).waitFor()
    await expect(page.getByRole('complementary', { name: '2026 guide update' })).toHaveCount(0)
    expect(site.state.count).toBe(3)
  } finally {
    await site.stop()
  }
})

test('an unversioned download opens offline without another download', async ({ page }) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await ready(page).waitFor()
    await page.evaluate(async () => {
      const openDB = indexedDB.open('bmapp')
      await new Promise<void>((resolve, reject) => {
        openDB.onsuccess = () => {
          const db = openDB.result
          const tx = db.transaction('preferences', 'readwrite')
          tx.objectStore('preferences').delete('installed:2026')
          tx.objectStore('preferences').delete('editions')
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      })
    })
    await page.context().setOffline(true)
    await page.reload()
    await ready(page).click()
    await expect(page.locator('.edition').first()).toContainText('v1.1')
    await expect(page.locator('dialog .guide-update')).toHaveCount(0)
    expect(site.state.count).toBe(1)
  } finally {
    await site.stop()
  }
})

test('resetting a guide simulation restores the published update without saving a skip', async ({
  page,
}) => {
  const site = await serve()
  try {
    await page.goto(site.origin)
    await ready(page).waitFor()
    publish(site, { 2026: '3.0' })
    await resume(page)
    const banner = page.getByRole('complementary', { name: '2026 guide update' })
    await expect(banner).toContainText('v1.1 → v3.0')
    await button(page, 'BMApp settings').tap()
    await button(page, 'About BMApp').tap()
    await page.getByRole('switch', { name: 'Developer mode' }).tap()
    await page.getByRole('button', { name: /Major guide/ }).tap()
    await expect(banner).toContainText('v1.1 → v2.0')
    await button(page, 'Skip').tap()
    await button(page, 'BMApp settings').tap()
    await button(page, 'Developer mode').tap()
    await button(page, 'Reset update simulation').tap()
    await button(page, 'Close developer mode panel').tap()
    await expect(banner).toContainText('v1.1 → v3.0')
    await expect(banner).not.toContainText('Simulation')
    expect(await page.evaluate(() => localStorage.getItem('bmapp.skip.2026'))).toBeNull()
    expect(site.state.count).toBe(1)
  } finally {
    await site.stop()
  }
})
