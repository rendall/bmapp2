<script lang="ts">
  import { Clock3, Search, X } from '@lucide/svelte'
  import { kinds } from './lib/kinds.ts'
  import { featureLabels, type Filters } from './lib/filters.ts'
  let {
    filters,
    timePill,
    ongoingLabel,
    showPast,
    removePast,
    change,
    pausedTime,
    showQuery = true,
  }: {
    filters: Filters
    timePill: string
    ongoingLabel: string
    showPast: boolean
    removePast: () => void
    change: (partial: Partial<Filters>) => void
    pausedTime: boolean
    showQuery?: boolean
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
  {#if filters.text && showQuery}{@render tag(
      filters.text,
      () => change({ text: '' }),
      'phrase',
      'search for ' + filters.text,
      Search,
    )}{/if}
  {#if filters.ongoing && !pausedTime}{@render tag(
      ongoingLabel,
      () => change({ ongoing: false }),
      'event',
      ongoingLabel,
      Clock3,
    )}{/if}
  {#if timePill}
    {@render tag(
      timePill + (pausedTime ? ' · Paused' : ''),
      () => change({ at: null }),
      pausedTime ? 'paused' : 'event time',
      'time ' + timePill,
      Clock3,
    )}
  {/if}
  {#if showPast}{@render tag('Show past events', removePast, 'phrase', 'Show past events')}{/if}
  {#if filters.kind !== 'all'}
    {const conf = $derived(kinds[filters.kind as keyof typeof kinds])}
    {@render tag(conf.name, () => change({ kind: 'all' }), filters.kind, conf.name, conf.icon)}
  {/if}
  {#each filters.features as feature (feature)}
    {@render tag(
      featureLabels[feature],
      () => change({ features: filters.features.filter((f) => f !== feature) }),
      filters.kind,
      featureLabels[feature],
    )}
  {/each}
  {#each filters.categories as activity (activity)}
    {@render tag(
      activity,
      () => change({ categories: filters.categories.filter((x) => x !== activity) }),
      filters.kind === 'art' ? 'paused' : 'camp',
      activity,
    )}
  {/each}
</div>
