// Haptics: navigator.vibrate on Rare and above (a short buzz) and a longer pattern on Legendary.
// Patterns live in src/data/economy.js (OPEN.buzz). Does nothing when haptics are off or the phone has no vibrate.
import { OPEN } from '../data/economy.js'

/** Buzzes for a card of rarity `ri` if `on` (the haptics setting). Below Rare it never buzzes. */
export function buzz(ri, on) {
  if (!on || !(ri >= 2)) return
  if (typeof navigator == 'undefined' || typeof navigator.vibrate != 'function') return
  try { navigator.vibrate(ri === 4 ? OPEN.buzz.leg : ri === 3 ? OPEN.buzz.epic : OPEN.buzz.rare) } catch (e) {}
}
