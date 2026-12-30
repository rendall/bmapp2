import { placeTree } from './place-tree.ts'

export function placeKey(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ʻ/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const parents = new Map<number, number>()
const aliases = new Map<string, number>()
for (const [id, parent, names] of placeTree) {
  parents.set(id, parent)
  for (const name of names.split('|')) aliases.set(placeKey(name), id)
}

// Resolve a complete query only. "America" and "South America" have different IDs.
export function placeId(text: string) {
  return aliases.get(placeKey(text))
}

export function regions(places: number[]) {
  const result = new Set<number>()
  for (let id of places) {
    while (id && !result.has(id)) {
      result.add(id)
      id = parents.get(id) ?? 0
    }
  }
  return result
}
