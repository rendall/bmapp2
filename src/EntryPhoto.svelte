<script lang="ts">
  import { onMount } from 'svelte'

  let { url, name }: { url: string; name: string } = $props()
  let src = $state<string>()
  let loaded = $state(false)

  onMount(() => {
    const workers = navigator.serviceWorker
    const controller = new AbortController()
    let objectURL: string | undefined
    // The controlling worker can fetch an ordinary cross-origin image with
    // no-store even when its host doesn't allow reading the bytes via CORS.
    function useWorker() {
      controller.abort()
      src = url
    }
    if (workers?.controller) useWorker()
    else {
      // First visit or no service worker. Keep the same no-store policy.
      workers?.addEventListener('controllerchange', useWorker, { once: true })
      fetch(url, {
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
      })
        .then(async (response) => {
          if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return
          const blob = await response.blob()
          if (controller.signal.aborted) return
          workers?.removeEventListener('controllerchange', useWorker)
          objectURL = URL.createObjectURL(blob)
          src = objectURL
        })
        .catch(() => {})
    }
    return () => {
      controller.abort()
      workers?.removeEventListener('controllerchange', useWorker)
      if (objectURL) URL.revokeObjectURL(objectURL)
    }
  })
</script>

{#if src}
  <img
    {src}
    alt={name}
    referrerpolicy="no-referrer"
    decoding="async"
    fetchpriority="low"
    hidden={!loaded}
    onload={() => (loaded = true)}
    onerror={() => (src = undefined)}
  />
{/if}

<style>
  img:not([hidden]) {
    display: block;
    margin: 20px auto 0;
    max-width: 100%;
    max-height: min(42dvh, 360px);
    border-radius: 12px;
  }
</style>
