<script lang="ts">
  import { onMount } from 'svelte'
  import {
    Compass,
    Bookmark,
    ChevronDown,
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
  import About from './About.svelte'
  import Guide from './Guide.svelte'
  import type { Catalog, Entry, Slot } from './lib/catalog.ts'
  import {
    openLibrary,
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
  let deferred = $state(0)
  let connected = $state(navigator.onLine)
  let db: LibraryDB
  let data = $state.raw<Catalog>()
  let saved = $state.raw(new Map<string, Favorite>())
  let available = $state<number[]>([])
  let needsUpdate = $state(false)
  let offlineReady = $state(false)
  let shellError = $state('')
  let error = $state('')
  let fatal = $state('')
  let busy = $state<number>()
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
  let itinerary = $derived(route.startsWith('#/saved'))
  let id = $derived(route.match(/^#\/(?:saved|explore)\/(\d{4})\/([^/]+)/)?.[2])
  const yearFromRoute = () => Number(location.hash.split('/')[2])
  const ready = $derived(Boolean(data && offlineReady))
  let current = $derived(data?.year ?? selected)

  const offer = $derived(data && !available.includes(latest) && latest > current && !itinerary && !id)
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

  function deferGuide() {
    deferred = latest
    void db.put('preferences', latest, 'deferred').catch(() => {})
  }

  function flash(text: string) {
    notice = text
    clearTimeout(messageTimer)
    messageTimer = setTimeout(() => (notice = ''), 3200)
  }

  function navigate(plan: boolean, entry?: Entry, replace = false) {
    const path =
      '#/' +
      (plan ? 'saved' : 'explore') +
      '/' +
      current +
      (entry ? '/' + encodeURIComponent(entry.id) : '')
    const state = { depth: entry ? (history.state?.depth ?? 0) + 1 : 0 }
    if (replace) history.replaceState(state, '', path)
    else history.pushState(state, '', path)
    route = location.hash
  }
  function back() {
    if (history.state?.depth) history.back()
    else navigate(itinerary, undefined, true)
  }
  function routeChanged() {
    const year = yearFromRoute()
    if (year && year !== current && years.some((e) => e.year === year)) void load(year, false, true)
    else route = location.hash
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
      await prepareOffline()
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
      const skipped = await db.get('preferences', 'deferred')
      deferred = typeof skipped === 'number' ? skipped : 0
      const linked = yearFromRoute()
      const check = checkForGuides()
      if (!available.length || (linked && !years.some((e) => e.year === linked))) await check
      if (linked && !available.length) deferred = latest
      if (!linked && preferred === 0 && !available.length) {
        manage()
        return
      }
      selected = openingYear(years, available, preferred, linked)
      await load(selected, false, true)
    } catch {
      fatal = 'Device storage is unavailable. Allow site data or use a regular browser window.'
    } finally {
      starting = false
    }
  }
  onMount(() => {
    void start()
  })

  async function load(year: number, refresh = false, keepRoute = false) {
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
        available = await db.getAllKeys('catalogs')
      } else if ((await db.get('preferences', 'selected')) !== year) {
        // A full device should still be able to read an installed guide.
        await selectYear(db, year).catch(() =>
          flash('Year opened. Could not remember this selection on your device.'),
        )
      }
      saved = await savedFor(db, year)
      selected = year
      data = result.data
      needsUpdate = result.sha !== edition.sha
      if (keepRoute) route = location.hash
      else navigate(false, undefined, true)
      manager.close()
      if (fresh) justDownloaded = true
      if (fresh) void navigator.storage?.persist?.().catch(() => {})
    } catch (err) {
      failed = year
      error = problem(err)
      if (data && !manager.open) manage()
    } finally {
      busy = undefined
    }
  }
  async function remove(year: number) {
    try {
      await db.delete('catalogs', year)
      available = await db.getAllKeys('catalogs')
      confirmDelete = undefined
      error = ''
      failed = undefined
      if (data?.year === year) {
        data = undefined
        await selectYear(db, 0)
        saved = new Map()
        needsUpdate = false
        history.replaceState({}, '', '/')
        route = ''
        if (available.length) await load(available.at(-1)!)
      }
    } catch (err) {
      error = problem(err)
    }
  }
  async function save(entry: Entry, slot?: Slot) {
    const year = current
    try {
      const added = await toggle(db, year, entry, slot)
      const updated = await savedFor(db, year)
      if (year === current) {
        saved = updated
        flash(added ? 'Saved to your itinerary' : 'Removed from your itinerary')
      }
    } catch (err) {
      flash('Could not save. ' + problem(err))
    }
  }
  function getLatest() {
    manage()
    void load(latest)
  }
  function manage() {
    confirmDelete = undefined
    manager.showModal()
  }
</script>

<svelte:window
  onpopstate={routeChanged}
  ononline={() => {
    connected = true
    void checkForGuides()
  }}
  onoffline={() => (connected = false)}
/>
<header class="topbar">
  <button
    class="brand"
    onclick={() => about.show()}
    aria-label="About BMApp"
    title="About BMApp"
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
  <nav>
    <button class={{ chosen: !itinerary }} onclick={() => navigate(false)}><Compass /> Explore</button>
    <button class={{ chosen: itinerary }} onclick={() => navigate(true)}>
      <Bookmark /> Saved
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
</header>
{#if data}
  {#if shellError}
    <button class="advisory problem" onclick={manage}>
      <CloudOff size={17} />
      <span>{current} saved · BMApp may need internet to reopen</span>
      <strong>How to fix</strong>
    </button>
  {/if}
  {#if offer && !busy}
    <aside class="advisory" aria-label="New guide">
      {#if deferred !== latest && connected}
        <div>
          <strong>The {latest} guide is available</strong>
          <p>
            Download it before you leave. {ready
              ? current + ' is ready offline.'
              : 'You’re viewing ' + current + '.'}
          </p>
        </div>
        <div class="offer-actions">
          <button class="primary" onclick={getLatest}><Download size={16} />Download {latest}</button>
          <button onclick={deferGuide}>Keep using {current}</button>
        </div>
      {:else}
        <span>{latest} isn’t downloaded{!connected ? ' · Connect to download' : ''}</span>
        {#if connected}<button class="remind" onclick={getLatest}>Download {latest}</button>{/if}
      {/if}
    </aside>
  {:else if busy}
    <button class="advisory" onclick={manage}>Downloading {busy} · {percent}%</button>
  {/if}
  {#key data}
    <Guide
      catalog={data}
      {saved}
      {save}
      {itinerary}
      {id}
      {back}
      close={() => navigate(itinerary, undefined, true)}
      open={(entry) => navigate(itinerary, entry)}
      explore={() => navigate(false)}
    />
  {/key}
{:else}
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
      {#if failed}<button class="outline" onclick={() => load(failed!, true, !data)}>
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
      <button class="outline" disabled={!!busy} onclick={() => load(current, true)}>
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
              onclick={() => load(y, true)}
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
              onclick={() => load(y, true)}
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
      All times are local to Black Rock City. The 2017 guide uses the original BMApp snapshot. Other
      years use the Burning Man archive.
    </p>
    <small>This app is not affiliated, endorsed, or verified by Burning Man Project.</small>
  </div>
</dialog>

<About bind:this={about} />
