import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { serve } from './server.ts'
import index from '../src/lib/tours.json' with { type: 'json' }

const id = 'a2IVI000002j9lx2AA'
const tour = index.years[2026]
const recordings = 'https://raw.githubusercontent.com/**'
const headers = { 'Access-Control-Allow-Origin': '*' }

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

// Serve a silent PCM fixture of the expected length so CI doesn't need
// external recordings or an AAC decoder. Update both integrity checks.
function silentStop(site: Awaited<ReturnType<typeof serve>>, uid: keyof typeof tour = id) {
  const [length, , digest] = tour[uid]
  const wav = Buffer.alloc(+length)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24)
  wav.writeUInt32LE(16000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(wav.length - 44, 40)
  const hash = (data: Buffer) => createHash('sha256').update(data).digest('base64')
  const path = readFileSync('dist/index.html', 'utf8').match(/src="(\/assets\/index-[^"]+\.js)"/)![1]
  const original = readFileSync('dist' + path)
  const script = Buffer.from(original.toString().replace(String(digest), hash(wav)))
  const worker = readFileSync('dist/sw.js', 'utf8').replace(hash(original), hash(script))
  site.state.published.set(path, script)
  site.state.published.set('/sw.js', Buffer.from(worker))
  return wav
}

test('audio is optional, follows playback across navigation and respects removal across restarts', async ({
  page,
  context,
}) => {
  const site = await serve()
  const stop = silentStop(site)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const play = button('Play audio for Resonance Tree')
  const pause = button('Pause audio for Resonance Tree')
  const ready = page.getByRole('button', { name: /Offline ready/ })
  const url = site.origin + '/#/explore/2026/' + id
  // A browser can fire "play" before the play() promise resolves. Keep that
  // window open long enough to check which action the button offers.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = async function () {
      await play.call(this)
      if (!sessionStorage.getItem('holdFirstPlay')) {
        sessionStorage.setItem('holdFirstPlay', 'true')
        await new Promise((resolve) => window.addEventListener('releaseplay', resolve, { once: true }))
      }
    }
  })
  const requests: string[] = []
  await page.route(recordings, async (route) => {
    const req = route.request()
    requests.push(req.url())
    expect(req.headers().referer).toBeUndefined()
    await route.fulfill({ body: stop, headers, contentType: 'audio/mp4' })
  })
  try {
    await page.goto(url)
    await expect(ready).toBeVisible()
    await expect(play).toBeVisible()
    expect(requests).toEqual([])
    await play.tap()
    await page.waitForFunction(() => sessionStorage.getItem('holdFirstPlay') === 'true')
    await expect(button('Cancel audio for Resonance Tree')).toBeVisible()
    await page.evaluate(() => window.dispatchEvent(new Event('releaseplay')))
    await expect(pause).toBeVisible()
    await button('Close details').tap()
    await expect(button('Stop audio')).toBeVisible()
    await pause.tap()
    await expect(play).toBeVisible()
    await expect(button('Stop audio')).toBeVisible()
    await context.setOffline(true)
    await page.goto(url)
    await page.reload()
    await expect(page.getByText('Saved offline', { exact: true })).toBeVisible()
    await play.tap()
    await expect(pause).toBeVisible()
    expect(requests).toHaveLength(1)
    await ready.tap()
    await button('Remove audio tour for 2026').tap()
    await button('Remove audio').tap()
    await expect(button('Remove audio tour for 2026')).toHaveCount(0)
    await button('Close downloads').tap()
    await expect(play).toHaveCount(0)
    await context.setOffline(false)
    await play.tap()
    await expect(pause).toBeVisible()
    expect(requests).toHaveLength(2)
    await context.setOffline(true)
    await page.reload()
    await expect(ready).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Resonance Tree' })).toBeVisible()
    await expect(play).toHaveCount(0)
  } finally {
    await site.stop()
  }
})

test('incomplete audio cannot replace a guide or count toward offline progress', async ({ page }) => {
  const site = await serve()
  const ready = page.getByRole('button', { name: /Offline ready/ })
  const play = page.getByRole('button', { name: 'Play audio for Resonance Tree' })
  await page.route(recordings, (route) =>
    route.fulfill({ body: Buffer.alloc(Number(tour[id][0])), headers }),
  )
  try {
    await page.goto(site.origin + '/#/explore/2026/' + id)
    await expect(ready).toBeVisible()
    await play.tap()
    await expect(page.getByRole('alert')).toContainText('Incomplete recording')
    await ready.tap()
    const group = page.getByRole('group', { name: '2026 art audio tour' })
    await group.getByRole('button', { name: /Download audio tour/ }).tap()
    await expect(page.getByRole('dialog')).toContainText('Incomplete recording')
    await expect(group.getByRole('button', { name: /Remove audio/ })).toHaveCount(0)
    await expect(group).toContainText(Object.keys(tour).length + ' stops')
  } finally {
    await site.stop()
  }
})

