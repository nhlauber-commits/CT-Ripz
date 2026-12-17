import { useEffect } from 'react'
import { useTimers } from './useStage.js'

// The Forge stamp press: a block drops on a plate and throws sparks, then the forged card is dealt.
// It always shows (as still sparks under reduced motion). A press on it skips the wait.
export default function ForgePress({ theme, ms, onDone }) {
  const later = useTimers()
  useEffect(() => { later(onDone, ms('press')) }, [])
  return (
    <>
      <h2 id="rip-title" className="misreg">Forging<small>{theme.name}. Pressing 5 into 1.</small></h2>
      <button type="button" className="press" autoFocus aria-label="Skip the forge animation" data-snd="none" onClick={onDone}>
        <span className="stamp" aria-hidden="true"><i /><b /></span>
        <span className="plate" aria-hidden="true" />
        <span className="sparks" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
      </button>
    </>
  )
}
