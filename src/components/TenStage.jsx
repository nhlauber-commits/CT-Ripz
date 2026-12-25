import { useEffect, useRef, useState } from 'react'
import { R } from '../data/game.js'
import { TIERS, OPEN } from '../data/economy.js'
import { useGame, canTen } from '../state/game.js'
import { play } from '../audio/sound.js'
import { buzz } from '../audio/haptics.js'
import { useReduced, useTimers } from './useStage.js'
import Pack from './Pack.jsx'
import Walkout from './Walkout.jsx'
import PullSummary from './PullSummary.jsx'

const fmt = (n) => n.toLocaleString('en-US')

// Open x10, all decided up front: ten packs rip one after another, each showing its best rarity,
// then a walkout for each Legendary (one after another, each skippable), then one combined summary.
// Under reduced motion it goes straight to the summary, where plaques and stamps still show.
export default function TenStage({ stage, ms, fx, say, onAgain, onClose }) {
  const S = useGame()
  const reduced = useReduced()
  const later = useTimers()
  const tier = TIERS[stage.ti], { packs, theme } = stage
  const pulls = useRef(packs.flatMap((p) => p.pulls)).current
  const legs = useRef(pulls.filter((p) => p.c.ri === 4)).current
  const [phase, setPhase] = useState(reduced ? 'sum' : 'rip')
  const [k, setK] = useState(0) // which Legendary is walking out

  const toWalk = () => setPhase((p) => (p === 'rip' ? (legs.length ? 'walk' : 'sum') : p))
  useEffect(() => {
    if (phase !== 'rip') return
    say(`Opening ${OPEN.ten} ${tier.name} packs.`)
    packs.forEach((p, i) => later(() => {
      play('tear')
      const best = Math.max(...p.rs)
      if (best >= 2) later(() => { play('sting' + Math.min(best, 3)); buzz(Math.min(best, 3), S.settings.haptics) }, ms('ten') * 0.8)
      if (best >= 3) fx.current?.({ x: 0.1 + (i % 5) * 0.2, y: i < 5 ? 0.35 : 0.6, n: 20, colors: ['--' + R[best].id, '--white'], power: 0.6 })
    }, i * ms('ten')))
    later(toWalk, packs.length * ms('ten') + ms('tear') + ms('land'))
  }, [])
  useEffect(() => { if (reduced && legs.length) { play('sting4'); buzz(4, S.settings.haptics) } }, [])

  if (phase === 'rip') {
    return (
      <>
        <h2 id="rip-title" className="misreg">{OPEN.ten} × {tier.name}<small>{theme.name}. Ripping them all.</small></h2>
        <ol className="ten" aria-hidden="true">
          {packs.map((p, i) => {
            const best = Math.max(...p.rs)
            return (
              <li key={i} style={{ '--i': i }} data-r={R[best].id}>
                <span className="ten-pack"><Pack t={theme} tier={tier} /></span>
                <b className="ten-chip">{R[best].name}</b>
              </li>
            )
          })}
        </ol>
        <div className="acts"><button type="button" className="btn sec" autoFocus onClick={() => setPhase('sum')}>Skip to the haul</button></div>
      </>
    )
  }
  if (phase === 'walk') {
    const next = () => { if (k + 1 < legs.length) setK(k + 1); else setPhase('sum') }
    return (
      <>
        <h2 id="rip-title" className="misreg">Legendary<small>{k + 1} of {legs.length}</small></h2>
        <Walkout key={k} p={legs[k]} theme={theme} ms={ms} haptics={S.settings.haptics} fx={fx} onEnd={next} />
      </>
    )
  }
  return (
    <PullSummary theme={theme} pulls={pulls} xp={stage.xp} fx={fx} ms={ms} reduced={reduced}
      title={`${OPEN.ten} ${tier.name} packs. ${theme.name}. ${fmt(tier.cost * OPEN.ten)} coins.`}
      again={{ can: canTen(stage.ti), label: `Open another ${OPEN.ten} · ${fmt(tier.cost * OPEN.ten)}` }} onAgain={onAgain} onClose={onClose} />
  )
}
