import { SearchEngine, type Query, type Response } from './search.ts'
import type { Entry } from './catalog.ts'

let engine: SearchEngine
self.onmessage = ({ data }: MessageEvent<{ entries: Entry[] } | Query>) => {
  if ('entries' in data) engine = new SearchEngine(data.entries)
  else
    self.postMessage({
      request: data.request,
      at: data.at,
      sections: engine.sections(data),
    } satisfies Response)
}
