<script lang="ts">
  import { getAbortSignal, onMount, type Snippet } from 'svelte'
  import type { CardVisit } from './lib/cardHistory.ts'
  import ArtAudio from './ArtAudio.svelte'
  import type { Photo } from './lib/photoLibrary.svelte.ts'
  import EntryPhoto from './EntryPhoto.svelte'
  import Share from './Share.svelte'
  import {
    ArrowLeft,
    Bookmark,
    ChevronRight,
    MapPin,
    Globe,
    Mail,
    X,
    CalendarDays,
    Clock3,
  } from '@lucide/svelte'
  import { bookmarkId, type Entry, type Slot } from './lib/catalog.ts'
  import TimeSwitch from './TimeSwitch.svelte'
  import type { TimeDisplay } from './lib/time.ts'
  import { sessionAt } from './lib/schedule.ts'
  import type { Favorite } from './lib/storage.ts'
  import { campTags, visibleAtVenue, type Audience } from './lib/experience.ts'
  import { relatedPlaces } from './lib/artCamps.ts'
  import { fetchContact } from './lib/contact.ts'
  import type { Torille } from './lib/torille.svelte.ts'
  import { kinds } from './lib/kinds.ts'
  let {
    year,
    address,
    time,
    toggleMode,
    audience,
    entry,
    connected,
    photoFor,
    torille,
    entries,
    saved,
    open,
    back,
    close,
    save,
    at,
    visit,
  }: {
    year: number
    address: Snippet<[entry: Entry]>
    time: TimeDisplay
    toggleMode: () => void
    audience: Audience
    entry?: Entry
    connected: boolean
    photoFor?: (entry: Entry) => Promise<Photo | undefined>
    torille: Torille
    entries: Map<string, Entry>
    saved: Map<string, Favorite>
    open: (e: Entry, t?: Slot) => void
    back: () => void
    close: () => void
    save: (e: Entry, t?: Slot) => void
    visit: CardVisit
    at: number | null
  } = $props()
  let pane: HTMLElement
  onMount(() => {
    pane.scrollTop = visit.initial.scrollTop ?? 0
    pane.focus({ preventScroll: true })
  })
  let venue = $derived(entry?.venue ? entries.get(entry.venue) : undefined)
  const related = $derived(entry ? relatedPlaces(year, entry, entries) : [])
  const contact = $derived(
    connected && (entry?.kind === 'camp' || entry?.kind === 'art')
      ? fetchContact(year, entry.id, getAbortSignal())
      : undefined,
  )
  const photoSource = $derived(entry?.kind === 'event' ? venue : entry)
  let events = $derived(
    Array.from(entries.values())
      .filter((e) => e.venue === entry?.id && entry)
      .sort((a, b) => (a.times?.[0]?.start ?? Infinity) - (b.times?.[0]?.start ?? Infinity)),
  )
  const program = $derived(entry?.program)
  const tags = $derived(entry && program ? campTags(entry, events, audience) : [])
  const session = $derived(
    visit.initial.slot ?? (entry && at !== null ? sessionAt(entry, at) : undefined),
  )
  const schedule = $derived(events.filter((e) => visibleAtVenue(e, audience)))
</script>

