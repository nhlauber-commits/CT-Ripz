// Small hooks shared by the opening overlay's parts.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { OPEN } from '../data/economy.js'
import { useGame } from '../state/game.js'

/** A setTimeout that is cleared when the component unmounts (a closed overlay or the next pack never hears a stale timer). */
export function useTimers() {
  const ids = useRef(new Set())
  useEffect(() => () => { ids.current.forEach(clearTimeout); ids.current.clear() }, [])
  return useCallback((fn, ms) => {
    const id = setTimeout(() => { ids.current.delete(id); fn() }, ms)
    ids.current.add(id)
    return id
  }, [])
}

const RM = '(prefers-reduced-motion: reduce)'
const sub = (f) => { const m = matchMedia(RM); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }
/** True while the player asks for reduced motion. */
export const useReduced = () => useSyncExternalStore(sub, () => matchMedia(RM).matches, () => false)

/** Opening durations in ms for the current reveal speed: ms('flip'). Fast halves every one. */
export function useMs() {
  const S = useGame()
  const k = S.settings.speed === 'fast' ? 0.5 : 1
  return useCallback((name) => OPEN.ms[name] * k, [k])
}

/** The durations as CSS custom properties (--t-flip: 520ms ...), so the stylesheet times match the script. */
export const msVars = (ms) => Object.fromEntries(Object.keys(OPEN.ms).map((k) => ['--t-' + k, ms(k) + 'ms']))
