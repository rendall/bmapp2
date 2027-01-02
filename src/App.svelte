<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte'
  import {
    Compass,
    Bookmark,
    ChevronDown,
    ChevronsDown,
    ChevronsUp,
    CloudCheck,
    CloudOff,
    Download,
    X,
    RefreshCw,
    Trash2,
    Check,
    HardDrive,
    Info,
  } from '@lucide/svelte'
  import { CardVisit, type CardPosition } from './lib/cardHistory.ts'
  import { AppUpdates } from './lib/updates.svelte.ts'
  import { PhotoPreference } from './lib/photoPreference.svelte.ts'
  import About from './About.svelte'
  import Developer, { type UpdatePreview } from './Developer.svelte'
  import Settings from './Settings.svelte'
  import { readUnits, unitsKey, type Units } from './lib/distance.ts'
  import { connectAudio, tours, player } from './lib/audio.svelte.ts'
  import { album, connectPhotos, downloadingPhotos, pausePhotos } from './lib/photoLibrary.svelte.ts'
  import PhotoDownload from './PhotoDownload.svelte'
  import TourDownload from './TourDownload.svelte'
  import ArtAudio from './ArtAudio.svelte'
  import Guide from './Guide.svelte'
  import { forgetVisits } from './lib/torille.svelte.ts'
  import { storeMapLocation } from './lib/mapLocation.ts'
  import { bookmarkId, type Catalog, type Entry, type Slot } from './lib/catalog.ts'
  import {
    openLibrary,
    handledYear,
    readCatalog,
    installedGuides,
    removeCatalog,
    download,
    prepareOffline,
    problem,
    savedFor,
    selectYear,
    toggle,
    type Favorite,
    type LibraryDB,
  } from './lib/storage.ts'

  import bundled from './catalogs.generated.json'
  import {
    editions,
    openingYear,
    publishedEditions,
    revision,
    installedVersion,
    validVersion,
    type Edition,
    type Installed,
  } from './lib/editions.ts'

  const shipped = editions(bundled, [])
  let years = $state.raw(shipped)
  let starting = $state(true)
  const latest = $derived(years[0].year)
  let selected = $state(shipped[0].year)
  const updates = new AppUpdates()
  const photos = new PhotoPreference()
  let settings: Settings
  let developer = $state(false)
  let panel = $state<Developer>()
  let preview = $state<UpdatePreview>()
  let previewSkipped = $state(false)
  let checkButton: HTMLButtonElement
  const appPreview = $derived(preview === 'app-major')
  const guidePreview = $derived(preview === 'guide-major' || preview === 'guide-minor')

  async function toggleDeveloper() {
    developer = !developer
    if (!developer) {
      preview = undefined
      return
    }
    await tick()
    panel?.show()
  }

  async function simulateUpdate(scenario?: UpdatePreview) {
    previewSkipped = false
    preview = scenario
    checked = checkFailed = false
    dismissed = []
    notice = ''
    await tick()
    if (scenario === 'guide-minor' && current === latest) {
      manage()
      checkButton.focus()
    }
    if (guidePreview && current !== latest) flash('Simulation · Tap the orange dot on Offline ready')
  }

  function finishPreview() {
    const subject = appPreview ? 'App' : 'Guide'
    preview = undefined
    if (manager.open) manager.close()
    flash(subject + ' update simulated')
  }

  let units = $state<Units>(readUnits())
  function selectUnits(value: Units) {
    units = value
    try {
      localStorage.setItem(unitsKey, value)
    } catch {
      /* Retain the preference in this session. */
    }
  }
  const timeKey = 'bmapp.timeMode'
  let timeMode = $state<'playa' | 'default' | null>(null)
  try {
    const preference = localStorage.getItem(timeKey)
    if (preference === 'playa' || preference === 'default') timeMode = preference
  } catch {
    /* The guide also works without persistent preferences. */
  }
  function selectTimeMode(playa: boolean) {
    timeMode = playa ? 'playa' : 'default'
    try {
      localStorage.setItem(timeKey, timeMode)
    } catch {
      /* Retain the preference in this session. */
    }
  }
  let saving = $state(0)
  let handled = $state(0)
  let linkedThrough = $state(0)
  const pending = $derived(latest > Math.max(handled, linkedThrough))
  let connected = $state(navigator.onLine)
  let db: LibraryDB
  let data = $state.raw<Catalog>()
  let controlsHidden = $state(false)
  let saved = $state.raw(new Map<string, Favorite>())
  let installed = $state.raw<Record<number, Installed>>({})
  const available = $derived(Object.keys(installed).map(Number))
  let skipped = $state<Record<number, string>>({})
  let checking = $state(false)
  let checked = $state(false)
  let dismissed = $state<number[]>([])
  let checkFailed = $state(false)
  let offlineReady = $state(false)
  let shellError = $state('')
  let error = $state('')
  let fatal = $state('')
  let busy = $state<number>()
  let checkAfterDownload = false
  let percent = $state(0)
  let failed = $state<number>()
  let controller: AbortController | undefined
  let justDownloaded = $state(false)
  let notice = $state('')
  let messageTimer: ReturnType<typeof setTimeout>
  let about: About
  let manager: HTMLDialogElement
  let confirmDelete = $state<number>()
  let removingAudio = $state<number>()
  let removingPhotos = $state<number>()
  $effect(() => {
    if (!photos.enabled || !connected) pausePhotos()
  })
  let route = $state(location.hash)
  let visit = $state.raw<CardVisit>()
  let closing = false
  let itinerary = $derived(route.startsWith('#/saved'))
  const cardId = (hash: string) => hash.match(/^#\/(?:saved|explore)\/\d{4}\/([^/]+)/)?.[1]
  let id = $derived(cardId(route))
  const yearFromRoute = () => Number(location.hash.split('/')[2])
  const ready = $derived(Boolean(data && offlineReady))
  let current = $derived(data?.year ?? selected)

  // The fake release exists only in the presentation layer. The catalog
  // index, download URLs, stored skips and service worker stay untouched.
  const simulated = $derived.by(() => {
    const e = years.find((e) => e.year === current)
    const saved = installed[current]
    if (!guidePreview || !e || !saved) return
    const [major, minor] = (installedVersion(saved, e) ?? '1.0').split('.').map(Number)
    const big = preview === 'guide-major'
    return {
      ...e,
      sha: 'simulation',
      version: big ? major + 1 + '.0' : major + '.' + (minor + 1),
      majorNote: big ? 'Camp placements are available.' : undefined,
    }
  })
  const visibleYears = $derived(simulated ? [simulated] : years)
  function noticeFor(e: Edition) {
    if (guidePreview && e !== simulated) return
    const skip = guidePreview ? (previewSkipped ? e.version : undefined) : skipped[e.year]
    return installed[e.year] && revision(installed[e.year], e, e.year === latest, skip)
  }
  const majorOffer = $derived(visibleYears.find((e) => e.year === latest && noticeFor(e) === 'major'))
  const dot = $derived(visibleYears.some((e) => e.year === current && noticeFor(e) === 'historical'))
  const offers = $derived(
    visibleYears.filter((e) => {
      if (checked && !dismissed.includes(e.year)) return !!noticeFor(e)
      return e === majorOffer || (dot && e.year === current)
    }),
  )

  function focusOffer() {
    manager.querySelector<HTMLElement>('.guide-update')?.focus()
  }

  function readSkips() {
    try {
      const values: Record<number, string> = {}
      for (const year of available) {
        const value = localStorage.getItem('bmapp.skip.' + year)
        if (validVersion(value)) values[year] = value
      }
      skipped = values
    } catch {
      /* Keep this session's choices. */
    }
  }

  function skip(e: Edition) {
    if (!e.version) return
    if (checked) dismissed.push(e.year)
    if (guidePreview) {
      previewSkipped = true
      return
    }
    skipped[e.year] = e.version
    try {
      localStorage.setItem('bmapp.skip.' + e.year, e.version)
    } catch {
      /* Keep this session's choice. */
    }
  }

  const working = $derived(starting || !!busy || saving > 0)
  const restartBlocked = $derived(
    working ||
      player.loading ||
      downloadingPhotos() ||
      Object.values(tours).some((tour) => tour.controller),
  )

  // Avoid flashing the latest year's header while resolving a shared year.
  // Reveal progress and Cancel for slower downloads without delaying the guide.
  const openingListing = $derived(starting && id && !itinerary)
  let showDownload = $state(false)
  $effect(() => {
    if (!openingListing || !busy) return
    const timer = setTimeout(() => (showDownload = true), 600)
    return () => clearTimeout(timer)
  })

  // An update accepted in another window must not interrupt this tab's writes.
  $effect(() => {
    if (updates.replaced && !restartBlocked) location.reload()
  })
  const status = $derived(
    ready
      ? 'Offline ready'
      : shellError
        ? 'Check setup'
        : busy
          ? 'Saving…'
          : offlineReady
            ? 'Downloads'
            : 'Checking…',
  )

  async function syncInstalled() {
    const guides = await installedGuides(db, shipped)
    for (const year of Object.keys(guides)) album(Number(year))
    installed = guides
    readSkips()
  }

  async function checkForGuides() {
    // Don't block access to a saved guide while checking the small public index.
    if (!db || !connected) return false
    try {
      const published = await publishedEditions()
      const next = editions(years, published)
      if (next.length !== years.length || next.some((e, i) => e !== years[i])) {
        years = next
        await db.put('preferences', next, 'editions')
      }
      return true
    } catch {
      return false
    }
  }

  async function manualCheck() {
    checking = true
    checked = checkFailed = false
    dismissed = []
    try {
      if (guidePreview) {
        checked = true
        return
      }
      await syncInstalled()
      if (await checkForGuides()) checked = manager.open
      else checkFailed = true
    } catch {
      checkFailed = true
    } finally {
      checking = false
      await tick()
      if (checked && offers.length) focusOffer()
    }
  }

  async function catchUp() {
    if (!pending || !connected || fatal) return
    if (busy) {
      checkAfterDownload = true
      return
    }
    const install = async () => {
      if (!pending || !connected || busy) return
      // Another tab may have saved the guide while we waited. Follow that
      // switch from disk, unless the user already changed or removed it.
      handled = await handledYear(db)
      if (!pending) {
        await syncInstalled()
        if (!available.includes(latest) || (await db.get('preferences', 'selected')) !== latest) return
      }
      await load(latest, { automatic: true })
    }
    try {
      if (navigator.locks) await navigator.locks.request('bmapp-new-year', install)
      else await install()
    } catch (err) {
      failed = latest
      error = problem(err)
    }
  }

  async function resume() {
    void updates.check()
    if (starting || !db || !connected || fatal) return
    await syncInstalled().catch(() => {})
    await checkForGuides()
    await catchUp()
  }

  function flash(text: string) {
    notice = text
    clearTimeout(messageTimer)
    messageTimer = setTimeout(() => (notice = ''), 3200)
  }

  function readRoute() {
    route = location.hash
    visit = new CardVisit(current)
  }

  function navigate(
    plan: boolean,
    { entry, card, replace }: { entry?: Pick<Entry, 'id'>; card?: CardPosition; replace?: boolean } = {},
  ) {
    visit?.flush()
    visit?.leave()
    const path =
      '#/' +
      (plan ? 'saved' : 'explore') +
      '/' +
      current +
      (entry ? '/' + encodeURIComponent(entry.id) : '')
    const state = {
      depth: entry ? (history.state?.depth ?? 0) + (replace ? 0 : 1) : 0,
      year: current,
      card,
    }
    if (replace) history.replaceState(state, '', path)
    else history.pushState(state, '', path)
    readRoute()
  }
  function back() {
    visit?.flush()
    if (history.state?.depth) history.back()
    else navigate(itinerary, { replace: true })
  }
  function closeDetails() {
    const depth = history.state?.depth
    if (!depth) return navigate(itinerary, { replace: true })
    visit?.flush()
    closing = true
    history.go(-depth)
  }
  function routeChanged() {
    visit?.leave()
    if (closing) {
      closing = false
      // A shared link can be the bottom card, with no results entry below it.
      if (cardId(location.hash)) return navigate(itinerary, { replace: true })
    }
    const year = yearFromRoute()
    if (year && year !== current && years.some((e) => e.year === year))
      void load(year, { keepRoute: true })
    else readRoute()
  }

  $effect(() => {
    if (ready && justDownloaded) {
      flash(current + ' is ready offline.')
      justDownloaded = false
    }
  })
  async function offline() {
    shellError = ''
    try {
      updates.build = await prepareOffline(updates.watch)
      offlineReady = true
    } catch (err) {
      shellError = problem(err)
    }
  }

  async function start() {
    fatal = ''
    starting = true
    void offline()
    try {
      db = await openLibrary()
      connectAudio(db)
      connectPhotos(db)
      await syncInstalled()
      years = editions(bundled, await db.get('preferences', 'editions'))
      const previous = await db.get('preferences', 'selected')
      const preferred = typeof previous === 'number' ? previous : undefined
      photos.initialize(preferred === undefined && !available.length)
      handled = await handledYear(db)
      const linked = yearFromRoute()
      const direct = linked && history.state?.depth === undefined
      const removed = linked && !direct && !available.includes(linked)
      const check = checkForGuides()
      if (!available.length || (linked && !years.some((e) => e.year === linked))) await check
      const emptied = preferred === 0 && !available.length
      if (emptied && !direct && (!handled || latest <= handled)) {
        manage()
        return
      }
      selected = openingYear(years, available, preferred, removed ? 0 : linked)
      await load(selected, { keepRoute: !removed })
      starting = false
      await check
      // An explicit shared link is a request for this visit. A normal launch
      // can still catch up, as can a new release while this page stays open.
      if (direct && linked === current) linkedThrough = latest
      if (data) await catchUp()
    } catch {
      fatal = 'Device storage is unavailable. Allow site data or use a regular browser window.'
    } finally {
      starting = false
    }
  }
  onMount(() => {
    const stop = updates.listen()
    void start()
    return stop
  })

  async function load(year: number, { refresh = false, keepRoute = false, automatic = false } = {}) {
    if (busy) return
    justDownloaded = false
    notice = ''
    percent = 0
    busy = year
    error = ''
    failed = undefined
    confirmDelete = undefined
    const edition = years.find((e) => e.year === year)!
    const updating = refresh && !!installed[year]
    controller = new AbortController()
    try {
      let result = refresh ? undefined : await readCatalog(db, year)
      const fresh = !result
      if (!result) {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)])
        result = await download(db, edition, years, signal, (p) => (percent = p), updating)
        handled = Math.max(handled, year)
        await syncInstalled()
      } else if (!automatic && !starting) {
        // Only a manual choice should override the selection in another tab.
        await selectYear(db, year).catch(() =>
          flash('Year opened. Could not remember this selection on your device.'),
        )
      }
      if (updating && year !== current && data) {
        if (manager.open) manager.close()
        flash(year + ' guide updated.')
        return
      }
      if (!fresh && !starting && year !== latest) void checkForGuides()
      saved = await savedFor(db, year)
      if (guidePreview) preview = undefined
      selected = year
      controlsHidden = false
      data = result.data
      if (updating) visit?.flush()
      if (keepRoute || updating) readRoute()
      else navigate(false, { replace: true })
      manager.close()
      if (fresh || automatic) justDownloaded = true
      if (fresh) void navigator.storage?.persist?.().catch(() => {})
    } catch (err) {
      failed = year
      error = problem(err)
      if (!automatic && data && !manager.open) manage()
    } finally {
      busy = undefined
      if (checkAfterDownload) {
        checkAfterDownload = false
        void catchUp()
      }
    }
  }
  async function remove(year: number) {
    saving++
    try {
      tours[year]?.stop()
      album(year).controller?.abort()
      await removeCatalog(db, year)
      album(year).removed()
      await tours[year]?.refresh()
      storeMapLocation(year)
      forgetVisits(year)
      await syncInstalled()
      confirmDelete = undefined
      error = ''
      failed = undefined
      if (data?.year === year) {
        if (guidePreview) preview = undefined
        data = undefined
        await selectYear(db, 0)
        saved = new Map()
        visit?.leave()
        visit = undefined
        history.replaceState({}, '', '/')
        route = ''
        if (available.length) await load(available.at(-1)!)
      }
    } catch (err) {
      error = problem(err)
    } finally {
      saving--
    }
  }
  async function updatePlan(plan: Favorite, remove = false) {
    if (plan.year !== current) return false
    saving++
    try {
      const key: [number, string] = [plan.year, plan.key]
      if (remove) await db.delete('saved', key)
      else await db.put('saved', plan, key)
      const updated = await savedFor(db, plan.year)
      if (plan.year === current) saved = updated
      return true
    } catch (err) {
      flash('Could not update your itinerary. ' + problem(err))
      return false
    } finally {
      saving--
    }
  }
  async function save(entry: Entry, slot?: Slot) {
    if (
      saved.get(bookmarkId(entry.id, slot?.start))?.note &&
      !confirm('Remove this bookmark and its private note?')
    )
      return
    const year = current
    saving++
    try {
      const added = await toggle(db, year, entry, slot)
      const updated = await savedFor(db, year)
      if (year === current) {
        saved = updated
        flash(added ? 'Saved to your itinerary' : 'Removed from your itinerary')
      }
    } catch (err) {
      flash('Could not save. ' + problem(err))
    } finally {
      saving--
    }
  }
  function manage() {
    confirmDelete = undefined
    manager.showModal()
    if (offers.length) focusOffer()
  }
