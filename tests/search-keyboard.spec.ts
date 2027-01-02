import { expect, test } from '@playwright/test'
import { serve } from './server.ts'
import { useCompact } from './compact.ts'

test.beforeEach(async ({ page }) => useCompact(page))

test.use({ isMobile: true, hasTouch: true })

test('search leaves case to the keyboard across clear, reopen and rotation', async ({ page }) => {
  const site = await serve()
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(site.origin + '/#/explore/2026')
    const field = page.getByRole('searchbox')
    const press = async (name: string) => page.getByRole('button', { name, exact: true }).tap()
    await press('Search')
    await expect(field).toHaveAttribute('autocapitalize', 'none')
    await field.fill('coffee')
    await expect(field).toHaveValue('coffee')
    await press('Clear search')
    await expect(field).toHaveValue('')
    await press('Done searching')
    await press('Search')
    await expect(field).toHaveAttribute('autocapitalize', 'none')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(field).toHaveAttribute('autocapitalize', 'none')
    await field.fill('cOfFeE')
    await expect(field).toHaveValue('cOfFeE')
    await press('Clear search')
    await expect(field).toHaveAttribute('autocapitalize', 'none')
  } finally {
    await site.stop()
  }
})
