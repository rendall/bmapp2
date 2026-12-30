import { readFileSync } from 'node:fs'

// Inline the same small mark in both documents. Neither first paint should
// have to wait for an image, the app stylesheet or the JavaScript bundle.
export const appearanceScript = readFileSync('public/feedback/appearance.js', 'utf8')
const mark = readFileSync('public/mark.svg', 'base64')

export function launchStyles(page: 'share' | 'app') {
  const selector = page === 'share' ? '#open' : ':is(#app:empty, .opening-listing)'
  return `
html { background: var(--paper, #fffefa) }
.night { color-scheme: dark; --dawn: var(--paper); --dust: var(--paper) }
[data-mode=pornj-day] { --dawn: #ffa9ac; --dust: #ffefd7 }
${selector} {
  position: fixed;
  inset: 0;
  background:
    url("data:image/svg+xml;base64,${mark}") center / 80px 80px no-repeat,
    linear-gradient(var(--dawn, #ffe6bc), var(--dust, #f9eed6)) var(--paper, #ffe6bc);
}`
}
