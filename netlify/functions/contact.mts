import { readFile } from 'node:fs/promises'

export const config = {
  path: '/data/contacts/:year/:id',
  method: ['GET'],
}

// Keep the yearly directory out of the static site. Only return the public
// fields for the one listing being viewed, never the full list of email addresses.
export default async function contact(request: Request) {
  const path = /^\/data\/contacts\/(\d{4})\/([A-Za-z0-9_-]+)\/?$/.exec(new URL(request.url).pathname)
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  if (path) {
    try {
      const contacts = JSON.parse(await readFile('generated/contacts/' + path[1] + '.json', 'utf8'))
      if (Object.hasOwn(contacts, path[2])) return Response.json(contacts[path[2]], { headers })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }
  return new Response(null, { status: 404, headers })
}
