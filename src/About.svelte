<script lang="ts">
  import { Copy, ExternalLink, X } from '@lucide/svelte'

  const repo = 'https://github.com/rendall/bmapp2'
  let dialog: HTMLDialogElement
  let address: HTMLInputElement
  let message = $state('')

  export function show() {
    message = ''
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
    <a href={repo + '/issues'} target="_blank" rel="noopener noreferrer">
      Report a problem or suggest a feature <ExternalLink size={15} />
    </a>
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
