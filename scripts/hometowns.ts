import { placeId, placeKey } from '../src/lib/geography.ts'
import hometowns from './hometowns.json' with { type: 'json' }

// Keep the free-form interpretations in the build. An empty array records a
// reviewed answer with no sufficiently specific or unambiguous connection.
const reviewed = new Map(
  Object.entries(hometowns).map(([text, names]) => [
    text,
    names.map((name) => {
      const id = placeId(name)
      if (!id) throw new Error('Unknown place in hometowns.json: ' + name)
      return id
    }),
  ]),
)

function single(text: string) {
  const match = reviewed.get(placeKey(text))
  if (match) return match
  const id = placeId(text)
  return id ? [id] : undefined
}

// Accept new lists of known places without parsing individual words in prose.
// Consult the reviewed phrases first (e.g. Vancouver, WA and Vancouver, BC).
export function hometownPlaces(text: string) {
  const match = single(text)
  if (match) return match
  const parts = text.split(/[,;/&+]|\band\b/i)
  if (parts.length === 1) return
  const ids = new Set<number>()
  for (const part of parts) {
    const places = single(part)
    if (!places?.length) return
    for (const id of places) ids.add(id)
  }
  return [...ids]
}
