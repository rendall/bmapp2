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
    ChevronLeft,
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
  import { listingIcon } from './lib/kinds.ts'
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
    cursor,
    step,
    childRow,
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
    open: (e: Entry, t?: Slot, siblings?: Entry[]) => void
    cursor?: { index: number; count: number }
    step: (delta: number) => void
    childRow?: string
    back: () => void
    close: () => void
    save: (e: Entry, t?: Slot) => void
    visit: CardVisit
    at: number | null
  } = $props()
  let pane: HTMLElement
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  let body = $state<HTMLElement>()
  function moveCard(from: number) {
    if (!body || reduce()) return
    body.getAnimations().forEach((a) => a.cancel())
    body.style.transform = ''
    body.animate([{ transform: 'translateX(' + from + 'px)' }, { transform: 'none' }], {
      duration: 165,
      easing: 'ease-out',
    })
  }
  function cancelSwipe() {
    swipe = undefined
    if (body?.style.transform) moveCard(new DOMMatrixReadOnly(getComputedStyle(body).transform).m41)
  }
  onMount(() => {
    if (visit.initial.direction && body) moveCard(visit.initial.direction * body.clientWidth)
    pane.scrollTop = visit.initial.scrollTop ?? 0
    pane.focus({ preventScroll: true })
    const child = pane.querySelector<HTMLElement>('.current-child')
    if (child) {
      const row = child.getBoundingClientRect()
      const box = pane.getBoundingClientRect()
      if (row.top < box.top + 54 || row.bottom > box.bottom)
        pane.scrollTop += row.top - box.top - Math.max(54, (box.height - row.height) / 2)
    }
  })
  // Horizontal swipes belong to the card. Leave vertical scrolling, native
  // edge navigation, audio scrubbing and multi-touch to the browser.
  let swipe: { id: number; x: number; y: number } | undefined
  function begin(e: TouchEvent) {
    cancelSwipe()
    const finger = e.touches[0]
    if (
      !cursor ||
      e.touches.length !== 1 ||
      finger.clientX < 22 ||
      finger.clientX > innerWidth - 22 ||
      (e.target as Element).closest('input, audio, dialog, img, .tour-player, .detail-controls')
    )
      return
    swipe = { id: finger.identifier, x: finger.clientX, y: finger.clientY }
  }
  // Claim a horizontal drag before Chromium interprets it as a fling and
  // consumes the next tap to stop scrolling. Vertical gestures remain native.
  function watchSwipe(node: HTMLElement) {
    function move(e: TouchEvent) {
      if (!swipe || e.touches.length !== 1) return
      const finger = e.touches[0]
      const dx = Math.abs(finger.clientX - swipe.x),
        dy = Math.abs(finger.clientY - swipe.y)
      if (dy > 10 && dy >= dx) cancelSwipe()
      else if (dx > 6 && dx > dy * 1.6 && e.cancelable) {
        e.preventDefault()
        if (body && !reduce()) {
          body.getAnimations().forEach((a) => a.cancel())
          body.style.transform = 'translateX(' + (finger.clientX - swipe.x) + 'px)'
        }
      }
    }
    node.addEventListener('touchmove', move, { passive: false })
    return () => node.removeEventListener('touchmove', move)
  }
  function finish(e: TouchEvent) {
    const finger = e.changedTouches[0]
    if (!swipe || e.touches.length || finger.identifier !== swipe.id) return
    const dx = finger.clientX - swipe.x,
      dy = finger.clientY - swipe.y
    swipe = undefined
    if (Math.abs(dx) >= 54 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      if (e.cancelable) e.preventDefault()
      const delta = dx < 0 ? 1 : -1
      if (cursor && cursor.index + delta >= 0 && cursor.index + delta < cursor.count) return step(delta)
    }
    cancelSwipe()
  }
  function key(e: KeyboardEvent) {
    if (!(e.target instanceof Element) || !e.target.closest('.details,.card-navigation')) return
    if (
      !cursor ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      (e.target as Element).closest('input,dialog')
    )
      return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
  }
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

