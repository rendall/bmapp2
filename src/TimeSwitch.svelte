<script lang="ts">
  import { ArrowLeftRight } from '@lucide/svelte'
  let { playa, toggle, headline }: { playa: boolean; toggle: () => void; headline?: string } = $props()
  const next = $derived(playa ? 'Default Time' : 'Playa Time')
</script>

<button
  type="button"
  class={['mode-switch', { 'time-label': !!headline }]}
  aria-label={'Switch to ' + next}
  title={'Switch to ' + next}
  onclick={toggle}
>
  {#if headline}<strong>{headline}</strong>{/if}
  <small>{playa ? 'Playa Time' : 'Default Time'} <ArrowLeftRight size={13} /></small>
</button>

<style>
  button.mode-switch {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    min-height: 36px;
    padding: 0 4px;
    font-size: inherit;
    color: var(--text);
  }
  .mode-switch small {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--success);
    font-size: 12px;
    font-weight: 690;
    white-space: nowrap;
  }
  .mode-switch:hover small {
    text-decoration: underline;
  }
  .mode-switch.time-label small {
    font-size: 11px;
  }
  .mode-switch.time-label strong {
    white-space: normal;
    line-height: 1.12;
  }
</style>
