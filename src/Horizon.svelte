<script lang="ts">
  // Reproducible pen lines following a ridge profile. The panorama is decorative,
  // independent of the SVG cartography and its coordinate transforms.
  function ridge(profile: number[], seed: number) {
    let n = seed
    const rand = () => {
      n = (n * 16807) % 2147483647
      return n / 2147483647 - 0.5
    }
    const out = []
    for (let i = 0; i < profile.length - 1; i++) {
      let jitter = 0
      for (let j = 0; j < 20; j++) {
        jitter = (jitter + rand() * 5) * 0.82
        const x = ((i + j / 20) * 1200) / (profile.length - 1)
        const y = profile[i] + ((profile[i + 1] - profile[i]) * j) / 20 + jitter
        out.push(x.toFixed(1) + ',' + y.toFixed(1))
      }
    }
    return 'M0 160 L' + out.join(' ') + ' 1200 ' + profile.at(-1) + ' V160Z'
  }
  const far = ridge(
    [
      48, 54, 51, 60, 37, 44, 59, 48, 53, 71, 79, 71, 80, 74, 68, 74, 81, 91, 92, 104, 101, 95, 90, 88,
      77, 86, 72, 82, 59, 60, 49, 71, 54, 36, 55, 61, 45, 46, 53, 44, 57,
    ],
    87,
  )
  const mid = ridge(
    [
      75, 52, 61, 75, 62, 78, 94, 83, 87, 87, 96, 90, 86, 96, 102, 105, 109, 111, 118, 108, 115, 112,
      106, 108, 93, 89, 101, 83, 68, 82, 86, 79, 63, 51, 62, 70, 69, 66, 47, 51, 57,
    ],
    1983,
  )
  const near = ridge(
    [
      54, 72, 70, 77, 89, 85, 100, 106, 106, 117, 111, 121, 125, 124, 130, 130, 126, 126, 123, 128, 112,
      104, 91, 97, 96, 78, 85, 67, 48,
    ],
    89,
  )
</script>

<div class="landscape" aria-hidden="true">
  <div class="sun"></div>
  <svg viewBox="0 0 1200 200" preserveAspectRatio="none">
    <defs>
      <linearGradient id="sand" x2="0" y2="1">
        <stop stop-color="#f0c897" /><stop offset="1" stop-color="#f8efd9" stop-opacity="0" />
      </linearGradient>
      <linearGradient id="hills" x2="0" y2="1">
        <stop stop-color="#be7957" /><stop offset="1" stop-color="#efbd8e" />
      </linearGradient>
    </defs>
    <g fill="#fff7df" opacity=".8">
      <path
        d="M170 40l46-3 15-3 27 1 11-2 16 3 35 1 34 3z M833 39l44-3 22-4 23 3 23 1 24 3zM303 63l70-3 14-4 14 2 61 5zM601 53l78-5 32-1 48 6zM412 25l46-1 19-4 10 2 42 3z"
      />
    </g>
    <path d={far} fill="#eabba1" />
    <path
      d="M85 62l35-25 16 7-14-2-2 10-7-8-7 11 2-8zm806 12 38-23 13 8-11-3-7 13-1-12zm70-6 28-32 19 13-18-8 1 10-6-4z"
      fill="#f8cfaa"
    />
    <path d={mid} fill="#d99975" />
    <path
      d="M30 52l16 30 3-13 30 19-24-25zM120 62l-16 21 18-15 20 24-7-18 25 14zM238 88l16 8-9-11zM362 87l-24 16 8-2 16-10 9 2zM787 104l53-36-17 26-2-4zM865 82l-24-9 10 10-5-1 15 13zM928 87l62-36-17 19 10-4-31 31 12-20zM1000 57l10 25-2-15 31 24-15-23zM1082 86l58-39-22 27 5-12z"
      fill="#ca8662"
      opacity=".8"
    />
    <path d={near} fill="url(#hills)" />
    <path
      d="M0 88l25 9 77 5-35 3 96 10-47 4 136 9 166 4-94 4-324-1zm1200-13-98 31 38-5-54 15-90 4 41 4-130 8 111 2 182-1z"
      fill="#995939"
      opacity=".28"
    />
    <path fill="#f9deae" d="M0 134l154-3 138 4 208-4 192 3 198-4 177 5 133-3v28H0z" />
    <path fill="url(#sand)" d="M0 138h1200v62H0z" />
    <g fill="#b5754b" opacity=".35">
      <path
        d="M0 139h210l92 2-190-1z M1200 136l-277 3 124 1z M87 150l181-1 24 3z M985 147l130-1-17 2z M870 142l-82-2-22 2z M360 138h95l-7 1z"
      />
    </g>
    <g stroke="#845138" stroke-width="1.7" fill="none" stroke-linecap="round">
      <path d="M369 45q5-2 9 2 2-5 9-6M409 34q4-1 7 3 2-4 7-4M395 56q3-1 6 1 1-3 5-3" />
    </g>
  </svg>
</div>

<style>
  .landscape {
    position: absolute;
    inset: 0 0 auto;
    height: clamp(110px, 22%, 250px);
    background: linear-gradient(#f4cba3 0%, #ffe5bc 43%, #ffe0ab 69%, transparent 80%);
    pointer-events: none;
  }
  svg {
    position: absolute;
    width: 100%;
    height: 100%;
    inset: 0;
  }
  .sun {
    position: absolute;
    top: 11%;
    height: 61%;
    aspect-ratio: 1;
    border-radius: 100%;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(#f78046, #fdad5b);
    box-shadow: 0 0 45px 23px #fff2aa99;
    mask: linear-gradient(
      black 49%,
      transparent 49% 51%,
      black 51% 59%,
      transparent 59% 62%,
      black 62% 69%,
      transparent 69% 73%,
      black 73% 80%,
      transparent 80% 85%,
      black 85%
    );
  }
  @media (max-width: 760px) {
    .landscape {
      height: 25%;
    }
  }
</style>
