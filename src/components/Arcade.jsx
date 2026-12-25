import { UNLOCK } from '../data/economy.js'
import { useGame, unlocked, wonderCharges } from '../state/game.js'
import Burst from './Burst.jsx'
import SubTabs from './SubTabs.jsx'
import LevelBar from './LevelBar.jsx'
import Showdown from './Showdown.jsx'
import WonderPick from './WonderPick.jsx'
import Upgrader from './Upgrader.jsx'
import RipBattle from './RipBattle.jsx'

// The four games. Each has its own section and stays mounted, so a game in play is never lost by looking at another. Below the unlock level a locked poster shows what is coming.
const GAMES = [
  ['Showdown', 'Play your own cards for score'],
  ['Wonder Pick', 'Pick one card from a CPU player’s pack'],
  ['Upgrader', 'Stake a duplicate for a rarer card'],
  ['Rip Battle', 'Rip side by side against a CPU rival'],
]

export default function Arcade({ active, go, sec, setSec }) {
  useGame()
  const open = unlocked(UNLOCK.arcade)
  return (
    <section className="view arcade" id="arcade" role="tabpanel" aria-labelledby="tab-arcade" hidden={!active}>
      {open ? (
        <>
          <div className="rule"><h2>Arcade</h2></div>
          <SubTabs base="ar" label="Arcade games" value={sec} onChange={setSec} tabs={[['show', 'Showdown'], ['wonder', 'Wonder Pick', wonderCharges()], ['up', 'Upgrader'], ['battle', 'Rip Battle']]} />
          <div role="tabpanel" id="ar-show" aria-labelledby="ar-t-show" hidden={sec !== 'show'}><Showdown /></div>
          <div role="tabpanel" id="ar-wonder" aria-labelledby="ar-t-wonder" hidden={sec !== 'wonder'}><WonderPick /></div>
          <div role="tabpanel" id="ar-up" aria-labelledby="ar-t-up" hidden={sec !== 'up'}><Upgrader /></div>
          <div role="tabpanel" id="ar-battle" aria-labelledby="ar-t-battle" hidden={sec !== 'battle'}><RipBattle /></div>
        </>
      ) : (
        <div className="sticker poster">
          <div className="poster-rays" aria-hidden="true" />
          <div className="ht" aria-hidden="true" />
          <div className="poster-sun" aria-hidden="true"><Burst /></div>
          <h2 className="misreg">Arcade</h2>
          <p className="lock-stamp">Unlocks at level {UNLOCK.arcade}</p>
          <div className="lock-how paper"><LevelBar /><p>Every card you open gives XP. Free Triples, reward packs and the daily streak count too, so you can get here without a coin.</p></div>
          <ul className="cabinets">
            {GAMES.map(([name, line]) => (
              <li key={name} className="paper"><b>{name}</b><span>{line}</span></li>
            ))}
          </ul>
          <div className="acts"><button type="button" className="btn" onClick={() => go('home')}>See what is free now</button><button type="button" className="btn sec" onClick={() => go('store')}>Go to the store</button></div>
        </div>
      )}
    </section>
  )
}
