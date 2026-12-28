<script lang="ts">
  import { X, Check } from '@lucide/svelte'
  import { audiences, type Audience } from './lib/experience.ts'
  import type { Filters } from './lib/search.ts'

  let {
    filters,
    activities,
    apply,
    hasProfiles,
  }: {
    filters: Filters
    activities: string[]
    apply: (next: Pick<Filters, 'categories' | 'audience'>) => void
    hasProfiles: boolean
  } = $props()
  let dialog: HTMLDialogElement
  let choices = $state<string[]>([])
  let audience = $state<Audience>('all')
  export function show() {
    choices = [...filters.categories]
    audience = filters.audience
    dialog.showModal()
  }
  function finish(clear = false) {
    apply(clear ? { categories: [], audience: 'all' } : { categories: choices, audience })
    dialog.close()
  }
</script>

<dialog bind:this={dialog} aria-label="Experience Filters">
  <div class="dialog-head">
    <h2>Experience Filters</h2>
    <button class="icon" aria-label="Close filters" onclick={() => dialog.close()}><X /></button>
  </div>
  <div class="dialog-content">
    <p>Filter events and camps by their listed activities. Art stays visible.</p>
    {#if !hasProfiles}
      <p class="failure">Update this year in Offline guides to include camp matches.</p>
    {/if}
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
  </div>
  <div class="dialog-foot">
    <button onclick={() => finish(true)}>Clear filters</button>
    <button class="primary" onclick={() => finish()}><Check size={16} />Apply filters</button>
  </div>
</dialog>

<style>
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
    background: #fff0e8;
    color: #ad3514;
    border-color: #de7044;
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
