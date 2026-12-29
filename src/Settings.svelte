<script lang="ts">
  import { ChevronRight, Clock3, Image, Info, Ruler, X } from '@lucide/svelte'
  import type { Units } from './lib/distance.ts'
  import type { PhotoPreference } from './lib/photoPreference.svelte.ts'

  let {
    units,
    selectUnits,
    playa,
    selectTimeMode,
    photos,
    about,
  }: {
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
    <div class="photos">
      <button role="switch" aria-checked={photos.enabled} onclick={() => photos.set(!photos.enabled)}>
        <Image size={18} /> Show photographs when online <span aria-hidden="true"></span>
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
    border: 1px solid #dcd9d1;
    border-radius: 12px;
    font-weight: 730;
    font-size: 15px;
    cursor: pointer;
  }
  input {
    position: absolute;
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
    background: #e6f5f0;
    color: #075e55;
    border-color: #09776c;
    box-shadow: inset 0 0 0 1px #09776c;
  }
  label:has(input:checked) small {
    color: #116c61;
  }
  label:has(input:focus-visible) {
    outline: 3px solid #2e719d;
    outline-offset: 2px;
  }
  .dialog-content p {
    color: var(--soft);
    font-size: 13px;
    line-height: 1.4;
    margin: 8px 0 0;
  }
  .about,
  .photos button {
    justify-content: flex-start;
    gap: 9px;
    width: 100%;
    min-height: 48px;
    font-size: 15px;
    text-align: left;
  }
  .about :global(svg:last-child),
  .photos span {
    margin-left: auto;
  }
  .dialog-content :global(svg) {
    flex-shrink: 0;
    color: #625e55;
  }
  .photos {
    padding: 5px 0;
    margin-bottom: 4px;
    border-block: 1px solid var(--line);
  }
  .photos button {
    font-weight: 720;
  }
  .photos span {
    flex: none;
    width: 40px;
    padding: 3px;
    border-radius: 20px;
    background: var(--soft);
  }
  .photos span::before {
    content: '';
    display: block;
    width: 17px;
    height: 17px;
    background: white;
    border-radius: 50%;
  }
  [aria-checked='true'] span {
    background: #09776c;
  }
  [aria-checked='true'] span::before {
    margin-left: auto;
  }
  .dialog-content [role='alert'] {
    color: #913115;
  }
  @media (max-width: 365px) {
    .dialog-content {
      padding-inline: 14px;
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
