<script lang="ts">
  import { Clock3, Search, X } from '@lucide/svelte'
  import { kinds } from './lib/kinds.ts'
  import type { TimeDisplay } from './lib/time.ts'
  import { audiences } from './lib/experience.ts'
  import type { Filters } from './lib/search.ts'
  let {
    filters,
    time,
    showPast,
    removePast,
    change,
    pausedTime,
  }: {
    filters: Filters
    time: TimeDisplay
    showPast: boolean
    removePast: () => void
    change: (partial: Partial<Filters>) => void
    pausedTime: boolean
  } = $props()
  function fades(el: HTMLElement) {
    const refresh = () => {
      el.classList.toggle('more-left', el.scrollLeft > 1)
      el.classList.toggle('more-right', el.scrollWidth - el.scrollLeft > el.clientWidth + 1)
    }
    const size = new ResizeObserver(refresh)
    const changes = new MutationObserver(refresh)
    changes.observe(el, { childList: true, subtree: true, characterData: true })
    size.observe(el)
    el.addEventListener('scroll', refresh)
    return () => {
      el.removeEventListener('scroll', refresh)
      size.disconnect()
      changes.disconnect()
    }
  }
</script>

{#snippet tag(text: string, action: () => void, cls: string, hint: string, Icon?: typeof Search)}
  <button
    class={'active-tag ' + cls}
    aria-label={'Remove ' + hint}
    title={'Remove ' + hint}
    onclick={action}
  >
    {#if Icon}<Icon size={14} />{/if}
    <span>{text}</span><X size={14} />
  </button>
{/snippet}
<div class="active-tags" {@attach fades} role="group" aria-label="Active filters">
  {#if filters.text}{@render tag(
      filters.text,
      () => change({ text: '' }),
      'phrase',
      'search for ' + filters.text,
      Search,
    )}{/if}
  {#if filters.at !== null}
    {const stamp = $derived(time.compact(filters.at))}
    {@render tag(
      stamp + (pausedTime ? ' · Paused' : ''),
      () => change({ at: null }),
      pausedTime ? 'paused' : 'event time',
      'time ' + stamp,
      Clock3,
    )}
  {/if}
  {#if showPast}{@render tag('Show past events', removePast, 'phrase', 'Show past events')}{/if}
  {#if filters.kind !== 'all'}
    {const conf = $derived(kinds[filters.kind as keyof typeof kinds])}
    {@render tag(conf.name, () => change({ kind: 'all' }), filters.kind, conf.name, conf.icon)}
  {/if}
  {#if filters.audience !== 'all'}
    {@render tag(
      audiences[filters.audience],
      () => change({ audience: 'all' }),
      filters.kind === 'art' ? 'paused' : 'camp',
      audiences[filters.audience],
    )}
  {/if}
  {#each filters.categories as activity (activity)}
    {@render tag(
      activity,
      () => change({ categories: filters.categories.filter((x) => x !== activity) }),
      filters.kind === 'art' ? 'paused' : 'camp',
      activity,
    )}
  {/each}
</div>
