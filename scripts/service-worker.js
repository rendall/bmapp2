// The build supplies version, appVersion, assets and indexHTML. Each build installs in
// isolation and waits for an explicit restart or for all clients to close.
async function installShell() {
  const page = assets.find(({ url }) => url === '/index.html')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(indexHTML))
  const integrity = 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest)))
  if (integrity !== page.integrity) throw new Error('Offline HTML failed its integrity check.')

  const cache = await caches.open(version)
  await cache.addAll(
    assets
      .filter((asset) => asset !== page)
      .map(({ url, integrity }) => new Request(url, { integrity, cache: 'reload' })),
  )
  await cache.put(
    page.url,
    new Response(indexHTML, { headers: { 'Content-Type': 'text/html; charset=UTF-8' } }),
  )
}
self.addEventListener('install', (event) => event.waitUntil(installShell()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('bmapp-') && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (event.data === 'app-version') event.ports[0]?.postMessage(appVersion)
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting())
  if (event.data === 'verify')
    event.waitUntil(
      (async () => {
        try {
          const cache = await caches.open(version)
          const keys = new Set((await cache.keys()).map((key) => new URL(key.url).pathname))
          if (!assets.every((asset) => keys.has(asset.url))) await installShell()
          event.ports[0].postMessage(version)
        } catch {
          event.ports[0].postMessage(false)
        }
      })(),
    )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  // An installed guide can open a shared listing even in airplane mode.
  // Preview crawlers without this worker receive the function's HTML.
  if (request.mode === 'navigate' && url.origin === location.origin) {
    const listing = /^\/share\/(\d{4})\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)
    if (listing) {
      event.respondWith(Response.redirect(url.origin + '/#/explore/' + listing[1] + '/' + listing[2]))
      return
    }
  }
  // Display-only fallback for hosts that block readable fetches. Bypass both
  // Cache Storage and the browser HTTP cache, even for cacheable CDNs.
  if (request.destination === 'image' && url.origin !== location.origin && url.protocol === 'https:') {
    event.respondWith(
      fetch(request, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }),
    )
    return
  }
  if (
    request.method !== 'GET' ||
    url.origin !== location.origin ||
    url.pathname.startsWith('/data/') ||
    /^\/(feedback|share)(?:\/|$)/.test(url.pathname)
  )
    return
  const key = request.mode === 'navigate' ? '/index.html' : url.pathname
  if (!assets.some((a) => a.url === key)) return
  event.respondWith(
    caches.open(version).then(async (cache) => (await cache.match(key)) || fetch(request)),
  )
})
