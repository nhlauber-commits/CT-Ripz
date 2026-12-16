import { useEffect, useRef, useState } from 'react'
import { T } from './data/game.js'
import { FREE } from './data/economy.js'
import { openPack, openFree, openStash, openTen, useGame } from './state/game.js'
import { play, setSound } from './audio/sound.js'
import Defs from './components/Defs.jsx'
import Scene from './components/Scene.jsx'
import Ticker from './components/Ticker.jsx'
import TopBar from './components/TopBar.jsx'
import Home from './components/Home.jsx'
import Store from './components/Store.jsx'
import Inventory from './components/Inventory.jsx'
import Arcade from './components/Arcade.jsx'
import Stats from './components/Stats.jsx'
import OpeningOverlay from './components/OpeningOverlay.jsx'
import LeagueResults from './components/LeagueResults.jsx'

// Buttons that tick when pressed. A button can name its own sound with data-snd (for example "coin"), or "none".
const TAPS = '.btn, [role=tab], .tool, .switch, .seg button, .themes button, .index button'

export default function App() {
  const S = useGame()
  const [tab, setTab] = useState('home')
  const [theme, setTheme] = useState(T[0])
  const [stage, setStage] = useState(null) // { kind: 'pull' | 'card', ... } while the overlay is open
  // A pack opens only while no overlay is up, so a double click can never open a second pack behind the first.
  const busy = useRef(false)
  const show = (st) => { busy.current = st.kind !== 'card'; setStage(st) }
  const close = () => { busy.current = false; setStage(null) }

  useEffect(() => { document.body.dataset.tab = tab; window.scrollTo(0, 0) }, [tab])
  useEffect(() => { setSound(S.settings.sound) }, [S.settings.sound])
  useEffect(() => { document.body.dataset.speed = S.settings.speed }, [S.settings.speed])

  // One listener plays the tick (or a button's own data-snd) for every main control.
  useEffect(() => {
    const click = (e) => {
      const b = e.target.closest && e.target.closest('button')
      if (!b || b.disabled) return
      const name = b.dataset.snd || (b.matches(TAPS) ? 'tap' : null)
      if (name && name !== 'none') play(name)
    }
    document.addEventListener('click', click)
    return () => document.removeEventListener('click', click)
  }, [])

  // Foil follows the pointer on whichever card it is over.
  useEffect(() => {
    const move = (e) => {
      const c = e.target.closest && e.target.closest('.card')
      if (!c) return
      const r = c.getBoundingClientRect()
      c.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(0) + '%')
      c.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(0) + '%')
    }
    document.addEventListener('pointermove', move)
    return () => document.removeEventListener('pointermove', move)
  }, [])

  const buy = (t, ti, again) => {
    if (busy.current && !again) return
    const res = openPack(t, ti)
    if (res) show({ kind: 'pull', id: Date.now(), theme: t, ti, ...res })
  }
  const buyTen = (t, ti, again) => {
    if (busy.current && !again) return
    const res = openTen(t, ti)
    if (res) show({ kind: 'ten', id: Date.now(), theme: t, ti, ...res })
  }
  const again = () => (stage.kind === 'ten' ? buyTen : buy)(stage.theme, stage.ti, true)
  const claim = (t) => {
    if (busy.current) return
    const res = openFree(t)
    if (res) show({ kind: 'pull', id: Date.now(), theme: t, ti: FREE.tier, free: true, ...res })
  }
  const claimStash = (i, tier) => {
    if (busy.current) return
    const res = openStash(i, theme, tier)
    if (res) show({ kind: 'pull', id: Date.now(), theme, free: true, ...res })
  }
  // A forge is already decided and saved; the overlay shows the new card through the normal reveal.
  const forged = ({ theme: t, ri, c, isNew }) => show({ kind: 'pull', id: Date.now(), theme: t, ti: 0, forge: true, pulls: [{ c, isNew }], rs: [ri] })
  const showCard = (c) => show({ kind: 'card', id: c.key, c })
  const go = (id) => { setTab(id); document.getElementById('tab-' + id)?.focus() }

  return (
    <>
      <Defs />
      <Scene />
      <Ticker />
      <div className="frame">
        <TopBar tab={tab} setTab={setTab} />
        <main>
          <Home active={tab === 'home'} go={go} showCard={showCard} theme={theme} setTheme={setTheme} onClaim={() => claim(theme)} onStash={claimStash} />
          <Store active={tab === 'store'} theme={theme} setTheme={setTheme} onBuy={(ti) => buy(theme, ti)} onTen={(ti) => buyTen(theme, ti)} onClaim={() => claim(theme)} />
          <Inventory active={tab === 'inventory'} theme={theme} setTheme={setTheme} showCard={showCard} onForged={forged} />
          <Arcade active={tab === 'arcade'} go={go} />
          <Stats active={tab === 'stats'} go={go} showCard={showCard} />
        </main>
      </div>
      <OpeningOverlay stage={stage} onAgain={again} onClose={close} />
      <LeagueResults hold={!!stage} />
    </>
  )
}
