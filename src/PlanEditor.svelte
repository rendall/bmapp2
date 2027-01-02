<script lang="ts">
  import { untrack } from 'svelte'
  import { day, fullDay, clock24, type Entry, type Point } from './lib/catalog.ts'
  import { dayOf } from './lib/agenda.ts'
  import type { Favorite } from './lib/storage.ts'
  let {
    plan,
    place,
    entries,
    year,
    days,
    initialDate,
    center,
    close,
    updatePlan,
  }: {
    plan?: Favorite
    place?: Entry
    entries: Map<string, Entry>
    year: number
    days: number[]
    initialDate: number
    center: Point
    close: () => void
    updatePlan: (plan: Favorite, remove?: boolean) => Promise<boolean>
  } = $props()
  const original = untrack(() => plan)
  const visit = untrack(() => place ?? (plan?.visitId ? entries.get(plan.visitId) : undefined))
  const slot = original?.slot
  let name = $state(original?.entry.name ?? visit?.name ?? '')
  let date = $state(untrack(() => (slot ? dayOf(slot.start, days[0]) : initialDate)))
  let start = $state(slot ? clock24(slot.start) : '12:00')
  let end = $state(slot && slot.end !== slot.start ? clock24(slot.end) : '')
  let note = $state(original?.note ?? '')
  let address = $state(original?.entry.address ?? visit?.address ?? '')
  let venue = $state(untrack(() => original?.entry.venue ?? visit?.id ?? ''))
  let usePoint = $state(false)
  let keepPoint = $state(!!original?.entry.point && !original.entry.venue)
  const options = $derived(
    [...entries.values()].filter((e) => e.kind !== 'event').sort((a, b) => a.name.localeCompare(b.name)),
  )
  const placeName = (e: Entry) => e.name + ' · ' + (e.address || e.kind)
  let search = $state(untrack(() => (venue && entries.get(venue) ? placeName(entries.get(venue)!) : '')))
  let failed = $state(false)
  const at = (s: string) => date + (Number(s.slice(0, 2)) * 60 + Number(s.slice(3))) * 60000
  async function submit(ev: SubmitEvent) {
    ev.preventDefault()
    if (!name.trim() || !start || end === start) return
    const begin = at(start)
    const timing = { start: begin, end: end ? at(end) + (end < start ? day : 0) : begin }
    const key = original?.key ?? 'private-' + crypto.randomUUID()
    const selected = entries.get(venue)
    const point = selected?.point ?? (usePoint ? center : keepPoint ? original?.entry.point : undefined)
    const entry: Entry = {
      kind: 'event',
      id: key,
      name: name.trim(),
      category: visit ? 'Visit' : 'Personal',
      description: '',
      times: [timing],
      venue: venue || undefined,
      address: address.trim() || search.trim() || (point ? 'Map point' : ''),
      point,
    }
    if (
      await updatePlan({
        key,
        entry,
        slot: timing,
        year,
        note: note.trim(),
        personal: true,
        visitId: visit?.id,
      })
    )
      close()
    else failed = true
  }
</script>

<dialog
  aria-label="Plan editor"
  {@attach (node) => {
    node.showModal()
  }}
  onclose={close}
>
  <form class="plan-form" onsubmit={submit}>
    <h2>{visit ? visit.name : original ? 'Edit personal plan' : 'New personal plan'}</h2>
    {#if !visit}<label>Title<input required bind:value={name} /></label>{/if}
    <label>
      Day in Black Rock City<select bind:value={date}>
        {#each days as d}<option value={d}>{fullDay(d)}</option>{/each}
      </select>
    </label>
    <div>
      <label>Start<input type="time" required bind:value={start} /></label><label>
        End (optional)<input type="time" bind:value={end} />
      </label>
    </div>
    {#if end && end <= start}<small>
        {end === start ? 'Choose a different end or leave it blank.' : 'Ends the following day'}
      </small>{/if}
    {#if !visit}
      <label>
        Camp or artwork (optional)<input
          list="venues"
          bind:value={search}
          oninput={(ev) => {
            const found = options.find((e) => placeName(e) === ev.currentTarget.value)
            if (venue || found) address = found?.address ?? ''
            venue = found?.id ?? ''
            keepPoint = false
            usePoint = false
          }}
        />
      </label>
      <datalist id="venues">
        {#each options as e}<option value={placeName(e)}></option>{/each}
      </datalist>
      <label>Meeting place or address<input bind:value={address} /></label>
      {#if !venue}
        {#if keepPoint}<label class="point">
            <input type="checkbox" bind:checked={keepPoint} /> Keep saved map point
          </label>
        {:else}<label class="point">
            <input type="checkbox" bind:checked={usePoint} /> Pin at the current map center
          </label>{/if}
      {/if}
    {:else}<p>{visit.address}</p>{/if}
    <label>Private note on this device<textarea rows="2" bind:value={note}></textarea></label>
    {#if failed}<p role="alert">Couldn’t save. Check device storage and try again.</p>{/if}
    <div>
      <button type="button" onclick={close}>Cancel</button><button
        class="primary"
        disabled={!name.trim() || !start || start === end}
      >
        Save plan
      </button>
    </div>
  </form>
</dialog>

<style>
  div label {
    flex: 1;
  }
  .plan-form .point {
    display: flex;
    align-items: center;
    font-size: 14px;
  }
  .plan-form .point input {
    width: 20px;
    height: 20px;
  }
</style>
