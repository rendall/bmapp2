import type { IncomingMessage, ServerResponse } from 'node:http'
import contact from '../netlify/functions/contact.mts'
import share from '../netlify/functions/share.mts'

// Use the production handlers in Vite development, preview and browser tests.
export async function functionRoute(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  const path = req.url ?? '/'
  const handle = path.startsWith('/data/contacts/') ? contact : share
  if (handle === share && !/^\/share\/[^/?]+\/[^/?]+\/?(?:\?|$)/.test(path)) return false
  const url = new URL(path, 'http://' + req.headers.host)
  const result = await handle(new Request(url, { method: req.method }))
  res.writeHead(result.status, Object.fromEntries(result.headers))
  res.end(await result.text())
  return true
}
