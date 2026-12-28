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
      const content = await og(key).first().getAttribute('content')
      expect(content).toMatch(/\S/)
      await expect(twitter(key)).toHaveAttribute('content', content!)
    }

    const images = [
      { path: 'share/bmapp.jpg', width: 1200, height: 630 },
      { path: 'share/bmapp-square.jpg', width: 630, height: 630 },
    ]
    await expect(og('image')).toHaveCount(images.length)
    for (const [i, { path, width, height }] of images.entries()) {
      await expect(og('image').nth(i)).toHaveAttribute('content', root + path)
      await expect(og('image:type').nth(i)).toHaveAttribute('content', 'image/jpeg')
      await expect(og('image:width').nth(i)).toHaveAttribute('content', String(width))
      await expect(og('image:height').nth(i)).toHaveAttribute('content', String(height))
      await expect(og('image:alt').nth(i)).toHaveAttribute('content', /Black Rock City map/)
    }

    // Load both images from this build without making any requests to production.
    for (const { path, width, height } of images) {
      const response = await page.goto(site.origin + '/' + path)
      expect(response?.status()).toBe(200)
      expect(response?.headers()['content-type']).toBe('image/jpeg')
      const size = await page
        .locator('img')
        .evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
      expect(size).toEqual([width, height])
    }
  } finally {
    await site.stop()
  }
})
