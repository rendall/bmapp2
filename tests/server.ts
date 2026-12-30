import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { functionRoute } from '../scripts/function-routes.ts'

const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
}

export async function serve({ injectComment = false, photos = false } = {}) {
  const state = {
    failure: '',
    count: 0,
    posts: [] as URLSearchParams[],
    published: new Map<string, Buffer>(),
  }
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname
    const file =
      path === '/' ? '/index.html' : /^\/feedback\/?$/.test(path) ? '/feedback/index.html' : path
    try {
      if (await functionRoute(req, res)) return
      if (req.method === 'POST' && path === '/') {
        if (!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')) {
          res.writeHead(415).end()
          return
        }
        let body = ''
        for await (const chunk of req) body += chunk
        state.posts.push(new URLSearchParams(body))
        res.writeHead(state.failure === 'post' ? 503 : 200).end()
        return
      }
      // Only photo tests mock the external hosts. Keep all other tests local.
      if (!photos && path.startsWith('/data/photos/')) {
        res.setHeader('content-type', mime['.json'])
        res.end('{}')
        return
      }
      if (!mime[extname(file)]) throw new Error('Unknown file')
      const data = state.published.has(file)
        ? Buffer.from(state.published.get(file)!)
        : await readFile('dist' + file)
      res.setHeader('content-type', mime[extname(file)])
      res.setHeader('Cache-Control', 'no-store')
      if (file === '/index.html' && injectComment) {
        res.end(data.toString().replace('<head>', '<head><!-- Added by hosting provider -->'))
        return
      }
      if (file === '/touch.png' && state.failure === 'corrupt-icon') data[42] ^= 1
      if (path === '/sw.js' && state.failure === 'shell') {
        res.end(
          data
            .toString()
            .replace(/bmapp-[a-f0-9]{16}/, 'bmapp-bad-update')
            .replace('/touch.png', '/missing-icon.png'),
        )
        return
      }
      if (/^\/data\/\d{4}\.json$/.test(path)) {
        state.count++
        if (state.failure === 'missing') throw new Error('Not found')
        if (state.failure === 'corrupt') data[42] ^= 1
        if (state.failure === 'cut') {
          res.setHeader('Content-Length', data.length)
          res.write(data.subarray(0, 2000))
          setTimeout(() => res.destroy(), 40)
          return
        }
        if (state.failure === 'stall') {
          res.write(data.subarray(0, 2000))
          return
        }
      }
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    origin: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    state,
    stop: async () => {
      if (!server.listening) return
      server.close()
      server.closeAllConnections()
      await once(server, 'close')
    },
  }
}
