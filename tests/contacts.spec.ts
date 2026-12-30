import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true })

const disorient = 'a1XVI00000FMhww2AD'
const websiteOnly = 'a1XVI00000FBFj32AH'
const emailOnly = 'a1XVI00000FBJ3V2AX'
const neither = 'a1XVI00000FBIXF2A5'

test('online camps show only published links in order below the address', async ({ page, context }) => {
  const site = await serve()
  const details = page.locator('.details')
  const website = details.getByRole('link', { name: 'Website' })
  const email = details.getByRole('link', { name: 'Email' })
  const lookups: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/data/contacts/')) lookups.push(req.url())
  })
  const visit = async (id: string) => {
    const response = page.waitForResponse(site.origin + '/data/contacts/2026/' + id)
    await page.goto(site.origin + '/#/explore/2026/' + id)
    const result = await response
    expect(result.headers()['cache-control']).toBe('no-store')
    expect(result.request().headers().referer).toBeFalsy()
    return result.json()
  }
  try {
    await page.goto(site.origin + '/#/explore/2026/a2IVI000002eFtd2AE')
    await page.locator('.status.ready').waitFor()
    await expect(details.locator('h1')).toHaveText('Playa Penguins')
    expect(lookups).toEqual([])
    const contact = await visit(disorient)
    expect(Object.keys(contact).sort()).toEqual(['email', 'website'])
    await expect(website).toHaveAttribute(
      'href',
      'https://wiki.disorient.info/index.php?title=Main_Page',
    )
    await expect(website).toHaveAttribute('rel', /noreferrer/)
    await expect(email).toHaveAttribute('href', 'mailto:' + contact.email)
    const address = (await details.locator('.address').boundingBox())!
    const left = (await website.boundingBox())!
    const right = (await email.boundingBox())!
    expect(left.y).toBeGreaterThanOrEqual(address.y + address.height)
    expect(right.y).toBe(left.y)
    expect(right.x).toBeGreaterThan(left.x + left.width)

    await visit(websiteOnly)
    await expect(website).toBeVisible()
    await expect(email).toHaveCount(0)
    await visit(emailOnly)
    await expect(email).toBeVisible()
    await expect(website).toHaveCount(0)
    expect((await email.boundingBox())!.x).toBe(left.x)
    expect(await visit(neither)).toEqual({})
    await expect(details.locator('.camp-links')).toHaveCount(0)

    await visit(disorient)
    await expect(website).toBeVisible()
    const before = lookups.length
    await context.setOffline(true)
    await expect(details.locator('.camp-links')).toHaveCount(0)
    await page.goto(site.origin + '/#/explore/2026/' + emailOnly)
    await expect(details.locator('h1')).toHaveText('Orphan Asylum')
    await expect(email).toHaveCount(0)
    expect(lookups).toHaveLength(before)
    await context.setOffline(false)
    await expect(email).toBeVisible()
    await expect(website).toHaveCount(0)
    expect(lookups).toHaveLength(before + 1)
  } finally {
    await site.stop()
  }
})

test('a failed contact request leaves the camp readable and a later visit retries', async ({ page }) => {
  const site = await serve()
  try {
    const endpoint = site.origin + '/data/contacts/2026/' + disorient
    await page.route(endpoint, (route) => route.fulfill({ status: 503 }), { times: 1 })
    const failed = page.waitForResponse(endpoint)
    await page.goto(site.origin + '/#/explore/2026/' + disorient)
    expect((await failed).status()).toBe(503)
    await expect(page.locator('.details h1')).toHaveText('Disorient')
    await expect(page.locator('.camp-links')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.camp-links a')).toHaveCount(2)
  } finally {
    await site.stop()
  }
})

test('going offline cancels a pending lookup and reconnecting fetches fresh links', async ({
  page,
  context,
}) => {
  const site = await serve()
  const endpoint = site.origin + '/data/contacts/2026/' + disorient
  try {
    let release!: () => void
    const blocked = new Promise<void>((resolve) => (release = resolve))
    await page.route(
      endpoint,
      async (route) => {
        await blocked
        await route.fulfill({ json: { website: 'https://stale.example.org' } })
      },
      { times: 1 },
    )
    const started = page.waitForRequest(endpoint)
    await page.goto(site.origin + '/#/explore/2026/' + disorient)
    await started
    const aborted = page.waitForEvent('requestfailed', (r) => r.url() === endpoint)
    await context.setOffline(true)
    release()
    await aborted
    await expect(page.locator('.camp-links')).toHaveCount(0)
    await context.setOffline(false)
    await expect(page.getByRole('link', { name: 'Website' })).toHaveAttribute(
      'href',
      /^https:\/\/wiki\.disorient\.info\//,
    )
  } finally {
    await site.stop()
  }
})
