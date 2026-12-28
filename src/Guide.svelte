<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { getAbortSignal, onMount, tick, untrack, type Snippet } from 'svelte'
  import {
    Search,
    Check,
    SlidersHorizontal,
    MapPin,
    Bookmark,
    ArrowDownWideNarrow,
    Clock3,
    X,
    List,
    Maximize2,
    Minimize2,
    PanelRightClose,
    ChevronDown,
    CalendarDays,
    SearchX,
  } from '@lucide/svelte'
  import { initial, type Filters, type Response } from './lib/search.ts'
  import { recurrence, sessionAt, type Section } from './lib/schedule.ts'
  import { kinds } from './lib/kinds.ts'
  import {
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
  import ExperienceFilters from './ExperienceFilters.svelte'
  import { audiences, categoryOf } from './lib/experience.ts'
  import { photoLookup } from './lib/photos.ts'
  import Details from './Details.svelte'
  import TimeBar from './TimeBar.svelte'

  let {
    catalog,
    showPhotos,
    header,
    controlsHidden = $bindable(),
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
    showPhotos: boolean
    header: Snippet<[toolbar?: Snippet]>
    controlsHidden: boolean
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
  const photoFor = $derived(showPhotos ? photoLookup(catalog.year, getAbortSignal()) : undefined)
  const hasProfiles = untrack(() => catalog.entries.some((e) => e.program))
  const activities = untrack(() =>
    [
      ...new Set(
        catalog.entries
          .filter((e) => e.kind === 'event')
          .map((e) => categoryOf(e.category))
          .filter((c) => c !== 'Kid-friendly' && c !== 'Mature'),
      ),
    ].sort(),
  )
  const titles: Record<Section, string> = {
    all: 'Results',
    now: 'Starting now',
    soon: 'Starting soon',
    underway: 'Already underway',
  }
  let results = $state.raw<{ type: Section; entries: Entry[] }[]>([])
  let resultTime = $state<number | null>(null)
  let showSoon = $state(false)
  const grouped = $derived(results.length > 0 && results[0].type !== 'all')
  const resultCount = $derived(
    results.reduce((n, group) => (group.type === 'soon' ? n : n + group.entries.length), 0),
  )
  let filters = $state<Filters>({ ...initial })
  let worker: Worker
  let searching = $state(true)
  let broken = $state(false)
  let request = 0
  let searchTimer: ReturnType<typeof setTimeout>
  let filterDialog: ExperienceFilters
  let experience = $derived(filters.categories.length > 0 || filters.audience !== 'all')
  let summary = $derived(
    [...(filters.audience === 'all' ? [] : [audiences[filters.audience]]), ...filters.categories].join(
      ' · ',
    ),
  )
  let input: HTMLInputElement
  let scroller: HTMLDivElement
  let scroll = $state(0),
    height = $state(0)
  let measuredRow = $state(0)
  let rowHeight = $state(113)
  let focus = $state('')
  let layout = $state<'split' | 'map' | 'list'>('split')
  let minimal = $derived(controlsHidden && layout === 'split' && !id && !itinerary)
  // The same tools live in the header or sidebar, never both.
  const landscape = new MediaQuery(
    '(orientation: landscape) and (min-width: 500px) and (max-height: 520px)',
  )
  const compact = $derived(landscape.current && !id && !itinerary && layout !== 'map')
  let editing = $state(false)
  let searchButton = $state<HTMLButtonElement>()
  $effect(() => {
    if (!compact || minimal) editing = false
  })
  let hovered = $state('')
  let listSize = $state(0)
  $effect(() => {
    // Hidden views have no measured height. Keep the last list window for the map.
    if (height) listSize = height
    // Keep the first visible entry in place when rotation changes the row height.
    if (measuredRow && measuredRow !== rowHeight) {
      // Only the rows resize. A sticky heading scrolls away after its rows.
      const headers = untrack(() =>
        sections.reduce((sum, section) => {
          const start = section.top + (sticky ? section.items.length * rowHeight : 0)
          return sum + Math.max(0, Math.min(headingHeight, scroll - start))
        }, 0),
      )
      const position = (untrack(() => scroll) - headers) / rowHeight
      rowHeight = measuredRow
      void tick().then(() => (scroller.scrollTop = headers + position * rowHeight))
    }
  })
  const headingHeight = $derived(grouped ? 36 : 0)
  const sticky = $derived(grouped && listSize >= rowHeight + headingHeight)
  const sections = $derived.by(() => {
    let top = 0
    return results.map(({ type, entries }) => {
      const items = type === 'soon' && !showSoon ? [] : entries
      const section = { type, top, count: entries.length, items }
      top += headingHeight + items.length * rowHeight
      return section
    })
  })
  // Sticky headings occupy the top of each section while scrolling. Only
  // rows in view drive the map, even though we render a few extra for scrolling.
  const windows = $derived(
    sections.map(({ type, top, count, items }) => {
      const offset = scroll - top - headingHeight
      const first = Math.floor((offset + (sticky ? headingHeight : 0)) / rowHeight)
      const start = Math.min(items.length, Math.max(0, first))
      const end = Math.max(0, Math.ceil((offset + listSize) / rowHeight))
      return { type, title: titles[type], top, count, items, start, end, from: Math.max(0, start - 5) }
    }),
  )
  const visible = $derived(windows.flatMap((g) => g.items.slice(g.start, g.end)))
  function toggleSoon(top: number) {
    // Keep the first upcoming row in reach even if the button was at the bottom.
    const reveal = !showSoon && top + headingHeight + rowHeight > scroll + listSize
    if (reveal || (showSoon && scroll > top)) void tick().then(() => (scroller.scrollTop = top))
    hovered = ''
    showSoon = !showSoon
  }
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
    filters.text !== '' || experience || filters.kind !== 'all' || filters.at !== null,
  )

  function init() {
    worker?.terminate()
    broken = false
    worker = new Worker(new URL('./lib/search.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (data.request !== request) return
      results = data.sections.map(({ type, ids }) => ({
        type,
        entries: ids.map((id) => entries.get(id)!),
      }))
      resultTime = data.at
      showSoon = false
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
  // The split belongs to the guide, independent of which item is open.
  // A full-screen view can always return to the last partial split.
  let guide: HTMLElement
  let sidebar: HTMLElement
  let split = $state<number>()
  let preview = $state<number>()
  const fraction = $derived(preview ?? split)
  let drag: { pointer: number; y: number; start: number; total: number } | undefined
  let dragged = false

  function gripStart(e: PointerEvent) {
    if (landscape.current || !e.isPrimary || e.button !== 0 || drag) return
    const handle = e.currentTarget as HTMLButtonElement
    handle.setPointerCapture(e.pointerId)
    const start = sidebar.getBoundingClientRect().height
    const total = guide.getBoundingClientRect().height
    drag = { pointer: e.pointerId, y: e.clientY, start, total }
    dragged = false
  }
  function gripMove(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return
    const delta = drag.y - e.clientY
    if (!dragged && Math.abs(delta) < 5) return
    dragged = true
    preview = Math.max(0, Math.min(1, (drag.start + delta) / drag.total))
  }
  function resizeList(fraction: number, total: number) {
    // At either edge, avoid leaving a thin strip that can't be used.
    if (fraction * total <= 48) layout = 'map'
    else if ((1 - fraction) * total <= 52) layout = 'list'
    else {
      layout = 'split'
      split = fraction
    }
  }
  function gripEnd(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return
    gripMove(e)
    if (preview !== undefined) resizeList(preview, drag.total)
    cancelGrip(e)
  }
  function cancelGrip(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return
    preview = undefined
    drag = undefined
  }
  function expandList(e: MouseEvent) {
    // Pointer capture can deliver a click after a drag. Always allow keyboard activation.
    if (dragged && e.detail > 0 && !landscape.current) return
    layout = layout === 'list' ? 'split' : 'list'
  }
  function gripKey(e: KeyboardEvent) {
    if (landscape.current || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const total = guide.getBoundingClientRect().height
    const current = sidebar.getBoundingClientRect().height / total
    resizeList(current + (e.key === 'ArrowUp' ? 0.1 : -0.1), total)
  }
  let previousDetail = false
  let previousTab = untrack(() => itinerary)
  $effect(() => {
    // A pin opened from the full map needs a visible panel. Otherwise
    // navigation only changes the contents, including on browser Back.
    if ((id || previousTab !== itinerary) && untrack(() => layout) === 'map') layout = 'split'
    if (!id && previousDetail) {
      void tick().then(() => document.getElementById('row-' + focus)?.focus({ preventScroll: true }))
    }
    previousDetail = !!id
    if (previousTab !== itinerary) {
      previousTab = itinerary
      controlsHidden = false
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
      at: kind === 'camp' || kind === 'art' || kind === 'all' ? null : filters.at,
    })
  }
  function setTime(at: number | null) {
    change({ at, kind: at === null ? 'all' : 'event' })
  }
  function showSearch() {
    controlsHidden = false
    if (layout === 'map') layout = 'split'
    editing = landscape.current
    void tick().then(() => input.focus())
  }
  function finishSearch() {
    if (editing) {
      editing = false
      void tick().then(() => searchButton?.focus({ preventScroll: true }))
    } else input.blur()
  }
  function key(e: KeyboardEvent) {
    if (
      e.key === '/' &&
      !id &&
      !itinerary &&
      document.activeElement !== input &&
      !document.querySelector('dialog[open]')
    ) {
      e.preventDefault()
      showSearch()
    }
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
      if (editing) finishSearch()
      else if (id) back()
      else controlsHidden = false
    }
  }
</script>

<svelte:window onkeydown={key} />
{#snippet grip()}
  <div class="grip">
    <button
      aria-label={layout === 'list' ? 'Show map' : 'Expand list'}
      aria-keyshortcuts={landscape.current ? undefined : 'ArrowUp ArrowDown'}
      title={landscape.current
        ? layout === 'list'
          ? 'Show map'
          : 'Expand list'
        : 'Drag or use the up and down arrows to resize'}
      onpointerdown={gripStart}
      onpointermove={gripMove}
      onpointerup={gripEnd}
      onpointercancel={cancelGrip}
      onlostpointercapture={cancelGrip}
      onkeydown={gripKey}
      onclick={expandList}
    >
      <span></span>
      {#if layout === 'list'}<Minimize2 size={17} />{:else}<PanelRightClose size={18} />{/if}
    </button>
  </div>
{/snippet}
{#snippet tools()}
  <div class="tools">
    {#if compact && !editing}
      <button
        class={['open-search', { on: !!filters.text }]}
        aria-label="Search"
        title={filters.text ? 'Search · ' + filters.text : 'Search'}
        bind:this={searchButton}
        onclick={showSearch}
      >
        <Search size={18} />{#if filters.text}<span>{filters.text}</span>{/if}
      </button>
    {/if}
    <div
      class="searchbox"
      onfocusout={(e) => {
        if (editing && !e.currentTarget.contains(e.relatedTarget as Node | null)) editing = false
      }}
    >
      <label>
        <Search size={21} /><input
          aria-label="Search events, camps, art"
          placeholder="Search events, camps, art…"
          type="search"
          enterkeyhint="search"
          bind:this={input}
          value={filters.text}
          oninput={(e) => change({ text: e.currentTarget.value })}
          onkeydown={(e) => {
            if (e.key === 'Enter' && !e.isComposing) {
              e.preventDefault()
              finishSearch()
            }
          }}
        />
      </label>
      {#if filters.text}<button
          class="icon"
          aria-label="Clear search"
          onpointerdown={(e) => e.preventDefault()}
          onclick={() => {
            change({ text: '' })
            input.focus()
          }}
        >
          <X size={18} />
        </button>{:else}<kbd>/</kbd>{/if}
      {#if editing}
        <button
          class="done-search"
          aria-label="Done searching"
          title="Done searching"
          onpointerdown={(e) => e.preventDefault()}
          onclick={finishSearch}
        >
          <Check size={19} />
        </button>
      {/if}
      <button
        class={['filter-toggle icon', { on: experience }]}
        aria-label="Experience Filters"
        title={experience ? summary : 'Experience Filters'}
        onclick={() => filterDialog.show()}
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
          title={config.name}
          aria-label={config.name}
          aria-pressed={filters.kind === kind}
          onclick={() => category(kind as Entry['kind'])}
        >
          <Icon size={17} /><span>{config.name}</span>
        </button>
      {/each}
    </div>
    {#if filters.at !== null || experience}
      <div class="applied">
        {#if filters.at !== null}<button onclick={() => setTime(null)}>
            {weekday(filters.at)}
            {clock(filters.at)}
            <X size={14} />
          </button>{/if}
        {#if experience}
          <button
            class="clear-experience"
            aria-label="Clear experience filters"
            title={summary}
            onclick={() => change({ categories: [], audience: 'all' })}
          >
            <span>{filters.kind === 'art' ? 'Paused for art · ' : ''}{summary}</span>
            <X size={14} />
          </button>
        {/if}
      </div>
    {/if}
  </div>
  <div class="result-head">
    <h2 aria-live="polite">
      {searching && !results.length
        ? 'Searching…'
        : resultCount.toLocaleString('en-US') +
          ' ' +
          (grouped ? 'active' : resultCount === 1 ? 'result' : 'results')}
    </h2>
    <label class="sorting" title="Sort results">
      <ArrowDownWideNarrow size={16} /><span>
        {filters.sort === 'discover'
          ? filters.text
            ? 'Relevance'
            : 'Discover'
          : filters.sort === 'name'
            ? 'Name'
            : 'Start time'}
      </span><ChevronDown size={14} />
      <select
        aria-label="Sort results"
        value={filters.sort}
        onchange={(e) => change({ sort: e.currentTarget.value as Filters['sort'] })}
      >
        <option value="discover">{filters.text ? 'Relevance' : 'Discover'}</option><option value="name">
          Name
        </option><option value="time">Start time</option>
      </select>
    </label>
  </div>
{/snippet}
{#snippet resultRow(entry: Entry, position: number, count: number)}
  {const slot = $derived(resultTime === null ? entry.times?.[0] : sessionAt(entry, resultTime))}
  {const hint = $derived(slot && resultTime !== null ? recurrence(entry, slot) : '')}
  {const choose = $derived(resultTime === null && (entry.times?.length ?? 0) > 1)}
  {const Icon = $derived(kinds[entry.kind].icon)}
  {const booked = $derived(
    choose
      ? entry.times?.some((t) => saved.has(bookmarkId(entry.id, t.start)))
      : saved.has(bookmarkId(entry.id, slot?.start)),
  )}
  <div
    class={['result', entry.kind, { highlight: hovered === entry.id }]}
    role="listitem"
    aria-posinset={position}
    aria-setsize={count}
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
        <span class="event-line">
          <span class="eyebrow">
            {entry.kind === 'event' ? entry.category : entry.kind}
          </span>
          {#if hint}<span class={['repeat', { last: hint === 'Last chance' }]}>
              {hint}
            </span>{/if}
        </span>
        <strong>{entry.name}</strong>
        <span class="metadata">
          {#if slot}<span><Clock3 />{weekday(slot.start)} {clock(slot.start)}</span><i></i>{/if}
          <span><MapPin />{entry.address || 'Location not listed'}</span>
        </span>
      </span>
    </button>
    <button
      class={['icon save', { booked }]}
      aria-label={(choose ? 'Choose times for ' : booked ? 'Unsave ' : 'Save ') + entry.name}
      onclick={() => (choose ? openEntry(entry) : save(entry, slot))}
    >
      <Bookmark size={20} fill={booked ? 'currentColor' : 'none'} />
    </button>
  </div>
{/snippet}
{#snippet toolbar()}
  <div class={['browse', { editing }]}>
    {@render tools()}
    {@render grip()}
  </div>
{/snippet}

{@render header(compact ? toolbar : undefined)}
<main
  bind:this={guide}
  class={[
    'guide',
    { mapOnly: layout === 'map', listOnly: layout === 'list' && preview === undefined, minimal },
  ]}
>
  <section
    class="sidebar"
    bind:this={sidebar}
    style:--split={fraction === undefined ? undefined : fraction * 100 + '%'}
    aria-label={itinerary ? 'Saved items' : 'Explore'}
  >
    {#if !compact}{@render grip()}{/if}
    <div class="explorer" hidden={itinerary} inert={!!id}>
      {#if !landscape.current}{@render tools()}{/if}
      <div
        class={['results', { sticky }]}
        role={grouped ? 'region' : 'list'}
        style:--heading-height={headingHeight + 'px'}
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
          {#each windows as group (group.type)}
            <div>
              {#if group.type === 'soon'}
                <button
                  class="group-heading soon"
                  aria-label={group.title +
                    ', ' +
                    group.count +
                    (group.count === 1 ? ' event' : ' events') +
                    ' in the next 30 minutes'}
                  aria-expanded={showSoon}
                  onclick={() => toggleSoon(group.top)}
                >
                  {group.title} <span>{group.count}</span> <small>Next 30 min</small><ChevronDown
                    size={16}
                  />
                </button>
              {:else if grouped}
                <h3 class="group-heading">{group.title} <span>{group.count}</span></h3>
              {/if}
              <div
                hidden={!group.items.length}
                role={grouped ? 'list' : undefined}
                aria-label={grouped ? group.title : undefined}
                style:height={group.items.length * rowHeight + 'px'}
              >
                <div style:transform={'translateY(' + group.from * rowHeight + 'px)'}>
                  {#each group.items.slice(group.from, group.end + 5) as entry, i (entry.id)}
                    {@render resultRow(entry, group.from + i + 1, group.count)}
                  {/each}
                </div>
              </div>
            </div>
          {/each}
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
          year={catalog.year}
          audience={itinerary ? 'all' : filters.audience}
          entry={selected}
          {photoFor}
          {entries}
          {saved}
          open={openEntry}
          {back}
          {close}
          {save}
          at={itinerary ? null : resultTime}
        />{/key}
    {/if}
  </section>
  <section class="map" aria-label="Black Rock City map">
    <CityMap
      city={catalog.city}
      timeSlider={compact && minimal && filters.at !== null}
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
        quick={compact && minimal}
        change={setTime}
      />{/if}
  </section>
  <button
    class="layout"
    aria-label={layout === 'map' ? 'Show results' : 'Expand map'}
    title={layout === 'map' ? 'Show results' : 'Expand map'}
    onclick={() => (layout = layout === 'map' ? 'split' : 'map')}
  >
    {#if layout === 'map'}<List size={17} />Results{:else}<Maximize2 size={17} />{/if}
  </button>
</main>

<ExperienceFilters bind:this={filterDialog} {filters} {activities} {hasProfiles} apply={change} />
