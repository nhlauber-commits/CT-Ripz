import { useState } from 'react'
import { R } from '../data/game.js'
import { TIERS } from '../data/economy.js'
import { useGame } from '../state/game.js'
import { play } from '../audio/sound.js'
import { useReduced } from './useStage.js'
import PackTear from './PackTear.jsx'
import DealStage from './DealStage.jsx'
import PullSummary from './PullSummary.jsx'
import Reel from './Reel.jsx'
import ForgePress from './ForgePress.jsx'

const fmt = (n) => n.toLocaleString('en-US')

// One opened pack, already decided by openPack: (reel or tear, or the Forge press) -> deal and turn -> summary.
// Under reduced motion there is no tear or reel: the cards fade in face up.
export default function PullStage({ stage, ms, fx, say, onAgain, onClose }) {
  const S = useGame()
  const reduced = useReduced()
  const tier = stage.forge ? { name: 'Forged', n: 1, cost: 0 } : TIERS[stage.ti]
  const reel = !stage.forge && !reduced && S.settings.reel && tier.n === 1
  const [phase, setPhase] = useState(stage.forge ? 'press' : reel ? 'reel' : reduced ? 'deal' : 'tear')
  const go = (p) => () => setPhase(p)

  const torn = () => {
    play('tear')
    const tc = stage.tell != null ? '--' + R[stage.tell].id : '--cream'
    fx.current?.({ y: 0.3, n: 50, colors: [tc, '--yellow', '--white', '--pink'], power: 0.9 })
    say(stage.tell != null ? `Torn open. The tear line flashes ${R[stage.tell].name} colour.` : 'Torn open.')
  }

  if (phase === 'press') return <ForgePress theme={stage.theme} ms={ms} onDone={go('deal')} />
  if (phase === 'reel') return <Reel theme={stage.theme} card={stage.pulls[0].c} ms={ms} say={say} onDone={go('deal')} />
  if (phase === 'tear') {
    return (
      <>
        <h2 id="rip-title" className="misreg">{tier.name} pack<small>{stage.free ? 'Free. ' : ''}{stage.theme.name}. Swipe across the top to rip it.</small></h2>
        <PackTear theme={stage.theme} tier={tier} tell={stage.tell} ms={ms} onTorn={torn} onDone={go('deal')} />
      </>
    )
  }
  if (phase === 'deal') {
    return <DealStage heading={stage.forge ? 'Forged' : tier.name + ' pack'} pulls={stage.pulls} tier={tier} theme={stage.theme} ms={ms} reduced={reduced} haptics={S.settings.haptics} fx={fx}
      auto={reel} say={say} onDone={go('sum')} />
  }
  const can = !stage.forge && S.coins >= tier.cost
  return (
    <PullSummary theme={stage.theme} pulls={stage.pulls} forge={stage.forge} xp={stage.xp} fx={fx} ms={ms} reduced={reduced}
      title={stage.forge ? `Forged. ${stage.theme.name}.` : `${stage.free ? 'Free ' : ''}${tier.name} pack. ${stage.theme.name}.`}
      again={{ can, label: `Open another ${tier.name} · ${fmt(tier.cost)}` }} onAgain={onAgain} onClose={onClose} />
  )
}
