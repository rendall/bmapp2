<script lang="ts">
  import { onMount } from 'svelte'
  import { ArrowLeft, Bookmark, ChevronRight, MapPin, X, CalendarDays, Clock3 } from '@lucide/svelte'
  import { fullDay, span, bookmarkId, type Entry, type Slot } from './lib/catalog.ts'
  import type { Favorite } from './lib/storage.ts'
  import { kinds } from './lib/kinds.ts'
  let {
    entry,
    entries,
    saved,
    open,
    back,
    close,
    save,
    at,
  }: {
    entry?: Entry
    entries: Map<string, Entry>
    saved: Map<string, Favorite>
    open: (e: Entry) => void
    back: () => void
    close: () => void
    save: (e: Entry, t?: Slot) => void
    at: number | null
  } = $props()
  let pane: HTMLElement
  onMount(() => pane.focus({ preventScroll: true }))
  let venue = $derived(entry?.venue ? entries.get(entry.venue) : undefined)
  let events = $derived(
    Array.from(entries.values())
      .filter((e) => e.venue === entry?.id && entry)
      .sort((a, b) => (a.times?.[0]?.start ?? Infinity) - (b.times?.[0]?.start ?? Infinity)),
  )
</script>

{#snippet favorite(e: Entry, t?: Slot)}
  {const checked = $derived(saved.has(bookmarkId(e.id, t?.start)))}
  <button
    class={['outline', { booked: checked }]}
    aria-pressed={checked}
    aria-label={(checked ? 'Unsave ' : 'Save ') + (t ? fullDay(t.start) + ' ' + span(t) : e.name)}
    onclick={() => save(e, t)}
  >
    <Bookmark size={17} fill={checked ? 'currentColor' : 'none'} />{checked ? 'Saved' : 'Save'}
  </button>
{/snippet}
<section class="details" aria-label="Details" bind:this={pane} tabindex="-1">
  <div class="detail-controls">
    <button onclick={back}><ArrowLeft size={18} />Back</button>
    <button class="icon" onclick={close} aria-label="Close details"><X size={20} /></button>
  </div>
  {#if entry}
    {const Icon = $derived(kinds[entry.kind].icon)}
    <div class="detail-body">
      <div class="detail-kind {entry.kind}"><Icon size={20} />{entry.category}</div>
      <h1>{entry.name}</h1>
      {#if entry.artist}<p>By {entry.artist}</p>{/if}
      {#if entry.hometown}<p>{entry.hometown}</p>{/if}
      {#if venue}
        <button class="link-row" onclick={() => open(venue!)}>
          <MapPin size={20} /><span>
            <strong>{venue.name}</strong>{entry.address || 'Location not listed'}
          </span><ChevronRight size={18} />
        </button>
      {:else}
        <div class="address"><MapPin size={19} />{entry.address || 'Location not listed'}</div>
      {/if}
      {#if !entry.point && entry.address}<p class="fine">
          No verified map position for this address.
        </p>{/if}
      {#if entry.times?.length}
        <h3><CalendarDays size={18} /> Schedule <small>Playa time</small></h3>
        {#each entry.times as t}
          <div class={['slot', { active: at !== null && t.start <= at && at < t.end }]}>
            <span><strong>{fullDay(t.start)}</strong>{span(t)}</span>
            {@render favorite(entry, t)}
          </div>
        {/each}
      {:else}
        {#if entry.kind === 'event'}<p>Schedule unavailable</p>{/if}
        {@render favorite(entry)}
      {/if}
      {#if entry.note}<p class="fine">{entry.note}</p>{/if}
      {#if entry.description}<p class="description">{entry.description}</p>{/if}
      {#if events.length}
        <h3><Clock3 size={18} />Events here ({events.length})</h3>
        {#each events as event}
          <button class="link-row" onclick={() => open(event)}>
            <span>
              <strong>{event.name}</strong>
              {#if event.times?.length}{fullDay(event.times[0].start)} · {span(
                  event.times[0],
                )}{:else}Schedule unavailable{/if}
            </span>
            <ChevronRight size={17} />
          </button>
        {/each}
      {/if}
    </div>
  {:else}<p class="detail-body">This item isn’t in the selected year.</p>{/if}
</section>
