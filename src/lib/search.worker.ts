import { finnishCampIds } from './finland.ts'
import { SearchEngine, type PreviewQuery, type Query, type Response } from './search.ts'
import type { Entry } from './catalog.ts'

let engine: SearchEngine
self.onmessage = ({ data }: MessageEvent<{ entries: Entry[] } | Query | PreviewQuery>) => {
  if ('entries' in data) {
    engine = new SearchEngine(data.entries)
    self.postMessage({ finnishCamps: finnishCampIds(engine) } satisfies Response)
  } else if ('preview' in data)
    self.postMessage({
      request: data.request,
      ...(data.ongoing ? engine.ongoingIntervals(data) : { ends: engine.timelineEnds(data) }),
    } satisfies Response)
  else
    self.postMessage({
      request: data.request,
      at: data.at,
      ...engine.results(data, data.origin),
    } satisfies Response)
}
