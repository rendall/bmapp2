<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Undo2, Check, RefreshCw, Clock3, CalendarDays, ChevronDown, X } from '@lucide/svelte'
  import { day, quarter, shortDate, weekday } from './lib/catalog.ts'
  import type { TimeDisplay } from './lib/time.ts'
  import TimeSwitch from './TimeSwitch.svelte'
  let {
    start,
    lastDay,
    at,
    time,
    toggleMode,
    duringBurn,
    previewCount,
    ongoing,
    setOngoing,
    onpreview,
    change,
    refresh,
    quick = false,
    permanent = false,
    countInList = false,
    show,
    setPicker,
    controls,
  }: {
    start: number
    lastDay: number
    at: number | null
    time: TimeDisplay
    toggleMode: () => void
    duringBurn: boolean
    show: boolean
    setPicker: (open: boolean) => void
    controls?: Snippet
    quick?: boolean
    permanent?: boolean
    countInList?: boolean
    onpreview: (at?: number) => void
    previewCount: (at: number) => string
    ongoing: boolean
    setOngoing: (value: boolean) => void
    change: (n: number) => void
    refresh: () => void
  } = $props()
  const clock = $derived(time.clock)
  const last = $derived(lastDay + day - quarter)
  let preview = $state<number>()
  $effect(() => {
    if (preview === undefined) return
    onpreview(preview)
    return () => onpreview()
  })
  const value = $derived(Math.max(start, preview ?? at ?? start))
  const count = $derived(previewCount(value))
  const following = $derived(value === time.now)
  const label = $derived(time.stamp(value))
  const spoken = $derived(label.replace(/ min(?= ago|$)/, ' minutes'))
  // Step zero is the exact current minute. Subsequent stops stay on the
  // clock's quarter hours, even if the user started at, say, 2:17.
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
    if (e.type === 'pointerup' && preview !== undefined) change(value)
    drag = undefined
    preview = undefined
    fine = false
  }
</script>

{#snippet dragHint()}
  <small class="time-hint">{fine ? '15-minute steps' : 'Slide up to fine-tune'}</small>
{/snippet}

<div class={['timebar', { expanded: show, permanent, scrubbing, timed: at !== null }]}>
  {#if permanent}
    <div class="fixed-time">
      <Clock3 size={19} />
      {#if duringBurn && following && preview === undefined}
        <button aria-label="Refresh at Now" onclick={() => refresh()}>Now</button>
      {/if}
      <strong>
        {weekday(value)}{duringBurn || time.playa ? '' : ', ' + shortDate(value)}
        {clock(value)}
      </strong>
      {#if preview !== undefined}
        {#if countInList}{@render dragHint()}{:else}<span class="time-count">{count}</span>{/if}
      {:else}
        {#if duringBurn && !following}
          <button class="back-now" aria-label="Return to Now" onclick={() => change(time.now)}>
            <Undo2 size={15} /> Now
          </button>
        {/if}
        <TimeSwitch playa={time.playa} toggle={toggleMode} />
      {/if}
    </div>
  {:else if show}
    <div class="time-options">
      {#if preview !== undefined}
        <span class="time-count">{count}</span>
        <div class="time-label">
          <strong>{label}</strong>
          {@render dragHint()}
        </div>
      {:else}
        {#if controls}{@render controls()}{:else}<Clock3 size={16} />{/if}
        <TimeSwitch playa={time.playa} toggle={toggleMode} headline={label} />
        {#if time.playa && following && duringBurn}
          <button
            class="now"
            aria-label="Refresh at Now"
            title="Refresh at Now"
            onclick={() => refresh()}
          >
            <RefreshCw size={17} />
          </button>
        {:else if duringBurn}
          <button class="now" aria-pressed={following} onclick={() => change(time.now)}>Now</button>
        {/if}
      {/if}
      <button
        class={controls ? 'confirm' : 'icon'}
        onclick={() => setPicker(false)}
        aria-label="Collapse time controls"
      >
        {#if controls}<Check size={20} />{:else}<X size={18} />{/if}
      </button>
    </div>
  {:else}
    {#if scrubbing && preview !== undefined}
      <span class="quick-preview">
        <span class="time-count">{count}</span>
        {@render dragHint()}
      </span>
    {/if}
    <button
      class="when"
      aria-label="Explore by time"
      aria-describedby="collapsed-time"
      data-time-trigger
      onclick={() => setPicker(true)}
    >
      <CalendarDays size={21} /><span id="collapsed-time">
        <b>{time.playa ? label : shortDate(value)}</b>
        {#if !time.playa}<small>{clock(value)}</small>{/if}
      </span><ChevronDown size={16} />
    </button>
  {/if}
  {#if show || scrubbing}
    {#if !countInList}<span id="timeline-count" hidden>{count}</span>{/if}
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
        aria-label="Timeline"
        aria-describedby={permanent && !countInList && preview === undefined
          ? undefined
          : 'timeline-count'}
        aria-valuetext={time.playa ? spoken : time.day(value) + ', ' + clock(value)}
        disabled={steps === 0}
        oninput={(e) => change(timeAt(e.currentTarget.valueAsNumber))}
      />
    </span>
  {/if}
  {#if show && !permanent}
    <label class="ongoing">
      <input
        type="checkbox"
        checked={ongoing}
        onchange={(e) => setOngoing(e.currentTarget.checked)}
      />Only show events underway {time.underway(value, duringBurn)}
    </label>
  {/if}
</div>

<style>
  .fixed-time {
    display: flex;
    align-items: center;
    min-height: 40px;
    gap: 6px;
    font-size: 14px;
  }
  .fixed-time > :global(svg) {
    color: var(--red);
    flex: none;
  }
  .fixed-time strong {
    margin-right: auto;
    font-weight: 550;
    color: var(--soft);
    line-height: 1.15;
  }
  .fixed-time button {
    min-height: 38px;
    padding: 0;
    font-size: 16px;
    font-weight: 750;
  }
  .fixed-time .back-now {
    color: var(--red);
    gap: 3px;
    font-size: 13px;
    margin-right: auto;
  }
  .fixed-time .time-hint {
    text-align: right;
  }
  @media (max-width: 360px), (orientation: landscape) and (max-height: 520px) {
    .fixed-time {
      gap: 4px;
      font-size: 12px;
    }
    .fixed-time button {
      font-size: 14px;
    }
  }

  .ongoing {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 32px;
    font-size: 13px;
    font-weight: 650;
    cursor: pointer;
    width: fit-content;
  }
  .ongoing input {
    width: 17px;
    height: 17px;
    margin: 0;
  }
  .time-count {
    color: var(--success);
    font-size: 13px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    min-width: 7.5em;
  }
  .quick-preview {
    display: grid;
    gap: 2px;
  }
</style>
