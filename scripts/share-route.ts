import type { IncomingMessage, ServerResponse } from 'node:http'
import share from '../netlify/functions/share.mts'

// Use the production handler in Vite development, preview and browser tests.
export async function shareRoute(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const path = req.url ?? '/'
  if (!/^\/share\/[^/?]+\/[^/?]+\/?(?:\?|$)/.test(path)) return false
  const url = new URL(path, 'http://' + req.headers.host)
  const result = await share(new Request(url, { method: req.method }))
  res.writeHead(result.status, Object.fromEntries(result.headers))
  res.end(await result.text())
  return true
}
