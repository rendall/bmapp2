<script lang="ts">
  import { Clock3, CalendarDays, ChevronDown, X, ChevronLeft, ChevronRight } from '@lucide/svelte'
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
  const days = $derived(
    Array.from({ length: Math.round((lastDay - firstDay) / day) + 1 }, (_, i) => firstDay + i * day),
  )
  const last = $derived(lastDay + day - quarter)
  let show = $state(false)
  let preview = $state<number>()
  const selected = $derived(preview ?? at)
  const minute = $derived(Math.floor(now / 60000) * 60000)
  const following = $derived(live && preview === undefined)
  const relative = $derived(
    selected !== null && duringBurn ? relativeTime(selected, minute, firstDay) : '',
  )
  const index = $derived(selected === null ? -1 : Math.floor((selected - firstDay) / day))
  const value = $derived(selected ?? firstDay)
  const steps = $derived((last - firstDay) / quarter)
  const step = $derived(Math.min(steps, Math.round((value - firstDay) / quarter)))
  const scrubbing = $derived(quick && at !== null && !show)
  function choose(d: number) {
    show = true
    change(d + (at === null ? day / 2 : (step * quarter) % day))
  }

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
  <div class="dates">
    <button
      class="when"
      aria-expanded={show}
      aria-label="Explore by time"
      onclick={() => (show = !show)}
    >
      <CalendarDays size={21} /><span>
        <b>{selected === null ? 'All week' : following && !show ? 'Now' : shortDate(selected)}</b>
        <small>
          {#if selected === null}
            {shortDate(firstDay) + ' – ' + shortDate(lastDay)}
          {:else if preview !== undefined && show}
            {fine ? '15-minute steps' : 'Slide up to fine-tune'}
          {:else if show}
            Black Rock City
          {:else}
            {clock(selected)}
          {/if}
        </small>
      </span><ChevronDown size={16} />
    </button>
    <div class="days">
      {#each days as d, i}
        <button aria-pressed={i === index} aria-label={fullDay(d)} onclick={() => choose(d)}>
          <small>{weekday(d)}</small><b>{shortDate(d).split(' ')[1]}</b>
        </button>
      {/each}
    </div>
    {#if show}<button
        class="icon hide-time"
        onclick={() => (show = false)}
        aria-label="Collapse time controls"
      >
        <X size={18} />
      </button>{/if}
  </div>
  {#if show || scrubbing}
    <div class="time-options">
      <div>
        <Clock3 size={16} />
        <div class="time-label">
          <strong>
            {selected === null ? 'Explore by time' : weekday(selected) + ' · ' + clock(selected)}
          </strong>
          <small>{following ? 'Live · Playa time' : relative || 'Playa time'}</small>
        </div>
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
      </div>
      <div class="time-row">
        <button
          class="icon"
          disabled={value <= firstDay}
          aria-label="15 minutes earlier"
          onclick={() => change(firstDay + (Math.ceil((value - firstDay) / quarter) - 1) * quarter)}
        >
          <ChevronLeft size={20} />
        </button>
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
        <button
          class="icon"
          disabled={value >= last}
          aria-label="15 minutes later"
          onclick={() => change(firstDay + (Math.floor((value - firstDay) / quarter) + 1) * quarter)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  {/if}
</div>
