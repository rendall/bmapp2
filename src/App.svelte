<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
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
  import Settings from './Settings.svelte'
  import { readUnits, unitsKey, type Units } from './lib/distance.ts'
  import Guide from './Guide.svelte'
  import { storeMapLocation } from './lib/mapLocation.ts'
  import type { Catalog, Entry, Slot } from './lib/catalog.ts'
  import {
    openLibrary,
    handledYear,
    readCatalog,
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
  import { editions, openingYear, publishedEditions } from './lib/editions.ts'

  const shipped = editions(bundled, [])
  let years = $state.raw(shipped)
  let starting = $state(true)
  const latest = $derived(years[0].year)
  let selected = $state(shipped[0].year)
  const updates = new AppUpdates()
  const photos = new PhotoPreference()
  let settings: Settings
  let developer = $state(false)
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
  let available = $state<number[]>([])
  let needsUpdate = $state(false)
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
  let route = $state(location.hash)
  let visit = $state.raw<CardVisit>()
  let closing = false
  let itinerary = $derived(route.startsWith('#/saved'))
  const cardId = (hash: string) => hash.match(/^#\/(?:saved|explore)\/\d{4}\/([^/]+)/)?.[1]
  let id = $derived(cardId(route))
  const yearFromRoute = () => Number(location.hash.split('/')[2])
  const ready = $derived(Boolean(data && offlineReady))
  let current = $derived(data?.year ?? selected)

  const working = $derived(starting || !!busy || saving > 0)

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
    if (updates.replaced && !working) location.reload()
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

  async function checkForGuides() {
    // The running app may still be served by last year's offline worker.
    // Never block access to an installed guide on this network request.
    if (!db || !connected) return
    try {
      const published = await publishedEditions()
      // A newly announced year can be revised before the next app release.
      // Keep bundled checksums pinned and refresh the discovered years.
      const next = editions(editions(shipped, published), years)
      if (
        next.length === years.length &&
        next.every((e, i) => e.sha === years[i].sha && e.bytes === years[i].bytes)
      )
        return
      years = next
      await db.put('preferences', next, 'editions')
    } catch {
      // The bundled index and previously saved guides remain usable.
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
        available = await db.getAllKeys('catalogs')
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
    { entry, card, replace }: { entry?: Entry; card?: CardPosition; replace?: boolean } = {},
  ) {
    visit?.flush()
    visit?.leave()
    const path =
      '#/' +
      (plan ? 'saved' : 'explore') +
      '/' +
      current +
      (entry ? '/' + encodeURIComponent(entry.id) : '')
    const state = { depth: entry ? (history.state?.depth ?? 0) + 1 : 0, year: current, card }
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
      available = await db.getAllKeys('catalogs')
      years = editions(bundled, await db.get('preferences', 'editions'))
      const previous = await db.get('preferences', 'selected')
      const preferred = typeof previous === 'number' ? previous : undefined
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
    controller = new AbortController()
    try {
      let result = refresh ? undefined : await readCatalog(db, year)
      const fresh = !result
      if (!result) {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)])
        result = await download(db, edition, years, signal, (p) => (percent = p))
        handled = Math.max(handled, year)
        available = await db.getAllKeys('catalogs')
      } else if (!automatic && !starting) {
        // Only a manual choice should override the selection in another tab.
        await selectYear(db, year).catch(() =>
          flash('Year opened. Could not remember this selection on your device.'),
        )
      }
      saved = await savedFor(db, year)
      selected = year
      controlsHidden = false
      data = result.data
      needsUpdate = result.sha !== edition.sha
      if (keepRoute) readRoute()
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
      await db.delete('catalogs', year)
      storeMapLocation(year)
      available = await db.getAllKeys('catalogs')
      confirmDelete = undefined
      error = ''
      failed = undefined
      if (data?.year === year) {
        data = undefined
        await selectYear(db, 0)
        saved = new Map()
        needsUpdate = false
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
  async function save(entry: Entry, slot?: Slot) {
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
  }
</script>

<svelte:window
  onpopstate={routeChanged}
  onpagehide={() => visit?.flush()}
  onstorage={(event) => {
    photos.refresh()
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
      class={['status', { ready }]}
      disabled={starting && !busy}
      onclick={manage}
      aria-label={status + '. Manage downloads'}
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
  {#if updates.waiting}
    <aside class="advisory" aria-label="App update">
      <div>
        <strong>A new version of BMApp is ready</strong>
        <p>Open tabs will restart after downloads finish. Your guides and favorites stay saved.</p>
      </div>
      <button
        class="primary"
        disabled={working || updates.restarting}
        onclick={() => updates.activate()}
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
    {clockSettings}
    {units}
    {selectUnits}
    {playa}
    {selectTimeMode}
    {photos}
    about={() => about.show()}
  />
{/snippet}
{#if data}
  {#key data}
    <Guide
      {developer}
      {units}
      {timeMode}
      {selectTimeMode}
      {header}
      showPhotos={photos.enabled && connected}
      catalog={data}
      bind:controlsHidden
      {saved}
      {save}
      {itinerary}
      {id}
      {visit}
      {back}
      close={closeDetails}
      open={(entry, card) => navigate(itinerary, { entry, card })}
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
<dialog bind:this={manager} class="manager" aria-label="Downloads">
  <div class="dialog-head">
    <h2>Offline guides</h2>
    <button aria-label="Close downloads" class="icon" onclick={() => manager.close()}><X /></button>
  </div>
  <div class="dialog-content">
    {#if ready}
      <h3 class="ok"><CloudCheck size={19} /> {current} is ready offline</h3>
      <p>
        BMApp and the {current} guide are saved on this device. To check, close the app and reopen it in airplane
        mode with Wi-Fi off.
      </p>
    {:else if shellError}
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
    {:else}
      <p>BMApp is saved. Download a year to use the guide offline.</p>
    {/if}
    {#if needsUpdate}
      <p>A newer version of the {current} guide is available. Your saved items will stay.</p>
      <button class="outline" disabled={!!busy} onclick={() => load(current, { refresh: true })}>
        Get updated guide
      </button>
    {/if}
    {#if busy}{@render progress()}{/if}
    {@render failure()}
    {#each years as edition}
      {const y = $derived(edition.year)}
      {const installed = $derived(available.includes(y))}
      <div class="edition">
        <strong>{y}</strong>
        {#if confirmDelete === y}
          <span>Saved items stay.</span>
          <button onclick={() => (confirmDelete = undefined)}>Cancel</button>
          <button class="danger" onclick={() => remove(y)}>Remove guide</button>
        {:else}
          <span>{installed ? 'Saved' : (edition.bytes / 1e6).toFixed(1) + ' MB'}</span>
          {#if installed}
            {#if data?.year === y}<strong class="ok"><Check size={16} /> In use</strong>
            {:else}<button class="outline" disabled={!!busy} onclick={() => load(y)}>Open</button>{/if}
            <button
              class="icon"
              aria-label={'Update ' + y}
              title="Update download"
              disabled={!!busy}
              onclick={() => load(y, { refresh: true })}
            >
              <RefreshCw size={17} />
            </button>
            <button
              class="icon"
              aria-label={'Remove ' + y}
              title="Remove download"
              disabled={!!busy}
              onclick={() => (confirmDelete = y)}
            >
              <Trash2 size={17} />
            </button>
          {:else}
            <button
              class="outline"
              aria-label={'Download ' + y}
              disabled={!!busy}
              onclick={() => load(y, { refresh: true })}
            >
              <Download size={16} />Download
            </button>
          {/if}
        {/if}
      </div>
    {/each}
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
    <small>This app is not affiliated, endorsed, or verified by Burning Man Project.</small>
  </div>
</dialog>

<About bind:this={about} bind:developer {updates} {connected} />
