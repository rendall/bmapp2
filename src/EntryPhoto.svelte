<script lang="ts">
  import { viewPhoto, type Photo } from './lib/photoLibrary.svelte.ts'

  let { photo, name }: { photo: Photo; name: string } = $props()
  let src = $state<string>()
  let loaded = $state(false)

  $effect(() => {
    const source = photo
    const controller = new AbortController()
    let objectURL: string | undefined
    src = undefined
    loaded = false
    viewPhoto(source, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted) src = objectURL = URL.createObjectURL(blob)
      })
      .catch((error) => {
        // Some archives permit display but block cross-origin reads. Keep those
        // photos online-only, using the worker's credential-free image request.
        if (
          error instanceof TypeError &&
          !(source instanceof Blob) &&
          !controller.signal.aborted &&
          navigator.onLine &&
          navigator.serviceWorker?.controller
        )
          src = source.url
      })
    return () => {
      controller.abort()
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
    margin: 12px auto;
    max-width: 100%;
    max-height: min(42dvh, 360px);
    border-radius: 12px;
  }
</style>
