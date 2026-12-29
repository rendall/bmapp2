<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Check, Clock3, CalendarDays, ChevronDown, X } from '@lucide/svelte'
  import { day, quarter, clock, weekday, shortDate, fullDay } from './lib/catalog.ts'
  import { relativeTime } from './lib/schedule.ts'
  let {
    firstDay,
    lastDay,
    at,
    minute,
    fromNow,
    duringBurn,
    change,
    quick = false,
    show = $bindable(false),
    controls,
  }: {
    firstDay: number
    lastDay: number
    at: number | null
    minute: number
    fromNow: boolean
    duringBurn: boolean
    show?: boolean
    controls?: Snippet
    quick?: boolean
    change: (n: number | null, remaining?: boolean) => void
  } = $props()
  const last = $derived(lastDay + day - quarter)
  let preview = $state<number>()
  const start = $derived(fromNow ? minute : firstDay)
  const selected = $derived(preview === undefined ? at : Math.max(start, preview))
  const following = $derived(fromNow && selected === minute)
  const exact = $derived(
    selected === null
      ? shortDate(firstDay) + ' – ' + shortDate(lastDay)
      : weekday(selected) + ', ' + shortDate(selected) + ' · ' + clock(selected),
  )
  const relative = $derived(
    selected !== null && duringBurn ? relativeTime(selected, minute, firstDay, fromNow) : '',
  )
  // Step zero is the exact current minute. Subsequent stops stay on the
  // clock's quarter hours, even if the user started at, say, 2:17.
  const value = $derived(selected ?? start)
  const base = $derived(Math.floor(start / quarter) * quarter)
  const steps = $derived((last - base) / quarter)
  const step = $derived(Math.floor((value - base) / quarter))
  function timeAt(index: number) {
    return index === 0 ? start : base + index * quarter
  }
  const scrubbing = $derived(quick && at !== null && !show)
  // The track spans hundreds of quarter-hours on a phone. Without lifting
  // a finger, drag above the track to move one quarter-hour per 8 pixels.
  let input = $state<HTMLInputElement>()
  let drag:
    | { id: number; x: number; y: number; origin: number; left: number; right: number; scale: number }
    | undefined
  let fine = $state(false)
  function begin(e: PointerEvent & { currentTarget: HTMLSpanElement }) {
    if (!e.isPrimary || e.button !== 0 || drag || !input || !steps) return
    e.preventDefault()
    input.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    const bounds = input.getBoundingClientRect()
    const width = Math.max(1, bounds.width - 20)
    const x = e.clientX - bounds.left - 10
    const index =
      at !== null && x > 0 && x < width && Math.abs(x - (width * step) / steps) < 10
        ? step
        : Math.round(Math.max(0, Math.min(1, x / width)) * steps)
    // Keep the gesture anchored to the same clock time across minute ticks.
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin: base + index * quarter,
      left: bounds.left + 10,
      right: bounds.right - 10,
      scale: steps / width,
    }
    preview = timeAt(index)
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    if (!fine && drag.y - e.clientY > 32) {
      fine = true
      drag.x = e.clientX
      drag.origin = base + step * quarter
    }
    // Rounding the initial hit and the movement separately can miss the edge
    // by a quarter hour. Always reach Now when dragged all the way back.
    if (!fine && e.clientX <= drag.left) preview = start
    else if (!fine && e.clientX >= drag.right) preview = last
    else {
      const delta = Math.round((e.clientX - drag.x) * (fine ? 1 / 8 : drag.scale))
      preview = Math.max(start, Math.min(last, drag.origin + delta * quarter))
    }
  }
  function finish(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    if (e.type === 'pointerup' && preview !== undefined) change(selected)
    drag = undefined
    preview = undefined
    fine = false
  }
</script>

{#snippet dragHint()}
  <small class="time-hint">{fine ? '15-minute steps' : 'Slide up to fine-tune'}</small>
{/snippet}

<div class={['timebar', { expanded: show, scrubbing, timed: selected !== null }]}>
  {#if show}
    <div class="time-options">
      {#if controls}{@render controls()}{:else}<Clock3 size={16} />{/if}
      <div class="time-label">
        {#if controls && preview !== undefined}
          <strong>{exact}</strong>
          {@render dragHint()}
        {:else if fromNow && relative}
          <strong>{relative}</strong>
          <small>{exact}</small>
        {:else}
          <strong>{exact}</strong>
          {#if relative}<small>{relative}</small>{:else if controls && selected === null}<small>
              All week
            </small>{/if}
        {/if}
      </div>
      {#if preview !== undefined}
        {#if !controls}{@render dragHint()}{/if}
      {:else}
        {#if duringBurn}
          <button class="now" aria-pressed={following} onclick={() => change(minute, true)}>Now</button>
        {/if}
        {#if !controls}<button
            onclick={() => {
              change(null)
              show = false
            }}
          >
            All week
          </button>{/if}
      {/if}
      <button
        class={controls ? 'confirm' : 'icon'}
        onclick={() => (show = false)}
        aria-label="Collapse time controls"
      >
        {#if controls}<Check size={20} />{:else}<X size={18} />{/if}
      </button>
    </div>
  {:else}
    {#if scrubbing && preview !== undefined}
      {@render dragHint()}
    {/if}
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
        disabled={steps === 0}
        oninput={(e) => change(timeAt(e.currentTarget.valueAsNumber))}
      />
    </span>
  {/if}
</div>
