<script lang="ts" module>
  export type UpdatePreview = 'guide-major' | 'guide-minor' | 'app-major'
</script>

<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Download, X } from '@lucide/svelte'
  import { resetTorille } from './lib/torille.svelte.ts'
  import { resetDisorient } from './lib/appearance.svelte.ts'

  let {
    clockSettings,
    current,
    historical,
    preview,
    simulate,
    disable,
  }: {
    clockSettings?: Snippet
    current: number
    historical: boolean
    preview?: UpdatePreview
    simulate: (scenario?: UpdatePreview) => void
    disable: () => void
  } = $props()

  let dialog: HTMLDialogElement
  let content: HTMLElement
  export function show() {
    dialog.showModal()
    content.scrollTop = 0
  }
  function start(scenario: UpdatePreview) {
    dialog.close()
    simulate(scenario)
  }
</script>

<dialog bind:this={dialog} aria-labelledby="developer-title">
  <div class="dialog-head">
    <h2 id="developer-title">Developer Mode</h2>
    <button class="icon" aria-label="Close developer mode panel" onclick={() => dialog.close()}>
      <X />
    </button>
  </div>
  <div class="dialog-content" bind:this={content}>
    <p>
      Developer mode simulates the on-playa experience while off-playa. Feel free to poke around if
      you’re curious. The simulations are temporary, but something could be confusing. You can reset them
      by restarting the app or turning off developer mode below.
    </p>
    {@render clockSettings?.()}
    <section>
      <h3><Download size={18} /> Simulate an update</h3>
      <p>
        What happens when you’re online and we release a new update to the app or a guide? Find out here!
      </p>
      <div class="choices">
        {#if clockSettings}
          <button aria-pressed={preview === 'guide-major'} onclick={() => start('guide-major')}>
            Major guide <small>{current} · {historical ? 'Orange dot' : 'Banner'}</small>
          </button>
          <button aria-pressed={preview === 'guide-minor'} onclick={() => start('guide-minor')}>
            Minor guide <small>{current} · {historical ? 'Orange dot' : 'Manual check'}</small>
          </button>
        {/if}
        <button class="app" aria-pressed={preview === 'app-major'} onclick={() => start('app-major')}>
          Major app update
        </button>
      </div>
      {#if preview}
        <button class="reset" onclick={() => simulate()}>Reset update simulation</button>
      {/if}
    </section>
    <section>
      <h3>Reset that which is unexpected</h3>
      <button
        class="outline mystery"
        onclick={() => {
          resetDisorient()
          resetTorille()
        }}
      >
        Does this button even do anything?
      </button>
    </section>
    <button
      class="off"
      onclick={() => {
        dialog.close()
        disable()
      }}
    >
      Turn off Developer mode
    </button>
  </div>
</dialog>

<style>
  section,
  .off {
    margin-top: 16px;
    border-top: 1px solid var(--line);
    padding-top: 16px;
  }
  h3 {
    margin-top: 0;
    font-size: 16px;
  }
  p {
    color: var(--secondary);
    line-height: 1.4;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .choices button {
    display: grid;
    gap: 3px;
    align-content: center;
    min-height: 68px;
    font-size: 14px;
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 6px;
  }
  .choices .app {
    grid-column: 1 / -1;
    min-height: 48px;
  }
  [aria-pressed='true'] {
    background: var(--mint);
    border-color: var(--success);
    color: var(--success);
  }
  .reset,
  .mystery,
  .off {
    width: 100%;
    min-height: 44px;
    font-size: 14px;
  }
  .reset {
    color: var(--success);
  }
  .mystery,
  .off {
    color: var(--secondary);
  }
  @media (max-width: 389px) {
    .dialog-content {
      padding-inline: 14px;
    }
  }
</style>
