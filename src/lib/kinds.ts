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
  Music,
  Palette,
  Pizza,
  Shapes,
  Snowflake,
  Tent,
  Utensils,
} from '@lucide/svelte'
import type { Entry } from './catalog.ts'
import { listingSymbol } from './eventPin.ts'

export const kinds = {
  event: { name: 'Events', icon: CalendarDays },
  camp: { name: 'Camps', icon: Tent },
  art: { name: 'Art', icon: Shapes },
}

const icons = {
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

export const listingIcon = (entry: Entry) => icons[listingSymbol(entry)]
