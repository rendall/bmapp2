<script lang="ts">
  import { Camera, ArrowRight, Search, ChevronRight } from '@lucide/svelte'
  import { tours } from './lib/audio.svelte.ts'
  import { photoIndex } from './lib/photoLibrary.svelte.ts'
  import TourDownload from './TourDownload.svelte'
  import guides from './catalogs.generated.json'
  let {
    year,
    farewell = false,
    connected,
    showPhotos,
    setPhotos,
    browse,
    coffee,
    welcome,
  }: {
    year: number
    farewell?: boolean
    connected: boolean
    showPhotos: boolean
    setPhotos: (on: boolean) => boolean
    browse: () => void
    coffee: () => void
    welcome: () => void
  } = $props()
  const edition: { photoOrigins: string[]; welcome?: string; farewell?: string } | undefined = $derived(
    guides.find((g) => g.year === year),
  )
  const sources = $derived(edition?.photoOrigins ?? [])
  const tour = $derived(tours[year])
  let links = $state.raw<Promise<Map<string, string>>>()
  let failed = $state(false)
</script>

<article class="greeting" aria-labelledby="greeting-title">
  <div class="eyebrow">Black Rock City · {year}</div>
  {#if farewell}
    <h1 id="greeting-title">Until Next Time</h1>
    <p>
      The {year} Burn has ended. {edition?.farewell ??
        'Hope teardown goes smoothly and you have a safe Exodus. The city is still here to explore.'}
    </p>
    <button class="primary" onclick={browse}>Explore the week <ArrowRight size={17} /></button>
    <button class="outline" onclick={welcome}>Welcome Home</button>
  {:else}
    <h1 id="greeting-title">Welcome Home</h1>
    <p>
      {edition?.welcome ??
        'Find a cup of coffee, a piece of art, or a camp you’ve always meant to visit. Save a few ideas and leave room for surprises.'}
    </p>
    <button class="primary" onclick={browse}>Explore the city <ArrowRight size={17} /></button>
    <details>
      <summary><ChevronRight size={18} /> A quick way to get started</summary>
      <p>Try a search across the week. Tap a pin to see what’s there. A stack means you have choices.</p>
      <button class="outline" onclick={coffee}><Search size={16} /> Find coffee</button>
      <p>
        Pick a time on the timeline. In Filters, choose Underway to see only events in progress then.
      </p>
      <p>
        Hold your finger on the map to set your location and see distances. Tap a bookmark to make a plan
        in Saved.
      </p>
      <p>Tap the Man anytime to come back here.</p>
    </details>
    {#if sources.length}
      <section>
        <h2><Camera size={18} /> Photographs</h2>
        <p>Want to see photos of camps and art? This year’s photos come from</p>
        {#each sources as source}<div class="source">{source}</div>{/each}
        <p>
          Loading a photo shares your IP address and the photo URL with that site. This setting applies
          to all years. Downloading a whole collection is a separate choice in Offline guides.
        </p>
        <button
          class="outline"
          aria-pressed={showPhotos}
          onclick={() => {
            failed = !setPhotos(!showPhotos)
          }}
        >
          {showPhotos ? 'Turn off photographs' : 'Turn on photographs'}
        </button>
        {#if failed}<p role="status">Couldn’t save the setting. Check device storage.</p>{/if}
        <details
          ontoggle={(e) => {
            if (e.currentTarget.open && connected) links = photoIndex(year, new AbortController().signal)
          }}
        >
          <summary><ChevronRight size={16} /> Full image URLs</summary>
          {#if links}
            {#await links}<p>Getting links…</p>
            {:then items}<textarea
                readonly
                aria-label="Image URLs"
                rows="5"
                value={[...items.values()].join('\n')}></textarea>
            {:catch}<p>Couldn’t get links. Close and reopen to retry.</p>{/await}
          {:else if !connected}<p>Connect to view individual URLs.</p>{/if}
        </details>
      </section>
    {/if}
    {#if tour}
      <section>
        <p>
          Want to hear the stories behind the art? Download the tour while you’re online and listen out
          on the playa.
        </p>
        <TourDownload {year} {connected} />
        {#if !connected && tour.missing.length}<p>Connect to download the remaining audio.</p>{/if}
      </section>
    {/if}
  {/if}
</article>

<style>
  .greeting {
    padding: 18px var(--pad) 36px;
    max-width: 38rem;
    margin: auto;
    overflow-wrap: anywhere;
    line-height: 1.45;
    text-align: left;
    color: var(--text);
    font-size: 15px;
    white-space: normal;
  }
  .eyebrow {
    font-size: 12px;
    color: var(--success);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    font-weight: 800;
  }
  h1 {
    font-size: clamp(25px, 6.6vw, 34px);
    line-height: 1.1;
    letter-spacing: -0.04em;
    margin: 6px 0 10px;
  }
  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 17px;
  }
  p {
    margin: 8px 0 12px;
    color: var(--secondary);
  }
  button {
    font-weight: 700;
    gap: 10px;
    margin: 2px 6px 6px 0;
    min-height: 44px;
  }
  .primary {
    padding-inline: 19px;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    list-style: none;
    font-weight: 700;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  details[open] > summary :global(svg) {
    transform: rotate(90deg);
  }
  section {
    border-top: 1px solid var(--line);
    margin-top: 10px;
    padding-top: 16px;
    font-size: 14px;
  }
  .source {
    font-size: 14px;
    font-weight: 700;
  }
  textarea {
    width: 100%;
    font-size: 16px;
    background: var(--paper);
    color: inherit;
  }
</style>
