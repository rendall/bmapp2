import {
  Bike,
  CalendarDays,
  Coffee,
  CupSoda,
  Droplet,
  Film,
  GraduationCap,
  IceCreamCone,
  Info,
  Martini,
  MicVocal,
  Music,
  Palette,
  Pizza,
  Shapes,
  Snowflake,
  Tent,
  Utensils,
} from '@lucide/svelte'
import Teapot from '../Teapot.svelte'
import Tumbler from '../Tumbler.svelte'
import Yoga from '../Yoga.svelte'
import type { Entry } from './catalog.ts'
import { listingSymbol } from './eventPin.ts'

export const kinds = {
  event: { name: 'Events', icon: CalendarDays },
  camp: { name: 'Camps', icon: Tent },
  art: { name: 'Art', icon: Shapes },
}

const icons = {
  tea: Teapot,
  tasting: Tumbler,
  yoga: Yoga,
  karaoke: MicVocal,
  calendar: CalendarDays,
  camp: Tent,
  art: Shapes,
  bike: Bike,
  water: Droplet,
  film: Film,
  pizza: Pizza,
  iceCream: IceCreamCone,
  cocktail: Martini,
  coffee: Coffee,
  music: Music,
  palette: Palette,
  drink: CupSoda,
  food: Utensils,
  workshop: GraduationCap,
  snowflake: Snowflake,
  info: Info,
}

export function listingIcon(entry: Entry) {
  // A newer guide may introduce illustrations this app does not know yet.
  const key = listingSymbol(entry)
  return Object.hasOwn(icons, key) ? icons[key] : CalendarDays
}
