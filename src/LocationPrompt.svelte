<script lang="ts">
  import { onMount } from 'svelte'
  import type { Point } from './lib/catalog.ts'

  let {
    frame,
    point,
    description,
    action,
    finish,
  }: {
    frame: HTMLDivElement
    point: Point
    description: string
    action: 'set' | 'move' | 'remove'
    finish: (confirmed: boolean) => void
  } = $props()

  let dialog: HTMLDialogElement
  let width = $state(0)
  let height = $state(0)
  // Place the question beside the pressed point, even when the map is
  // a narrow strip. The native dialog handles focus and Escape.
  const layout = $derived.by(() => {
    const rect = frame.getBoundingClientRect()
    const x = rect.left + point.x,
      y = rect.top + point.y
    const left = Math.max(rect.left + 6, Math.min(x - width / 2, rect.right - width - 6))
    const above = y - height - 24 >= rect.top || (y + height + 24 > rect.bottom && y - height - 24 > 6)
    const top = Math.max(8, Math.min(innerHeight - height - 8, above ? y - height - 24 : y + 24))
    return {
      left,
      top,
      above,
      maxWidth: Math.min(238, rect.width - 12),
      arrow: Math.max(18, Math.min(width - 18, x - left)),
    }
  })
  onMount(() => dialog.showModal())
</script>

<dialog
  bind:this={dialog}
  bind:offsetWidth={width}
  bind:offsetHeight={height}
  class={{ above: layout.above }}
  style:left={layout.left + 'px'}
  style:top={layout.top + 'px'}
  style:--arrow={layout.arrow + 'px'}
  style:max-width={layout.maxWidth + 'px'}
  aria-labelledby="marker-question"
  aria-describedby="marker-location"
  onclose={() => finish(dialog.returnValue === 'yes')}
>
  <strong id="marker-question">
    {action === 'remove'
      ? 'Remove your location?'
      : action === 'move'
        ? 'Move your location here?'
        : 'Set your location here?'}
  </strong>
  <span id="marker-location" class="sr-only">{description}</span>
  <form method="dialog">
    <button value="cancel">Cancel</button>
    <button value="yes" class="yes">{action === 'remove' ? 'Remove' : 'Yes'}</button>
  </form>
</dialog>

<style>
  dialog {
    position: fixed;
    margin: 0;
    overflow: visible;
    padding: 14px 12px 12px;
    text-align: center;
    font-size: 15px;
    line-height: 1.25;
    border-radius: 17px;
    box-shadow:
      0 3px 8px #42230324,
      0 8px 26px #49280029;
  }
  dialog::backdrop {
    background: #4725080a;
    backdrop-filter: none;
  }
  dialog::after {
    content: '';
    position: absolute;
    top: -7px;
    left: var(--arrow);
    width: 14px;
    height: 14px;
    background: var(--paper);
    transform: translateX(-50%) rotate(45deg);
  }
  dialog.above::after {
    top: auto;
    bottom: -7px;
  }
  strong {
    font-weight: 740;
    letter-spacing: -0.02em;
  }
  form {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
  button {
    flex: 1;
    min-height: 40px;
    border: 1px solid var(--line);
    border-radius: 11px;
    font-size: 14px;
  }
  button.yes {
    color: var(--on-red);
    background: var(--red);
    border-color: transparent;
  }
  button.yes:hover {
    background: var(--alert);
  }
</style>
