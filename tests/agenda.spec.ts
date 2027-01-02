import { expect, test } from '@playwright/test'
import { serve } from './server.ts'
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  timezoneId: 'Europe/Helsinki',
})
test('private notes, visits, personal shifts and calendar export work offline', async ({ page }) => {
  const site = await serve()
  try {
    await page.clock.setFixedTime(new Date('2026-09-02T10:00:00-07:00'))
    await page.goto(site.origin + '/#/explore/2026/a1XVI00000Fusl32AB')
    await page.locator('.status.ready').waitFor()
    await page.context().setOffline(true)
    const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap()
    await page.locator('.detail-body button[aria-label^="Save "]').first().tap()
    await tap('Saved 1')
    await tap('Add note')
    await page.getByLabel('Private note on this device').fill('spare goggles')
    await tap('Save note')
    await tap('Plan a visit')
    await tap('Save plan')
    await tap('+ Add plan')
    await page.getByLabel('Title', { exact: true }).fill('Gate shift')
    await page.getByLabel('Start', { exact: true }).fill('23:30')
    await page.getByLabel('End (optional)').fill('02:00')
    await page.getByLabel('Meeting place or address').fill('6 and B')
    await page.getByLabel('Private note on this device').fill('quiet')
    await tap('Save plan')
    await expect(page.locator('.plan-row')).toHaveCount(3)
    await page.reload()
    await expect(page.getByText('spare goggles')).toBeVisible()
    await tap('Agenda')
    await expect(page.locator('.plan-row')).toHaveCount(3)
    await tap('Export day')
    await page.getByLabel('Include personal plans and visits').check()
    const file = page.waitForEvent('download')
    await tap('Save .ics (2)')
    const data = await (await file).createReadStream()
    let text = ''
    for await (const chunk of data) text += chunk
    expect(text).toContain('DTSTART:20260903T063000Z')
    expect(text).toContain('DTEND:20260903T090000Z')
    expect(text).not.toContain('quiet')
    await page.getByRole('dialog').getByText('Close', { exact: true }).tap()
    await page.locator('.plan-row.camp .link-row').tap()
    await expect(page.locator('.detail-body')).toContainText('spare goggles')
  } finally {
    await site.stop()
  }
})