{#snippet description()}
  {#if entry?.description}<p class="description">{entry.description}</p>{/if}
{/snippet}

{#snippet favorite(e: Entry, t?: Slot)}
  {const checked = $derived(saved.has(bookmarkId(e.id, t?.start)))}
  <button
    class={['outline', { booked: checked }]}
    aria-pressed={checked}
    aria-label="{checked ? 'Unsave' : 'Save'}{t && time.playa ? ' session.' : ''} {t
      ? time.summary(t)
      : e.name}"
    onclick={() => save(e, t)}
  >
    <Bookmark size={17} fill={checked ? 'currentColor' : 'none'} />{checked ? 'Saved' : 'Save'}
  </button>
{/snippet}
<section
  class="details"
  aria-label="Details"
  bind:this={pane}
  tabindex="-1"
  onscroll={(e) => visit.update({ scrollTop: e.currentTarget.scrollTop })}
  onscrollend={() => visit.flush()}
>
  <div class="detail-controls">
    <button onclick={back}><ArrowLeft size={18} />Back</button>
    {#if entry && entries.has(entry.id)}<Share {entry} {year} />{/if}
    <button class="icon" onclick={close} aria-label="Close details"><X size={20} /></button>
  </div>
  {#if entry}
    {const Icon = $derived(kinds[entry.kind].icon)}
    <div class="detail-body">
      <div class="detail-kind {entry.kind}">
        <Icon size={20} />{entry.category}{entry.activity ? ' · ' + entry.activity : ''}
      </div>
      <div class="detail-intro">
        <h1>{torille.name(entry)}</h1>
        {#if photoFor && photoSource}
          {#await photoFor(photoSource) then photo}
            {#if photo && venue}
              <figure>
                <EntryPhoto {photo} name={venue.name} />
                <figcaption>
                  {venue.kind === 'art' ? 'Artwork' : 'Host camp'} · {torille.name(venue)}
                </figcaption>
              </figure>
            {:else if photo}
              <EntryPhoto {photo} name={entry.name} />
            {/if}
          {/await}
        {/if}
        {#if entry.kind !== 'art'}{@render description()}{/if}
        {#if venue}
          <button class="link-row" onclick={() => open(venue!)}>
            <MapPin size={20} /><span>
              <strong>{torille.name(venue)}</strong>{@render address(entry)}
            </span><ChevronRight size={18} />
          </button>
        {/if}
      </div>
      {#if program}
        <div class="program">
          {#if tags.length}
            <strong>{tags.join(' · ')}</strong>
          {/if}
          <p>
            Based on {program.total} listed {program.unit ?? 'event'}{program.total === 1 ? '' : 's'} · {Object.entries(
              program.counts,
            )
              .sort((a, b) => b[1] - a[1])
              .map(([name, n]) => n + ' ' + name)
              .join(', ')}
          </p>
          {#if (program.counts.Mature || entry.hasUnscheduledMature) && !program.tags.includes('Mature')}
            <b>Also hosts mature events</b>
          {/if}
        </div>
      {/if}
      {#if entry.artist}<p>By {entry.artist}</p>{/if}
      {#if entry.hometown}<p>{entry.hometown}</p>{/if}
      {#if !venue}
        <div class="address"><MapPin size={19} />{@render address(entry)}</div>
      {/if}
      {#if !entry.point && entry.address}<p class="fine">
          No verified map position for this address.
        </p>{/if}
      {#if contact}
        {#await contact then links}
          {#if links?.website || links?.email}
            <div class="contact-links">
              {#if links.website}
                <a href={links.website} title={links.website} target="_blank" rel="noopener noreferrer">
                  <Globe size={17} />Website
                </a>
              {/if}
              {#if links.email}
                <a href={'mailto:' + links.email} title={links.email}>
                  <Mail size={17} />Email
                </a>
              {/if}
            </div>
          {/if}
        {/await}
      {/if}
      {#if entry.kind === 'art'}<ArtAudio {year} {entry} {connected} />{/if}
      {#if entry.times?.length}
        <h3>
          <CalendarDays size={18} /> Schedule <TimeSwitch playa={time.playa} toggle={toggleMode} />
        </h3>
        {#each entry.times as t}
          <div class={['slot', { matched: t.start === session?.start, past: time.ended(t) }]}>
            <span>
              {#if time.playa}
                <strong>{time.start(t)}</strong>{time.end(t)}
              {:else}
                <strong>{time.day(t.start)}</strong>{time.span(t)}{#if time.ended(t)}
                  · Ended{/if}
              {/if}
            </span>
            {@render favorite(entry, t)}
          </div>
        {/each}
      {:else}
        {#if entry.kind === 'event'}<p>Schedule unavailable</p>{/if}
        {@render favorite(entry)}
      {/if}
      {#each related as { place, label } (place.id)}
        {const PlaceIcon = $derived(kinds[place.kind].icon)}
        <button class="link-row related {place.kind}" onclick={() => open(place)}>
          <PlaceIcon size={20} />
          <span>
            <span class="eyebrow">{label}</span>
            <strong>{torille.name(place)}</strong>
            {@render address(place)}
          </span>
          <ChevronRight size={18} />
        </button>
      {/each}
      {#if entry.note}<p class="fine">{entry.note}</p>{/if}
      {#if entry.kind === 'art'}{@render description()}{/if}
      {#if events.length}
        <h3>
          <Clock3 size={18} />Events here ({schedule.length}) <TimeSwitch
            playa={time.playa}
            toggle={toggleMode}
          />
        </h3>
        {#if schedule.length < events.length}
          <p class="fine">Mature events are hidden by your experience filter.</p>
        {/if}
        {#each schedule as event}
          <div class="venue-event">
            <button class="link-row" onclick={() => open(event)}>
              <strong>{event.name}</strong><ChevronRight size={17} />
            </button>
            {#each event.times ?? [] as slot}
              <button
                class={['venue-time', { past: time.ended(slot) }]}
                onclick={() => open(event, slot)}
              >
                {time.summary(slot)}{#if !time.playa && time.ended(slot)}
                  · Ended{/if}
              </button>
            {:else}<p class="fine">Schedule unavailable</p>{/each}
          </div>
        {/each}
      {/if}
    </div>
  {:else}<p class="detail-body">This item isn’t in the selected year.</p>{/if}
</section>

<style>
  .contact-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 24px;
    margin: -6px 0 10px;
  }
  .contact-links a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    gap: 7px;
    color: var(--success);
    font-size: 15px;
    font-weight: 650;
    text-underline-offset: 3px;
  }
  .contact-links a:focus-visible {
    outline: 3px solid var(--focus);
    border-radius: 6px;
  }

  .program {
    margin: 12px 0;
    color: var(--success);
    line-height: 1.45;
  }
  .program p {
    font-size: 14px;
  }
  .program b {
    font-size: 14px;
    color: var(--warning);
  }
</style>
