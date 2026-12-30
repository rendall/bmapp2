<script lang="ts">
  import { Copy, ExternalLink, X } from '@lucide/svelte'
  import type { AppUpdates } from './lib/updates.svelte.ts'

  let {
    developer,
    toggleDeveloper,
    appPreview,
    finishPreview,
    updates,
    connected,
  }: {
    developer: boolean
    toggleDeveloper: () => void
    appPreview?: 'app-minor' | 'app-major'
    finishPreview: () => void
    updates: AppUpdates
    connected: boolean
  } = $props()
  let checked = $state(false)

  const repo = 'https://github.com/rendall/bmapp2'
  let dialog: HTMLDialogElement
  let address: HTMLInputElement
  let message = $state('')

  export function show() {
    message = ''
    checked = false
    dialog.showModal()
    if (appPreview) dialog.querySelector<HTMLButtonElement>('.preview-check')?.focus()
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(repo)
      message = 'Address copied'
    } catch {
      address.focus()
      address.select()
      message = 'Address selected. Use Copy to save it.'
    }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="about-title">
  <div class="dialog-head">
    <h2 id="about-title"><img src="/mark.svg" alt="" width="34" height="34" />About BMApp</h2>
    <button class="icon" aria-label="Close About" onclick={() => dialog.close()}><X /></button>
  </div>
  <div class="dialog-content">
    <p>
      BMApp is an offline guide to Black Rock City’s camps, art and events. <strong>
        Created by XO.
      </strong>
    </p>
    <p>BMApp is open source. GitHub needs an internet connection. Copy the address to visit later.</p>
    <div class="address">
      <input
        aria-label="Repository address"
        readonly
        value={repo}
        bind:this={address}
        onclick={() => address.select()}
      />
      <button
        class="icon"
        aria-label="Copy repository address"
        title="Copy address"
        onclick={copyAddress}
      >
        <Copy size={18} />
      </button>
    </div>
    <div role="status">{message}</div>
    <a href={repo} target="_blank" rel="noopener noreferrer">
      Explore the code on GitHub <ExternalLink size={15} />
    </a>
    <a href="/feedback" target="_blank" rel="noopener noreferrer">
      Send feedback <ExternalLink size={15} /> <span>Online only</span>
    </a>
    {#if appPreview === 'app-major'}
      <section>
        <p>Simulation · Major app update</p>
        <p>Update ready. Close About and choose Update BMApp to restart.</p>
      </section>
    {:else if appPreview === 'app-minor'}
      <section>
        <p>Simulation · Minor app update</p>
        {#if checked}
          <strong role="status">A new version of BMApp is ready</strong>
          <p>Improved map labels and search.</p>
          <button
            class="primary"
            onclick={() => {
              dialog.close()
              finishPreview()
            }}
          >
            Update BMApp
          </button>
        {:else}
          <button class="outline preview-check" onclick={() => (checked = true)}>
            Check for app updates
          </button>
        {/if}
      </section>
    {:else if updates.build}
      <section>
        <p>App build {updates.build.replace('bmapp-', '')}</p>
        {#if updates.waiting}
          <p>Update ready. Close About and choose Update BMApp to restart.</p>
        {:else}
          {#if !connected}<p>Connect to check for app updates.</p>
          {:else if updates.failed}<p>Couldn’t update BMApp. You can keep using this version.</p>
          {:else if checked && !updates.checking}<p>BMApp is up to date.</p>{/if}
          <button
            class="outline"
            disabled={!connected || updates.checking}
            onclick={() => {
              checked = true
              void updates.check()
            }}
          >
            {updates.checking
              ? 'Checking…'
              : updates.failed
                ? 'Retry app update'
                : 'Check for app updates'}
          </button>
        {/if}
      </section>
    {/if}
    <section>
      <button
        class="setting-switch"
        role="switch"
        aria-checked={developer}
        onclick={() => {
          if (!developer) dialog.close()
          checked = false
          toggleDeveloper()
        }}
      >
        Developer mode <span aria-hidden="true"></span>
      </button>
      <p>Simulate Now and preview updates for this session.</p>
    </section>
    <small>This app is not affiliated, endorsed, or verified by Burning Man Project.</small>
  </div>
</dialog>

<style>
  h2,
  .address,
  a {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  p strong {
    white-space: nowrap;
    color: var(--text);
  }
  .address {
    background: var(--shade);
    border-radius: 10px;
    padding-left: 10px;
    gap: 0;
  }
  input {
    flex: 1;
    min-width: 0;
    font-size: 13px;
    background: transparent;
    border: 0;
    padding: 6px 0;
  }
  [role='status'],
  a {
    font-size: 14px;
    color: var(--success);
    font-weight: 650;
  }
  [role='status']:not(:empty) {
    padding-top: 6px;
  }
  a {
    min-height: 44px;
    text-underline-offset: 3px;
  }
  a :global(svg) {
    flex-shrink: 0;
  }
  a span {
    color: var(--soft);
    font-weight: 450;
    font-size: 13px;
  }
  section,
  small {
    display: block;
    margin-top: 10px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  @media (max-width: 364px) {
    .dialog-content {
      padding-inline: 14px;
    }
    input {
      font-size: 12px;
      font-weight: 450;
    }
  }
</style>
