<script lang="ts">
  import { Headphones, Download, Trash2, Check, Pause } from '@lucide/svelte'
  import { tours } from './lib/audio.svelte.ts'
  let {
    year,
    connected,
    removing = $bindable(),
  }: { year: number; connected: boolean; removing?: number } = $props()
  const tour = $derived(tours[year])
  const confirm = $derived(removing === year)
  const pending = $derived(tour.missing.length)
  const count = $derived(tour.tracks.length - pending)
  const size = $derived((tour.remaining / 1e6).toFixed(1) + ' MB')
</script>

<div class="tour" role="group" aria-label="{year} art audio tour">
  <Headphones size={17} />
  <div class="label">
    <strong>Art audio tour</strong>
    <small>
      {#if confirm}Guide stays saved.
      {:else if !pending}<Check size={13} /> Saved offline
      {:else if count || tour.controller}{count}/{tour.tracks.length} saved · {size}
      {:else}{tour.tracks.length} stops · {size}{/if}
    </small>
  </div>
  {#if confirm}
    <button onclick={() => (removing = undefined)}>Cancel</button>
    <button
      class="danger"
      onclick={() => {
        removing = undefined
        void tour.remove()
      }}
    >
      Remove audio
    </button>
  {:else if tour.controller}
    <button
      class="outline"
      aria-label="Pause audio download for {year}"
      onclick={() => tour.controller?.abort()}
    >
      <Pause size={15} /> Pause
    </button>
  {:else}
    {#if pending}
      <button
        class="outline"
        aria-label="{count && tour.requested
          ? 'Resume'
          : 'Download'} audio tour for {year}, {size} remaining"
        disabled={!connected}
        onclick={() => tour.download()}
      >
        <Download size={15} />{count && tour.requested ? 'Resume' : 'Download'}
      </button>
    {/if}
    {#if tour.saved.size}
      <button class="icon" aria-label="Remove audio tour for {year}" onclick={() => (removing = year)}>
        <Trash2 size={16} />
      </button>
    {/if}
  {/if}
</div>
{#if tour.message}<p role="status">{tour.message}</p>{/if}

<style>
  .tour {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    margin: 0 0 10px 8px;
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
    display: flex;
    align-items: center;
    gap: 3px;
    font-size: 12px;
    line-height: 1.35;
    margin-top: 3px;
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
  }
  @media (max-width: 420px) {
    .tour {
      margin-left: 0;
      gap: 5px;
      padding-left: 7px;
    }
    .tour > :global(svg) {
      display: none;
    }
    button.outline {
      padding-inline: 6px;
    }
  }
</style>
