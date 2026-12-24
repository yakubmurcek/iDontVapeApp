/**
 * The picture and colour of every craving trigger and every thing to try, so
 * "I'm craving" and the slip screen show pictures to tap instead of a wall of
 * words. One place, so a moment always looks the same.
 */
import { Night } from '@/constants/Colors'
import type { CravingTrigger, Tactic } from '@/store/logsStore'
import {
  Candy,
  Car,
  CloudRain,
  Ellipsis,
  Footprints,
  GlassWater,
  Hand,
  Hourglass,
  Armchair,
  MessageCircle,
  Sparkles,
  Sunrise,
  Users,
  Utensils,
  Wind,
  Wine,
  Zap,
  type LucideIcon,
} from 'lucide-react-native'

export interface Art {
  Icon: LucideIcon
  color: string
  /** A shorter word for under the picture, when the full label is too wide for a tile. */
  short?: string
}

export const TRIGGER_ART: Record<CravingTrigger, Art> = {
  stress: { Icon: Zap, color: Night.sun },
  alcohol: { Icon: Wine, color: Night.pink },
  social: { Icon: Users, color: Night.lilacStrong },
  routine: { Icon: Car, color: Night.blue },
  waking: { Icon: Sunrise, color: Night.peach },
  handsMouth: { Icon: Hand, color: Night.mint, short: 'Busy hands' },
  boredom: { Icon: Armchair, color: Night.lilacStrong },
  afterMeal: { Icon: Utensils, color: Night.peach },
  emotional: { Icon: CloudRain, color: Night.blue },
  other: { Icon: Ellipsis, color: Night.cloudGrey },
}

export const TACTIC_ART: Record<Tactic, Art> = {
  Breathing: { Icon: Wind, color: Night.lilacStrong },
  'Cold water': { Icon: GlassWater, color: Night.blue },
  'A walk': { Icon: Footprints, color: Night.mint },
  'Gum or mints': { Icon: Candy, color: Night.pink },
  'Texted someone': { Icon: MessageCircle, color: Night.sun },
  'Brushed teeth': { Icon: Sparkles, color: Night.blue },
  'Waited it out': { Icon: Hourglass, color: Night.peach },
}
