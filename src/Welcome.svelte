<script lang="ts">
  import { Camera, ArrowRight, Search, ChevronRight, Eye, X } from '@lucide/svelte'
  import { tours } from './lib/audio.svelte.ts'
  import type { Audience } from './lib/experience.ts'
  import { album, photoIndex } from './lib/photoLibrary.svelte.ts'
  import TourDownload from './TourDownload.svelte'
  import guides from './catalogs.generated.json'
  let {
    year,
    farewell = false,
    detail = false,
    audience,
    setAudience,
    connected,
    showPhotos,
    setPhotos,
    browse,
    coffee,
    welcome,
  }: {
    year: number
    farewell?: boolean
    detail?: boolean
    audience: Audience
    setAudience: (value: 'all' | 'exclude') => void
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
  const collection = $derived(album(year))
  const tour = $derived(tours[year])
  let links = $state.raw<Promise<Map<string, string>>>()
  let failed = $state(false)
</script>

<article class="greeting" aria-labelledby="greeting-title">
  {#if !detail}
    <button
      class="icon dismiss"
      aria-label={farewell ? 'Close Until Next Time' : 'Close Welcome Home'}
      onclick={browse}
    >
      <X size={20} />
    </button>
  {/if}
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
    <h1 id="greeting-title" tabindex="-1">Welcome Home</h1>
    <p>BMApp is your guide both on and off the playa.</p>
    <p>
      If you like to fiddle and explore on your own, feel free to close this card. You can always get
      back here by tapping the Man.
    </p>
    <p>If you’d like a little orientation, here are a few tips and tricks.</p>
    <section>
      <h2><img src="/mark.svg" alt="" width="20" height="20" /> Settings</h2>
      <p>Tap the BMApp logo in the top left to change how the app looks and behaves.</p>
      <p>
        Want to know more about the app? Scroll all the way to the bottom of Settings and tap
        <strong>About&nbsp;BMApp</strong>.
      </p>
    </section>
    <details>
      <summary><ChevronRight size={18} /> A quick way to get started</summary>
      {#if edition?.welcome}<p>{edition.welcome}</p>{/if}
      <p>Try a search across the week. Tap a pin to see what’s there. A stack means you have choices.</p>
      <button class="outline" onclick={coffee}><Search size={16} /> Find coffee</button>
      <p>
        Pick a time on the timeline. In Filters, choose Underway to see only events in progress then.
      </p>
      <p>
        Hold your finger on the map to set your location and see distances. Tap a bookmark to make a plan
        in Saved.
      </p>
    </details>
    {#if audience === 'exclude' || audience === 'all'}
      <section>
        <h2><Eye size={18} /> Mature events</h2>
        <p role="status">
          {#if audience === 'exclude'}
            I hid mature events so I could show this app to my grandma. Sorry! Do you want to turn them
            all on?
          {:else}
            Your audience is set to Everything, including mature events. You can change it anytime in
            Filters.
          {/if}
        </p>
        <button class="outline" onclick={() => setAudience(audience === 'exclude' ? 'all' : 'exclude')}>
          {#if audience === 'exclude'}
            Click here<span class="sr-only"> to include mature events</span>
          {:else}
            Exclude mature
          {/if}
        </button>
      </section>
    {/if}
    {#if sources.length}
      <section>
        <h2><Camera size={18} /> Photographs</h2>
        <p>Photos for {year} come from</p>
        {#each sources as source}<div class="source">{source}</div>{/each}
        <p>
          Loading a photo shares your IP address and the photo URL with its host. Turning photos on or
          off affects all years.
        </p>
        <div class="photo-actions">
          <button class="outline" onclick={() => (failed = !setPhotos(!showPhotos))}>
            {showPhotos ? 'Turn off photographs' : 'Turn on photographs'}
          </button>
          {#if showPhotos}
            {#if collection.controller}
              <button class="outline" onclick={() => collection.controller?.abort()}>
                Pause photo download
              </button>
            {:else if !collection.complete}
              <button class="outline" disabled={!connected} onclick={() => collection.download()}>
                {collection.requested ? 'Resume photo download' : 'Download all photos for offline use'}
              </button>
            {:else}
              <span role="status">All photos saved offline</span>
            {/if}
          {/if}
        </div>
        {#if showPhotos}
          {#if collection.saved.size || collection.controller || collection.requested}
            <p>{collection.progress} · {collection.size}</p>
          {/if}
          {#if collection.message}<p role="status">{collection.message}</p>
          {:else if !connected && !collection.complete}<p>Connect to download photos.</p>{/if}
        {/if}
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
  button.dismiss {
    float: right;
    margin: -8px -8px 0 8px;
    width: 44px;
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
  .photo-actions {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(130px, 100%), 1fr));
    gap: 8px;
  }
  .photo-actions button {
    margin: 0;
    padding: 8px;
    line-height: 1.3;
    text-wrap: balance;
  }
  .photo-actions span {
    align-self: center;
    color: var(--success);
    font-weight: 700;
    text-align: center;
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
