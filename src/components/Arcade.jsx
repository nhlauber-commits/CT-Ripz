import { UNLOCK } from '../data/economy.js'
import { useGame, unlocked } from '../state/game.js'
import Burst from './Burst.jsx'
import WonderPick from './WonderPick.jsx'
import Upgrader from './Upgrader.jsx'
import RipBattle from './RipBattle.jsx'

// The three games (Part 13). Below the unlock level a locked poster shows what is coming.
const GAMES = [
  ['Wonder Pick', 'Pick one card from a CPU player’s pack'],
  ['Upgrader', 'Stake a duplicate for a rarer card'],
  ['Rip Battle', 'Rip side by side against a CPU rival'],
]

export default function Arcade({ active, go }) {
  useGame()
  const open = unlocked(UNLOCK.arcade)
  return (
    <section className="view arcade" id="arcade" role="tabpanel" aria-labelledby="tab-arcade" hidden={!active}>
      {open ? (
        <>
          <div className="rule"><h2>Arcade</h2></div>
          <WonderPick />
          <Upgrader />
          <RipBattle />
        </>
      ) : (
        <div className="sticker poster">
          <div className="poster-rays" aria-hidden="true" />
          <div className="ht" aria-hidden="true" />
          <div className="poster-sun" aria-hidden="true"><Burst /></div>
          <h2 className="misreg">Arcade</h2>
          <p className="lock-stamp">Unlocks at level {UNLOCK.arcade}</p>
          <ul className="cabinets">
            {GAMES.map(([name, line]) => (
              <li key={name} className="paper"><b>{name}</b><span>{line}</span></li>
            ))}
          </ul>
          <div className="acts"><button type="button" className="btn" onClick={() => go('store')}>Go to the store</button></div>
        </div>
      )}
    </section>
  )
}
