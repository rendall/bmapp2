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
  import Guide from './Guide.svelte'
  import type { Catalog, Entry, Slot } from './lib/catalog.ts'
  import {
    openLibrary,
    years,
    readCatalog,
    download,
    prepareOffline,
    problem,
    savedFor,
    toggle,
    type Favorite,
    type LibraryDB,
  } from './lib/storage.ts'

  let db: LibraryDB
  let data = $state.raw<Catalog>()
  let saved = $state.raw(new Map<string, Favorite>())
  let selected = $state(2017)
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
  let manager: HTMLDialogElement
  let confirmDelete = $state<number>()
  let route = $state(location.hash)
  let itinerary = $derived(route.startsWith('#/saved'))
  let id = $derived(route.match(/^#\/(?:saved|explore)\/(\d{4})\/([^/]+)/)?.[2])
  const yearFromRoute = () => Number(location.hash.split('/')[2])
  const ready = $derived(Boolean(data && offlineReady))
  let current = $derived(data?.year ?? selected)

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
      flash(current + ' downloaded. Safe to disconnect.')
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
    void offline()
    try {
      db = await openLibrary()
      available = await db.getAllKeys('catalogs')
      const preferred = yearFromRoute() || (await db.get('preferences', 'selected'))
      if (preferred === 0 && !available.length) {
        manage()
        return
      }
      selected = years.find((e) => e.year === preferred)?.year ?? 2017
      await load(selected, false, true)
    } catch {
      fatal = 'Device storage is unavailable. Allow site data or use a regular browser window.'
    }
  }
  onMount(() => {
    void start()
  })

  async function load(year: number, refresh = false, keepRoute = false) {
    if (busy) return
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
        result = await download(db, edition, signal, (p) => (percent = p))
        available = await db.getAllKeys('catalogs')
      } else if ((await db.get('preferences', 'selected')) !== year) {
        // A full device should still be able to read an installed guide.
        await db
          .put('preferences', year, 'selected')
          .catch(() => flash('Year opened. Could not remember this selection on your device.'))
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
        await db.put('preferences', 0, 'selected')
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
  function manage() {
    confirmDelete = undefined
    manager.showModal()
  }
</script>

<svelte:window onpopstate={routeChanged} />
<header class="topbar">
  <button class="brand" onclick={() => navigate(false)} aria-label="BMApp explore">
    <img src="/mark.svg" alt="" />BMApp
  </button>
  <button class="year" onclick={manage} aria-label={'Black Rock City ' + current + ', manage years'}>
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
    onclick={manage}
    aria-label={ready ? 'Offline ready. Manage downloads' : 'Manage downloads'}
    title={ready ? 'Safe to disconnect. Manage downloads' : 'Manage downloads'}
  >
    {#if ready}<CloudCheck size={19} /><span>Offline ready</span>
    {:else if shellError}<CloudOff size={19} /><span>Online only</span>
    {:else}<Download size={18} /><span>{busy ? 'Downloading…' : 'Downloads'}</span>{/if}
  </button>
</header>
{#if data}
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
      <strong>{failed} download failed</strong>
      <p>{error} {data ? 'Your current guide and saved items are unchanged.' : ''}</p>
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
      <p>Safe to disconnect. This device has the app, map, schedule and search.</p>
    {:else if shellError}
      <div role="alert" class="failure">
        {shellError} <button class="outline" onclick={offline}>Retry offline setup</button>
      </div>
    {:else if !offlineReady}<p>Stay online while the app files are saved.</p>
    {:else}<p>Download a year to use this guide offline.</p>{/if}
    {#if needsUpdate}<p>A new edition is available. Refresh {current} while online.</p>{/if}
    {#if busy}{@render progress()}{/if}
    {@render failure()}
    {#each [...years].reverse() as edition}
      {const y = $derived(edition.year)}
      {const installed = $derived(available.includes(y))}
      <div class="edition">
        <strong>{y}</strong>
        {#if confirmDelete === y}
          <span>Saved items stay.</span>
          <button onclick={() => (confirmDelete = undefined)}>Cancel</button>
          <button class="danger" onclick={() => remove(y)}>Remove guide</button>
        {:else}
          <span>{(edition.bytes / 1e6).toFixed(1)} MB</span>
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
