<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import {
    Search,
    SlidersHorizontal,
    MapPin,
    Bookmark,
    ArrowDownWideNarrow,
    Clock3,
    X,
    List,
    Maximize2,
    ChevronDown,
    CalendarDays,
    SearchX,
  } from '@lucide/svelte'
  import { initial, type Filters, type Response } from './lib/search.ts'
  import { kinds } from './lib/kinds.ts'
  import {
    active,
    bookmarkId,
    weekday,
    clock,
    fullDay,
    span,
    type Entry,
    type Slot,
    type Catalog,
  } from './lib/catalog.ts'
  import type { Favorite } from './lib/storage.ts'
  import CityMap from './CityMap.svelte'
  import Details from './Details.svelte'
  import TimeBar from './TimeBar.svelte'

  let {
    catalog,
    saved,
    save,
    itinerary,
    id,
    back,
    open,
    explore,
    close,
  }: {
    catalog: Catalog
    saved: Map<string, Favorite>
    save: (entry: Entry, slot?: Slot) => void
    itinerary: boolean
    id?: string
    back: () => void
    open: (entry: Entry) => void
    explore: () => void
    close: () => void
  } = $props()
  const entries = untrack(() => new Map(catalog.entries.map((e) => [e.id, e])))
  const categories = untrack(() =>
    [...new Set(catalog.entries.filter((e) => e.kind === 'event').map((e) => e.category))].sort(),
  )
  let results = $state.raw<Entry[]>([])
  let filters = $state<Filters>({ ...initial })
  let worker: Worker
  let searching = $state(true)
  let broken = $state(false)
  let request = 0
  let searchTimer: ReturnType<typeof setTimeout>
  let filterDialog: HTMLDialogElement
  let choices = $state<string[]>([])
  let input: HTMLInputElement
  let scroller: HTMLDivElement
  let scroll = $state(0),
    height = $state(0)
  let measuredRow = $state(0)
  let rowHeight = $state(113)
  let focus = $state('')
  let layout = $state<'split' | 'map' | 'list'>('split')
  let hovered = $state('')
  let listSize = $state(0)
  $effect(() => {
    // Hidden views have no measured height. Keep the last list window for the map.
    if (height) listSize = height
    if (measuredRow) rowHeight = measuredRow
  })
  let visible = $derived(
    results.slice(Math.floor(scroll / rowHeight), Math.ceil((scroll + listSize) / rowHeight)),
  )
  let from = $derived(Math.max(0, Math.floor(scroll / rowHeight) - 5))
  let until = $derived(Math.ceil((scroll + listSize) / rowHeight) + 5)
  let plans = $derived(
    [...saved.values()].sort((a, b) => (a.slot?.start ?? Infinity) - (b.slot?.start ?? Infinity)),
  )
  let selected = $derived(
    id ? (entries.get(id) ?? plans.find((f) => f.entry.id === id)?.entry) : undefined,
  )
  let pins = $derived(
    id
      ? selected
        ? [selected]
        : []
      : itinerary
        ? Array.from(new Map(plans.map((f) => [f.entry.id, f.entry])).values())
        : visible,
  )
  let filtered = $derived(
    filters.text !== '' ||
      filters.categories.length > 0 ||
      filters.kind !== 'all' ||
      filters.at !== null,
  )

  function init() {
    worker?.terminate()
    broken = false
    worker = new Worker(new URL('./lib/search.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.request !== request) return
      results = data.ids.map((id) => entries.get(id)!)
      searching = false
      scroller.scrollTop = 0
      scroll = 0
      hovered = ''
    }
    worker.onerror = () => {
      broken = true
      searching = false
    }
    worker.postMessage({ entries: catalog.entries })
    query()
  }
  function query() {
    searching = true
    request++
    clearTimeout(searchTimer)
    const run = () => worker.postMessage({ ...$state.snapshot(filters), request })
    if (filters.text.length > 4) searchTimer = setTimeout(run, 70)
    else run()
  }
  onMount(() => {
    init()
    return () => {
      clearTimeout(searchTimer)
      worker.terminate()
    }
  })
  let anchorY = 0
  function gripStart(e: PointerEvent) {
    anchorY = e.clientY
    e.currentTarget instanceof HTMLElement && e.currentTarget.setPointerCapture(e.pointerId)
  }
  function gripEnd(e: PointerEvent) {
    if (Math.abs(e.clientY - anchorY) < 15) return
    layout = e.clientY < anchorY ? 'list' : layout === 'list' ? 'split' : 'map'
    dragged = true
  }
  let dragged = false
  function expandList() {
    if (!dragged) layout = layout === 'list' ? 'split' : 'list'
    dragged = false
  }
  let previousDetail = false
  let previousLayout: typeof layout = 'split'
  let previousTab = untrack(() => itinerary)
  $effect(() => {
    if (id) {
      if (!previousDetail) previousLayout = untrack(() => layout)
      previousDetail = true
      layout = 'split'
    } else if (previousDetail) {
      previousDetail = false
      layout = previousLayout
      void tick().then(() => document.getElementById('row-' + focus)?.focus({ preventScroll: true }))
    }
    if (previousTab !== itinerary) {
      previousTab = itinerary
      layout = previousLayout = 'split'
    }
  })
  function change(partial: Partial<Filters>) {
    Object.assign(filters, partial)
    query()
  }
  function openEntry(e: Entry) {
    if (!id) focus = e.id
    open(e)
  }
  function category(kind: Filters['kind']) {
    change({
      kind,
      categories: [],
      at: kind === 'camp' || kind === 'art' || kind === 'all' ? null : filters.at,
    })
  }
  function setTime(at: number | null) {
    change({ at, kind: at === null ? (filters.categories.length ? 'event' : 'all') : 'event' })
  }
  function key(e: KeyboardEvent) {
    if (
      e.key === '/' &&
      !id &&
      !itinerary &&
      !filterDialog.open &&
      document.activeElement !== input &&
      !document.querySelector('dialog[open]')
    ) {
      e.preventDefault()
      input.focus()
    }
    if (e.key === 'Escape' && !document.querySelector('dialog[open]') && id) back()
  }
  function bookmark(e: Entry) {
    if (e.times && e.times.length > 1) openEntry(e)
    else save(e, e.times?.[0])
  }
</script>

<svelte:window onkeydown={key} />
<main class={['guide', { mapOnly: layout === 'map', listOnly: layout === 'list', detail: !!id }]}>
  <section class="sidebar" aria-label={itinerary ? 'Saved items' : 'Explore'}>
    <div class="grip">
      <button
        aria-label={layout === 'list' ? 'Show map' : 'Expand list'}
        onpointerdown={gripStart}
        onpointerup={gripEnd}
        onclick={expandList}
      >
        <span></span>
      </button>
    </div>
    <div class="explorer" hidden={itinerary} inert={!!id}>
      <div class="tools">
        <div class="searchbox">
          <label>
            <Search size={21} /><input
              aria-label="Search events, camps, art"
              placeholder="Search events, camps, art…"
              type="search"
              bind:this={input}
              value={filters.text}
              oninput={(e) => change({ text: e.currentTarget.value })}
              onkeydown={(e) => {
                if (e.key === 'Enter') input.blur()
              }}
            />
          </label>
          {#if filters.text}<button
              class="icon"
              aria-label="Clear search"
              onclick={() => change({ text: '' })}
            >
              <X size={18} />
            </button>{:else}<kbd>/</kbd>{/if}
          <button
            class={['filter-toggle icon', { on: filters.categories.length > 0 }]}
            aria-label="Filter by event category"
            onclick={() => {
              choices = [...filters.categories]
              filterDialog.showModal()
            }}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
        <div class="chips">
          <button aria-pressed={filters.kind === 'all'} onclick={() => category('all')}>All</button>
          {#each Object.entries(kinds) as [kind, config]}
            {const Icon = $derived(config.icon)}
            <button
              class={kind}
              aria-pressed={filters.kind === kind}
              onclick={() => category(kind as Entry['kind'])}
            >
              <Icon size={17} />{config.name}
            </button>
          {/each}
        </div>
        {#if filters.at !== null || filters.categories.length}
          <div class="applied">
            {#if filters.at !== null}<button onclick={() => setTime(null)}>
                {weekday(filters.at)}
                {clock(filters.at)}
                <X size={14} />
              </button>{/if}
            {#if filters.categories.length}<button onclick={() => change({ categories: [] })}>
                {filters.categories.length === 1
                  ? filters.categories[0]
                  : filters.categories.length + ' categories'}
                <X size={14} />
              </button>{/if}
          </div>
        {/if}
      </div>
      <div class="result-head">
        <h2 aria-live="polite">
          {searching && !results.length
            ? 'Searching…'
            : results.length.toLocaleString('en-US') +
              ' ' +
              (results.length === 1 ? 'result' : 'results')}
        </h2>
        <label class="sorting">
          <ArrowDownWideNarrow size={16} />{filters.sort === 'discover'
            ? filters.text
              ? 'Relevance'
              : filters.at !== null
                ? 'Start time'
                : 'Discover'
            : filters.sort === 'name'
              ? 'Name'
              : 'Start time'}<ChevronDown size={14} />
          <select
            aria-label="Sort results"
            value={filters.sort}
            onchange={(e) => change({ sort: e.currentTarget.value as Filters['sort'] })}
          >
            <option value="discover">{filters.text ? 'Relevance' : 'Discover'}</option><option
              value="name"
            >
              Name
            </option><option value="time">Start time</option>
          </select>
        </label>
      </div>
      <div
        class="results"
        role="list"
        aria-label="Results"
        aria-busy={searching}
        bind:this={scroller}
        bind:clientHeight={height}
        onscroll={() => (scroll = scroller.scrollTop)}
      >
        <div class="measure" bind:clientHeight={measuredRow}></div>
        {#if broken}
          <div class="empty">
            Search could not start.<button class="outline" onclick={init}>Retry search</button>
          </div>
        {:else if !searching && !results.length}
          <div class="empty">
            <SearchX />
            <h2>No matches</h2>
            <p>Try a different search or time.</p>
            {#if filtered}<button class="outline" onclick={() => change(initial)}>
                Clear all filters
              </button>{/if}
          </div>
        {:else}
          <div style:height={results.length * rowHeight + 'px'}>
            <div style:transform={'translateY(' + from * rowHeight + 'px)'}>
              {#each results.slice(from, until) as entry, i (entry.id)}
                {const slot = $derived(
                  filters.at === null
                    ? entry.times?.[0]
                    : entry.times?.find((s) => active(s, filters.at!)),
                )}
                {const Icon = $derived(kinds[entry.kind].icon)}
                {const booked = $derived(
                  entry.times?.length
                    ? entry.times.some((t) => saved.has(bookmarkId(entry.id, t.start)))
                    : saved.has(bookmarkId(entry.id)),
                )}
                <div
                  class={['result', entry.kind, { highlight: hovered === entry.id }]}
                  role="listitem"
                  aria-posinset={from + i + 1}
                  aria-setsize={results.length}
                  onpointerenter={() => (hovered = entry.id)}
                  onpointerleave={() => (hovered = '')}
                >
                  <button
                    class="result-info"
                    id={'row-' + entry.id}
                    onclick={() => openEntry(entry)}
                    onfocus={() => (hovered = entry.id)}
                    onblur={() => (hovered = '')}
                  >
                    <span class="badge"><Icon size={22} /></span>
                    <span class="copy">
                      <span class="eyebrow">{entry.kind === 'event' ? entry.category : entry.kind}</span>
                      <strong>{entry.name}</strong>
                      <span class="metadata">
                        {#if slot}<span><Clock3 />{weekday(slot.start)} {clock(slot.start)}</span><i
                          ></i>{/if}
                        <span><MapPin />{entry.address || 'Location not listed'}</span>
                      </span>
                    </span>
                  </button>
                  <button
                    class={['icon save', { booked }]}
                    aria-label={(entry.times?.length && entry.times.length > 1
                      ? 'Choose times for '
                      : booked
                        ? 'Unsave '
                        : 'Save ') + entry.name}
                    onclick={() => bookmark(entry)}
                  >
                    <Bookmark size={20} fill={booked ? 'currentColor' : 'none'} />
                  </button>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </div>
    {#if itinerary}
      <section class="itinerary" inert={!!id}>
        <h1>My itinerary</h1>
        <p>{catalog.year} · Black Rock City local time</p>
        {#if !plans.length}
          <div class="empty">
            <Bookmark />
            <h2>No saved items yet</h2>
            <p>Bookmark events, camps and art to bring them along offline.</p>
            <button class="primary" onclick={explore}>Explore the playa</button>
          </div>
        {/if}
        {#each plans as plan, i (plan.key)}
          {const e = $derived(entries.get(plan.entry.id) ?? plan.entry)}
          {const heading = $derived(plan.slot ? fullDay(plan.slot.start) : 'Places & unscheduled')}
          {const previous = $derived(plans[i - 1]?.slot)}
          {#if i === 0 || heading !== (previous ? fullDay(previous.start) : 'Places & unscheduled')}<h3>
              <CalendarDays size={17} />{heading}
            </h3>{/if}
          <div class="plan-row {e.kind}">
            <button class="link-row" id={'row-' + e.id + '-' + i} onclick={() => openEntry(e)}>
              <span>
                {#if plan.slot}<b>{span(plan.slot)}</b>{:else}<b>{e.category}</b>{/if}
                <strong>{e.name}</strong>{e.address || 'Location not listed'}
                {#if !entries.has(e.id) || (plan.slot && !e.times?.some((t) => t.start === plan.slot?.start && t.end === plan.slot?.end))}<small>
                    Saved before a schedule change
                  </small>{/if}
              </span>
            </button>
            <button
              class="icon booked"
              aria-label={'Remove ' + e.name}
              onclick={() => save(plan.entry, plan.slot)}
            >
              <Bookmark size={20} fill="currentColor" />
            </button>
          </div>
        {/each}
      </section>
    {/if}
    {#if id}
      {#key id}<Details
          entry={selected}
          {entries}
          {saved}
          open={openEntry}
          {back}
          {close}
          {save}
          at={filters.at}
        />{/key}
    {/if}
  </section>
  <section class="map" aria-label="Black Rock City map">
    <CityMap
      city={catalog.city}
      {pins}
      {selected}
      {hovered}
      {id}
      {entries}
      open={openEntry}
      highlight={(v) => (hovered = v)}
    />
    {#if !id && !itinerary}<TimeBar
        firstDay={catalog.firstDay}
        lastDay={catalog.lastDay}
        at={filters.at}
        change={setTime}
      />{/if}
  </section>
  <button
    class="layout"
    aria-label={layout === 'map' ? 'Show results' : 'Expand map'}
    onclick={() => (layout = layout === 'map' ? 'split' : 'map')}
  >
    {#if layout === 'map'}<List size={17} />Results{:else}<Maximize2 size={17} />{/if}
  </button>
</main>

<dialog bind:this={filterDialog} aria-label="Event filters">
  <div class="dialog-head">
    <h2>Event categories</h2>
    <button class="icon" aria-label="Close filters" onclick={() => filterDialog.close()}><X /></button>
  </div>
  <div class="dialog-content">
    {#each categories as c}
      <label class="choice"><input type="checkbox" value={c} bind:group={choices} />{c}</label>
    {/each}
  </div>
  <div class="dialog-foot">
    <button
      onclick={() => {
        choices = []
        change({ categories: [] })
        filterDialog.close()
      }}
    >
      Clear filters
    </button><button
      class="primary"
      onclick={() => {
        change({ kind: 'event', categories: choices })
        filterDialog.close()
      }}
    >
      Show events
    </button>
  </div>
</dialog>
