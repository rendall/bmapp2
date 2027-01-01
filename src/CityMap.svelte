<script lang="ts">
  import type { CardVisit, MapView } from './lib/cardHistory.ts'
  import { Plus, Minus, LocateFixed, Layers, X, Check } from '@lucide/svelte'
  import { pinTree, pinSplit, projectPins, pinStack } from './lib/mapPins.ts'
  import { prefersReducedMotion } from 'svelte/motion'
  import { sessionAt } from './lib/schedule.ts'
  import type { TimeDisplay } from './lib/time.ts'
  import type { City, Entry, Point, Slot } from './lib/catalog.ts'
  import { polar, street, plazaRadius } from './lib/geometry.ts'
  import { listingIcon } from './lib/kinds.ts'
  import Horizon from './Horizon.svelte'
  import { onDestroy, type Snippet } from 'svelte'
  import LocationPrompt from './LocationPrompt.svelte'
  import type { Torille } from './lib/torille.svelte.ts'
  import { checkDisorient } from './lib/appearance.svelte.ts'
  import { storeMapLocation } from './lib/mapLocation.ts'
  import { distanceLabel, mapScale, type Units } from './lib/distance.ts'

  let {
    city,
    marked,
    choosingDistance,
    choosingTrip,
    locationChanged,
    cancelDistance,
    units,
    distance,
    timeSlider = false,
    pins: matches,
    fills,
    visible: listRows,
    mapTime,
    showPast,
    ongoing,
    listShown,
    time,
    selected,
    hovered,
    open,
    highlight,
    id,
    visit,
    torille,
    entries,
  }: {
    city: City
    marked?: Point
    choosingDistance: boolean
    choosingTrip?: boolean
    locationChanged: (point?: Point) => void
    cancelDistance: () => void
    units: Units
    distance: Snippet<[entry: Entry]>
    timeSlider?: boolean
    pins: Entry[]
    fills?: Map<Entry, number>
    visible?: Map<Entry, Slot | undefined>
    mapTime: number
    showPast: boolean
    ongoing: boolean
    listShown: boolean
    time: TimeDisplay
    selected?: Entry
    hovered: string
    open: (e: Entry, slot?: Slot, siblings?: Entry[]) => void
    highlight: (id: string) => void
    id?: string
    visit?: CardVisit
    torille: Torille
    entries: Map<string, Entry>
  } = $props()
  let width = $state(0),
    height = $state(0)
  let small = $derived(width < 600 || height < 480)
  let showLabels = $state(true),
    showPins = $state(true),
    showLayers = $state(false)
  let listOnly = $state(false)
  const limited = $derived(listOnly && !!listRows)
  // Expanded maps keep the last visible window of the list.
  const visible = $derived(listShown || limited ? listRows : undefined)
  const pins = $derived(limited ? matches.filter((e) => listRows!.has(e)) : matches)
  let group = $state.raw<Entry[]>([])
  let outer = $derived(city.radii.at(-1)!)
  let top = $derived(height * (small ? 0.22 : 0.18) + 12)
  // On short screens the five and seven o'clock labels sit over the controls.
  let bottom = $derived(height - (height < 400 || (timeSlider && small) ? 79 : small ? 65 : 136))
  // When the divider leaves a shallow strip, keep the streets legible
  // and let the user pan instead of shrinking the labels onto each other.
  let base = $derived(
    Math.max(
      0.001,
      Math.min((width - (small ? 76 : 125)) / (outer * 2), Math.max(120, bottom - top) / (outer * 1.5)),
    ),
  )
  let midline = $derived(small ? Math.max(top + bottom, height - 18) / 2 : (top + bottom) / 2)
  let origin = $derived({
    x: width / 2,
    y: midline - outer * 0.25 * base,
  })
  const minZoom = 0.55
  const home = { x: 0, y: 0, zoom: 1 }
  let main = $state({ ...home })
  let detail = $state({ ...home })
  let view = $derived(id ? detail : main)
  let scale = $derived(base * view.zoom)
  let cx = $derived(origin.x - view.x * scale)
  let cy = $derived(origin.y - view.y * scale)
  let frame = $state<HTMLDivElement>()
  let temple = $derived(
    city.templeId
      ? entries.get(city.templeId)
      : Array.from(entries.values()).find((e) => e.kind === 'art' && e.name === 'The Temple' && e.point),
  )
  const ruler = $derived(mapScale(scale, units))
  function recenter() {
    interrupt()
    const p = selected?.point
    if (id) detail = p ? { x: p.x, y: p.y - outer * 0.15, zoom: 2.4 } : { ...home }
    else main = { ...home }
  }
  $effect(() => {
    resetGesture()
    if (id) {
      if (visit?.initial.map) detail = visit.initial.map
      else recenter()
      showLayers = false
    } else if (visit?.initial.map) main = visit.initial.map
    group = []
  })
  function update(v: MapView) {
    // A user may mark open playa beyond the edge of the city plan.
    const limit = marked
      ? Math.max(
          city.outer,
          Math.abs(marked.x),
          Math.abs(marked.y) + Math.abs(origin.y - height / 2) / scale,
        )
      : city.outer
    v.x = Math.max(-limit, Math.min(limit, v.x))
    v.y = Math.max(-limit, Math.min(limit, v.y))
    if (id) detail = v
    else main = v
    visit?.update({ map: v })
    group = []
  }
  function zoom(factor: number, x = origin.x, y = origin.y, dx = 0, dy = 0) {
    interrupt()
    const previous = split
    const previousRadius = radius
    const z = Math.min(12, Math.max(minZoom, view.zoom * factor))
    // The second finger can still be closing after the first reaches the limit.
    // Ignore its half of the translation. A separate pan still works at minimum zoom.
    if (factor < 1 && view.zoom === minZoom) return
    const delta = 1 / scale - 1 / (base * z)
    // Reduce the offset in proportion to the zoom range still available.
    // Ratios telescope across small pinch steps, independent of event frequency.
    const retain =
      z < view.zoom && z < home.zoom ? (z - minZoom) / (Math.min(view.zoom, home.zoom) - minZoom) : 1
    update({
      x: (view.x + (x - origin.x) * delta + dx / (base * z)) * retain,
      y: (view.y + (y - origin.y) * delta + dy / (base * z)) * retain,
      zoom: z,
    })
    cancelAnimationFrame(pinAnimation)
    if (prefersReducedMotion.current) motion = undefined
    else if (pointers.size >= 2) {
      pinchStart ??= previousRadius
      motion = pinSplit(radius, Math.min(radius * 0.16, Math.abs(pinchStart - radius)))
    } else easePins(previous)
  }
  // Store points in feet relative to the Golden Spike. Panning, changing the
  // split and rotating the phone all change the map-to-screen transform.
  let pending = $state.raw<{ action: 'set' | 'move' | 'remove'; point: Point }>()
  let pressing = $state.raw<Point>()
  const celebration = '🇫🇮 Torille!\nPerkeleen voima on nyt sinun!'
  let hint = $state('')
  let hintTimer: ReturnType<typeof setTimeout>
  let pressTimer: ReturnType<typeof setTimeout>
  let animation = 0
  let suppressClick = false

  const locationLabel = $derived(marked ? 'Return to your location' : 'Set your location')
  function screenPoint(p: Point) {
    return { x: cx + p.x * scale, y: cy + p.y * scale }
  }
  function mapPoint(p: Point) {
    return { x: (p.x - cx) / scale, y: (p.y - cy) / scale }
  }
  function describePoint(p: Point) {
    if (Math.hypot(p.x, p.y) < 50) return 'Near the Man'
    const minutes = Math.round((Math.atan2(p.x, -p.y) * 360) / Math.PI / 5) * 5
    const bearing = (minutes + 720) % 720
    const direction = (Math.floor(bearing / 60) || 12) + ':' + String(bearing % 60).padStart(2, '0')
    return 'About ' + distanceLabel({ x: 0, y: 0 }, p, units) + ' from the Man toward ' + direction
  }
  function message(text: string) {
    clearTimeout(hintTimer)
    hint = text
    if (text) hintTimer = setTimeout(() => (hint = ''), 5400)
  }
  function stopPress() {
    clearTimeout(pressTimer)
    pressing = undefined
  }
  function propose(point: Point) {
    message('')
    pending = { action: marked ? 'move' : 'set', point }
  }
  $effect(() => {
    if (choosingDistance) {
      showLayers = false
      group = []
      message('')
      frame?.focus({ preventScroll: true })
    }
  })
  function finishLocation(confirmed: boolean) {
    if (confirmed && pending) {
      const point = pending.action === 'remove' ? undefined : pending.point
      locationChanged(point)
      if (point) {
        checkDisorient(point, entries.values())
        if (torille.visit(city.year, point)) message(celebration)
      }
      if (!storeMapLocation(city.year, point)) {
        message('Couldn’t save this change on your device.')
      }
    } else if (choosingDistance) cancelDistance()
    pending = undefined
  }
  function locate() {
    group = []
    showLayers = false
    if (!marked) {
      message('Press and hold anywhere on the map to set your location.')
      return
    }
    const from = { ...view }
    const target = {
      x: marked.x + (origin.x - width / 2) / scale,
      y: marked.y + (origin.y - height / 2) / scale,
    }
    const start = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function step(t: number) {
      const progress = reduced ? 1 : Math.max(0, Math.min(1, (t - start) / 280))
      const eased = 1 - (1 - progress) ** 3
      update({
        x: from.x + (target.x - from.x) * eased,
        y: from.y + (target.y - from.y) * eased,
        zoom: from.zoom,
      })
      if (progress < 1) animation = requestAnimationFrame(step)
    }
    cancelAnimationFrame(animation)
    step(start)
  }
  function interrupt() {
    cancelAnimationFrame(animation)
    stopPress()
  }
  onDestroy(() => {
    interrupt()
    cancelAnimationFrame(pinAnimation)
    clearTimeout(hintTimer)
  })

  const pointers = new Map<number, Point>()
  function resetGesture() {
    pointers.clear()
    pinchStart = undefined
    cancelAnimationFrame(pinAnimation)
    motion = undefined
    interrupt()
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return
    interrupt()
    const button = (e.target as Element).closest('button')
    const target = button ?? frame!
    target.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    group = []
    showLayers = false
    message('')
    suppressClick = pointers.size > 1
    if (suppressClick || !e.isPrimary || button?.classList.contains('my-location')) return
    const rect = frame!.getBoundingClientRect()
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    pressing = point
    pressTimer = setTimeout(() => {
      suppressClick = true
      pointers.clear()
      stopPress()
      propose(mapPoint(point))
    }, 1000)
  }
  function move(e: PointerEvent) {
    const old = pointers.get(e.pointerId)
    if (!old) return
    // Tolerate a little finger jitter. A drag or a second finger belongs to the map.
    if (!suppressClick && Math.hypot(old.x - e.clientX, old.y - e.clientY) < 9) return
    stopPress()
    // A pin can leave the viewport or split during this gesture.
    frame?.setPointerCapture(e.pointerId)
    suppressClick = true
    const other = [...pointers.values()].find((p) => p !== old)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (other) {
      const rect = frame!.getBoundingClientRect()
      const before = Math.hypot(old.x - other.x, old.y - other.y)
      if (before > 0) {
        zoom(
          Math.hypot(e.clientX - other.x, e.clientY - other.y) / before,
          (old.x + other.x) / 2 - rect.x,
          (old.y + other.y) / 2 - rect.y,
          (old.x - e.clientX) / 2,
          (old.y - e.clientY) / 2,
        )
        return
      }
    }
    const divisor = scale * (other ? 2 : 1)
    update({
      x: view.x + (old.x - e.clientX) / divisor,
      y: view.y + (old.y - e.clientY) / divisor,
      zoom: view.zoom,
    })
  }
  function up(e: PointerEvent) {
    if (pointers.delete(e.pointerId)) stopPress()
    if (pinchStart !== undefined && pointers.size < 2) {
      pinchStart = undefined
      easePins(split)
    }
  }
  function keyboard(e: KeyboardEvent) {
    if (e.target !== frame) return
    interrupt()
    const arrows: Record<string, number[]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const dir = arrows[e.key]
    if (dir)
      update({ x: view.x + (dir[0] * 50) / scale, y: view.y + (dir[1] * 50) / scale, zoom: view.zoom })
    else if (e.key === '+' || e.key === '=') zoom(1.35)
    else if (e.key === '-') zoom(1 / 1.35)
    else if (e.key === 'Home') {
      recenter()
      visit?.update({ map: undefined })
    } else if (e.key === 'Enter') propose(mapPoint({ x: width / 2, y: height / 2 }))
    else return
    e.preventDefault()
  }
  function wheel(e: WheelEvent) {
    e.preventDefault()
    const rect = frame!.getBoundingClientRect()
    zoom(
      Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.003),
      e.clientX - rect.x,
      e.clientY - rect.y,
    )
  }
  function xy(h: number, r: number) {
    const { x, y } = polar(h, r)
    return x + ' ' + y
  }
  function arc(r: number, start = 2, end = 10) {
    return (
      'M' + xy(start, r) + ' A' + r + ' ' + r + ' 0 ' + (end - start > 6 ? 1 : 0) + ' 1 ' + xy(end, r)
    )
  }
  function ring(i: number, r: number) {
    if (i === 6 && city.year < 2022)
      return [
        [2.5, 3.5],
        [4, 5],
        [7, 8],
        [8.5, 9.5],
      ]
        .map(([a, b]) => arc(r, a, b))
        .join(' ')
    if (!i && city.year >= 2024) return arc(r, 2, 5.75) + ' ' + arc(r, 6.23, 10)
    return arc(r)
  }
  const hours = Array.from({ length: 17 }, (_, i) => i / 2 + 2)
  const quarters = Array.from({ length: 16 }, (_, i) => i / 2 + 2.25)
  // The 2026 sound avenues have double-width blocks beyond I Street.
  function quarterEnd(hour: number) {
    return city.year === 2026 && (hour === 2.25 || hour === 9.75) ? city.radii[9] : outer
  }
  const dense = $derived(pins.length > 300)
  const separation = $derived(small ? (dense ? 42 : 36) : dense ? 50 : 43)
  const radius = $derived(separation / scale)
  const offset = $derived(2 + (2 * Math.log(Math.max(1, view.zoom))) / Math.log(12))
  // Keep the landmark separate at every zoom so crossing its label threshold
  // cannot rebuild the tree under a gesture.
  const landmark = $derived(dense && !id && showLabels && temple)
  const tree = $derived(pinTree(landmark ? pins.filter((e) => e !== landmark) : pins))
  let pinchStart: number | undefined
  let pinAnimation = 0
  let motion = $state.raw<((distance: number) => number) | undefined>()
  const split = $derived(motion ?? pinSplit(radius))
  // Blend the current and final split of each pair. A settled pair that
  // stays together throughout a zoom step should never briefly open.
  function easePins(from: (distance: number) => number) {
    const to = pinSplit(radius)
    const start = performance.now()
    function step(t: number) {
      const progress = Math.min(1, Math.max(0, (t - start) / 165))
      if (progress === 1 || prefersReducedMotion.current) {
        motion = undefined
        return
      }
      const k = progress * progress * (3 - 2 * progress)
      motion = k === 0 ? from : (d) => from(d) * (1 - k) + to(d) * k
      pinAnimation = requestAnimationFrame(step)
    }
    step(start)
  }
  const groups = $derived(
    projectPins(
      tree,
      split,
      (items) => pinStack(items, Math.max(time.now, mapTime), fills, visible, ongoing).lead,
    ),
  )
  const clusters = $derived.by(() => {
    const shown = []
    for (const g of groups) {
      const { x, y } = screenPoint(g)
      if (x < -24 || x > width + 24 || y < 0 || y > height + 48) continue
      shown.push({ x, y, items: g.items, opacity: g.opacity })
    }
    return shown
  })
  function strength(e: Entry) {
    return fills?.get(e) ?? 0.01
  }
  function status(value?: number) {
    if (value === undefined) return
    if (value === 0) return 'Ended'
    if (value === 1) return mapTime === time.now ? 'Underway' : 'Underway at selected time'
    return value >= 0.56 ? 'Starting soon' : 'Upcoming'
  }
  function timing(e: Entry) {
    const slot = sessionAt(e, Math.max(time.now, mapTime)) ?? e.times?.at(-1)
    if (!slot) return
    const value = fills?.get(e)
    if (time.playa) return value === 1 || value === 0 ? time.end(slot) : time.full(slot.start)
    if (value === 0) return 'Ended ' + time.compact(slot.end)
    if (value === 1) return 'Ends ' + time.compact(slot.end)
    return 'Starts ' + time.compact(slot.start)
  }
  function nearby(items: Entry[], lead: Entry) {
    group = [...items].sort(
      (a, b) =>
        Number(b === lead) - Number(a === lead) ||
        Number(visible?.has(b) ?? false) - Number(visible?.has(a) ?? false) ||
        strength(b) - strength(a),
    )
  }
  let nearMan = $derived(
    showPins &&
      clusters.some((c) => Math.abs(c.x - cx) < (small ? 36 : 50) && c.y > cy + 8 && c.y < cy + 80),
  )
  // Keep the Temple accessible above or below a nearby result pin.
  const templeLabel = $derived.by(() => {
    if (!showPins || !temple?.point) return
    const spot = screenPoint(temple.point)
    const near = clusters.find(
      (c) => Math.abs(c.x - spot.x) < 36 && c.y >= spot.y - 12 && c.y < spot.y + 54,
    )
    if (near) return near.y > spot.y + 14 ? 'above' : 'below'
  })
  let centerY = $derived(cy + city.center * scale)
  let nearCenter = $derived(
    (showPins || id) &&
      clusters.some(
        (c) =>
          Math.abs(c.x - cx) < (small ? 53 : 64) &&
          c.y > centerY - 10 &&
          c.y < centerY + (small ? 45 : 55),
      ),
  )
  export function currentView() {
    return { x: view.x, y: view.y, zoom: view.zoom }
  }
  const membership = $derived(new Set(pins))
  let overlaps = $derived(group.length > 0 && group.every((e) => membership.has(e)))