</script>

<svelte:window
  onpopstate={routeChanged}
  onpagehide={() => visit?.flush()}
  onstorage={(event) => {
    photos.refresh()
    if (!event.key || event.key.startsWith('bmapp.skip.')) readSkips()
    if (!event.key || event.key === unitsKey) units = readUnits()
  }}
  onpageshow={() => photos.refresh()}
  ononline={() => {
    photos.refresh()
    connected = true
    void resume()
  }}
  onoffline={() => (connected = false)}
/>
<svelte:document
  onvisibilitychange={() => {
    if (document.hidden) visit?.flush()
    else void resume()
  }}
/>
{#snippet header(toolbar?: Snippet, playa = timeMode === 'playa', clockSettings?: Snippet)}
  <header class="topbar">
    <button
      class="brand"
      onclick={() => settings.show()}
      aria-label="BMApp settings"
      title="Settings and About BMApp"
      aria-haspopup="dialog"
    >
      <img src="/mark.svg" alt="" />BMApp
    </button>
    <button
      class="year"
      disabled={starting && !busy}
      onclick={manage}
      aria-label={'Black Rock City ' + current + ', manage years'}
    >
      <span>Black Rock City</span>
      {current}
      <ChevronDown size={16} />
    </button>
    {@render toolbar?.()}
    <nav>
      <button class={{ chosen: !itinerary }} onclick={() => navigate(false)}><Compass /> Explore</button>
      <button
        class={{ chosen: itinerary }}
        title="Saved"
        aria-label={saved.size ? 'Saved ' + saved.size : 'Saved'}
        onclick={() => navigate(true)}
      >
        <Bookmark /><span>Saved</span>
        {#if saved.size}<b>{saved.size}</b>{/if}
      </button>
    </nav>
    <button
      class={['status', { ready, 'guide-dot': dot }]}
      disabled={starting && !busy}
      onclick={manage}
      aria-label={status + (dot ? '. Guide update available' : '') + '. Manage downloads'}
      title={status + ' · Offline guides'}
    >
      {#if ready}<CloudCheck size={17} />
      {:else if shellError}<CloudOff size={17} />
      {:else}<Download size={17} />{/if}
      <span>{status}</span>
    </button>
    {#if data && !id && !itinerary}
      <button
        class="toggle-controls"
        aria-expanded={!controlsHidden}
        aria-label={controlsHidden ? 'Show controls' : 'Hide controls'}
        title={controlsHidden ? 'Show controls' : 'Hide controls'}
        onclick={() => (controlsHidden = !controlsHidden)}
      >
        {#if controlsHidden}<ChevronsDown size={16} /><span>Show controls</span>
        {:else}<ChevronsUp size={16} /><span>Hide controls</span>{/if}
      </button>
    {/if}
  </header>
  {#if appPreview || (!preview && updates.majorReady)}
    <aside class="advisory" aria-label="App update">
      <div>
        {#if appPreview}<small>Simulation · Major app update</small>{/if}
        <strong>A new version of BMApp is ready</strong>
        <p>Open tabs will restart after downloads finish. Your guides and favorites stay saved.</p>
      </div>
      <button
        class="primary"
        disabled={restartBlocked || updates.restarting}
        onclick={() => (appPreview ? finishPreview() : updates.activate())}
      >
        {updates.restarting ? 'Restarting…' : 'Update BMApp'}
      </button>
    </aside>
  {/if}
  {#if data}
    {#if shellError}
      <button class="advisory problem" onclick={manage}>
        <CloudOff size={17} />
        <span>{current} saved · BMApp may need internet to reopen</span>
        <strong>How to fix</strong>
      </button>
    {/if}
    {#if busy}
      <button class="advisory" onclick={manage}>Downloading {busy} · {percent}%</button>
    {:else if majorOffer && !appPreview && (guidePreview || !updates.majorReady) && !shellError}
      {@render offer(majorOffer)}
    {:else if pending && (!connected || failed === latest)}
      <button class="advisory problem" onclick={manage}>
        <span>
          {latest} isn’t saved. {current}
          {ready ? 'is ready offline.' : 'is open.'}
          {connected ? '' : 'We’ll retry when you reconnect.'}
        </span>
        <strong>{connected ? 'Retry options' : 'Details'}</strong>
      </button>
    {/if}
  {/if}
  <Settings
    bind:this={settings}
    openDeveloper={developer ? () => panel?.show() : undefined}
    {units}
    {selectUnits}
    {playa}
    {selectTimeMode}
    {photos}
    about={() => about.show()}
  />
  {#if developer}
    <Developer
      bind:this={panel}
      {clockSettings}
      {current}
      historical={current !== latest}
      {preview}
      simulate={simulateUpdate}
      disable={toggleDeveloper}
    />
  {/if}
{/snippet}
{#if data}
  {#key data}
    <Guide
      {developer}
      {units}
      {timeMode}
      {selectTimeMode}
      {header}
      {connected}
      showPhotos={photos.enabled}
      setPhotos={(enabled) => {
        photos.set(enabled)
        return !photos.failed
      }}
      openWelcome={() => navigate(itinerary, { entry: { id: 'welcome-home' } })}
      catalog={data}
      bind:controlsHidden
      {saved}
      {save}
      {updatePlan}
      {itinerary}
      {id}
      {visit}
      {back}
      close={closeDetails}
      open={(entry, card, replace) => navigate(itinerary, { entry, card, replace })}
      explore={() => navigate(false)}
    />
  {/key}
{:else if openingListing && !showDownload}
  <div class="opening-listing" role="status" aria-label="Opening listing in BMApp"></div>
{:else}
  {@render header()}
  <main class="boot">
    <img src="/mark.svg" alt="" width="68" />
    <h1>Black Rock City {selected}</h1>
    {#if fatal}
      <p role="alert">{fatal}</p>
      <button class="primary" onclick={start}>Retry</button>
    {:else if busy}
      {@render progress()}
    {:else if starting}<p>Checking available guides…</p>
    {:else}
      {@render failure()}
      <button class="primary" onclick={manage}>Manage years</button>
    {/if}
  </main>
{/if}
{#if player.track && (current !== player.track.year || id !== player.track.id)}
  <ArtAudio year={player.track.year} {connected} />
{/if}
{#if notice}<div class="notice" role="status"><Check size={17} />{notice}</div>{/if}

{#snippet progress()}
  <div class="loading" role="status">
    <div>
      Downloading {busy} · {percent}% <button onclick={() => controller?.abort()}>Cancel</button>
    </div>
    <progress max="100" value={percent}></progress>
  </div>
{/snippet}
{#snippet failure()}
  {#if error}
    <div class="failure" role="alert">
      <strong>{failed ? failed + ' download failed' : 'Couldn’t remove this guide'}</strong>
      <p>{error}</p>
      {#if data}<p>
          {current}
          {ready ? 'is still ready offline' : 'is still open'}. Your saved items are unchanged.
        </p>
      {:else}<p>Connect to the internet to save this guide. Your saved items are unchanged.</p>{/if}
      {#if failed}<button
          class="outline"
          onclick={() => load(failed!, { refresh: true, keepRoute: !data })}
        >
          Retry download
        </button>{/if}
    </div>
  {/if}
{/snippet}
{#snippet offer(e: Edition)}
  <aside class="advisory guide-update" tabindex="-1" aria-label={e.year + ' guide update'}>
    <div>
      {#if guidePreview}<small>
          Simulation · {preview === 'guide-major' ? 'Major' : 'Minor'} guide update
        </small>{/if}
      <strong>{e.year} guide update available</strong>
      <p>
        {installedVersion(installed[e.year], e)
          ? 'v' + installedVersion(installed[e.year], e)
          : 'Earlier copy'} → v{e.version}
      </p>
      {#if e.majorNote && revision(installed[e.year], e, true) === 'major'}<p>{e.majorNote}</p>{/if}
    </div>
    <div class="guide-actions">
      <button
        class="primary"
        disabled={working}
        onclick={() => (guidePreview ? finishPreview() : load(e.year, { refresh: true }))}
      >
        Update now
      </button>
      <button disabled={working} onclick={() => skip(e)}>Skip</button>
    </div>
  </aside>
{/snippet}
<dialog
  onclose={() => {
    checked = checkFailed = false
    removingAudio = removingPhotos = undefined
  }}
  bind:this={manager}
  class="manager"
  aria-label="Downloads"
>
  <div class="dialog-head">
    <h2>Offline guides</h2>
    <button aria-label="Close downloads" class="icon" onclick={() => manager.close()}><X /></button>
  </div>
  <div class="dialog-content">
    {#if shellError}
      <div role="alert" class="failure">
        <strong>BMApp may need internet to reopen</strong>
        {#if data}
          <p>Your {current} guide is saved. You can browse it now and keep saving favorites.</p>
        {/if}
        <p>
          We couldn’t confirm the app itself will open offline. Stay online and retry. Wait for “Offline
          ready” before you leave.
        </p>
        <button class="outline" onclick={offline}>Retry offline setup</button>
        {#if data}<button class="keep" onclick={() => manager.close()}>Keep browsing</button>{/if}
        <p>
          If this keeps happening, try another connection or check back later for a site fix. Keep your
          site data to protect saved items.
        </p>
        <details><summary>Technical details</summary>{shellError}</details>
      </div>
    {:else if !offlineReady}
      <h3>Checking offline setup…</h3>
      <p>
        {data ? current + ' is saved. ' : ''}Stay online while we check that BMApp itself can reopen
        without internet.
      </p>
    {:else if !data}
      <p>BMApp is saved. Download a year to use the guide offline.</p>
    {/if}
    {#if !busy && !checking}
      {#each offers as edition}
        {@render offer(edition)}
      {/each}
    {/if}
    {#if busy}{@render progress()}{/if}
    {@render failure()}
    {#each years as edition}
      {const y = $derived(edition.year)}
      {const copy = $derived(installed[y])}
      {const version = $derived(copy && installedVersion(copy, edition))}
      <div class="edition">
        <strong>{y}</strong>
        {#if confirmDelete === y}
          <span>
            {album(y).saved.size || tours[y]?.saved.size
              ? 'Downloads removed. Saved items stay.'
              : 'Saved items stay.'}
          </span>
          <button onclick={() => (confirmDelete = undefined)}>Cancel</button>
          <button class="danger" onclick={() => remove(y)}>Remove guide</button>
        {:else}
          <span>
            {copy
              ? version
                ? 'v' + version
                : 'Earlier copy'
              : (edition.bytes / 1e6).toFixed(1) + ' MB'}
          </span>
          {#if copy}
            {#if data?.year === y}<strong class="ok"><Check size={16} /> In use</strong>
            {:else}<button class="outline" disabled={!!busy} onclick={() => load(y)}>Open</button>{/if}
            <button
              class="icon"
              aria-label={'Update ' + y}
              title="Update download"
              disabled={!!busy || (guidePreview && current !== y)}
              onclick={() => {
                if (guidePreview) return manualCheck()
                if (!noticeFor(edition)) return load(y, { refresh: true })
                checked = true
                dismissed = []
                void tick().then(focusOffer)
              }}
            >
              <RefreshCw size={17} />
            </button>
            <button
              class="icon"
              aria-label={'Remove ' + y}
              title="Remove download"
              disabled={!!busy || guidePreview}
              onclick={() => (confirmDelete = y)}
            >
              <Trash2 size={17} />
            </button>
          {:else}
            <button
              class="outline"
              aria-label={'Download ' + y}
              disabled={!!busy || guidePreview}
              onclick={() => load(y, { refresh: true })}
            >
              <Download size={16} />Download
            </button>
          {/if}
        {/if}
      </div>
      {#if copy && confirmDelete !== y}
        <PhotoDownload year={y} {connected} {photos} bind:removing={removingPhotos} />
      {/if}
      {#if copy && tours[y] && confirmDelete !== y}
        <TourDownload year={y} {connected} bind:removing={removingAudio} />
      {/if}
    {/each}
    {#if guidePreview}<small class="preview-label">Simulation · {current} guide update</small>{/if}
    <button bind:this={checkButton} class="outline" disabled={working || checking} onclick={manualCheck}>
      <RefreshCw size={16} />
      {checking ? 'Checking guides…' : 'Check for updates'}
    </button>
    <div role="status">
      {#if checkFailed}Couldn’t check guides. Check your connection and try again.
      {:else if checked && !offers.length && !dismissed.length && available.length}Your saved guides are
        up to date.
      {:else if checked && !available.length}No guides installed.{/if}
    </div>
    <h3><HardDrive size={17} /> On this device</h3>
    <p>
      Removing a guide keeps your itinerary. Clearing site data or device storage eviction can erase
      both. Check offline access before leaving.
    </p>
    <h3><Info size={17} /> Install BMApp</h3>
    <p>
      Use Install app in Chrome or Share → Add to Home Screen in Safari. Open the installed app online
      once and check for “Offline ready”. No location access is requested.
    </p>
    <p>
      All times are local to Black Rock City. The 2026 guide uses the iBurn snapshot and 2017 uses the
      original BMApp snapshot. Other years use the Burning Man archive.
    </p>
  </div>
</dialog>

<About bind:this={about} {developer} {toggleDeveloper} {updates} {connected} {restartBlocked} />
