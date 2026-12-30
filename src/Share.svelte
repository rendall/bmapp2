<script lang="ts">
  import { Share2, X } from '@lucide/svelte'
  import { onDestroy } from 'svelte'
  import type { Entry } from './lib/catalog.ts'
  import { shareLink } from './lib/sharing.ts'

  let { entry, year }: { entry: Entry; year: number } = $props()
  const link = $derived(shareLink(location.origin, year, entry))
  let dialog: HTMLDialogElement
  let address: HTMLInputElement
  let copied = $state(false)
  let timer: ReturnType<typeof setTimeout>
  onDestroy(() => clearTimeout(timer))

  async function share() {
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(link))) {
        await navigator.share(link)
        return
      }
    } catch (error) {
      // Dismissing the native sheet should leave the clipboard alone.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(link.url)
      copied = true
      clearTimeout(timer)
      timer = setTimeout(() => (copied = false), 2500)
    } catch {
      if (!dialog?.isConnected) return
      dialog.showModal()
      address.focus()
      address.select()
    }
  }
</script>

<span role="status">{copied ? 'Link copied' : ''}</span>
<button
  class="icon"
  aria-label={'Share ' + entry.name}
  title={typeof navigator.share === 'function' ? 'Share' : 'Copy link'}
  onclick={share}
>
  <Share2 size={18} />
</button>
<dialog bind:this={dialog} aria-labelledby="share-title">
  <div class="dialog-head">
    <h2 id="share-title">Copy link</h2>
    <button class="icon" aria-label="Close link" onclick={() => dialog.close()}><X size={20} /></button>
  </div>
  <div class="dialog-content">
    <p>{entry.name} · {year}</p>
    <input
      bind:this={address}
      readonly
      aria-label="Share link"
      value={link.url}
      onclick={() => address.select()}
    />
  </div>
</dialog>

<style>
  span {
    margin-left: auto;
    align-self: center;
    font-weight: 650;
    font-size: 12px;
    color: var(--success);
  }
  input {
    width: 100%;
    background: var(--shade);
    padding: 12px;
    border: 0;
    border-radius: 10px;
    font-size: 16px;
  }
</style>
