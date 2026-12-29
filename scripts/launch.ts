import { readFileSync } from 'node:fs'

// Inline the same small mark in both documents. Neither first paint should
// have to wait for an image, the app stylesheet or the JavaScript bundle.
const mark = readFileSync('public/mark.svg', 'base64')

export function launchStyles(page: 'share' | 'app') {
  const selector = page === 'share' ? '#open' : ':is(#app:empty, .opening-listing)'
  return `
${selector} {
  position: fixed;
  inset: 0;
  background:
    url("data:image/svg+xml;base64,${mark}") center calc(50% - 18px) / 80px 80px no-repeat,
    linear-gradient(#ffe6bc, #f9eed6) #ffe6bc;
}
@media (prefers-reduced-motion: no-preference) {
  ${selector}::after {
    content: "";
    position: absolute;
    top: calc(50% + 45px);
    left: calc(50% - 11px);
    box-sizing: border-box;
    width: 22px;
    height: 22px;
    border: 2px solid #d3452033;
    border-top-color: #d34520;
    border-radius: 50%;
    animation: open-guide 900ms linear infinite;
  }
}
@keyframes open-guide { to { transform: rotate(1turn) } }`
}
