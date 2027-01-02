<script lang="ts">
  import type { CardVisit, CardPosition, Layout } from './lib/cardHistory.ts'
  import { MediaQuery } from 'svelte/reactivity'
  import { getAbortSignal, onMount, tick, untrack, type Snippet } from 'svelte'
  import {
    Search,
    Check,
    SlidersHorizontal,
    MapPin,
    Bookmark,
    Headphones,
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
    Moon,
  } from '@lucide/svelte'
  import {
    featureLabels,
    initial,
    isPlace,
    isTrip,
    needsOrigin,
    readPreferences,
    savePreferences,
    type Filters,
  } from './lib/filters.ts'
  import { travelLabel } from './lib/reach.ts'
  import type { PreviewQuery, Response } from './lib/search.ts'
  import { inWeek, recurrence, rowStart, sessionAt, type SearchSection } from './lib/schedule.ts'
  import {
    advance,
    landing,
    layoutGroups,
    readingPosition,
    restorePosition,
    windowGroups,
  } from './lib/timeline.ts'
  import { tours } from './lib/audio.svelte.ts'
  import { Torille } from './lib/torille.svelte.ts'
  import { kinds, listingIcon } from './lib/kinds.ts'
  import {
    bookmarkId,
    fullDay,
    active,
    day,
    shortDate,
    weekday,
    type Entry,
    type Point,
    type Slot,
    type Catalog,
  } from './lib/catalog.ts'
  import type { Favorite } from './lib/storage.ts'
  import { clockFormat } from './lib/clockFormat.svelte.ts'
  import CityMap from './CityMap.svelte'
  import { browsing } from './lib/interface.svelte.ts'
  import ActiveFilters from './ActiveFilters.svelte'
  import ExperienceFilters from './ExperienceFilters.svelte'
  import { readAudience, saveAudience, activityOf } from './lib/experience.ts'
  import { photoLookup } from './lib/photoLibrary.svelte.ts'
  import AgendaExport from './AgendaExport.svelte'
  import Welcome from './Welcome.svelte'
  import PlanEditor from './PlanEditor.svelte'
  import { agendaRows, dayOf, gapLength } from './lib/agenda.ts'
  import Details from './Details.svelte'
  import { mapPins } from './lib/mapPins.ts'
  import TimeBar from './TimeBar.svelte'
  import TimeSwitch from './TimeSwitch.svelte'
  import { timeDisplay } from './lib/time.ts'
  import { readMapLocation } from './lib/mapLocation.ts'
  import { distanceLabel, type Units } from './lib/distance.ts'

  let {
    catalog,
    developer,
    units,
    timeMode,
    selectTimeMode,
    connected,
    showPhotos,
    setPhotos,
    openWelcome,
    header,
    controlsHidden = $bindable(),
    saved,
    updatePlan,
    save,
    itinerary,
    id,
    visit,
    back,
    open,
    explore,
    close,
  }: {
    catalog: Catalog
    developer: boolean
    units: Units
    timeMode: 'playa' | 'default' | null
    selectTimeMode: (playa: boolean) => void
    connected: boolean
    showPhotos: boolean
    setPhotos: (enabled: boolean) => boolean
    openWelcome: () => void
    header: Snippet<[toolbar: Snippet | undefined, playa: boolean, clockSettings?: Snippet]>
    controlsHidden: boolean
    saved: Map<string, Favorite>
    updatePlan: (plan: Favorite, remove?: boolean) => Promise<boolean>
    save: (entry: Entry, slot?: Slot) => void
    itinerary: boolean
    id?: string
    visit?: CardVisit
    back: () => void
    open: (entry: Entry, card: CardPosition, replace?: boolean) => void
    explore: () => void
    close: () => void
  } = $props()
  const torille = new Torille()
  const entries = untrack(() => new Map(catalog.entries.map((e) => [e.id, e])))
  let cityMap: CityMap
  let marked = $state.raw(untrack(() => readMapLocation(catalog.year)))
  const photoFor = $derived(
    showPhotos ? photoLookup(catalog.year, connected, getAbortSignal()) : undefined,
  )
  const hasProfiles = untrack(() => catalog.entries.some((e) => e.program))
  const activities = untrack(() =>
    [...new Set(catalog.entries.filter((e) => e.kind === 'event').map(activityOf))].sort(),
  )
  let nextMatch = $state<{ name: string; start: number }>()
  let results = $state.raw<SearchSection[]>([])
  let mapped = $state.raw<Entry[]>([])
  let previewTime = $state<number>()
  let resultTime = $state<number | null>(null)
  const grouped = $derived(results[0]?.start != null)
  const resultCount = $derived(results.reduce((n, group) => n + group.ids.length, 0))
  // The earliest published session in some older guides is on Monday.
  const opening = $derived(
    weekday(catalog.firstDay) === 'Mon' ? catalog.firstDay - day : catalog.firstDay,
  )
  let simulatedOffset = $state<number>()
  let minute = $state(Math.floor(Date.now() / 60000) * 60000)
  const duringBurn = $derived(inWeek(minute, opening, catalog.lastDay))
  // Outside the Burn the timeline browses from its left edge. Relative labels
  // are only meaningful with a live (or deliberately simulated) guide clock.
  const now = $derived(duringBurn ? minute : opening)
  const firstSession = untrack(() =>
    catalog.entries.reduce((t, e) => Math.min(t, e.times?.[0]?.start ?? Infinity), Infinity),
  )
  const phase = $derived(
    minute >= catalog.lastDay + day
      ? 'farewell'
      : minute <= opening || minute < firstSession
        ? 'welcome'
        : undefined,
  )
  const time = $derived(
    timeDisplay(
      now,
      timeMode === null ? duringBurn : timeMode === 'playa',
      clockFormat.use24,
      duringBurn,
    ),
  )
  const toggleMode = () => selectTimeMode(!time.playa)
  const tour = untrack(() => tours[catalog.year])
  const playable = $derived(new Set(tour?.tracks.filter((t) => t.available(connected)).map((t) => t.id)))
  const preferences = $state(readPreferences(activities, !!tour))
  let listOnly = $state(false)
  let showPast = $state(untrack(() => preferences.showPast))
  function sortFor(kind: Filters['kind']) {
    const sort = preferences.sorts[kind]
    return needsOrigin(sort) && !marked ? (kind === 'event' ? 'time' : 'discover') : sort
  }
  let filters = $state<Filters>(
    untrack(() => {
      const kind = preferences.kind ?? (duringBurn ? 'event' : 'all')
      return {
        ...initial,
        kind,
        ongoing: preferences.ongoing,
        features: preferences.features,
        categories: preferences.categories,
        audience: readAudience(),
        sort: sortFor(kind),
      }
    }),
  )
  function countLabel(count: number, kind: Filters['kind'], specific = false, sort = filters.sort) {
    const unit =
      kind === 'event' && sort === 'time'
        ? 'session'
        : specific && kind !== 'all'
          ? kind === 'art'
            ? 'artwork'
            : kind
          : 'result'
    return count.toLocaleString('en-US') + ' ' + unit + (count === 1 ? '' : 's')
  }
  const pausedTime = $derived(isPlace(filters.kind))
  const ongoing = $derived(filters.ongoing && !pausedTime)
  const pastEnabled = $derived(showPast && !ongoing)
  const leftEdge = $derived(pastEnabled ? opening : now)
  const live = $derived(filters.at === now)
  const timePill = $derived(!ongoing && filters.at !== null && !live ? time.compact(filters.at) : '')
  const selectedTime = $derived(filters.at ?? (ongoing ? now : leftEdge))
  const ongoingLabel = $derived('Underway ' + time.underway(selectedTime, duringBurn))
  const mapTime = $derived(previewTime ?? selectedTime)
  const mappedResults = $derived(mapPins(mapped, now, mapTime, pastEnabled, ongoing))
  const projected = $derived(time.playa && selectedTime > now)
  let worker = $state.raw<Worker>()
  let searching = $state(true)
  let broken = $state(false)
  let request = 0
  let searchTimer: ReturnType<typeof setTimeout>
  let filterDialog: ExperienceFilters
  let experience = $derived(filters.categories.length > 0 || filters.features.length > 0)
  const summary = $derived(
    [...filters.features.map((f) => featureLabels[f]), ...filters.categories].join(' · '),
  )
  let input = $state<HTMLInputElement>()
  let scroller: HTMLDivElement
  let scroll = $state(0),
    height = $state(0)
  let measuredRow = $state(0)
  let rowHeight = $state(113)
  let focus = $state('')
  let layout = $state<Layout>(untrack(() => visit?.initial.layout ?? 'split'))
  // The same tools live in the header or sidebar, never both.
  const landscape = new MediaQuery(
    '(orientation: landscape) and (min-width: 500px) and (max-height: 520px)',
  )
  let pendingSort = $state<Filters['sort']>()
  const choosingDistance = $derived(!!pendingSort)
  const pace = $derived(isTrip(filters.sort) ? filters.sort : undefined)
  const compact = $derived(
    !choosingDistance && landscape.current && !id && !itinerary && layout !== 'map',
  )
  const minimal = $derived(controlsHidden && compact && layout === 'split')
  const portrait = new MediaQuery('(orientation: portrait) and (max-width: 900px)')
  const mobile = $derived(landscape.current || portrait.current)
  const expanded = $derived(browsing.expanded)
  const inlineTime = $derived(expanded && !pausedTime && layout !== 'map' && !minimal)
  let picking = $state(false)
  let editing = $state(false)
  let searchButton = $state<HTMLButtonElement>()
  $effect(() => {
    if (!mobile || (expanded && portrait.current) || minimal || id || itinerary || layout === 'map')
      editing = false
    if (expanded || id || itinerary || minimal) picking = false
    if (id || itinerary) pendingSort = undefined
  })
  let hovered = $state('')
  let listSize = $state(0)
  const headingHeight = $derived(grouped ? 36 : 0)
  const sticky = $derived(grouped && listSize >= rowHeight + headingHeight)
  const sections = $derived(layoutGroups(results, rowHeight, headingHeight))
  const target = $derived(landing(sections, resultTime, listSize))
  // Space below a short final group lets its heading reach the top, even
  // when hundreds of earlier sessions are still running.
  const extent = $derived(Math.max(sections.at(-1)?.bottom ?? 0, target + listSize))
  const windows = $derived(windowGroups(sections, scroll, listSize, rowHeight, headingHeight, sticky))
  const visible = $derived.by(() => {
    const rows = new Map<Entry, Slot | undefined>()
    for (const group of windows) {
      for (let i = group.first; i < group.end; i++) {
        const entry = entries.get(group.ids[i])!
        if (!rows.has(entry)) rows.set(entry, slotFor(entry, rowStart(group, i)))
      }
    }
    return rows
  })
  function slotFor(entry: Entry, start: number | null) {
    if (start !== null) return entry.times?.find((s) => s.start === start)
    return sessionAt(entry, resultTime ?? now) ?? entry.times?.at(-1)
  }
  function positionList(y: number) {
    scroll = Math.max(0, Math.min(y, extent - listSize))
    void tick().then(() => {
      if (scroller?.clientHeight) scroller.scrollTop = scroll
    })
  }
  $effect(() => {
    // The full-map view and Saved hide the list. Retain the last window.
    if (height) listSize = height
    if (measuredRow && measuredRow !== rowHeight) {
      untrack(() => {
        const position = readingPosition(sections, scroll, rowHeight)
        rowHeight = measuredRow
        positionList(restorePosition(sections, position, rowHeight) ?? target)
      })
    } else if (height) {
      untrack(() => {
        if (scroller.scrollTop !== scroll) positionList(scroll)
      })
    }
  })
  const days = $derived(
    Array.from({ length: 1 + (catalog.lastDay - opening) / day }, (_, i) => opening + i * day),
  )
  let exporting = $state(false)
  let agenda = $state(false)
  let date = $state<number>()
  const daySelected = $derived(date ?? dayOf(now, opening))
  let editor = $state.raw<{ plan?: Favorite; place?: Entry; center: Point }>()
  function editPlan(plan?: Favorite, place?: Entry) {
    editor = { plan, place, center: cityMap.centerPoint() }
  }
  let noting = $state.raw<Favorite>()
  let draftNote = $state('')
  let plans = $derived(
    [...saved.values()].sort((a, b) => (a.slot?.start ?? Infinity) - (b.slot?.start ?? Infinity)),
  )

  const blocks = $derived(agendaRows(plans, daySelected))
  const shownPlans = $derived(agenda ? plans.filter((p) => !p.slot || blocks.has(p.key)) : plans)
  let selected = $derived(
    id ? (entries.get(id) ?? plans.find((f) => f.entry.id === id)?.entry) : undefined,
  )
  let pins = $derived(
    id
      ? selected
        ? [selected]
        : []
      : itinerary
        ? Array.from(new Map(shownPlans.map((f) => [f.entry.id, f.entry])).values())
        : mappedResults.pins,
  )
  const hasTags = $derived(experience || filters.kind !== 'all' || !!timePill || pastEnabled || ongoing)
  const hasPills = $derived(filters.text !== '' || hasTags)
  const filtered = $derived(hasPills || live)
  const greetingKey = untrack(() => 'bmapp.greeting.' + catalog.year)
  function lastGreeting() {
    try {
      return localStorage.getItem(greetingKey) ?? undefined
    } catch {
      return undefined
    }
  }
  let skipped = $state<string | undefined>(lastGreeting())
  let openingStop = $state(false)
  const welcomeDetail = $derived(id === 'welcome-home')
  const bookend = $derived(
    !id &&
      !itinerary &&
      !choosingDistance &&
      !editing &&
      previewTime === undefined &&
      (openingStop ||
        (phase &&
          skipped !== phase &&
          !filters.text &&
          !ongoing &&
          !experience &&
          !pausedTime &&
          filters.sort === 'time' &&
          (filters.at === null || live) &&
          (!visit?.initial.defaultList || simulatedOffset !== undefined))),
  )
  const goodbye = $derived(phase === 'farewell' && !openingStop)
  function rememberGreeting(value: 'welcome' | 'farewell') {
    try {
      localStorage.setItem(greetingKey, value)
    } catch {
      /* Session only. */
    }
  }
  // The farewell is a one-time sign-off for this guide. Remember it on
  // display for reloads, but leave the current card up until the user moves on.
  let sawFarewell = false
  $effect(() => {
    if (!bookend && sawFarewell) {
      skipped = 'farewell'
      sawFarewell = false
    } else if (bookend && goodbye && height && !sawFarewell) {
      if (simulatedOffset === undefined) rememberGreeting('farewell')
      sawFarewell = true
    }
  })
  function leaveGreeting() {
    if (phase && simulatedOffset === undefined && skipped !== phase && !sawFarewell)
      rememberGreeting(phase)
    skipped = phase
    openingStop = false
  }
  function browseCity(coffee = false) {
    leaveGreeting()
    if (layout === 'map') setLayout('split')
    if (welcomeDetail) {
      if (itinerary) explore()
      else close()
    }
    if (coffee)
      change({ text: 'coffee', kind: 'event', at: null, categories: [], features: [], ongoing: false })
    else if (!id) positionList(target)
  }
  function atMan() {
    if (layout === 'map') setLayout('split')
    if (welcomeDetail || (bookend && !goodbye)) {
      const pane = welcomeDetail ? document.querySelector<HTMLElement>('.welcome-detail') : scroller
      pane?.scrollTo({ top: 0 })
      pane?.querySelector<HTMLElement>('#greeting-title')?.focus({ preventScroll: true })
    } else openWelcome()
  }

  // The results stay mounted underneath cards. Only restore their offset
  // on a reload of the same default list, never after a new search or at Now.
  const resumeList = untrack(() =>
    !id && !itinerary && visit?.initial.defaultList ? visit.initial.scrollTop : undefined,
  )
  function scrollResults() {
    scroll = scroller.scrollTop
    if (!bookend && !id && !itinerary && scroller.clientHeight) {
      visit?.update({
        scrollTop: scroll,
        defaultList: !duringBurn && !filtered && filters.sort === 'time',
      })
    }
  }

  function init() {
    worker?.terminate()
    broken = false
    worker = new Worker(new URL('./lib/search.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if ('finnishCamps' in data) {
        torille.camps = data.finnishCamps.map((id) => entries.get(id)!)
        return
      }
      if ('ends' in data) {
        if (data.request === previewRequest) {
          previewEnds = data.ends
          previewStarts = data.starts
        }
        return
      }
      if (data.request !== request) return
      const position =
        preserveScroll && Math.abs(scroll - target) > 1
          ? readingPosition(sections, scroll, rowHeight)
          : undefined
      results = data.sections
      nextMatch = data.next
      mapped = data.mapIds.map((id) => entries.get(id)!)
      resultTime = data.at
      searching = false
      const resume = data.request === 1 && !duringBurn ? resumeList : undefined
      // Welcome Home shares this scroller. Changing Audience there should
      // refresh the results without moving the reader away from the tip.
      if (!bookend) positionList(resume ?? restorePosition(sections, position, rowHeight) ?? target)
      hovered = ''
    }
    worker.onerror = () => {
      broken = true
      searching = false
    }
    worker.postMessage({ entries: catalog.entries })
    query()
  }
  // The set can change without a filter edit when connectivity or offline audio changes.
  let queriedAudio: Set<string> | undefined
  $effect(() => {
    if (filters.features.includes('audio') && playable !== queriedAudio) untrack(() => query(true))
  })
  let preserveScroll = false
  function query(keepPosition = false) {
    preserveScroll = keepPosition
    searching = true
    request++
    clearTimeout(searchTimer)
    queriedAudio = filters.features.includes('audio') ? playable : undefined
    // Keep the time for the return to events. Places have no schedule.
    const run = () =>
      worker?.postMessage({
        ...$state.snapshot(filters),
        audioIds: queriedAudio,
        pastThrough: pastEnabled ? now : undefined,
        origin: needsOrigin(filters.sort) ? marked : undefined,
        at: pausedTime ? null : ongoing || pace || filters.sort === 'time' ? selectedTime : filters.at,
        request,
      })
    if (filters.text.length > 4) searchTimer = setTimeout(run, 70)
    else run()
  }
  function advanceTimeline() {
    const next = advance(results, selectedTime)
    if (next === results) return
    const position = readingPosition(sections, scroll, rowHeight)
    results = next
    positionList(restorePosition(sections, position, rowHeight) ?? target)
  }

  // This offset lives only as long as this guide. A change to Now jumps the
  // timeline to it, but a normal tick must leave a future selection alone.
  function simulate(at?: number) {
    sawFarewell = false
    skipped = at === undefined ? lastGreeting() : undefined
    openingStop = false
    simulatedOffset = at === undefined ? undefined : at - Date.now()
    refreshClock(true)
  }
  $effect(() => {
    if (!developer && simulatedOffset !== undefined) untrack(() => simulate())
  })

  // Refresh at minute boundaries and immediately after waking from sleep.
  let minuteTimer: ReturnType<typeof setTimeout>
  function refreshClock(jump = false) {
    clearTimeout(minuteTimer)
    const real = Date.now()
    const timestamp = real + (simulatedOffset ?? 0)
    const wasDuringBurn = duringBurn
    const previous = selectedTime
    const wasLive = live
    minute = Math.floor(timestamp / 60000) * 60000
    if (jump || wasDuringBurn !== duringBurn) openingStop = false
    if (!wasDuringBurn && duringBurn && !filtered && !preferences.kind) {
      change({ at: minute, kind: 'event' }, false)
    } else if (wasDuringBurn && !duringBurn) {
      // Reset the automatic live view, keeping a deliberate selection of places.
      change({ at: null, kind: wasLive && !preferences.kind ? 'all' : filters.kind }, false)
    } else if (jump) {
      change({ at: now }, false)
    } else if (duringBurn) {
      if (wasLive || (filters.at !== null && filters.at < leftEdge)) filters.at = minute
      if (previous !== selectedTime && !pausedTime) {
        if (!ongoing && filters.sort === 'time') advanceTimeline()
        else query(true)
      }
    }
    minuteTimer = setTimeout(refreshClock, 60000 - (timestamp % 60000))
  }
  const timeKey = untrack(() => 'bmapp.timeline.' + catalog.year)
  function rememberTime(at: number | null) {
    try {
      if (at === null || at === now) localStorage.removeItem(timeKey)
      else localStorage.setItem(timeKey, String(at))
    } catch {
      /* The current session still works without storage. */
    }
  }
  onMount(() => {
    if (duringBurn) filters.at = minute
    try {
      const chosen = Number(localStorage.getItem(timeKey))
      if (chosen && chosen >= leftEdge && chosen < catalog.lastDay + day) filters.at = chosen
      else rememberTime(null)
    } catch {
      /* Use the normal opening view. */
    }
    init()
    refreshClock()
    return () => {
      clearTimeout(searchTimer)
      clearTimeout(minuteTimer)
      worker?.terminate()
    }
  })
  // New cards inherit the divider. Back and Forward restore each visit's
  // split before the details pane measures its scroll range.
  // Start with room for the controls, a heading and one result. Once the
  // reader chooses a split, only the handle needs guaranteed space.
  const gripHeight = 44
  const initialSheet = $derived(
    gripHeight + 86 + 36 + 96 + (expanded && !id && !itinerary ? 48 + (inlineTime ? 78 : 0) : 0),
  )
  let guide: HTMLElement
  let sidebar: HTMLElement
  let split = $state<number | undefined>(untrack(() => visit?.initial.split))
  let preview = $state<number>()
  const fraction = $derived(preview ?? split)
  let drag: { pointer: number; y: number; start: number; total: number } | undefined
  let dragged = false

  $effect.pre(() => {
    // History navigation can happen while the pointer is still held down.
    // Discard the old gesture and ignore the click on eventual release.
    if (drag) {
      drag = undefined
      preview = undefined
      dragged = true
    }
    if (visit && id) {
      layout = visit.initial.layout ?? 'split'
      split = visit.initial.split
    }
  })
  function setLayout(next: Layout, fraction = split) {
    layout = next
    split = fraction
    visit?.update({ layout, split })
  }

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
    if (fraction * total <= 48) setLayout('map')
    else if ((1 - fraction) * total <= 52) setLayout('list')
    else setLayout('split', fraction)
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
  function toggleList() {
    setLayout(layout === 'list' ? 'split' : 'list')
  }
  function tapGrip(e: MouseEvent) {
    // Pointer capture can deliver a click after a drag. Always allow keyboard activation.
    if (dragged && e.detail > 0 && !landscape.current) return
    toggleList()
  }
  function gripKey(e: KeyboardEvent) {
    if (landscape.current || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const total = guide.getBoundingClientRect().height
    const height = sidebar.getBoundingClientRect().height
    const current = height / total
    resizeList(current + (e.key === 'ArrowUp' ? 0.1 : -0.1), total)
  }
  function restoreSaved(panel: HTMLElement) {
    if (!id && visit?.initial.scrollTop) panel.scrollTop = visit.initial.scrollTop
  }
  let previousDetail = false
  let previousTab = untrack(() => itinerary)
  $effect(() => {
    if (!id && previousTab !== itinerary && untrack(() => layout) === 'map') layout = 'split'
    if (!id && previousDetail) {
      // Keep the most recent divider adjustment when returning to the list.
      untrack(() => {
        if (visit?.initial.layout !== layout || visit?.initial.split !== split)
          visit?.update({ layout, split })
      })
      void tick().then(() => document.getElementById('row-' + focus)?.focus({ preventScroll: true }))
    }
    previousDetail = !!id
    if (previousTab !== itinerary) {
      previousTab = itinerary
      controlsHidden = false
    }
  })
  // Remember deliberate choices. Keep automatic clock changes and searches transient.
  function updateFilters(partial: Partial<Filters>, remember = true) {
    if (remember) leaveGreeting()
    if (partial.kind && partial.kind !== filters.kind) filters.features = []
    Object.assign(filters, partial)
    if (ongoing && selectedTime < now) filters.at = now
    if (partial.audience) saveAudience(partial.audience)
    if (partial.kind) filters.sort = sortFor(partial.kind)
    if (!remember) return
    if (partial.at !== undefined && simulatedOffset === undefined) rememberTime(filters.at)
    const kindChanged = partial.kind && preferences.kind !== partial.kind
    if (kindChanged || partial.features) {
      preferences.kind = filters.kind
      preferences.features = filters.features
    }
    if (partial.sort) preferences.sorts[filters.kind] = partial.sort
    if (partial.categories) preferences.categories = partial.categories
    if (
      kindChanged ||
      partial.features ||
      partial.sort ||
      partial.categories ||
      preferences.ongoing !== filters.ongoing ||
      preferences.showPast !== showPast
    ) {
      preferences.ongoing = filters.ongoing
      preferences.showPast = showPast
      savePreferences(preferences)
    }
  }
  function change(partial: Partial<Filters>, remember = true) {
    currentRow = ''
    updateFilters(partial, remember)
    query()
  }
  function selectSort(select: HTMLSelectElement) {
    const sort = select.value as Filters['sort']
    if (needsOrigin(sort) && !marked) {
      select.value = filters.sort
      picking = editing = false
      pendingSort = sort
    } else change({ sort })
  }
  function finishDistance() {
    pendingSort = undefined
    void tick().then(() =>
      document.querySelector<HTMLSelectElement>('.sorting select')?.focus({ preventScroll: true }),
    )
  }
  function locationChanged(point?: Point) {
    marked = point
    if (pendingSort) {
      const sort = pendingSort
      finishDistance()
      if (point) change({ sort })
    } else if (needsOrigin(preferences.sorts[filters.kind])) {
      filters.sort = sortFor(filters.kind)
      query()
    }
  }
  function setPast(past: boolean) {
    if (past === showPast) return
    // Keep the instant when expanding the range. Clamp it only when
    // shrinking the range makes the old position inaccessible.
    const previous = selectedTime
    showPast = past
    if (previous < leftEdge) filters.at = now
    else if (previous !== leftEdge) filters.at = previous
  }
  function applyFilters(partial: Partial<Filters>, past = showPast) {
    const previous = selectedTime
    currentRow = ''
    setPast(past)
    const keepPosition =
      previous === selectedTime &&
      partial.ongoing === undefined &&
      !partial.features &&
      (partial.kind ?? filters.kind) === filters.kind &&
      (partial.audience ?? filters.audience) === filters.audience &&
      (!partial.categories || (!partial.categories.length && !filters.categories.length))
    updateFilters(partial)
    query(keepPosition)
  }
  function removePast() {
    applyFilters({}, false)
  }
  function sectionLabel(start: SearchSection['start']) {
    if (start === null) return 'Places & unscheduled'
    if (start === 'underway') return ongoingLabel
    if (projected && start === selectedTime) return 'Starts at ' + time.headingClock(start)
    return time.full(start)
  }
  function rowId(id: string, start: number | null) {
    return id + (start === null ? '' : '-' + start)
  }
  // Keep the original order in memory, never copy thousands of rows into
  // history.state on every scroll. Back/Forward can revisit the same sequence.
  type Item = { entry: Entry; slot?: Slot; row?: string }
  const sequences = new Map<string, Item[]>()
  const childRows = new Map<string, string>()
  const sequence = $derived.by(() => {
    const cursor = visit?.initial.sequence
    const items = cursor && sequences.get(cursor.key)
    if (cursor && items && items[cursor.index]?.entry.id === id) return { ...cursor, items }
  })
  let currentRow = $state('')
  function listItems(): Item[] {
    if (itinerary)
      return shownPlans
        .filter((plan) => !plan.personal)
        .map((plan) => ({
          entry: entries.get(plan.entry.id) ?? plan.entry,
          slot: plan.slot,
          row: rowId(plan.entry.id, plan.slot?.start ?? null),
        }))
    return results.flatMap((section) =>
      section.ids.map((key, i) => {
        const start = rowStart(section, i)
        const entry = entries.get(key)!
        return { entry, slot: slotFor(entry, start), row: rowId(key, start) }
      }),
    )
  }
  function openEntry(e: Entry, slot?: Slot, siblings?: Entry[]) {
    const local = saved.get(e.id)
    if (local?.personal) {
      editPlan(local)
      return
    }
    siblings = siblings?.filter((item) => !saved.get(item.id)?.personal)
    const match = slot ?? (!id && !itinerary ? visible.get(e) : undefined)
    const items: Item[] = siblings
      ? siblings.map((entry) => ({
          entry,
          slot: id
            ? undefined
            : itinerary
              ? plans.find((plan) => plan.entry.id === entry.id)?.slot
              : (visible.get(entry) ?? slotFor(entry, null)),
        }))
      : id
        ? []
        : listItems()
    let index = items.findIndex(
      (item) => item.entry.id === e.id && (!match || item.slot?.start === match.start),
    )
    if (index < 0) index = items.findIndex((item) => item.entry.id === e.id)
    const cursor =
      index >= 0 && items.length > 1
        ? { key: crypto.getRandomValues(new Uint32Array(2)).join('-'), index }
        : undefined
    if (cursor) {
      if (match) items[index].slot = match
      if (sequences.size >= 16) sequences.delete(sequences.keys().next().value!)
      sequences.set(cursor.key, items)
    }
    if (!id) {
      focus = items[index]?.row ?? rowId(e.id, grouped || pace ? (match?.start ?? null) : null)
      currentRow = ''
    } else {
      // Give a direct link a stable visit key before diving into its children.
      if (visit) childRows.delete(visit.key)
      visit?.update({})
    }
    open(e, {
      parent: id ? visit?.key : undefined,
      sequence: cursor,
      map: e.point ? undefined : cityMap.currentView(),
      layout: layout === 'map' ? 'split' : layout,
      split,
      slot: match && { start: match.start, end: match.end },
    })
  }
  function followRow(item: Item) {
    focus = item.row ?? rowId(item.entry.id, grouped || pace ? (item.slot?.start ?? null) : null)
    currentRow = focus
    if (itinerary) {
      document.getElementById('row-' + focus)?.scrollIntoView({ block: 'nearest' })
      return
    }
    for (const group of sections) {
      const i = group.ids.findIndex(
        (key, i) => key === item.entry.id && rowId(key, rowStart(group, i)) === focus,
      )
      if (i < 0) continue
      const top = group.top + headingHeight + i * rowHeight
      if (top < scroll + headingHeight || top + rowHeight > scroll + listSize)
        positionList(top - headingHeight - Math.max(0, (listSize - headingHeight - rowHeight) / 2))
      return
    }
  }
  function stepCard(delta: number) {
    if (!sequence || !visit) return
    const index = sequence.index + delta,
      item = sequence.items[index]
    if (!item) return
    const parent = visit.initial.parent
    if (parent) {
      if (childRows.size >= 16) childRows.delete(childRows.keys().next().value!)
      childRows.set(parent, item.entry.id)
    } else followRow(item)
    open(
      item.entry,
      {
        parent,
        sequence: { key: sequence.key, index },
        slot: item.slot && { start: item.slot.start, end: item.slot.end },
        layout,
        split,
        direction: delta,
        map: cityMap.currentView(),
      },
      true,
    )
  }
  function category(kind: Filters['kind']) {
    change({ kind })
  }
  // A first time selection opens Events. If the reader subsequently
  // removes the Events pill, keep All while they adjust the time.
  const timelineKind = $derived(filters.kind === 'all' && filters.at !== null ? 'all' : 'event')
  let previewRequest = 0
  let previewStarts = $state.raw<Float64Array>()
  let previewEnds = $state.raw<Float64Array>()
  // A persistent slider only needs a preview query while being dragged.
  // Keep the same intervals for the whole gesture.
  const draggingTime = $derived(previewTime !== undefined)
  $effect(() => {
    if (!worker || !(expanded ? draggingTime : picking || (minimal && filters.at !== null))) return
    previewEnds = undefined
    worker.postMessage({
      preview: true,
      ongoing: filters.ongoing,
      pastThrough: pastEnabled ? now : undefined,
      request: ++previewRequest,
      kind: timelineKind,
      features: timelineKind === filters.kind ? [...filters.features] : [],
      text: filters.text,
      categories: [...filters.categories],
      audience: filters.audience,
      sort: sortFor(timelineKind),
    } satisfies PreviewQuery)
  })
  function previewCount(at: number) {
    if (!previewEnds) return '…'
    let count = 0
    for (let i = 0; i < previewEnds.length; i++)
      if (previewEnds[i] > at && (!previewStarts || previewStarts[i] <= at)) count++
    return countLabel(count, timelineKind, false, sortFor(timelineKind))
  }
  function setOngoing(value: boolean) {
    change({ ongoing: value, ...(value && pausedTime ? { kind: timelineKind, at: now } : {}) })
  }
  function setTime(at: number) {
    change({ at, kind: timelineKind })
    if (at === opening && pastEnabled && !filters.text && !experience) {
      openingStop = true
      cityMap.showCity()
      scroller.scrollTop = 0
    }
  }
  async function setPicker(open: boolean) {
    picking = open
    await tick()
    // Opening the picker replaces the toolbar in portrait. Find the new control.
    const target = document.querySelector<HTMLElement>(
      open ? '.timebar.expanded input[type="range"]' : '[data-time-trigger]',
    )
    target?.focus({ preventScroll: true })
  }
  async function showSearch() {
    controlsHidden = false
    if (layout === 'map') layout = 'split'
    if (mobile) picking = false
    editing = mobile && !(expanded && portrait.current)
    await tick()
    // The / shortcut can request search when the toolbar is folded away.
    if (portrait.current && input && !input.clientHeight) {
      setLayout('list')
      await tick()
    }
    input?.focus()
  }
  function finishSearch() {
    if (editing) {
      editing = false
      void tick().then(() => searchButton?.focus({ preventScroll: true }))
    } else input?.blur()
  }
  function clearSearch(event: MouseEvent) {
    change({ text: '' })
    // A tap on the persistent field's X should leave the keyboard as it was.
    // Return focus for the dedicated editor or keyboard activation of the disappearing button.
    if (editing || event.detail === 0) input?.focus()
  }
  function key(e: KeyboardEvent) {
    if (choosingDistance) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) finishDistance()
      return
    }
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
      if (editing || document.activeElement === input) finishSearch()
      else if (picking) void setPicker(false)
      else if (id) back()
      else controlsHidden = false
    }
  }
