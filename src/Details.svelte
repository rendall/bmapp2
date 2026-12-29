<script lang="ts">
  import { onMount } from 'svelte'
  import EntryPhoto from './EntryPhoto.svelte'
  import Share from './Share.svelte'
  import { ArrowLeft, Bookmark, ChevronRight, MapPin, X, CalendarDays, Clock3 } from '@lucide/svelte'
  import { fullDay, span, bookmarkId, type Entry, type Slot } from './lib/catalog.ts'
  import { sessionAt } from './lib/schedule.ts'
  import type { Favorite } from './lib/storage.ts'
  import { categoryOf, type Audience } from './lib/experience.ts'
  import { kinds } from './lib/kinds.ts'
  let {
    year,
    audience,
    entry,
    photoFor,
    entries,
    saved,
    open,
    back,
    close,
    save,
    at,
  }: {
    year: number
    audience: Audience
    entry?: Entry
    photoFor?: (entry: Entry) => Promise<string | undefined>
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
  const photoSource = $derived(entry?.kind === 'event' ? venue : entry)
  let events = $derived(
    Array.from(entries.values())
      .filter((e) => e.venue === entry?.id && entry)
      .sort((a, b) => (a.times?.[0]?.start ?? Infinity) - (b.times?.[0]?.start ?? Infinity)),
  )
  const program = $derived(entry?.program)
  const session = $derived(entry && at !== null ? sessionAt(entry, at) : undefined)
  const schedule = $derived(
    audience === 'kids' || audience === 'exclude'
      ? events.filter((e) => categoryOf(e.category) !== 'Mature')
      : events,
  )
</script>

{#snippet description()}
  {#if entry?.description}<p class="description">{entry.description}</p>{/if}
{/snippet}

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
    {#if entry && entries.has(entry.id)}<Share {entry} {year} />{/if}
    <button class="icon" onclick={close} aria-label="Close details"><X size={20} /></button>
  </div>
  {#if entry}
    {const Icon = $derived(kinds[entry.kind].icon)}
    <div class="detail-body">
      <div class="detail-kind {entry.kind}"><Icon size={20} />{entry.category}</div>
      <div class="detail-intro">
        <h1>{entry.name}</h1>
        {#if photoFor && photoSource}
          {#await photoFor(photoSource) then url}
            {#if url && venue}
              <figure>
                <EntryPhoto {url} name={venue.name} />
                <figcaption>{venue.kind === 'art' ? 'Artwork' : 'Host camp'} · {venue.name}</figcaption>
              </figure>
            {:else if url}
              <EntryPhoto {url} name={entry.name} />
            {/if}
          {/await}
        {/if}
        {#if entry.kind !== 'art'}{@render description()}{/if}
        {#if venue}
          <button class="link-row" onclick={() => open(venue!)}>
            <MapPin size={20} /><span>
              <strong>{venue.name}</strong>{entry.address || 'Location not listed'}
            </span><ChevronRight size={18} />
          </button>
        {/if}
      </div>
      {#if program}
        <div class="program">
          {#if program.tags.length}
            <strong>{program.tags.join(' · ')}</strong>
          {/if}
          <p>
            Based on {program.total} listed {program.total === 1 ? 'event' : 'events'} · {Object.entries(
              program.counts,
            )
              .sort((a, b) => b[1] - a[1])
              .map(([name, n]) => n + ' ' + name)
              .join(', ')}
          </p>
          {#if program.counts.Mature && program.counts.Mature < program.total && !program.tags.includes('Mature')}
            <b>Also hosts mature events</b>
          {/if}
        </div>
      {/if}
      {#if entry.artist}<p>By {entry.artist}</p>{/if}
      {#if entry.hometown}<p>{entry.hometown}</p>{/if}
      {#if !venue}
        <div class="address"><MapPin size={19} />{entry.address || 'Location not listed'}</div>
      {/if}
      {#if !entry.point && entry.address}<p class="fine">
          No verified map position for this address.
        </p>{/if}
      {#if entry.times?.length}
        <h3><CalendarDays size={18} /> Schedule <small>Playa time</small></h3>
        {#each entry.times as t}
          <div class={['slot', { matched: t === session }]}>
            <span>
              <strong>{fullDay(t.start)}</strong>{span(t)}
              {#if t === session && at !== null}
                <b>{t.start > at ? 'Starting soon' : 'On at your selected time'}</b>
              {/if}
            </span>
            {@render favorite(entry, t)}
          </div>
        {/each}
      {:else}
        {#if entry.kind === 'event'}<p>Schedule unavailable</p>{/if}
        {@render favorite(entry)}
      {/if}
      {#if entry.note}<p class="fine">{entry.note}</p>{/if}
      {#if entry.kind === 'art'}{@render description()}{/if}
      {#if events.length}
        <h3><Clock3 size={18} />Events here ({schedule.length})</h3>
        {#if schedule.length < events.length}
          <p class="fine">Mature events are hidden by your experience filter.</p>
        {/if}
        {#each schedule as event}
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

<style>
  .program {
    margin: 12px 0;
    color: #09776c;
    line-height: 1.45;
  }
  .program p {
    font-size: 14px;
  }
  .program b {
    font-size: 14px;
    color: #95471d;
  }
</style>
