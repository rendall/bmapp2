<script lang="ts">
  // Three shallow ridges in the 1200 × 200 viewBox, with the playa at y = 112.
  const distant =
    'M0 104L54 100 89 101 127 97 164 100 199 98 261 104 296 102 311 103 350 101 374 104 417 103 451 106 474 105 515 109 555 108 590 110 633 109 691 105 723 106 775 100 806 103 830 102 864 105 950 99 1000 102 1051 99 1098 100 1156 101 1200 98V114H0Z'
  const middle =
    'M0 101L28 103 64 102 98 105 140 103 163 104 186 102 202 103 240 101 268 104 309 105 332 108 387 107 453 111 560 112H0ZM654 112L725 109 770 110 824 106 849 107 875 104 907 105 932 102 950 103 974 101 998 103 1049 104 1090 101 1129 99 1153 101 1200 100V112Z'
  const near =
    'M0 104L41 106 70 105 98 106 123 104 136 105 167 103 190 105 205 105 230 108 273 109 353 112H0ZM810 112L902 109 949 107 976 108 1018 105 1040 106 1091 101 1104 102 1126 100 1156 103 1181 102 1200 104V112Z'
</script>

<div class="landscape" aria-hidden="true">
  <div class="stars"></div>
  <div class="sun"></div>
  <svg viewBox="0 0 1200 200" preserveAspectRatio="none">
    <defs>
      <linearGradient id="sand" x2="0" y2="1">
        <stop stop-color="#f9deae" />
        <stop offset=".04" stop-color="#f0c897" />
        <stop offset=".4" stop-color="#f5daaf" />
        <stop offset="1" stop-color="#f8efd9" stop-opacity="0" />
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
    <path fill="var(--far,#eabba1)" d={distant} />
    <path fill="var(--middle,#d99975)" d={middle} />
    <path fill="var(--near,url(#hills))" d={near} />
    <path class="sand" fill="url(#sand)" d="M0 112H1200V200H0Z" />
    <g fill="#b5754b" opacity=".35">
      <path
        d="M0 117h210l92 2-190-1z M1200 115l-277 3 124 1z M87 137l181-1 24 3z M985 132l130-1-17 2z M870 123l-82-2-22 2z M360 126h95l-7 1z"
      />
    </g>
  </svg>
  <div class="lights"></div>
</div>

<style>
  .landscape {
    position: absolute;
    inset: 0 0 auto;
    height: clamp(110px, 22%, 250px);
    background: var(--sky, linear-gradient(#f4cba3 0%, #ffe5bc 43%, #ffe0ab 69%, transparent 80%));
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
    top: 8%;
    height: 61%;
    aspect-ratio: 1;
    border-radius: 100%;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(#f78046, #fdad5b);
    box-shadow: 0 0 45px 23px #fff2aa99;
    mask: var(--stripes);
    --stripes: linear-gradient(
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

  :global(.night) .landscape {
    --far: #29150f;
    --middle: #1b0e0a;
    --near: #0a0503;
  }
  :global(.night) .sand,
  :global(.night) svg > g {
    display: none;
  }
  /* A few staggered points of light, without extra images or a running animation. */
  :global(.night) .stars {
    position: absolute;
    inset: 0 0 52%;
    background:
      radial-gradient(circle, #fff9 0.55px, transparent 0.85px) 0 0/55px 39px,
      radial-gradient(circle, #fcd8 0.4px, transparent 0.75px) 7px 3px/38px 23px,
      radial-gradient(circle, #adf8 0.4px, transparent 0.75px) 3px 0/77px 17px;
  }
  :global(.night) .sun {
    background: none;
    mask: none;
    height: clamp(20px, 20%, 34px);
    top: 10%;
    box-shadow: -5px 5px 0 #c3956a;
    transform: translateX(-36%);
  }
  :global([data-mode='bio']) .landscape {
    --far: #433050;
    --middle: #281f3b;
    --near: #13172d;
  }
  :global([data-mode='bio']) .sun {
    box-shadow: -5px 5px 0 #d9dafb;
    filter: drop-shadow(0 0 4px #a5baff88) drop-shadow(0 0 13px #bdadff99);
  }
  :global([data-mode='bio']) .lights {
    position: absolute;
    inset: 56% 0 auto;
    height: 3px;
    background: repeating-linear-gradient(
      90deg,
      #9789ff,
      #58ffe9 42px,
      #ff7382 64px,
      #ee5dd5 108px,
      #ffc279 167px,
      #9789ff 208px
    );
    mask:
      radial-gradient(ellipse 4px 1px, #000, transparent) 0 0/17px 3px,
      radial-gradient(circle 1px, #000, transparent) 5px 1px/13px 3px;
  }
  :global([data-mode='bio']) .landscape::after {
    content: '';
    position: absolute;
    inset: 56% 0 auto;
    height: 2px;
    background: repeating-linear-gradient(
      90deg,
      #a286ff,
      transparent 23px,
      #6cfff0 55px,
      transparent 83px,
      #ff48af 111px,
      transparent 153px,
      #a286ff 200px
    );
    filter: blur(3px);
  }
  :global([data-mode^='pornj']) .sun {
    top: 8%;
    height: 57%;
    mask: var(--stripes);
    clip-path: inset(0 0 20% 0);
    background: linear-gradient(var(--pink) 12%, #ff2173 39%, #ff4a42 58%, #ff7700 76%);
    box-shadow: none;
    transform: translateX(-50%);
  }
  :global([data-mode='pornj-day']) .landscape {
    --far: #ff839b;
    --middle: #f66581;
    --near: #d34272;
  }
  :global([data-mode='pornj-night']) .landscape {
    --far: #a10c4b;
    --middle: #640837;
    --near: #390920;
  }
  :global([data-mode='pornj-night']) .sun {
    background: linear-gradient(#ffca54, var(--orange) 44%, #ff5800);
  }
</style>
