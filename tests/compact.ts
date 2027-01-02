import type { Page } from '@playwright/test'

// Exercise the collapsible controls in scenarios that open and close them.
export async function useCompact(page: Page) {
  await page.addInitScript(() => localStorage.setItem('bmapp.interface', 'compact'))
}
