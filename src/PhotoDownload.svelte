<script lang="ts">
  import { Image, Download, Trash2, Pause, RefreshCw, Check } from '@lucide/svelte'
  import { album } from './lib/photoLibrary.svelte.ts'
  import type { PhotoPreference } from './lib/photoPreference.svelte.ts'
  let {
    year,
    connected,
    photos,
    removing = $bindable(),
  }: {
    year: number
    connected: boolean
    photos: PhotoPreference
    removing?: number
  } = $props()
  const collection = $derived(album(year))
  const count = $derived(collection.saved.size)
  const total = $derived(collection.total)
  const complete = $derived(count > 0 && count === total && !collection.message)
  const size = $derived(
    collection.bytes < 1e6
      ? Math.ceil(collection.bytes / 1000) + ' KB'
      : (collection.bytes / 1e6).toFixed(1) + ' MB',
  )
  const action = $derived(complete ? 'Refresh' : collection.requested ? 'Resume' : 'Download')
  function download() {
    if (!photos.enabled) photos.set(true)
    if (photos.enabled) void collection.download()
  }
</script>

<div class="photos" role="group" aria-label="{year} photographs">
  <Image size={17} />
  <div class="label">
    <strong>Photographs</strong>
    <small>
      {#if removing === year}Guide stays saved.
      {:else if count || collection.controller || collection.requested}
        {#if complete && !collection.controller}<Check size={13} />{/if}
        {count.toLocaleString()}{total ? '/' + total.toLocaleString() : ''} saved · <b>{size}</b>
      {:else if total}{total.toLocaleString()} photos{/if}
    </small>
  </div>
  {#if removing === year}
    <button onclick={() => (removing = undefined)}>Cancel</button>
    <button
      class="danger"
      onclick={() => {
        removing = undefined
        void collection.remove()
      }}
    >
      Remove photos
    </button>
  {:else if collection.controller}
    <button
      class="outline"
      aria-label="Pause photo download for {year}"
      onclick={() => collection.controller?.abort()}
    >
      <Pause size={15} /> Pause
    </button>
  {:else}
    <button
      class={complete ? 'icon' : 'outline'}
      aria-label="{action} photographs for {year}"
      disabled={!connected}
      onclick={download}
    >
      {#if complete}<RefreshCw size={16} />{:else}<Download size={15} />{action}{/if}
    </button>
    {#if count || collection.requested}
      <button class="icon" aria-label="Remove photographs for {year}" onclick={() => (removing = year)}>
        <Trash2 size={16} />
      </button>
    {/if}
  {/if}
</div>
{#if collection.message || photos.failed}<p role="status">
    {photos.failed ? 'Photo setting unavailable.' : collection.message}
  </p>{/if}

<style>
  .photos {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    margin: 0 0 8px 8px;
    padding: 8px 0 8px 10px;
    border-left: 2px solid var(--line);
    color: var(--secondary);
  }
  .label {
    margin-right: auto;
    min-width: 0;
  }
  strong {
    color: var(--text);
  }
  small {
    display: block;
    font-size: 12px;
    line-height: 1.4;
    margin-top: 3px;
    font-variant-numeric: tabular-nums;
  }
  small :global(svg) {
    vertical-align: middle;
    color: var(--teal);
  }
  b {
    white-space: nowrap;
    color: var(--text);
  }
  button {
    font-size: 13px;
    min-height: 40px;
  }
  button.outline {
    padding: 5px 9px;
    gap: 5px;
  }
  p {
    color: var(--alert);
    font-size: 13px;
  }
  @media (max-width: 420px) {
    .photos {
      margin-left: 0;
      gap: 5px;
      padding-left: 7px;
    }
    .photos > :global(svg) {
      display: none;
    }
    button.outline {
      padding-inline: 6px;
    }
  }
</style>