test('resuming a tour skips completed stops after reload and removing the guide clears them', async ({
  page,
}) => {
  const site = await serve()
  const first = Object.keys(tour)[0] as keyof typeof tour
  const stop = silentStop(site, first)
  const ready = page.getByRole('button', { name: /Offline ready/ })
  const group = page.getByRole('group', { name: '2026 art audio tour' })
  let release!: () => void
  const otherStops = new Promise<void>((resolve) => {
    release = resolve
  })
  let firstRequests = 0
  let requests = 0
  await page.route(recordings, async (route) => {
    requests++
    const url = route.request().url()
    if (url.endsWith('/' + first + '.m4a')) {
      firstRequests++
      return route.fulfill({ body: stop, headers, contentType: 'audio/mp4' })
    }
    await otherStops
    await route.abort()
  })
  try {
    await page.goto(site.origin + '/#/explore/2026/' + id)
    await ready.tap()
    await group.getByRole('button', { name: /Download audio tour/ }).tap()
    await expect(group).toContainText('1/' + Object.keys(tour).length + ' saved')
    await group.getByRole('button', { name: /Pause audio/ }).tap()
    await expect(group).toContainText('Resume')
    await page.reload()
    await ready.tap()
    const before = requests
    await group.getByRole('button', { name: /Resume audio/ }).tap()
    await expect.poll(() => requests).toBeGreaterThan(before)
    await group.getByRole('button', { name: /Pause audio/ }).tap()
    await expect(group).toContainText('Resume')
    expect(firstRequests).toBe(1)
    await page.getByRole('button', { name: 'Remove 2026', exact: true }).tap()
    await page.getByRole('button', { name: 'Remove guide', exact: true }).tap()
    await page.getByRole('button', { name: 'Download 2026', exact: true }).tap()
    await ready.tap()
    await expect(group).toContainText(Object.keys(tour).length + ' stops')
    await expect(group.getByRole('button', { name: /Remove audio/ })).toHaveCount(0)
  } finally {
    release()
    await site.stop()
  }
})

test('headphones follow listening availability in results and Saved without prefetching', async ({
  page,
  context,
}) => {
  const site = await serve()
  const stop = silentStop(site)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const headphones = page.getByRole('img', { name: 'Audio tour available' })
  const tree = page.locator('.results .art').filter({ hasText: 'Resonance Tree' })
  const other = page
    .locator('.results .art')
    .filter({ has: page.getByText('Resonance', { exact: true }) })
  let requests = 0
  await page.route(recordings, async (route) => {
    requests++
    await route.fulfill({ body: stop, headers, contentType: 'audio/mp4' })
  })
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button('Filters').tap()
    await button('Art').tap()
    await button('Close filters').tap()
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Resonance')
    await expect(tree.locator(headphones)).toBeVisible()
    await expect(other).toBeVisible()
    await expect(other.locator(headphones)).toHaveCount(0)
    await context.setOffline(true)
    await expect(tree.locator(headphones)).toHaveCount(0)
    await context.setOffline(false)
    await expect(tree.locator(headphones)).toBeVisible()
    await button('Save Resonance Tree').tap()
    await tree.locator('.result-info').tap()
    expect(requests).toBe(0)
    await button('Play audio for Resonance Tree').tap()
    await expect(button('Pause audio for Resonance Tree')).toBeVisible()
    await button('Close details').tap()
    await button('Stop audio').tap()
    await context.setOffline(true)
    await expect(tree.locator(headphones)).toBeVisible()
    await page.getByRole('button', { name: /^Saved/ }).tap()
    await expect(page.locator('.itinerary').locator(headphones)).toBeVisible()
    await page.locator('.status.ready').tap()
    await button('Remove audio tour for 2026').tap()
    await button('Remove audio').tap()
    await button('Close downloads').tap()
    await expect(page.locator('.itinerary').locator(headphones)).toHaveCount(0)
    expect(requests).toBe(1)
  } finally {
    await site.stop()
  }
})

test('With audio follows offline availability and never starts a download', async ({
  page,
  context,
}) => {
  const site = await serve()
  const stop = silentStop(site)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  let requests = 0
  await page.route(recordings, async (route) => {
    requests++
    await route.fulfill({ body: stop, headers, contentType: 'audio/mp4' })
  })
  try {
    await page.goto(site.origin + '/#/explore/2026')
    await page.locator('.status.ready').waitFor()
    await button('Filters').tap()
    await button('Art').tap()
    await page.getByLabel('With audio', { exact: true }).check()
    await expect(button('Show 85 artworks')).toBeVisible()
    await context.setOffline(true)
    await expect(button('Show 0 artworks')).toBeVisible()
    await context.setOffline(false)
    await button('Show 85 artworks').tap()
    await button('Search').tap()
    await page.getByRole('searchbox').fill('Resonance Tree')
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await page.locator('.result-info').filter({ hasText: 'Resonance Tree' }).tap()
    expect(requests).toBe(0)
    await button('Play audio for Resonance Tree').tap()
    await expect(button('Pause audio for Resonance Tree')).toBeVisible()
    await button('Close details').tap()
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByText('1 result', { exact: true })).toBeVisible()
    await expect(page.getByText('Resonance Tree', { exact: true })).toBeVisible()
    await page.locator('.status.ready').tap()
    await button('Remove audio tour for 2026').tap()
    await button('Remove audio').tap()
    await button('Close downloads').tap()
    await expect(page.getByText('No audio is saved offline for this guide.')).toBeVisible()
    await context.setOffline(false)
    await expect(page.getByText('85 results', { exact: true })).toBeVisible()
    expect(requests).toBe(1)
  } finally {
    await site.stop()
  }
})
