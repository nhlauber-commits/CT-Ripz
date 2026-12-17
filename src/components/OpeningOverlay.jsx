import { useEffect, useRef, useState } from 'react'
import { useMs, msVars, useReduced } from './useStage.js'
import Particles from './Particles.jsx'
import PullStage from './PullStage.jsx'
import TenStage from './TenStage.jsx'
import CardView from './CardView.jsx'

// The stage: a full-screen dialog. Three uses: a freshly opened pack (PullStage), an Open x10 (TenStage),
// and one card looked at up close (CardView). Every pull is decided before it gets here; the stage only shows it.
// Each stage is keyed by its id, so a new pack starts clean and its timers die with the old one.
export default function OpeningOverlay({ stage, onAgain, onClose }) {
  const ref = useRef(null)
  const fx = useRef(null) // the particle canvas's burst()
  const ms = useMs()
  const reduced = useReduced()
  const [say, setSay] = useState('') // the one status line for screen readers
  useEffect(() => {
    const d = ref.current
    if (stage && !d.open) { d.showModal(); d.querySelector('[autofocus],[data-focus]')?.focus() }
    if (!stage) { if (d.open) d.close(); setSay('') }
  }, [stage])
  const close = () => { ref.current.close(); onClose() } // at once: the dialog's own close event can lag a frame (or more in a hidden tab)

  let body = null
  if (stage?.kind === 'pull') body = <PullStage key={stage.id} stage={stage} ms={ms} fx={fx} say={setSay} onAgain={onAgain} onClose={close} />
  else if (stage?.kind === 'ten') body = <TenStage key={stage.id} stage={stage} ms={ms} fx={fx} say={setSay} onAgain={onAgain} onClose={close} />
  else if (stage?.kind === 'card') body = <CardView key={stage.id} c={stage.c} close={close} />

  return (
    <dialog className="rip" ref={ref} aria-labelledby="rip-title" onClose={() => { if (!ref.current.open) onClose() }}>{/* a late close event never shuts a pack opened since */}
      {stage && (
        <div className="stage" style={msVars(ms)} data-kind={stage.kind}>
          <div className="rays" aria-hidden="true" />
          <div className="ht" aria-hidden="true" />
          {body}
          <Particles api={fx} off={reduced} />
        </div>
      )}
      <p className="vh" role="status">{say}</p>
    </dialog>
  )
}
