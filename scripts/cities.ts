import facilities from './toilets.json' with { type: 'json' }
import type { City } from '../src/lib/catalog.ts'
// Feet, in street order from Esplanade outwards. 2017 uses the mapCSV in BMApp
// d45d4d1. Other measurements from iBurnApp/iBurn-Data data/YYYY/layouts/layout.json (2015 uses geo/).
const plans: Record<number, [number, number, number, number[], string]> = {
  2015: [
    8175,
    2907,
    750,
    [2500, 2940, 3180, 3420, 3660, 3900, 4140, 4380, 4620, 4860, 5100, 5340, 5580],
    'A|B|C|D|E|F|G|H|I|J|K|L',
  ],
  2016: [
    8175,
    2907,
    750,
    [2500, 2940, 3180, 3420, 3660, 3900, 4140, 4380, 4620, 4860, 5100, 5340, 5580],
    'Arno|Botticelli|Cosimo|Donatello|Effigiare|Florin|Guild|High Renaissance|Italic|Justice|Knowledge|Lorenzo',
  ],
  2017: [
    8175,
    2907,
    750,
    [2500, 2940, 3180, 3420, 3660, 3900, 4140, 4380, 4620, 4860, 5100, 5340, 5585],
    'Awe|Breath|Ceremony|Dance|Eulogy|Fire|Genuflect|Hallowed|Inspirit|Juju|Kundalini|Lustrate',
  ],
  2018: [
    8160,
    2907,
    750,
    [2500, 2940, 3180, 3420, 3660, 3900, 4140, 4380, 4620, 4860, 5100, 5340, 5580],
    'Algorithm|Bender|Cylon|Dewey|Elektro|Fribo|Gort|HAL|Iron Giant|Johnny 5|Kinoshita|Leon',
  ],
  2019: [
    8175,
    3026,
    783,
    [2500, 2940, 3230, 3520, 3810, 4100, 4340, 4580, 4820, 5060, 5300, 5490, 5680],
    'Andromeda|Bacchus|Cupid|Diana|Echo|Fortuna|Ganymede|Hyacinth|Icarus|Jove|Kronos|Labyrinth',
  ],
  2022: [
    8491,
    3026,
    783,
    [2500, 2940, 3230, 3520, 3810, 4100, 4590, 4880, 5170, 5460, 5650, 5845],
    'Apparition|Breton|Cocteau|Dalí|Enigma|Fugue|Glimmer|Hypnagogia|Inception|Jarry|Kahlo',
  ],
  2023: [
    8430,
    3026,
    783,
    [2500, 2940, 3230, 3520, 3810, 4100, 4590, 4880, 5170, 5460, 5650, 5845],
    'Afanc|Bigfoot|Chupacabra|Dingbat|Encantado|Frogbat|Grootslang|Hodag|Igopogo|Jackalope|Kraken',
  ],
  2024: [
    8430,
    2999,
    0,
    [2500, 2940, 3220, 3500, 3780, 4060, 4540, 4820, 5100, 5380, 5560, 5740],
    'Agog|Baffle|Captivate|Delight|Enchant|Fascinate|Gobsmack|Hypnotic|Intrigue|Jabberwock|Kelter',
  ],
  2025: [
    8337,
    2999,
    0,
    [2500, 2940, 3220, 3500, 3780, 4060, 4540, 4825, 5100, 5380, 5560, 5755],
    'Atwood|Bradbury|Cherryh|Dick|Ellison|Farmer|Gibson|Herbert|Ishiguro|Jemisin|Kilgore',
  ],
  2026: [
    8287,
    2999,
    0,
    [2500, 2935, 3215, 3495, 3775, 4060, 4545, 4825, 5105, 5385, 5565, 5755],
    'Ararat|Bodhi|Ceiba|Delphi|Eternal|Fulcrum|Great Oak|Heiau|Iroko|Jiba|Kundalini',
  ],
}

// 2026 camp coordinates distinguish neighbors at the same intersection.
// Match import_toilets.py's projection about this year's Golden Spike.
export function campLocation2026(lat?: number, lon?: number) {
  if (lat == null || lon == null) return
  const radians = Math.PI / 180
  const feetPerDegree = (6371000 / 0.3048) * radians
  const east = (lon + 119.207871) * feetPerDegree * Math.cos(40.783242 * radians)
  const north = (lat - 40.783242) * feetPerDegree
  if (Math.hypot(east, north) > plans[2026][0]) return
  // The city's 12 o'clock axis is 45 degrees east of north.
  return { x: Math.round((east - north) / Math.SQRT2), y: Math.round((-east - north) / Math.SQRT2) }
}

export const years = Object.keys(plans).map(Number)
export function cityFor(year: number): City {
  const [outer, center, rod, radii, roads] = plans[year]
  const plazas: [number, number][] = [
    [3, radii[2]],
    [9, radii[2]],
    [3, radii[year === 2015 ? 11 : 7]],
    [4.5, radii[7]],
    [7.5, radii[7]],
    [9, radii[year === 2015 ? 11 : 7]],
    [6, year === 2017 ? 4680 : radii[year === 2015 ? 11 : year >= 2022 ? 7 : 9]],
  ]
  if (year >= 2019) plazas.push([4.5, radii[2]], [7.5, radii[2]])
  if (year === 2026) plazas.push([2, radii[2]], [10, radii[2]])
  if (year === 2017) plazas.push([12, radii[2]])
  return {
    year,
    templeId: year === 2026 ? 'a2IVI000002a6SL2AY' : undefined, // Temple of the Moon
    toilets: facilities[String(year) as keyof typeof facilities] ?? [],
    outer,
    center,
    rod,
    radii,
    names: ['Esplanade', ...roads.split('|')],
    quarter: radii[year >= 2022 ? 6 : 7],
    plazas,
  }
}
