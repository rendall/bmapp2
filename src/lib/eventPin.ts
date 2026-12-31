import type { Entry } from './catalog.ts'

// Illustration only. A title must name the offering. Descriptions can confirm
// a clue like "café", but never trigger a pin by themselves.
export function eventPin({
  name,
  category,
  description,
}: Pick<Entry, 'name' | 'category' | 'description'>) {
  const title = name.toLowerCase()
  if (
    /\b(bike|bicycle)s?\b/.test(title) &&
    /\b(repairs?|fix|fixing|self[- ]serv(?:e|ice) bike shop)\b/.test(title)
  )
    return 'bike'
  if (
    /\bwater bar\b/.test(title) &&
    /thirst|hydrati|rehydrate|drink|h2o|cold water|infusion/i.test(description)
  )
    return 'water'

  // Classes about a subject and screenings or performances are different outings.
  if (/\b(class|workshop|theory|history|making|meet ?up)\b/.test(title)) return 'calendar'
  if (
    /\b(cinema|(?:movie|film) (?:night|screening)|film festival)\b/.test(title) &&
    !/\b(gala|mixer|trivia|costume|quiz)\b/.test(title)
  )
    return 'film'

  const party = category === 'Music/Party' || category === 'Gathering/Party'
  const food = category === 'Food' || category === 'Food & Drink'
  const drinks = category === 'Beverages' || category === 'Coffee/Tea' || category === 'Food & Drink'
  if (food || party) {
    if (/\bpizzas?\b/.test(title)) return 'pizza'
    if (/\b(ice[ -]?cream|gelato)\b/.test(title)) return 'iceCream'
  }
  if (drinks || food || party) {
    if (/\b(cocktails?|martinis?|espresso tini)\b/.test(title)) return 'cocktail'
    if (/\bespresso\b/.test(title) && /\b(martini|tini)\b/i.test(description)) return 'cocktail'
    if (
      /\b(coffee|espresso)\b/.test(title) ||
      (/\bcaf[eé](?!\w)/.test(title) && /\b(coffee|espresso)\b/i.test(description))
    )
      return 'coffee'
  }
  if (
    (party || category === 'Live Music' || category === 'Performance') &&
    /\b(live music|jazz|jam session|live band)\b/.test(title)
  )
    return 'music'
  return 'calendar'
}
