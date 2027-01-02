<script lang="ts">
  import { ChevronRight, Clock3, PanelsTopLeft, Image, Info, Palette, Ruler, X } from '@lucide/svelte'
  import { appearance, modes, selectMode, type Mode } from './lib/appearance.svelte.ts'
  import { browsing, selectInterface } from './lib/interface.svelte.ts'
  import { clockFormat, selectClock } from './lib/clockFormat.svelte.ts'
  import type { Units } from './lib/distance.ts'
  import type { PhotoPreference } from './lib/photoPreference.svelte.ts'

  let {
    openDeveloper,
    units,
    selectUnits,
    playa,
    selectTimeMode,
    photos,
    about,
  }: {
    openDeveloper?: () => void
    units: Units
    selectUnits: (units: Units) => void
    playa: boolean
    selectTimeMode: (playa: boolean) => void
    photos: PhotoPreference
    about: () => void
  } = $props()

  let dialog: HTMLDialogElement
  let content: HTMLElement
  export function show() {
    dialog.showModal()
    content.scrollTop = 0
  }
</script>

<dialog bind:this={dialog} aria-labelledby="settings-title">
  <div class="dialog-head">
    <h2 id="settings-title"><img src="/mark.svg" alt="" width="34" height="34" />Settings</h2>
    <button class="icon" aria-label="Close settings" onclick={() => dialog.close()}><X /></button>
  </div>
  <div class="dialog-content" bind:this={content}>
    {#if openDeveloper}
      <button
        class="about developer"
        aria-haspopup="dialog"
        onclick={() => {
          dialog.close()
          openDeveloper?.()
        }}
      >
        <Clock3 size={18} /> Developer mode <ChevronRight size={18} />
      </button>
    {/if}
    <fieldset class="appearance">
      <legend><Palette size={18} /> Appearance</legend>
      <div class="options">
        {#each Object.keys(modes) as Mode[] as mode (mode)}
          {#if appearance.unlocked || !mode.startsWith('pornj')}
            <label>
              <input
                type="radio"
                name="appearance"
                checked={appearance.mode === mode}
                onchange={() => selectMode(mode)}
              />
              <span class={mode}></span>{modes[mode]}
            </label>
          {/if}
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend><PanelsTopLeft size={18} /> Interface</legend>
      <div class="options">
        {#each [true, false] as expanded}
          <label>
            <input
              type="radio"
              name="interface"
              checked={browsing.expanded === expanded}
              onchange={() => selectInterface(expanded)}
            />
            {expanded ? 'Expanded' : 'Compact'}
            <small>{expanded ? 'Timeline for All and Events' : 'Tap the clock for time'}</small>
          </label>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend><Ruler size={18} /> Distance</legend>
      <div class="options">
        {#each ['imperial', 'metric'] as unit}
          {const freedom = $derived(unit === 'imperial')}
          <label>
            <input
              type="radio"
              name="units"
              checked={units === unit}
              onclick={() => selectUnits(freedom ? 'imperial' : 'metric')}
            />
            {freedom ? 'Freedom units' : 'Sensible units'}
            <small>{freedom ? 'Feet & miles' : 'Meters & kilometers'}</small>
          </label>
        {/each}
      </div>
      <p>Press and hold the map to mark your spot and see straight-line distances.</p>
    </fieldset>
    <fieldset>
      <legend><Clock3 size={18} /> Time</legend>
      <div class="options">
        {#each [false, true] as relative}
          <label>
            <input
              type="radio"
              name="time-mode"
              checked={playa === relative}
              onclick={() => selectTimeMode(relative)}
            />
            {relative ? 'Playa Time' : 'Default Time'}
            <small>{relative ? 'Relative to now' : 'Date & time'}</small>
          </label>
        {/each}
      </div>
    </fieldset>
    <fieldset>
      <legend>Clock format</legend>
      <div class="options">
        {#each [false, true] as use24}
          <label>
            <input
              type="radio"
              name="clock-format"
              checked={clockFormat.use24 === use24}
              onchange={() => selectClock(use24)}
            />
            {use24 ? '24-hour' : '12-hour'}
            <small>{use24 ? '14:30' : '2:30 PM'}</small>
          </label>
        {/each}
      </div>
    </fieldset>
    <div class="photos">
      <button
        class="setting-switch"
        role="switch"
        aria-checked={photos.enabled}
        onclick={() => photos.set(!photos.enabled)}
      >
        <Image size={18} /> Show photographs <span aria-hidden="true"></span>
      </button>
      {#if photos.failed}
        <p role="alert">
          Couldn’t save this setting. Photos are off for this visit. Check again next time.
        </p>
      {/if}
    </div>
    <button
      class="about"
      onclick={() => {
        dialog.close()
        about()
      }}
      aria-haspopup="dialog"
    >
      <Info size={18} /> About BMApp <ChevronRight size={18} />
    </button>
  </div>
</dialog>

<style>
  h2,
  legend,
  .about {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .dialog-content {
    padding: 18px 22px 10px;
  }
  fieldset {
    padding: 0;
    border: 0;
    min-width: 0;
    margin: 0 0 20px;
  }
  legend {
    font-size: 16px;
    font-weight: 750;
    margin-bottom: 10px;
    padding: 0;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  label {
    position: relative;
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    min-height: 62px;
    text-align: center;
    padding: 6px 3px;
    border: 1px solid var(--border);
    border-radius: 12px;
    font-weight: 730;
    font-size: 15px;
    cursor: pointer;
  }
  .appearance label {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 42px;
    font-size: 13px;
    padding-inline: 7px;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .appearance span {
    flex: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px #0002;
    background: linear-gradient(120deg, #fff1d2 50%, #251f24 50%);
  }
  span.light {
    background: linear-gradient(#ff8349 48%, #ffe1a0 48%);
  }
  span.dark {
    background: radial-gradient(circle at 64% 30%, #e0b281 16%, #100906 20%);
  }
  span.bio {
    background: radial-gradient(circle at 58% 65%, #64ffe5, #392873 42%, #101022 70%);
  }
  span.pornj-day,
  span.pornj-night {
    background: linear-gradient(#ff0088 42%, #ff8800 42% 65%, #fff1d2 65%);
  }
  span.pornj-night {
    background: linear-gradient(#ff8800 42%, #ff0088 42% 65%, #310624 65%);
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  small {
    color: var(--soft);
    font-size: 12px;
    font-weight: 520;
  }
  label:has(input:checked) {
    background: var(--mint);
    color: var(--success);
    border-color: var(--success);
    box-shadow: inset 0 0 0 1px var(--success);
  }
  label:has(input:checked) small {
    color: var(--success);
  }
  label:has(input:focus-visible) {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
  .dialog-content p {
    color: var(--soft);
    font-size: 13px;
    line-height: 1.4;
    margin: 8px 0 0;
  }
  .about {
    justify-content: flex-start;
    gap: 9px;
    width: 100%;
    min-height: 48px;
    font-size: 15px;
    text-align: left;
  }
  .developer {
    grid-column: 1/-1;
    color: var(--success);
    margin-bottom: 12px;
    border-bottom: 1px solid var(--line);
  }
  .about :global(svg:last-child) {
    margin-left: auto;
  }
  .dialog-content :global(svg) {
    flex-shrink: 0;
    color: var(--secondary);
  }
  .photos {
    padding: 5px 0;
    margin-bottom: 4px;
    border-block: 1px solid var(--line);
  }
  .dialog-content [role='alert'] {
    color: var(--alert);
  }
  @media (max-width: 389px) {
    .dialog-content {
      padding-inline: 14px;
    }
    .appearance .options {
      grid-template-columns: 46% minmax(0, 1fr);
    }
    .appearance label {
      font-size: 12px;
      padding-inline: 4px;
      gap: 4px;
    }
    .appearance span {
      width: 15px;
      height: 15px;
    }
    label {
      font-size: 14px;
    }
    small {
      font-size: 11px;
    }
  }
  @media (min-width: 500px) and (max-height: 520px) {
    dialog {
      width: 650px;
    }
    .dialog-content {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: 18px;
      padding: 12px 16px 6px;
    }
    .appearance {
      grid-column: 1 / -1;
    }
    @media (min-width: 740px) {
      dialog {
        width: 800px;
      }
      .dialog-content {
        grid-template-columns: repeat(6, minmax(0, 1fr));
        column-gap: 12px;
      }
      fieldset:not(.appearance) {
        grid-column: span 2;
      }
      .photos,
      .about {
        grid-column: span 3;
      }
    }
    @media (min-width: 620px) {
      .appearance .options {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }
    .appearance label {
      font-size: 12px;
      padding-inline: 4px;
      gap: 4px;
      min-height: 36px;
    }
    fieldset {
      margin-bottom: 10px;
    }
    .photos,
    .about {
      border-top: 1px solid var(--line);
      border-bottom: 0;
      margin: 0;
      padding: 0;
    }
    label,
    .photos button {
      font-size: 13px;
    }
    small {
      font-size: 11px;
    }
    .dialog-content p {
      font-size: 12px;
    }
  }
</style>