</script>

<svelte:window onkeydown={key} onpageshow={() => refreshClock()} />
<svelte:document
  onvisibilitychange={() => {
    if (!document.hidden) refreshClock()
  }}
/>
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
      onclick={tapGrip}
    >
      <span></span>
      {#if layout === 'list'}<Minimize2 size={17} />{:else}<PanelRightClose size={18} />{/if}
    </button>
  </div>
{/snippet}
{#snippet resultSummary()}
  <h2
    id={inlineTime ? 'timeline-count' : undefined}
    aria-live={previewTime === undefined ? 'polite' : 'off'}
  >
    {expanded && previewTime !== undefined
      ? previewCount(previewTime)
      : bookend
        ? catalog.year
        : searching && !results.length
          ? 'Searching…'
          : countLabel(resultCount, filters.kind)}
  </h2>
  <label class="sorting" title="Sort results">
    {#if expanded && !landscape.current}
      <span class="sort-prefix">Sort by:</span>
    {:else}
      <ArrowDownWideNarrow size={16} />
    {/if}
    <span>
      {filters.sort === 'discover'
        ? filters.text
          ? 'Relevance'
          : 'Discover'
        : filters.sort === 'name'
          ? 'Name'
          : filters.sort === 'distance'
            ? 'Distance'
            : pace
              ? 'Next · ' + pace
              : 'Start time'}
    </span><ChevronDown size={14} />
    <select aria-label="Sort results" value={filters.sort} onchange={(e) => selectSort(e.currentTarget)}>
      <option value="discover">{filters.text ? 'Relevance' : 'Discover'}</option><option value="name">
        Name
      </option>
      {#if pausedTime}
        <option value="distance">Distance</option>
      {:else}
        <option value="time">Start time</option>
        {#if filters.kind === 'event'}
          <option value="walk">What’s next? · Walk</option>
          <option value="bike">What’s next? · Bike</option>
        {/if}
      {/if}
    </select>
  </label>
{/snippet}
{#snippet searchInput()}
  <input
    aria-label="Search events, camps, art"
    placeholder={expanded && portrait.current ? 'Search…' : 'Search events, camps, art…'}
    type="search"
    autocapitalize="none"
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
{/snippet}
{#snippet toolButtons()}
  <div class="icon-set" role="group" aria-label="Explore tools">
    <button
      class={{ open: editing }}
      aria-expanded={editing}
      title="Search"
      aria-label="Search"
      bind:this={searchButton}
      onclick={() => (editing ? finishSearch() : showSearch())}
    >
      <Search size={20} />
    </button>
    {#if !expanded}<button
        data-time-trigger
        class={{ open: picking }}
        aria-expanded={picking}
        title="Explore by time"
        aria-label="Explore by time"
        onclick={() => {
          editing = false
          void setPicker(!picking)
        }}
      >
        <Clock3 size={20} />
      </button>{/if}
    <button
      title="Filters"
      aria-label="Filters"
      aria-haspopup="dialog"
      onclick={() => {
        editing = false
        picking = false
        filterDialog.show()
      }}
    >
      <SlidersHorizontal size={20} />
    </button>
  </div>
{/snippet}
{#snippet searchField()}
  <div class="shared-field">
    {#if expanded && portrait.current}<Search size={20} />{/if}
    {@render searchInput()}
    {#if filters.text}
      <button
        type="button"
        aria-label="Clear search"
        onpointerdown={(e) => e.preventDefault()}
        onclick={clearSearch}
      >
        <X size={17} />
      </button>
    {/if}
  </div>
{/snippet}
{#snippet searchOrFilters(alwaysOpen = false)}
  {#if alwaysOpen}
    <div class="open-search">
      {@render searchField()}
      <button class="filter-toggle" aria-haspopup="dialog" onclick={() => filterDialog.show()}>
        <SlidersHorizontal size={19} /> Filters
      </button>
    </div>
  {:else if editing}
    <form
      class="edit-query"
      onsubmit={(e) => {
        e.preventDefault()
        finishSearch()
      }}
    >
      {@render searchField()}
      <button type="submit" class="confirm" aria-label="Done searching"><Check size={20} /></button>
    </form>
  {/if}
  {#if !editing && (alwaysOpen ? hasTags : hasPills) && !bookend}
    <ActiveFilters
      showQuery={!alwaysOpen}
      {filters}
      {timePill}
      {change}
      {pausedTime}
      {ongoingLabel}
      showPast={pastEnabled}
      {removePast}
    />
  {/if}
{/snippet}
{#snippet timeline(inPanel: boolean)}
  <TimeBar
    start={leftEdge}
    lastDay={catalog.lastDay}
    at={filters.at}
    {time}
    {toggleMode}
    {duringBurn}
    {previewCount}
    {ongoing}
    {setOngoing}
    change={setTime}
    refresh={query}
    onpreview={(at) => (previewTime = at)}
    show={expanded || picking}
    {setPicker}
    permanent={expanded}
    countInList={inlineTime}
    quick={compact && minimal}
    controls={inPanel && !expanded ? toolButtons : undefined}
  />
{/snippet}
{#snippet portraitTools()}
  <div class={['portrait-tools', { 'open-tools': expanded }]}>
    {#if expanded}
      {@render searchOrFilters(true)}
      {#if inlineTime}{@render timeline(true)}{/if}
      <div class="portrait-main">{@render resultSummary()}</div>
    {:else if picking}
      {@render timeline(true)}
    {:else}
      <div class="portrait-main">
        {@render toolButtons()}
        {@render resultSummary()}
      </div>
      {@render searchOrFilters()}
    {/if}
  </div>
{/snippet}
{#snippet tools()}
  <div class="tools">
    <div class="searchbox">
      <label>
        <Search size={21} />{@render searchInput()}
      </label>
      {#if filters.text}<button
          class="icon"
          aria-label="Clear search"
          onpointerdown={(e) => e.preventDefault()}
          onclick={clearSearch}
        >
          <X size={18} />
        </button>{:else}<kbd>/</kbd>{/if}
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
    {#if timePill || experience || pastEnabled || ongoing}
      <div class="applied">
        {#if ongoing}<button onclick={() => setOngoing(false)} aria-label={'Remove ' + ongoingLabel}>
            {ongoingLabel}<X size={14} />
          </button>{/if}
        {#if pastEnabled}<button onclick={removePast} aria-label="Remove Show past events">
            Show past events <X size={14} />
          </button>{/if}
        {#if timePill}<button onclick={() => change({ at: null })}>
            {timePill}
            <X size={14} />
          </button>{/if}
        {#each filters.features as feature}
          <button
            aria-label={'Remove ' + featureLabels[feature]}
            onclick={() => change({ features: filters.features.filter((f) => f !== feature) })}
          >
            {featureLabels[feature]}
            <X size={14} />
          </button>
        {/each}
        {#if filters.categories.length}
          <button
            class="clear-experience"
            aria-label="Clear experience filters"
            title={summary}
            onclick={() => change({ categories: [] })}
          >
            <span>
              {filters.kind === 'art' ? 'Paused for art · ' : ''}{filters.categories.join(' · ')}
            </span>
            <X size={14} />
          </button>
        {/if}
      </div>
    {/if}
  </div>
  {#if inlineTime}<div class="portrait-tools">{@render timeline(true)}</div>{/if}
  <div class="result-head">
    {@render resultSummary()}
  </div>
{/snippet}
{#snippet distance(entry: Entry)}
  {const label = $derived(distanceLabel(marked, entry.point, units))}
  {#if label}
    <span class="distance" title="Straight-line distance from your blue dot">
      <span class="sr-only">Distance from your marked location </span>{label}
    </span>
  {/if}
{/snippet}
{#snippet address(entry: Entry, pin = false)}
  <span class="place">
    {#if pin}<MapPin />{/if}
    <span class="street">{entry.address || 'Location not listed'}</span>{@render distance(entry)}
  </span>
{/snippet}
{#snippet listingTitle(entry: Entry)}
  {#if entry.kind === 'art' && playable.has(entry.id)}
    <span class="audio-title">
      <strong>{entry.name}</strong>
      <Headphones size={16} role="img" aria-label="Audio tour available" />
    </span>
  {:else}
    <strong>{torille.name(entry)}</strong>
  {/if}
{/snippet}
{#snippet resultRow(entry: Entry, start: number | null, position: number, count: number)}
  {const slot = $derived(slotFor(entry, start))}
  {const hint = $derived(
    slot && resultTime !== null ? recurrence(entry, slot, time.playa ? time.when : time.clock) : '',
  )}
  {const choose = $derived(resultTime === null && (entry.times?.length ?? 0) > 1)}
  {const Icon = $derived(listingIcon(entry))}
  {const booked = $derived(
    choose
      ? entry.times?.some((t) => saved.has(bookmarkId(entry.id, t.start)))
      : saved.has(bookmarkId(entry.id, slot?.start)),
  )}
  <div
    class={[
      'result',
      entry.kind,
      {
        highlight: hovered === entry.id || currentRow === rowId(entry.id, start),
        current: currentRow === rowId(entry.id, start),
        past: slot && time.ended(slot),
        underway: slot && resultTime !== null && active(slot, selectedTime),
      },
    ]}
    role="listitem"
    aria-posinset={position}
    aria-setsize={count}
    onpointerenter={() => (hovered = entry.id)}
    onpointerleave={() => (hovered = '')}
  >
    <button
      class="result-info"
      id={'row-' + rowId(entry.id, start)}
      onclick={() => openEntry(entry, slot)}
      onfocus={() => (hovered = entry.id)}
      onblur={() => (hovered = '')}
    >
      <span class="badge"><Icon size={22} /></span>
      <span class="copy">
        {#if entry.kind === 'event' || filters.kind === 'all'}
          <span class="event-line">
            <span class="eyebrow">
              {entry.kind === 'event' ? entry.category : entry.kind}
            </span>
            {#if hint}<span class={['repeat', { last: hint === 'Last chance' }]}>
                {hint}
              </span>{/if}
          </span>
        {/if}
        {@render listingTitle(entry)}
        <span class="metadata">
          {#if slot}<span class="occurrence">
              <Clock3 />{time.row(slot, grouped, selectedTime)}
              {#if time.state(slot) && !(time.playa && time.ended(slot))}<span class="sr-only">
                  {time.state(slot)}
                </span>{/if}
            </span><i></i>{/if}
          {@render address(entry, true)}
          {#if pace && marked && resultTime !== null}
            <span
              class="trip"
              title="Straight-line estimate from your marked location at the selected time"
            >
              {travelLabel(marked, entry, slot, resultTime, pace)}
            </span>
          {/if}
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
    {@render toolButtons()}
    {@render searchOrFilters()}
    {@render resultSummary()}
    {@render grip()}
  </div>
{/snippet}

{#snippet greeting(farewell = false)}
  <Welcome
    {farewell}
    detail={welcomeDetail}
    year={catalog.year}
    audience={filters.audience}
    setAudience={(audience) => change({ audience }, false)}
    {connected}
    {showPhotos}
    {setPhotos}
    browse={() => browseCity()}
    coffee={() => browseCity(true)}
    welcome={atMan}
  />
{/snippet}
{#snippet clockSettings()}
  <form
    class="simulation"
    method="dialog"
    onsubmit={(e) => {
      const fields = e.currentTarget.elements
      const date = fields.namedItem('day') as HTMLSelectElement
      const time = fields.namedItem('time') as HTMLInputElement
      simulate(Number(date.value) + time.valueAsNumber)
    }}
  >
    <h3><Clock3 size={18} /> Simulate Now <small>Black Rock City · {catalog.year}</small></h3>
    <p>The timeline behaves differently during Burn week. You can set app time here.</p>
    <select aria-label="Burn week day" name="day">
      {#each [...days, catalog.lastDay + day] as date}
        <option value={date} selected={weekday(date) === 'Wed'}>
          {weekday(date)}, {shortDate(date)}
        </option>
      {/each}
    </select>
    <input type="time" aria-label="Black Rock City time" name="time" value="12:00" required />
    <button class="primary" type="submit">Set</button>
  </form>
{/snippet}
{@render header(compact ? toolbar : undefined, time.playa, developer ? clockSettings : undefined)}
{#if simulatedOffset !== undefined}
  <div class="advisory simulation-status">
    Simulated · {weekday(minute)}, {shortDate(minute)} · {time.clock(minute)}
    <button aria-label="Reset simulated time" onclick={() => simulate()}>Reset</button>
  </div>
{/if}
<main
  bind:this={guide}
  class={[
    'guide',
    {
      choosingDistance,
      mapOnly: choosingDistance || layout === 'map',
      listOnly: !choosingDistance && layout === 'list' && preview === undefined,
      minimal,
    },
  ]}
>
  <section
    class="sidebar"
    bind:this={sidebar}
    style:min-height={portrait.current && layout === 'split' && preview === undefined
      ? `min(100%, ${split === undefined ? initialSheet : gripHeight}px)`
      : undefined}
    style:--grip-height={portrait.current ? gripHeight + 'px' : undefined}
    style:--split={fraction === undefined ? undefined : fraction * 100 + '%'}
    aria-label={itinerary ? 'Saved items' : 'Explore'}
  >
    {#if portrait.current && layout !== 'map'}
      {const action = $derived(layout === 'list' ? 'Restore split view' : 'Maximize list')}
      <button class="list-toggle" aria-label={action} title={action} onclick={toggleList}>
        {#if layout === 'list'}<Minimize2 size={17} />{:else}<Maximize2 size={17} />{/if}
      </button>
    {/if}
    {#if !compact}{@render grip()}{/if}
    <div class="explorer" hidden={itinerary} inert={!!id}>
      {#if portrait.current && layout !== 'map'}{@render portraitTools()}{:else if !mobile}{@render tools()}{:else if inlineTime}<div
          class="portrait-tools"
        >
          {@render timeline(true)}
        </div>{/if}
      <div
        class={[
          'results',
          { sticky, places: isPlace(filters.kind), trips: !!pace, distances: marked && !pausedTime },
        ]}
        role={bookend || grouped ? 'region' : 'list'}
        style:--heading-height={headingHeight + 'px'}
        aria-label="Results"
        aria-busy={searching}
        bind:this={scroller}
        bind:clientHeight={height}
        onscroll={scrollResults}
      >
        <div class="measure" bind:clientHeight={measuredRow}></div>
        {#if bookend}
          {#key goodbye}{@render greeting(goodbye)}{/key}
        {:else if broken}
          <div class="empty">
            Search could not start.<button class="outline" onclick={init}>Retry search</button>
          </div>
        {:else if !searching && !results.length && ongoing}
          <div class="empty gap" role="status">
            <Moon aria-hidden="true" />
            <h2>{nextMatch ? 'Nothing underway just yet' : 'Nothing underway'}</h2>
            <p>
              No {filters.text.trim() ? '“' + filters.text.trim() + '” ' : ''}events match {time.underway(
                selectedTime,
                duringBurn,
              )}.
            </p>
            {#if nextMatch}
              <p>Up next · <strong>{nextMatch.name}</strong> · {time.compact(nextMatch.start)}</p>
              <button class="primary" onclick={() => change({ at: nextMatch!.start })}>
                Jump to next event
              </button>
            {:else}
              <p>No later matches this week. Try another time or explore the full schedule.</p>
            {/if}
            <button class="outline" onclick={() => setOngoing(false)}>Turn off Underway</button>
          </div>
        {:else if !searching && !results.length}
          <div class="empty">
            <SearchX />
            <h2>No matches</h2>
            {#if filters.features.includes('audio') && !connected && !playable.size}
              <p>No audio is saved offline for this guide.</p>
            {:else}
              <p>Try a different search or time.</p>
            {/if}
            {#if filtered}<button
                class="outline"
                onclick={() => {
                  showPast = false
                  change({
                    kind: 'all',
                    categories: [],
                    features: [],
                    text: '',
                    at: null,
                    ongoing: false,
                  })
                }}
              >
                Clear all filters
              </button>{/if}
          </div>
        {:else}
          <div style:height={extent + 'px'} style:padding-top={(windows[0]?.top ?? 0) + 'px'}>
            {#each windows as group (group.start)}
              {const label = $derived(sectionLabel(group.start))}
              <div>
                {#if grouped}
                  <h3 class="group-heading">
                    {#if !time.playa && typeof group.start === 'number'}
                      {time.clock(group.start)}<small>{time.day(group.start)}</small>
                    {:else}
                      {label}
                    {/if}
                  </h3>
                {/if}
                <div
                  role={grouped ? 'list' : undefined}
                  aria-label={grouped ? label : undefined}
                  style:height={group.ids.length * rowHeight + 'px'}
                >
                  <div style:transform={'translateY(' + group.from * rowHeight + 'px)'}>
                    {#each group.ids.slice(group.from, group.to) as entryId, i (rowId(entryId, rowStart(group, group.from + i)))}
                      {@render resultRow(
                        entries.get(entryId)!,
                        rowStart(group, group.from + i),
                        group.from + i + 1,
                        group.ids.length,
                      )}
                    {/each}
                  </div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
    {#if itinerary}
      <section
        class="itinerary"
        inert={!!id}
        {@attach restoreSaved}
        onscroll={(e) => {
          if (!id) visit?.update({ scrollTop: e.currentTarget.scrollTop })
        }}
      >
        <h1>My itinerary</h1>
        <div class="itinerary-mode">
          {catalog.year} · Black Rock City <TimeSwitch playa={time.playa} toggle={toggleMode} />
        </div>
        <div class="agenda-tools">
          <button class="outline" aria-pressed={!agenda} onclick={() => (agenda = false)}>List</button>
          <button class="outline" aria-pressed={agenda} onclick={() => (agenda = true)}>Agenda</button>
          <button class="outline" onclick={() => editPlan()}>+ Add plan</button>
        </div>
        {#if shownPlans.some((p) => p.slot)}<button class="outline" onclick={() => (exporting = true)}>
            Export {agenda ? 'day' : 'week'}
          </button>{/if}
        {#if exporting}<AgendaExport
            year={catalog.year}
            plans={shownPlans.map((plan) => {
              const e = plan.entry
              const place = e.venue && entries.get(e.venue)
              return place
                ? {
                    ...plan,
                    entry: { ...e, address: [place.name, e.address].filter(Boolean).join(' · ') },
                  }
                : plan
            })}
            close={() => (exporting = false)}
          />{/if}
        {#if agenda}
          <div class="agenda-tools">
            <select
              aria-label="Agenda day"
              value={daySelected}
              onchange={(event) => (date = Number(event.currentTarget.value))}
            >
              {#each days as d}<option value={d}>{fullDay(d)}</option>{/each}
            </select>
            {#if duringBurn}<button onclick={() => (date = undefined)}>
                Today · {time.clock(minute)}
              </button>{/if}
          </div>
          {#if !blocks.size}<p class="fine">Nothing scheduled for {fullDay(daySelected)}.</p>{/if}
        {/if}
        {#if editor}<PlanEditor
            {...editor}
            {days}
            {entries}
            year={catalog.year}
            initialDate={daySelected}
            {updatePlan}
            close={() => (editor = undefined)}
          />{/if}
        {#if !plans.length}
          <div class="empty">
            <Bookmark />
            <h2>No saved items yet</h2>
            <p>Bookmark events, camps and art to bring them along offline.</p>
            <button class="primary" onclick={explore}>Explore the playa</button>
          </div>
        {/if}
        {#if noting}
          <dialog
            aria-label="Private note"
            {@attach (node) => {
              node.showModal()
            }}
            onclose={() => (noting = undefined)}
          >
            <form
              class="plan-form"
              onsubmit={async (event) => {
                event.preventDefault()
                if (noting && (await updatePlan({ ...noting, note: draftNote.trim() || undefined })))
                  noting = undefined
              }}
            >
              <h2>{noting.entry.name}</h2>
              {#if noting.slot}<small>{time.stamp(noting.slot.start)}</small>{/if}
              <label>
                Private note on this device<textarea rows="4" bind:value={draftNote}></textarea>
              </label>
              <div>
                <button type="button" onclick={() => (noting = undefined)}>Cancel</button>
                {#if noting.note}<button
                    type="button"
                    onclick={async () => {
                      if (noting && (await updatePlan({ ...noting, note: undefined })))
                        noting = undefined
                    }}
                  >
                    Delete note
                  </button>{/if}
                <button class="primary">Save note</button>
              </div>
            </form>
          </dialog>
        {/if}
        {#each shownPlans as plan, i (plan.key)}
          {const block = $derived(agenda ? blocks.get(plan.key) : undefined)}
          {#if block?.gap}<p class="gap">
              {time.span(block.gap)} · {gapLength(block.gap)} with nothing saved
            </p>{/if}
          {#if block?.overlap}<strong class="fine">Overlaps another plan</strong>{/if}
          {const e = $derived(entries.get(plan.entry.id) ?? plan.entry)}
          {const heading = $derived(plan.slot ? time.day(plan.slot.start) : 'Places & unscheduled')}
          {const previous = $derived(shownPlans[i - 1]?.slot)}
          {#if (!agenda || !plan.slot) && (i === 0 || heading !== (previous ? time.day(previous.start) : 'Places & unscheduled'))}<h3>
              <CalendarDays size={17} />{heading}
            </h3>{/if}
          {const savedRow = $derived(rowId(e.id, plan.slot?.start ?? null))}
          <div
            class={[
              'plan-row',
              e.kind,
              { current: currentRow === savedRow, past: plan.slot && time.ended(plan.slot) },
            ]}
          >
            <button class="link-row" id={'row-' + savedRow} onclick={() => openEntry(e, plan.slot)}>
              {const Icon = $derived(listingIcon(e))}
              <Icon size={20} aria-hidden="true" />
              <span>
                {#if plan.slot}<b>
                    {#if plan.personal}{plan.visitId ? 'Visit' : 'Personal'} ·
                    {/if}
                    {#if agenda && plan.slot.start < daySelected}From {weekday(plan.slot.start)} ·
                    {/if}
                    {#if agenda && duringBurn && active(plan.slot, minute)}Underway now ·
                    {/if}
                    {plan.slot.start === plan.slot.end
                      ? time.clock(plan.slot.start)
                      : time.playa && !agenda
                        ? time.summary(plan.slot)
                        : time.span(plan.slot)}{#if !time.playa && time.ended(plan.slot)}
                      · Ended{/if}
                  </b>{:else}<b>{e.category}</b>{/if}
                {@render listingTitle(e)}{@render address(e)}
                {#if !plan.personal && (!entries.has(e.id) || (plan.slot && !e.times?.some((t) => t.start === plan.slot?.start && t.end === plan.slot?.end)))}<small>
                    Saved before a schedule change
                  </small>{/if}
              </span>
            </button>
            {#if plan.personal}
              <button
                class="icon"
                aria-label="Cancel plan {e.name}"
                onclick={() => {
                  if (confirm('Cancel this plan and remove its note?')) void updatePlan(plan, true)
                }}
              >
                <X size={18} />
              </button>
            {:else}
              <button
                class="icon booked"
                aria-label={'Remove ' + e.name}
                onclick={() => save(plan.entry, plan.slot)}
              >
                <Bookmark size={20} fill="currentColor" />
              </button>
            {/if}
          </div>
          <div class="plan-actions">
            {#if plan.note}<p class="private-note">{plan.note}</p>{/if}
            {#if plan.personal}
              <button onclick={() => editPlan(plan)}>Edit plan</button>
              {#if e.venue && entries.has(e.venue)}<button
                  onclick={() => openEntry(entries.get(e.venue!)!)}
                >
                  View {entries.get(e.venue)?.name}
                </button>{/if}
            {:else}
              {#if e.kind !== 'event'}<button onclick={() => editPlan(undefined, e)}>
                  Plan a visit
                </button>{/if}
              <button
                onclick={() => {
                  noting = plan
                  draftNote = plan.note ?? ''
                }}
              >
                {plan.note ? 'Edit note' : 'Add note'}
              </button>{/if}
          </div>
        {/each}
      </section>
    {/if}
    {#if welcomeDetail}
      <section
        class="details welcome-detail"
        aria-label="Welcome Home"
        tabindex="-1"
        {@attach (node) => {
          node.focus({ preventScroll: true })
        }}
      >
        <div class="detail-controls">
          <button onclick={back}>← Back</button>
          <button class="icon" onclick={close} aria-label="Close Welcome Home"><X size={20} /></button>
        </div>
        {@render greeting()}
      </section>
    {:else if id && visit}
      {#key visit}<Details
          {torille}
          {visit}
          {address}
          year={catalog.year}
          {time}
          {toggleMode}
          audience={itinerary ? 'all' : filters.audience}
          entry={selected}
          {connected}
          {photoFor}
          {entries}
          {saved}
          open={openEntry}
          cursor={sequence && { index: sequence.index, count: sequence.items.length }}
          step={stepCard}
          childRow={childRows.get(visit.key)}
          {back}
          {close}
          {save}
          at={itinerary ? null : resultTime}
        />{/key}
    {/if}
  </section>
  <section class="map" aria-label="Black Rock City map">
    <CityMap
      bind:this={cityMap}
      {torille}
      city={catalog.city}
      {marked}
      {choosingDistance}
      choosingTrip={pendingSort && isTrip(pendingSort)}
      {locationChanged}
      cancelDistance={finishDistance}
      {units}
      {distance}
      timeSlider={compact && minimal && filters.at !== null}
      greeting={welcomeDetail || bookend
        ? welcomeDetail || !goodbye
          ? 'Welcome Home'
          : 'Until Next Time'
        : undefined}
      {atMan}
      pins={choosingDistance || bookend ? [] : pins}
      fills={bookend || id || itinerary ? undefined : mappedResults.fills}
      visible={id || itinerary ? undefined : visible}
      {listOnly}
      listShown={layout !== 'map' && !!height}
      {mapTime}
      showPast={pastEnabled}
      {ongoing}
      {time}
      {selected}
      {hovered}
      {visit}
      {id}
      {entries}
      open={openEntry}
      highlight={(v) => (hovered = v)}
    />
    {#if !choosingDistance && !id && !itinerary && (expanded ? !pausedTime && !inlineTime : !mobile || layout === 'map' || (compact && (minimal || picking)))}
      {@render timeline(false)}
    {/if}
  </section>
  <button
    class="layout"
    aria-label={layout === 'map' ? 'Minimize map' : 'Expand map'}
    title={layout === 'map' ? 'Minimize map' : 'Expand map'}
    onclick={() => setLayout(layout === 'map' ? 'split' : 'map')}
  >
    {#if layout === 'map'}<Minimize2 size={17} />{:else}<Maximize2 size={17} />{/if}
  </button>
  {#if layout === 'map'}
    <button class="show-results" aria-label="Show results" onclick={() => setLayout('split')}>
      <List size={17} />Results
    </button>
  {/if}
</main>

<ExperienceFilters
  withKind={mobile}
  hasTour={!!tour}
  bind:this={filterDialog}
  bind:listOnly
  {filters}
  {activities}
  {hasProfiles}
  {ongoingLabel}
  showPast={pastEnabled}
  change={applyFilters}
  count={searching || broken ? '' : countLabel(resultCount, filters.kind, true)}
/>
