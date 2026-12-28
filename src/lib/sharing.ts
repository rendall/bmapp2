import type { Entry } from './catalog.ts'

// Keep the public link independent of the sender's current tab, search and saved plans.
export function shareLink(origin: string, year: number, entry: Entry) {
  return {
    title: entry.name + ' · Burning Man ' + year,
    url: new URL('/share/' + year + '/' + encodeURIComponent(entry.id), origin).href,
  }
}
