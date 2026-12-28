import { expect, test } from '@playwright/test'
import { serve } from './server.ts'

test.use({ javaScriptEnabled: false })

test('shared links expose a complete preview before the app starts', async ({ page }) => {
  const site = await serve()
  try {
    const root = 'https://bmapp2.netlify.app/'
    await page.goto(site.origin + '/')
    const og = (key: string) => page.locator(`head meta[property="og:${key}"]`)
    const twitter = (key: string) => page.locator(`head meta[name="twitter:${key}"]`)
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', root)
    await expect(og('url')).toHaveAttribute('content', root)
    await expect(og('type')).toHaveAttribute('content', 'website')
    await expect(og('site_name')).toHaveAttribute('content', 'BMApp')
    await expect(twitter('card')).toHaveAttribute('content', 'summary_large_image')
    for (const key of ['title', 'description', 'image', 'image:alt']) {
      const content = await og(key).getAttribute('content')
      expect(content).toMatch(/\S/)
      await expect(twitter(key)).toHaveAttribute('content', content!)
    }

    // Fetch the published path from the build under test, never from production.
    const image = new URL((await og('image').getAttribute('content'))!)
    expect(image.href).toBe(root + 'share/bmapp.jpg')
    await expect(og('image:type')).toHaveAttribute('content', 'image/jpeg')
    await expect(og('image:width')).toHaveAttribute('content', '1200')
    await expect(og('image:height')).toHaveAttribute('content', '630')
    const response = await page.goto(site.origin + image.pathname)
    expect(response?.status()).toBe(200)
    expect(response?.headers()['content-type']).toBe('image/jpeg')
    const size = await page
      .locator('img')
      .evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
    expect(size).toEqual([1200, 630])
  } finally {
    await site.stop()
  }
})