</script>

<svelte:window onblur={resetGesture} onresize={resetGesture} />

<div class="cartography" bind:clientWidth={width} bind:clientHeight={height}>
  <div class="sky" style:opacity={Math.max(0, 1 - (view.zoom - 1) * 3)}><Horizon /></div>
  <svg class="contours" aria-hidden="true" viewBox="0 0 1000 800" preserveAspectRatio="none">
    {#each [0, 1] as side}
      <g transform={side ? 'translate(1000 30) scale(-1 1)' : ''}>
        {#each Array(12) as _, i}
          <path
            transform={'translate(' + -i * 10 + ',' + i * 4 + ')'}
            d={side
              ? 'M-10 180 Q130 200 138 260 T88 352 Q75 396 95 450 T22 608 T145 710 L372 880'
              : 'M-40 115 Q20 148 67 156 T149 260 Q99 291 115 358 T72 483 Q5 521 48 597 T131 670 Q210 677 224 735 T400 859'}
          />
        {/each}
      </g>
    {/each}
  </svg>
  <div class="texture"></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (keyboard-operable interactive map) -->
  <div
    class="frame"
    style:--offset={offset + 'px'}
    role="application"
    aria-label="City map. Arrow keys pan, plus and minus zoom, Home resets. Press Enter to set your location at the center."
    tabindex="0"
    bind:this={frame}
    onpointerdown={down}
    oncontextmenu={(e) => e.preventDefault()}
    onclickcapture={(e) => {
      if (suppressClick && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
    }}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onlostpointercapture={(e) => {
      if (!frame?.hasPointerCapture(e.pointerId)) up(e)
    }}
    onkeydown={keyboard}
    onwheel={wheel}
    ondblclick={(e) => {
      if (e.target === frame) zoom(1.6, e.offsetX, e.offsetY)
    }}
  >
    <svg width="100%" height="100%" class="streets" aria-hidden="true">
      <g transform={'translate(' + cx + ' ' + cy + ') scale(' + scale + ')'}>
        <path
          class="fence"
          style:opacity={view.zoom < 1 || view.y < 0 ? 0.65 : 0.26}
          d={'M' + Array.from({ length: 5 }, (_, i) => xy(i * 2.4, city.outer)).join(' L') + 'Z'}
        />
        <path
          class="blocks"
          d={arc(outer) + ' L' + xy(10, 2500) + ' A2500 2500 0 1 0 ' + xy(2, 2500) + 'Z'}
        />
        <g fill="var(--street,#855739)" opacity="0.5" pointer-events="none">
          {#each city.toilets ?? [] as [x, y, angle]}
            <rect
              transform={`translate(${x} ${y}) rotate(${angle})`}
              x="-54"
              y="-20"
              width="108"
              height="40"
            />
          {/each}
        </g>
        <g class="roads" stroke-width={Math.max(1 / scale, 21)}>
          {#each city.radii as r, i}
            <path
              d={ring(i, r)}
              class={{ major: i === 0 || i === city.radii.length - 1 }}
              stroke-width={i === 0 || i === city.radii.length - 1 ? Math.max(2 / scale, 42) : undefined}
            />
          {/each}
          {#each hours as h}
            <path
              d={'M' +
                xy(h, 2500) +
                ' L' +
                xy(
                  h,
                  h === 6
                    ? city.outer * Math.cos(Math.PI / 5)
                    : h === 5.5 || h === 6.5
                      ? city.year === 2017
                        ? outer + 750
                        : 6330
                      : outer,
                )}
              stroke-width={h % 1 === 0 ? Math.max(1.55 / scale, 32) : undefined}
            />
          {/each}
          {#each quarters as h}
            <path d={'M' + xy(h, city.quarter) + ' L' + xy(h, quarterEnd(h))} />
          {/each}
          <path d={'M' + xy(5, outer) + ' L' + xy(4.8, city.outer)} />
          <path
            class="promenade"
            d={'M-2500 0H2500M0 -' + (city.year === 2017 ? 3180 : 2500) + 'V2500'}
          />
          {#each city.plazas as [hour, radius]}
            {const p = $derived(polar(hour, radius))}
            <circle cx={p.x} cy={p.y} r={plazaRadius(city, radius)} />
          {/each}
          {#if city.rod}
            <circle cx="0" cy={city.center} r={city.rod} fill="#edd4ae" />
          {/if}
          <circle cx="0" cy={city.center} r={city.year <= 2018 ? 330 : 320} />
          <circle cx="0" cy={city.center} r={city.year === 2026 ? 110 : 104} fill="#a16b46" />
          <circle r={city.year === 2026 ? 200 : 280} />
        </g>
        {#if showLabels}
          <g class="labels" font-size={(small ? 11 : 14) / scale}>
            {#each hours as h}
              {const pos = $derived(polar(h, outer + (small ? 16 : 24) / scale))}
              {#if !small || h % 1 === 0 || view.zoom > 1.3}
                <text
                  x={pos.x}
                  y={pos.y - (fills && (h === 10 || h === 2) && view.zoom <= 1.3 ? 17 / scale : 0)}
                  class={{ half: h % 1 !== 0 }}
                >
                  {Math.floor(h)}:{h % 1 === 0 ? '00' : '30'}
                </text>
              {/if}
            {/each}
            {#each [2, 10] as h}
              <g
                transform={'rotate(' + (h === 2 ? -30 : 30) + ')'}
                font-size={(small ? 10 : 12) / scale}
              >
                {#each city.radii as r, i}
                  {#if i > 0 && (240 * scale > 12 || (scale > 0.02 && i % 2 === 1))}
                    {const clearance = $derived(
                      city.plazas.some(([hour, distance]) => hour === h && distance === r)
                        ? plazaRadius(city, r)
                        : 0,
                    )}
                    <text x={h === 2 ? r : -r} y={-11 / scale - clearance} class="letter">
                      {street(i)}
                    </text>
                  {/if}
                {/each}
              </g>
            {/each}
            {#if scale > 0.037}
              {#each [3.9, 8.1] as h}
                {const p = $derived(polar(h, 2500 - 11 / scale))}
                <text
                  x={p.x}
                  y={p.y}
                  class="esplanade"
                  font-size={Math.min(11, 175 * scale) / scale}
                  transform={'rotate(' + (h * 30 - 180) + ' ' + p.x + ' ' + p.y + ')'}
                >
                  ESPLANADE
                </text>
              {/each}
            {/if}
            {#if view.zoom > 1.75 && scale > 0.044}
              {#each [3.3, 4.8, 7.2, 8.7] as h}
                {#each city.radii.slice(1) as r, i}
                  {const p = $derived(polar(h, r))}
                  <text
                    x={p.x}
                    y={p.y}
                    font-size={12 / scale}
                    class="letter"
                    transform={'rotate(' + (h * 30 - 180) + ' ' + p.x + ' ' + p.y + ')'}
                  >
                    {(i + 1) % 2 || scale > 0.09 ? city.names[i + 1] : street(i + 1)}
                  </text>
                {/each}
              {/each}
              {#each quarters as h}
                {const p = $derived(polar(h, outer + 20 / scale))}
                <text x={p.x} y={p.y} class="half">{Math.floor(h)}:{h % 1 === 0.25 ? '15' : '45'}</text>
              {/each}
            {/if}
          </g>
        {/if}
      </g>
    </svg>
    {#if showLabels}
      <div class="landmark man" style:left={cx + 'px'} style:top={cy + 'px'}>
        <img src="/mark.svg" alt="The Man" width={small ? 23 : 34} />{#if !nearMan && scale > 0.018}<span
            aria-hidden="true"
          >
            The Man
          </span>{/if}
      </div>
      {#if temple?.point && (scale > 0.018 || (landmark && showPins && membership.has(temple))) && (landmark || !((showPins || id) && membership.has(temple)))}
        <button
          class={['landmark', 'temple', templeLabel]}
          aria-label="The Temple"
          inert={choosingDistance}
          style:left={cx + temple.point.x * scale + 'px'}
          style:top={cy + temple.point.y * scale + 'px'}
          onclick={() => open(temple!)}
        >
          <svg width={small ? 21 : 28} viewBox="0 0 30 23" fill="currentColor">
            <path
              d="M1 22v-2h28v2zm3-3v-6h3v6zm6 0v-6h3v6zm7 0v-6h3v6zm6 0v-6h3v6zM1 12l8-5h12l8 5zM6 6l9-5 9 5Z"
            />
          </svg>{#if scale > 0.018}The Temple{/if}
        </button>
      {/if}
      {#if scale > 0.016 && !nearCenter}
        <span class="landmark center" style:left={cx + 'px'} style:top={centerY + 'px'}>
          Center Camp
        </span>
      {/if}
    {/if}
    {#if showPins || id}
      {#each clusters as cluster (cluster.items[0].id)}
        {const first = $derived(cluster.items[0])}
        {const multi = $derived(cluster.items.length > 1)}
        {const stack = $derived(
          pinStack(cluster.items, Math.max(time.now, mapTime), fills, visible, ongoing),
        )}
        {const lead = $derived(stack.lead)}
        {const value = $derived(fills?.get(lead))}
        {const inList = $derived(visible ? cluster.items.filter((e) => visible.has(e)) : [])}
        {const inView = $derived(inList.length > 0)}
        {const flag = $derived(!multi && torille.flagged(first))}
        {const Icon = $derived(listingIcon(lead))}
        {#if value !== undefined}<span class="sr-only" id={'status-' + first.id}>
            {status(value)}{#if stack.count > 1 && !multi}, {stack.count} sessions {value === 0
                ? 'ended'
                : 'remaining'}{/if}
          </span>{/if}
        <button
          class={[
            'pin',
            lead.kind,
            {
              explore: !!fills,
              inView,
              timed: value !== undefined,
              ended: value === 0,
              underway: value === 1,
              strong: value !== undefined && value >= 0.68,
              stacked: stack.count >= 2,
              hot: cluster.items.some((e) => e.id === hovered),
            },
          ]}
          aria-describedby={value === undefined ? undefined : 'status-' + first.id}
          aria-label={multi
            ? cluster.items.length + ' nearby results'
            : 'Map: ' + first.name + (flag ? ', Finland' : '')}
          style:opacity={cluster.opacity < 1 ? cluster.opacity : undefined}
          style:left={cluster.x + 'px'}
          style:top={cluster.y + 'px'}
          title={cluster.items.length > 12
            ? [cluster.items.length + ' nearby results', ...inList.map((e) => e.name)].join(' · ')
            : cluster.items.map((e) => e.name).join(' · ')}
          onpointerenter={(e) => {
            if (e.pointerType === 'mouse') highlight(inList[0]?.id ?? lead.id)
          }}
          onpointerleave={() => highlight('')}
          onclick={() => {
            if (multi) nearby(cluster.items, lead)
            else if (!id) open(first)
            else zoom(1.35, cluster.x, cluster.y)
          }}
        >
          {#if stack.count >= 3}<i class="back far" aria-hidden="true"></i>{/if}
          {#if stack.count >= 2}<i class="back" aria-hidden="true"></i>{/if}
          <span style:--fill={value !== undefined ? value * 100 + '%' : undefined}>
            {#if flag}<b>🇫🇮</b>{:else}<Icon size={small ? 15 : 19} strokeWidth={2.25} />{/if}
          </span>
        </button>
      {/each}
    {/if}
    {#if marked}
      {const spot = $derived(screenPoint(marked))}
      <button
        class="my-location"
        inert={spot.x < 0 || spot.y < 0 || spot.x > width || spot.y > height}
        aria-label="Your location"
        title="Your location"
        aria-haspopup="dialog"
        style:left={spot.x + 'px'}
        style:top={spot.y + 'px'}
        onclick={() => {
          if (marked) pending = { action: 'remove', point: marked }
        }}
      ></button>
    {/if}
  </div>
  {#if pressing}
    <span class="hold-ring" style:left={pressing.x + 'px'} style:top={pressing.y + 'px'}>
      <svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r="24" stroke="white" />
        <circle cx="28" cy="28" r="24" stroke="currentColor" pathLength="1" />
      </svg>
    </span>
  {/if}
  {#if pending && frame}
    {const spot = $derived(screenPoint(pending.point))}
    {#if pending.action !== 'remove'}
      <span class="proposed-location" style:left={spot.x + 'px'} style:top={spot.y + 'px'}></span>
    {/if}
    <LocationPrompt
      {frame}
      description={describePoint(pending.point)}
      point={spot}
      action={pending.action}
      finish={finishLocation}
    />
  {/if}
  {#if choosingDistance && !pending}
    <div class="distance-prompt">
      <span role="status">
        Press and hold where you are to {choosingTrip ? 'estimate travel time' : 'sort by distance'}.
      </span>
      <button onclick={cancelDistance}>Cancel</button>
    </div>
  {:else if hint}<div class="location-hint" role="status" lang={hint === celebration ? 'fi' : undefined}>
      {hint}
    </div>{/if}
  {#if showPins && !choosingDistance && fills?.size && height >= 290 && width >= (showPast ? 375 : 340) && !dense}
    <div class="pin-key">
      {#if showPast}<span><i class="ended"></i>Ended</span>{/if}
      {#if !ongoing}<span><i></i>Later</span><span><i class="soon"></i>Soon</span>{/if}<span>
        <i class="live"></i>Underway
      </span>
      {#if visible}<span><i class="lit"></i>In view</span>{/if}
    </div>
  {/if}
  <div class="compass" aria-hidden="true">
    <span>N</span>
    <svg viewBox="0 0 44 44" width="100%">
      <circle cx="22" cy="22" r="15" stroke="currentColor" fill="#fff4dd" fill-opacity=".72" />
      <path d="M22 0L28 22L22 44L16 22Z" fill="#39342d" />
      <path d="M22 0L28 22H16Z" fill="#e2572b" /><path
        d="M22 0L22 44L16 22Z"
        fill="#fff7e2"
        fill-opacity=".4"
      />
    </svg>
  </div>
  <div class="maptools">
    <button
      class="map-button"
      aria-label="Map layers"
      title="Map layers"
      aria-expanded={showLayers}
      onclick={() => (showLayers = !showLayers)}
    >
      <Layers size={20} />
      {#if limited || !showPins}<i class="restricted" aria-hidden="true"></i>{/if}
    </button>
    {#if showLayers}
      <div
        class="layers"
        role="group"
        aria-label="Map display"
        style:max-height={Math.max(58, height - 78) + 'px'}
      >
        {#if listRows}
          <label>
            <input
              type="radio"
              name="pin-visibility"
              checked={!listOnly && showPins}
              onchange={() => {
                listOnly = false
                showPins = true
                group = []
              }}
            />All matching results
          </label>
          <label>
            <input
              type="radio"
              name="pin-visibility"
              checked={listOnly && showPins}
              onchange={() => {
                listOnly = true
                showPins = true
                group = []
              }}
            />Results visible in list
          </label>
        {/if}
        <button onclick={() => (showLabels = !showLabels)} aria-pressed={showLabels}>
          Labels {#if showLabels}<Check size={16} />{/if}
        </button>
        <button
          onclick={() => {
            showPins = !showPins
            group = []
          }}
          aria-pressed={showPins}
        >
          Result pins {#if showPins}<Check size={16} />{/if}
        </button>
      </div>
    {/if}
    <div class="zooms">
      <button
        class="map-button"
        aria-label="Zoom in"
        disabled={view.zoom >= 12}
        onclick={() => zoom(1.4)}
      >
        <Plus size={21} />
      </button>
      <button
        class="map-button"
        aria-label="Zoom out"
        disabled={view.zoom <= minZoom}
        onclick={() => zoom(1 / 1.4)}
      >
        <Minus size={21} />
      </button>
    </div>
    <button
      class={['map-button', 'locate', { placed: !!marked }]}
      aria-label={locationLabel}
      title={locationLabel}
      onclick={locate}
    >
      <LocateFixed size={21} />
    </button>
  </div>
  <span class="scale" style:width={ruler.width + 'px'}>{ruler.label}</span>
  {#if overlaps}
    <div class="cluster">
      <button class="icon" aria-label="Close nearby results" onclick={() => (group = [])}>
        <X size={18} />
      </button>
      <h3>Nearby results</h3>
      {#each group as entry}<button
          class="link-row"
          onclick={() => {
            open(entry, undefined, group)
            group = []
          }}
        >
          <span>
            {torille.name(entry)}
            {#if fills?.has(entry)}<small class={{ past: fills.get(entry) === 0 }}>
                {timing(entry)}
              </small>{/if}
          </span>{@render distance(entry)}
        </button>{/each}
    </div>
  {/if}
</div>

<style>
  .restricted {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--red);
  }
  .maptools > .map-button {
    position: relative;
  }
  .layers {
    width: min(216px, 68vw);
    overflow: auto;
    z-index: 3;
  }
  .layers label {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 40px;
    padding-inline: 8px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
  }
  .layers input {
    width: 17px;
    height: 17px;
    margin: 0;
  }
  .layers label + button {
    border-top: 1px solid var(--line);
  }
  .temple.above {
    transform: translate(-50%, -100%);
    z-index: 1;
  }
  .temple.below {
    transform: translate(-50%, 50%);
    z-index: 1;
  }
  .frame {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    isolation: isolate;
  }
  .frame:focus-visible::after {
    content: '';
    pointer-events: none;
    position: absolute;
    top: 50%;
    left: 50%;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid var(--blue);
    box-shadow: 0 0 0 2px white;
    transform: translate(-50%, -50%);
  }
  .locate.placed {
    color: var(--blue);
    border-color: #1565c440;
  }
  .locate.placed :global(circle) {
    fill: currentColor;
  }
  .my-location,
  .proposed-location,
  .hold-ring {
    position: absolute;
    z-index: 3;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
  .my-location {
    pointer-events: auto;
    border-radius: 50%;
  }
  .my-location::before,
  .proposed-location::before {
    content: '';
    width: 14px;
    height: 14px;
    background: #1475e2;
    border: 3px solid white;
    box-shadow:
      0 1px 5px #00386570,
      0 0 0 6px #1475e22e;
    border-radius: 50%;
  }
  .hold-ring {
    width: 56px;
    height: 56px;
    color: #1475e2;
    fill: none;
    stroke-width: 4;
    animation: reveal 0.08s 0.18s both;
  }
  .hold-ring svg {
    transform: rotate(-90deg);
  }
  .hold-ring circle:last-child {
    stroke-dasharray: 1;
    animation: hold 0.82s 0.18s linear both;
  }
  @keyframes reveal {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes hold {
    from {
      stroke-dashoffset: 1;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  .distance-prompt {
    display: flex;
    align-items: center;
    position: absolute;
    top: 12px;
    left: max(12px, 50% - 195px);
    width: min(390px, calc(100% - 68px));
    z-index: 4;
    padding: 6px 6px 6px 16px;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    font-size: 14px;
    font-weight: 600;
    gap: 8px;
    pointer-events: none;
  }
  .distance-prompt button {
    pointer-events: auto;
    color: var(--red);
    font-weight: 700;
    padding: 0 12px;
    min-height: 44px;
  }
  .location-hint {
    position: absolute;
    pointer-events: none;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: min(310px, max(174px, 100% - 112px));
    padding: 10px 15px;
    border-radius: 16px;
    background: #292821f5;
    color: #fffefa;
    white-space: pre-line;
    text-wrap: balance;
    font-size: 14px;
    text-align: center;
    line-height: 1.35;
    font-weight: 600;
    box-shadow: var(--shadow);
    z-index: 4;
  }
</style>
