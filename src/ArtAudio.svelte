<script lang="ts">
  import { Play, Pause, Headphones, X } from '@lucide/svelte'
  import { player, tours } from './lib/audio.svelte.ts'
  import type { Entry } from './lib/catalog.ts'
  let { year, entry, connected }: { year: number; entry?: Entry; connected: boolean } = $props()
  const tour = $derived(tours[year])
  const track = $derived(entry ? tour?.tracks.find((t) => t.id === entry?.id) : player.track)
  const active = $derived(track && player.track === track)
  const saved = $derived(track && tours[track.year].saved.has(track.key))
  const playing = $derived(active && player.playing)
  const loading = $derived(active && player.loading)
  const error = $derived(active && player.error)
  function clock(n: number) {
    return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
  }
</script>

{#if track && (active || connected || saved)}
  <div class={['tour-player', { mini: !entry }]} role="group" aria-label="Art audio tour">
    <button
      class="play"
      aria-label={(loading ? 'Cancel' : playing ? 'Pause' : 'Play') +
        ' audio for ' +
        (entry?.name ?? player.name)}
      onclick={() => {
        if (loading) player.close()
        else if (track) void player.toggle(track, entry)
      }}
    >
      {#if loading}<X size={19} />{:else if playing}<Pause size={18} fill="currentColor" />{:else}<Play
          size={18}
          fill="currentColor"
        />{/if}
    </button>
    <div class="body">
      <strong>
        {#if entry}<Headphones size={15} /> Art audio tour{:else}{player.name}{/if}
      </strong>
      {#if error}<span role="alert">{error}</span>
      {:else if loading}<span role="status">Loading audio…</span>
      {:else if active}
        <input
          type="range"
          min="0"
          max={track.seconds}
          step="1"
          value={Math.floor(player.position)}
          aria-label="Audio position"
          aria-valuetext={clock(player.position) + ' of ' + clock(track.seconds)}
          oninput={(e) => player.seek(e.currentTarget.valueAsNumber)}
        />
      {:else}<span>{saved ? 'Saved offline' : 'Listen'}</span>{/if}
    </div>
    {#if !error && !loading}<span class="time">
        {active ? clock(player.position) + ' / ' : ''}{clock(track.seconds)}
      </span>{/if}
    {#if !entry}<button class="icon" aria-label="Stop audio" onclick={() => player.close()}>
        <X size={18} />
      </button>{/if}
  </div>
{/if}

<style>
  .tour-player {
    display: flex;
    gap: 12px;
    align-items: center;
    color: var(--text);
    background: var(--shade);
    padding: 10px 14px 10px 10px;
    margin: 16px 0;
    border-radius: 16px;
    font-size: 14px;
  }
  .play {
    flex: none;
    border-radius: 50%;
    width: 44px;
    height: 44px;
    background: var(--action);
    color: var(--paper);
  }
  .body {
    min-width: 0;
    flex: 1;
  }
  strong {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  strong :global(svg) {
    vertical-align: -2px;
    margin-right: 3px;
  }
  span {
    font-size: 12px;
    color: var(--secondary);
  }
  .time {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  input {
    display: block;
    width: 100%;
    height: 26px;
    margin: 0;
  }
  .mini {
    flex: none;
    border-radius: 0;
    margin: 0;
    border-top: 1px solid var(--line);
    padding: 5px 10px;
    gap: 9px;
  }
  .mini strong {
    font-size: 13px;
  }
  .mini input {
    height: 20px;
  }
</style>
