<script lang="ts">
  import { Clock3, CalendarDays, ChevronDown, X } from '@lucide/svelte'
  import { day, quarter, clock, weekday, shortDate, fullDay } from './lib/catalog.ts'
  import { relativeTime } from './lib/schedule.ts'
  let {
    firstDay,
    lastDay,
    at,
    now,
    live,
    duringBurn,
    change,
    quick = false,
  }: {
    firstDay: number
    lastDay: number
    at: number | null
    now: number
    live: boolean
    duringBurn: boolean
    quick?: boolean
    change: (n: number | null, follow?: boolean) => void
  } = $props()
  const last = $derived(lastDay + day - quarter)
  let show = $state(false)
  let preview = $state<number>()
  const selected = $derived(preview ?? at)
  const minute = $derived(Math.floor(now / 60000) * 60000)
  const following = $derived(live && preview === undefined)
  const relative = $derived(
    selected !== null && duringBurn ? relativeTime(selected, minute, firstDay) : '',
  )
  const value = $derived(selected ?? firstDay)
  const steps = $derived((last - firstDay) / quarter)
  const step = $derived(Math.min(steps, Math.round((value - firstDay) / quarter)))
  const scrubbing = $derived(quick && at !== null && !show)
  // The track spans hundreds of quarter-hours on a phone. Without lifting
  // a finger, drag above the track to move one quarter-hour per 8 pixels.
  let input = $state<HTMLInputElement>()
  let drag: { id: number; x: number; y: number; start: number; width: number } | undefined
  let fine = $state(false)
  function begin(e: PointerEvent & { currentTarget: HTMLSpanElement }) {
    if (!e.isPrimary || e.button !== 0 || drag || !input) return
    e.preventDefault()
    input.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    const bounds = input.getBoundingClientRect()
    const width = Math.max(1, bounds.width - 20)
    const x = e.clientX - bounds.left - 10
    const start =
      at !== null && Math.abs(x - (width * step) / steps) < 10
        ? step
        : Math.round(Math.max(0, Math.min(1, x / width)) * steps)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start, width }
    preview = firstDay + start * quarter
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    if (!fine && drag.y - e.clientY > 32) {
      fine = true
      drag.x = e.clientX
      drag.start = step
    }
    const delta = Math.round((e.clientX - drag.x) * (fine ? 1 / 8 : steps / drag.width))
    preview = firstDay + Math.max(0, Math.min(steps, drag.start + delta)) * quarter
  }
  function finish(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    if (e.type === 'pointerup' && preview !== undefined) change(preview)
    drag = undefined
    preview = undefined
    fine = false
  }
</script>

<div class={['timebar', { expanded: show, scrubbing, timed: selected !== null }]}>
  {#if show}
    <div class="time-options">
      <Clock3 size={16} />
      <div class="time-label">
        <strong>
          {selected === null
            ? shortDate(firstDay) + ' – ' + shortDate(lastDay)
            : weekday(selected) + ', ' + shortDate(selected) + ' · ' + clock(selected)}
        </strong>
        {#if relative && !following}<small>{relative}</small>{/if}
      </div>
      {#if preview !== undefined}
        <small class="time-hint">{fine ? '15-minute steps' : 'Slide up to fine-tune'}</small>
      {:else}
        {#if duringBurn}
          <button aria-pressed={following} onclick={() => change(minute, true)}>Now</button>
        {/if}
        <button
          onclick={() => {
            change(null)
            show = false
          }}
        >
          All week
        </button>
      {/if}
      <button class="icon" onclick={() => (show = false)} aria-label="Collapse time controls">
        <X size={18} />
      </button>
    </div>
  {:else}
    <button class="when" aria-label="Explore by time" onclick={() => (show = true)}>
      <CalendarDays size={21} /><span>
        <b>{selected === null ? 'All week' : following ? 'Now' : shortDate(selected)}</b>
        <small>
          {selected === null ? shortDate(firstDay) + ' – ' + shortDate(lastDay) : clock(selected)}
        </small>
      </span><ChevronDown size={16} />
    </button>
  {/if}
  {#if show || scrubbing}
    <!-- Handle pointer gestures on the track so the native thumb doesn't jump
             to the raw touch position while fine-tuning. The range keeps keyboard and screen reader support. -->
    <span
      class="time-track"
      role="presentation"
      onpointerdown={begin}
      onpointermove={move}
      onpointerup={finish}
      onpointercancel={finish}
      onlostpointercapture={finish}
    >
      <input
        bind:this={input}
        type="range"
        min="0"
        max={steps}
        step="1"
        value={step}
        aria-label="Playa time"
        aria-valuetext={fullDay(value) + ', ' + clock(value)}
        oninput={(e) => change(firstDay + e.currentTarget.valueAsNumber * quarter)}
      />
    </span>
  {/if}
</div>
