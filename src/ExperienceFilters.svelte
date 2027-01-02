<script lang="ts">
  import { kinds } from './lib/kinds.ts'
  import { CalendarDays, Clock3, Headphones, Shapes, X } from '@lucide/svelte'
  import { audiences, type Audience } from './lib/experience.ts'
  import { featureOptions, featureLabels, type Filters } from './lib/filters.ts'

  const icons = { audio: Headphones, events: CalendarDays, atArt: Shapes }

  let {
    listOnly = $bindable(false),
    filters,
    withKind = false,
    showPast,
    ongoingLabel,
    activities,
    change,
    count,
    hasTour,
    hasProfiles,
  }: {
    listOnly: boolean
    filters: Filters
    withKind?: boolean
    showPast: boolean
    ongoingLabel: string
    activities: string[]
    change: (next: Partial<Filters>, past?: boolean) => void
    count: string
    hasTour: boolean
    hasProfiles: boolean
  } = $props()
  let dialog: HTMLDialogElement
  let open = $state(false)
  const { kind: type, categories: choices, audience } = $derived(filters)

  export function show() {
    open = true
    dialog.showModal()
    const area = dialog.querySelector('.dialog-content')
    if (area) area.scrollTop = 0
  }
  function toggleActivity(activity: string) {
    change({
      categories: choices.includes(activity)
        ? choices.filter((item) => item !== activity)
        : [...choices, activity],
    })
  }
</script>

<dialog
  bind:this={dialog}
  closedby="any"
  onclose={() => (open = dialog.open)}
  aria-label={withKind ? 'Filters' : 'Experience Filters'}
>
  <div class="dialog-head">
    <h2>{withKind ? 'Filters' : 'Experience Filters'}</h2>
    <button class="icon" aria-label="Close filters" onclick={() => dialog.close()}><X /></button>
  </div>
  <div class="dialog-content">
    <fieldset disabled={type === 'art'}>
      <legend>Audience</legend>
      <div class="audiences">
        {#each Object.entries(audiences) as [key, label]}
          <label>
            <input
              type="radio"
              name="audience"
              value={key}
              checked={audience === key}
              onchange={() => change({ audience: key as Audience })}
            />
            {label}
          </label>
        {/each}
      </div>
    </fieldset>
    {#if withKind}
      <fieldset class="listing-options">
        <legend>Show</legend>
        <div class="chips">
          <button aria-pressed={type === 'all'} onclick={() => change({ kind: 'all' })}>All</button>
          {#each Object.entries(kinds) as [kind, config]}
            {const Icon = $derived(config.icon)}
            <button
              class={kind}
              aria-pressed={type === kind}
              onclick={() => change({ kind: kind as Filters['kind'] })}
            >
              <Icon size={15} /><span>{config.name}</span>
            </button>
          {/each}
        </div>
        {#if type === 'camp' && filters.at !== null}<p>Your time is saved for events.</p>{/if}
      </fieldset>
    {:else if type !== 'art'}
      <p>Filter events and camps by event type. Art stays visible.</p>
    {/if}
    {#if type !== 'art'}
      {#if !hasProfiles}
        <p class="failure">Update this year in Offline guides to include camp matches.</p>
      {/if}

      <fieldset>
        <legend>Types of events</legend>
        <p>Choose any or leave blank for all.</p>
        <div class="activities">
          {#each activities as activity}
            <label>
              <input
                type="checkbox"
                value={activity}
                checked={choices.includes(activity)}
                onchange={() => toggleActivity(activity)}
              />
              {activity}
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <div class={{ 'event-options': type !== 'art' }}>
      {#each featureOptions(type, hasTour) as feature (feature)}
        {const Icon = $derived(icons[feature])}
        <label class="feature">
          <input
            type="checkbox"
            checked={filters.features.includes(feature)}
            onchange={(e) =>
              change({
                features: e.currentTarget.checked
                  ? [...filters.features, feature]
                  : filters.features.filter((f) => f !== feature),
              })}
          />
          <Icon size={17} />{feature === 'atArt' ? 'Only at artwork' : featureLabels[feature]}
        </label>
      {/each}
      {#if type !== 'art'}
        {#if type !== 'camp'}
          <label class="feature">
            <input
              type="checkbox"
              checked={filters.ongoing}
              onchange={(e) => change({ ongoing: e.currentTarget.checked })}
            /><Clock3 size={17} />Only show events {ongoingLabel.replace(/^Underway/, 'underway')}
          </label>
        {/if}
        <label class="show-past">
          <input
            type="checkbox"
            disabled={type !== 'camp' && filters.ongoing}
            checked={showPast}
            onchange={(e) => change({}, e.currentTarget.checked)}
          />
          <Clock3 size={17} />Show past events
        </label>
        {#if showPast}<p class="past-hint">Drag the time slider left to see earlier sessions.</p>{/if}
      {/if}
      <label class="feature">
        <input type="checkbox" bind:checked={listOnly} />Only show pins for results visible in the list
      </label>
    </div>
  </div>
  <div class="dialog-foot">
    <button
      onclick={() => {
        listOnly = false
        change({ kind: withKind ? 'all' : type, features: [], categories: [], ongoing: false }, false)
      }}
    >
      Clear filters
    </button>
    <button class="primary" onclick={() => dialog.close()} aria-live="polite">
      {open && count ? 'Show ' + count : 'Show results'}
    </button>
  </div>
</dialog>

<style>
  /* Size for the Events view. Shorter views keep Show under the same thumb. */
  dialog {
    height: 47rem;
  }
  .dialog-content {
    flex: 1;
  }
  fieldset:disabled {
    opacity: 0.6;
  }
  fieldset:disabled label {
    cursor: default;
  }
  @media (max-width: 370px) {
    .dialog-foot {
      padding-inline: 12px;
    }
    .dialog-foot button {
      font-size: 13px;
      padding-inline: 8px;
    }
  }
  .feature,
  .show-past {
    font-weight: 650;
  }
  .show-past:has(:disabled) {
    opacity: 0.6;
    cursor: default;
  }
  .event-options {
    border-top: 1px solid var(--line);
    margin-top: 8px;
    padding-top: 6px;
  }
  .past-hint {
    margin: 0 0 0 25px;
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
  @media (max-height: 830px) {
    dialog {
      height: 43rem;
      max-height: 96dvh;
    }
    .dialog-head,
    .dialog-foot {
      padding-block: 6px;
    }
    .dialog-content {
      padding-block: 8px;
    }
    fieldset + fieldset {
      margin-top: 12px;
    }
    .activities {
      row-gap: 2px;
    }
  }
</style>
