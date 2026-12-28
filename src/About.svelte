<script lang="ts">
  import { Copy, ExternalLink, X } from '@lucide/svelte'
  import type { PhotoPreference } from './lib/photoPreference.svelte.ts'
  import type { AppUpdates } from './lib/updates.svelte.ts'

  let {
    updates,
    connected,
    photos,
  }: {
    updates: AppUpdates
    connected: boolean
    photos: PhotoPreference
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
    <div class="photos">
      <button
        role="switch"
        aria-checked={photos.enabled}
        aria-describedby="photo-privacy"
        onclick={() => photos.set(!photos.enabled)}
      >
        Show photographs when online <span aria-hidden="true"></span>
      </button>
      <p id="photo-privacy">
        Photos load from external sites. Those sites receive your IP address when a photo loads.
      </p>
      {#if photos.failed}
        <p role="alert">
          Couldn’t save this setting. Photos are off for this visit. Check again next time.
        </p>
      {/if}
    </div>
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
    {#if updates.build}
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
  strong {
    white-space: nowrap;
    color: var(--text);
  }
  .photos {
    margin-bottom: 14px;
    border-block: 1px solid var(--line);
  }
  .photos button {
    width: 100%;
    min-height: 44px;
    justify-content: space-between;
    text-align: left;
    font-size: 15px;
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
  [role='alert'] {
    color: #913115;
  }
  .address {
    background: #f5f2ea;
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
    color: #09776c;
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
