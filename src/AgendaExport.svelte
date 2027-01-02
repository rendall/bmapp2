<script lang="ts">
  import { fullDay, span } from './lib/catalog.ts'
  import { calendar } from './lib/calendar.ts'
  import type { Favorite } from './lib/storage.ts'
  let { plans, close, year }: { plans: Favorite[]; close: () => void; year: number } = $props()
  let notes = $state(false),
    personal = $state(false)
  let omitted = $state<string[]>([])
  const timed = $derived(plans.filter((p) => p.slot))
  const options = $derived(timed.filter((p) => personal || !p.personal))
  const chosen = $derived(options.filter((p) => !omitted.includes(p.key)))
  function download() {
    const blob = new Blob([calendar(chosen, location.origin, notes, personal)], {
      type: 'text/calendar;charset=utf-8',
    })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'BMApp-' + year + '.ics'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  function printPlans() {
    const frame = document.createElement('iframe')
    frame.hidden = true
    document.body.append(frame)
    const print = frame.contentWindow!
    const doc = print.document
    function add(tag: string, text: string) {
      const el = doc.createElement(tag)
      el.textContent = text
      doc.body.append(el)
      return el
    }
    add(
      'style',
      'body{font:12pt system-ui;color:black}section{break-inside:avoid;border-top:1px solid;padding:10px 0;white-space:pre-wrap;overflow-wrap:anywhere}',
    )
    add('h2', 'BMApp · ' + year + ' · Black Rock City time')
    for (const { slot, entry, note } of chosen) {
      add(
        'section',
        [fullDay(slot!.start) + ' · ' + spanText(slot!), entry.name, entry.address, notes && note]
          .filter(Boolean)
          .join('\n'),
      )
    }
    print.addEventListener('afterprint', () => frame.remove(), { once: true })
    print.print()
  }
  const spanText = (s: NonNullable<Favorite['slot']>) => (s.start === s.end ? clock(s.start) : span(s))
  import { clock } from './lib/catalog.ts'
</script>

<dialog
  aria-label="Export itinerary"
  {@attach (node) => {
    node.showModal()
  }}
  onclose={close}
>
  <div class="plan-form">
    <h2>Export itinerary</h2>
    <p>Choose sessions in Black Rock City time.</p>
    {#if timed.some((p) => p.personal)}<label>
        <input type="checkbox" bind:checked={personal} /> Include personal plans and visits
      </label>{/if}
    <label><input type="checkbox" bind:checked={notes} /> Include private notes</label>
    <button class="outline" onclick={() => (omitted = chosen.length ? options.map((p) => p.key) : [])}>
      {chosen.length ? 'Deselect all' : 'Select all'}
    </button>
    {#each options as p (p.key)}
      <label>
        <input
          type="checkbox"
          checked={!omitted.includes(p.key)}
          onchange={(e) =>
            (omitted = e.currentTarget.checked
              ? omitted.filter((k) => k !== p.key)
              : [...omitted, p.key])}
        />
        <span>
          {p.entry.name}<small>
            {fullDay(p.slot!.start)} · {spanText(p.slot!)}<br />{p.entry.address}
          </small>
          {#if notes && p.note}<small>{p.note}</small>{/if}
        </span>
      </label>
    {/each}
    <div>
      <button onclick={close}>Close</button><button disabled={!chosen.length} onclick={printPlans}>
        Print
      </button><button class="primary" disabled={!chosen.length} onclick={download}>
        Save .ics ({chosen.length})
      </button>
    </div>
  </div>
</dialog>

<style>
  .plan-form label {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 36px;
    overflow-wrap: anywhere;
  }
  .plan-form input {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }
  small {
    display: block;
    color: var(--secondary);
    font-weight: 400;
  }
</style>
