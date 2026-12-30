<script lang="ts">
  import { kinds } from './lib/kinds.ts'
  import { X, Check } from '@lucide/svelte'
  import { audiences, type Audience } from './lib/experience.ts'
  import type { Filters } from './lib/search.ts'

  let {
    filters,
    withKind = false,
    showPast,
    activities,
    apply,
    hasSessionProfiles,
  }: {
    filters: Filters
    withKind?: boolean
    showPast: boolean
    activities: string[]
    apply: (
      next: Pick<Filters, 'categories' | 'audience'> & Partial<Pick<Filters, 'kind'>>,
      past: boolean,
    ) => void
    hasSessionProfiles: boolean
  } = $props()
  let type = $state<Filters['kind']>('all')
  let dialog: HTMLDialogElement
  let past = $state(false)
  let choices = $state<string[]>([])
  let audience = $state<Audience>('all')
  export function show() {
    past = showPast
    type = filters.kind
    choices = [...filters.categories]
    audience = filters.audience
    dialog.showModal()
    const area = dialog.querySelector('.dialog-content')
    if (area) area.scrollTop = 0
  }
  function finish(clear = false) {
    apply(
      {
        ...(withKind ? { kind: clear ? 'all' : type } : {}),
        ...(clear ? { categories: [], audience: filters.audience } : { categories: choices, audience }),
      },
      !clear && past,
    )
    dialog.close()
  }
</script>

<dialog bind:this={dialog} aria-label={withKind ? 'Filters' : 'Experience Filters'}>
  <div class="dialog-head">
    <h2>{withKind ? 'Filters' : 'Experience Filters'}</h2>
    <button class="icon" aria-label="Close filters" onclick={() => dialog.close()}><X /></button>
  </div>
  <div class="dialog-content">
    {#if withKind}
      <fieldset class="listing-options">
        <legend>Show</legend>
        <div class="chips">
          <button aria-pressed={type === 'all'} onclick={() => (type = 'all')}>All</button>
          {#each Object.entries(kinds) as [kind, config]}
            {const Icon = $derived(config.icon)}
            <button
              class={kind}
              aria-pressed={type === kind}
              onclick={() => (type = kind as Filters['kind'])}
            >
              <Icon size={15} /><span>{config.name}</span>
            </button>
          {/each}
        </div>
        {#if type === 'art'}<p>Time, audience and activities pause while you browse art.</p>
        {:else if type === 'camp' && filters.at !== null}<p>Your time is saved for events.</p>
        {:else if type === 'all'}<p>
            Time applies to events. Audience and activities apply to events and camps.
          </p>{/if}
      </fieldset>
    {:else}
      <p>Filter events and camps by their listed activities. Art stays visible.</p>
    {/if}
    <label class="show-past"><input type="checkbox" bind:checked={past} />Show past events</label>
    {#if past}<p class="past-hint">Drag the time slider left to see earlier sessions.</p>{/if}
    {#if !hasSessionProfiles}
      <p class="failure">Update this year in Offline guides to match camps by scheduled sessions.</p>
    {/if}
    {#if !withKind || type !== 'art'}
      <fieldset>
        <legend>Audience</legend>
        <div class="audiences">
          {#each Object.entries(audiences) as [key, label]}
            <label>
              <input type="radio" name="audience" value={key} bind:group={audience} />
              {label}
            </label>
          {/each}
        </div>
        {#if audience === 'kids'}
          <p>Kid-friendly camps may also host mature events. Check the camp details.</p>
        {:else if audience === 'exclude'}
          <p>Hide mature events and any camp with a listed mature event.</p>
        {:else if audience === 'mature'}
          <p>Show mature events and camps where mature events are a regular part of the program.</p>
        {/if}
      </fieldset>
      <fieldset>
        <legend>Activities</legend>
        <p>Choose any that interest you. Leave blank for all.</p>
        {#if choices.length && (audience === 'kids' || audience === 'mature')}
          <p>Only camps can match both. Each event has just one category.</p>
        {/if}
        <div class="activities">
          {#each activities as activity}
            <label>
              <input type="checkbox" value={activity} bind:group={choices} />
              {activity}
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
  </div>
  <div class="dialog-foot">
    <button onclick={() => finish(true)}>Clear filters</button>
    <button class="primary" onclick={() => finish()}><Check size={16} />Apply filters</button>
  </div>
</dialog>

<style>
  .show-past {
    font-weight: 650;
    margin-bottom: 10px;
  }
  .past-hint {
    margin: -8px 0 16px 25px;
    color: var(--soft);
    font-size: 13px;
  }
  .listing-options .chips {
    display: flex;
    gap: 5px;
    margin: 3px 0 0;
  }
  .listing-options .chips button {
    min-width: 0;
    height: 40px;
    padding: 0 6px;
    font-size: 13px;
    gap: 4px;
  }
  .listing-options .chips button:first-child {
    min-width: 46px;
  }
  .listing-options p {
    margin: 10px 0 0;
  }
  @media (max-width: 362px) {
    .listing-options .chips :global(svg) {
      display: none;
    }
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
  }
  fieldset + fieldset {
    margin-top: 20px;
  }
  legend {
    font-size: 16px;
    font-weight: 750;
    padding: 0;
    margin-bottom: 6px;
  }
  .audiences,
  .activities {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 42px;
    padding: 6px 0;
    font-size: 14px;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  input {
    flex: none;
    width: 17px;
    height: 17px;
    margin: 0;
  }
  .audiences label {
    padding: 8px 10px;
    border: 1px solid var(--line);
    border-radius: 11px;
    font-weight: 650;
  }
  .audiences label:has(:checked) {
    background: var(--wash-red);
    color: var(--alert);
    border-color: var(--red);
  }
  .audiences + p {
    margin: 10px 0 0;
  }
  @media (max-width: 420px) {
    .dialog-content {
      padding-inline: 16px;
    }
    label {
      font-size: 13px;
      gap: 6px;
    }
    .audiences label {
      padding-inline: 6px;
    }
  }
</style>
