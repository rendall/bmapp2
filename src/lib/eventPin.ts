import type { Entry } from './catalog.ts'
import { activityOf } from './experience.ts'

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

// A specific offering takes precedence over the guide's broader activity.
// The original audience and category fields still drive search and filters.
export function listingSymbol(entry: Entry) {
  if (entry.kind === 'art') return 'art'
  if (entry.kind === 'camp') {
    const name = entry.name.trim()
    if (/^Playa Info(?:\/(?:VRT|V-Spot))?$/i.test(name)) return 'info'
    // The 2015 and 2017 satellites used short names. Require evidence in
    // the description for those names, and never infer sales at an outpost.
    if (
      /^Arctica Ice Sales(?:\s*-\s*Ice (?:Cubed|Nine|9|3))?$/i.test(name) ||
      (/^Ice (?:Cubed|Nine|9|3)$/i.test(name) &&
        /\b(?:ice sales|resource for ice)\b/i.test(entry.description))
    )
      return 'snowflake'
    return 'camp'
  }
  if (entry.illustration) return entry.illustration
  const category = activityOf(entry)
  const specific = eventPin({ name: entry.name, description: entry.description, category })
  if (specific !== 'calendar') return specific
  switch (category) {
    case 'Music/Party':
    case 'Live Music':
    case 'Gathering/Party':
      return 'music'
    case 'Arts & Crafts':
      return 'palette'
    case 'Beverages':
    case 'Coffee/Tea':
      return 'drink'
    case 'Food':
      return 'food'
    case 'Class/Workshop':
      return 'workshop'
    default:
      return 'calendar'
  }
}
