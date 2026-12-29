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
    url("data:image/svg+xml;base64,${mark}") center / 80px 80px no-repeat,
    linear-gradient(#ffe6bc, #f9eed6) #ffe6bc;
}`
}