<svelte:window onkeydown={key} />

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
  class={['details', { browsing: !!cursor }]}
  {@attach watchSwipe}
  ontouchstart={begin}
  ontouchcancel={cancelSwipe}
  ontouchend={finish}
  aria-label="Details"
  bind:this={pane}
  tabindex="-1"
  aria-describedby={entry ? 'listing-title' : undefined}
  onscroll={(e) => visit.update({ scrollTop: e.currentTarget.scrollTop })}
  onscrollend={() => visit.flush()}
>
  <div class="detail-controls">
    {#if visit.initial.parent}<button onclick={back}><ArrowLeft size={18} />Back</button>{/if}
    {#if entry && entries.has(entry.id)}<Share {entry} {year} />{/if}
    <button class="icon" onclick={close} aria-label="Close details"><X size={20} /></button>
  </div>
  {#if entry}
    {const Icon = $derived(listingIcon(entry))}
    <div class="detail-body" bind:this={body}>
      <div class="detail-kind {entry.kind}">
        <Icon size={20} />{entry.category}{entry.activity ? ' · ' + entry.activity : ''}
      </div>
      <div class="detail-intro">
        <h1 id="listing-title">{torille.name(entry)}</h1>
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
          {const note = $derived(saved.get(bookmarkId(entry.id, t.start))?.note)}
          {#if note}<p class="private-note">My note · {note}</p>{/if}
        {/each}
      {:else}
        {#if entry.kind === 'event'}<p>Schedule unavailable</p>{/if}
        {@render favorite(entry)}
        {const note = $derived(saved.get(bookmarkId(entry.id))?.note)}
        {#if note}<p class="private-note">My note · {note}</p>{/if}
      {/if}
      {#each related as { place, label } (place.id)}
        {const PlaceIcon = $derived(listingIcon(place))}
        <button
          class={['link-row related', place.kind, { 'current-child': childRow === place.id }]}
          onclick={() =>
            open(
              place,
              undefined,
              related.map((r) => r.place),
            )}
        >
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
            <button
              class={['link-row', { 'current-child': childRow === event.id }]}
              onclick={() => open(event, undefined, schedule)}
            >
              <strong>{event.name}</strong><ChevronRight size={17} />
            </button>
            {#each event.times ?? [] as slot}
              <button
                class={['venue-time', { past: time.ended(slot) }]}
                onclick={() => open(event, slot, schedule)}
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
{#if cursor}
  <div role="group" class="card-navigation" aria-label="Browse listings">
    <button disabled={cursor.index === 0} onclick={() => step(-1)}>
      <ChevronLeft size={18} />Previous
    </button>
    <span aria-live="polite" aria-atomic="true">
      {cursor.index + 1} of {cursor.count}<span class="sr-only"> · {entry?.name}</span>
    </span>
    <button disabled={cursor.index === cursor.count - 1} onclick={() => step(1)}>
      Next<ChevronRight size={18} />
    </button>
  </div>
{/if}

<style>
  .details.browsing {
    bottom: 49px;
    touch-action: pan-y pinch-zoom;
  }
  .current-child {
    background: var(--shade);
    box-shadow: inset 3px 0 var(--red);
    padding-inline: 10px;
  }
  .card-navigation {
    position: absolute;
    inset: auto 0 0;
    height: 49px;
    background: var(--paper);
    border-top: 1px solid var(--line);
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding-inline: clamp(4px, 2vw, 16px);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--secondary);
    font-weight: 600;
  }
  .card-navigation button {
    height: 44px;
    touch-action: manipulation;
    gap: 3px;
    color: var(--alert);
    font-size: 14px;
    padding: 0 4px;
    justify-content: start;
  }
  .card-navigation button:last-child {
    justify-content: end;
  }
  .card-navigation button:disabled {
    color: var(--soft);
    opacity: 0.55;
  }
  @container sheet (height < 176px) {
    .card-navigation {
      display: none;
    }
    .details.browsing {
      bottom: 0;
    }
  }
  @media (max-width: 350px) {
    .card-navigation button {
      font-size: 12px;
      gap: 0;
    }
  }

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
