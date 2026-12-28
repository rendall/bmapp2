<script lang="ts">
  import { Clock3, CalendarDays, ChevronDown, X, ChevronLeft, ChevronRight } from '@lucide/svelte'
  import { day, quarter, clock, weekday, shortDate, fullDay } from './lib/catalog.ts'
  let {
    firstDay,
    lastDay,
    at,
    change,
    quick = false,
  }: {
    firstDay: number
    lastDay: number
    at: number | null
    quick?: boolean
    change: (n: number | null) => void
  } = $props()
  let days = $derived(
    Array.from({ length: Math.round((lastDay - firstDay) / day) + 1 }, (_, i) => firstDay + i * day),
  )
  let show = $state(false)
  let index = $derived(at === null ? -1 : Math.floor((at - firstDay) / day))
  let time = $derived(at === null ? day / 2 : at - days[index])
  const scrubbing = $derived(quick && at !== null && !show)
  function choose(d: number) {
    show = true
    change(d + time)
  }
</script>

<div class={['timebar', { expanded: show, scrubbing, timed: at !== null }]}>
  <div class="dates">
    <button
      class="when"
      aria-expanded={show}
      aria-label="Explore by time"
      onclick={() => (show = !show)}
    >
      <CalendarDays size={21} /><span>
        <b>{at === null ? 'All week' : shortDate(at)}</b><small>
          {at === null ? shortDate(firstDay) + ' – ' + shortDate(lastDay) : clock(at)}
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
        <Clock3 size={16} /><strong>
          {at === null ? 'Choose a time' : weekday(at) + ' · ' + clock(at)}
        </strong> <small>Playa time</small>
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
          disabled={at === firstDay}
          aria-label="15 minutes earlier"
          onclick={() => change((at ?? firstDay + time) - quarter)}
        >
          <ChevronLeft size={20} />
        </button>
        <input
          type="range"
          min="0"
          max={day - quarter}
          step={quarter}
          value={time}
          aria-label="Playa time"
          aria-valuetext={clock(at ?? firstDay + time)}
          oninput={(e) => change((days[index] ?? firstDay) + e.currentTarget.valueAsNumber)}
        />
        <button
          class="icon"
          disabled={at === lastDay + day - quarter}
          aria-label="15 minutes later"
          onclick={() => change((at ?? firstDay + time) + quarter)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  {/if}
</div>
