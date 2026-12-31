<script lang="ts">
  import { Copy, X } from '@lucide/svelte'
  import { appVersion, type AppUpdates } from './lib/updates.svelte.ts'

  let {
    developer,
    toggleDeveloper,
    updates,
    connected,
    restartBlocked,
  }: {
    developer: boolean
    toggleDeveloper: () => void
    updates: AppUpdates
    connected: boolean
    restartBlocked: boolean
  } = $props()
  let checked = $state(false)

  const repo = 'https://github.com/rendall/bmapp2'
  let dialog: HTMLDialogElement
  let message = $state('')

  export function show() {
    message = ''
    checked = false
    dialog.showModal()
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(repo)
      message = 'Address copied'
    } catch {
      message = 'Use the GitHub link’s menu to copy its address.'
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
      BMApp wants to help you make your Burn all that it should be. It is a gift to you and the
      community, created with love by XO.
    </p>
    <p>
      There is no tracking on this app, so the only feedback comes from you directly. Send love letters,
      angry screeds, usability reports, bugs, dreams or visions via this online link.
    </p>
    <a href="/feedback/" target="_blank" rel="noopener noreferrer">
      https://bmapp2.netlify.app/feedback/
    </a>
    <p>
      Or, file an issue on GitHub, where the source code for this app is fully inspectable (also online).
    </p>
    <div class="address">
      <a href={repo} target="_blank" rel="noopener noreferrer">{repo}</a>
      <button
        class="icon"
        aria-label="Copy repository address"
        title="Copy repository address"
        onclick={copyAddress}
      >
        <Copy size={18} />
      </button>
    </div>
    <div role="status">{message}</div>
    {#if updates.build}
      <section>
        {#if updates.majorReady || (checked && updates.quietReady)}
          <p role="status">
            A new version of BMApp is ready. Open tabs will restart after downloads finish.
          </p>
          <button
            class="primary"
            disabled={restartBlocked || updates.restarting}
            onclick={() => updates.activate()}
          >
            {updates.restarting ? 'Restarting…' : 'Update and restart'}
          </button>
        {:else}
          {#if !connected && !updates.quietReady}<p>Connect to check for app updates.</p>
          {:else if updates.failed}<p>Couldn’t update BMApp. You can keep using this version.</p>
          {:else if checked && !updates.checking}<p role="status">BMApp is up to date.</p>{/if}
          <button
            class="outline"
            disabled={(!connected && !updates.quietReady) || updates.checking}
            onclick={() => {
              checked = true
              void updates.check()
            }}
          >
            {updates.checking ? 'Checking…' : updates.failed ? 'Retry app update' : 'Check for updates'}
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
    </section>
    {#if appVersion}<small>BMApp {appVersion}</small>{/if}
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
  .dialog-content p {
    line-height: 1.5;
    margin-bottom: 4px;
  }
  [role='status'],
  a {
    font-size: 14px;
    color: var(--success);
  }
  a {
    min-height: 44px;
    font-weight: 650;
    overflow-wrap: anywhere;
    text-underline-offset: 3px;
  }
  section {
    display: grid;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--line);
    gap: 6px;
  }
  small {
    display: block;
    margin-top: 6px;
    color: var(--secondary);
    font-size: 12px;
  }
  @media (max-width: 364px) {
    .dialog-content {
      padding-inline: 14px;
    }
  }
</style>
