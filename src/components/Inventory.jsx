import { useEffect, useRef } from 'react'
import { T } from '../data/game.js'
import { useGame, found, ready } from '../state/game.js'
import Binder from './Binder.jsx'
import Forge from './Forge.jsx'
import SubTabs from './SubTabs.jsx'
import CollectionSets from './CollectionSets.jsx'

export default function Inventory({ active, theme, setTheme, showCard, onForged, sec, setSec }) {
  const S = useGame()
  const r = ready(), row = useRef(null)
  // The chosen theme's tab is always in view, also when the theme was chosen in the Store.
  useEffect(() => { const el = row.current, b = el?.querySelector('[aria-pressed=true]'); if (active && b) el.scrollLeft = b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2 }, [active, theme])
  return (
    <section className="view" id="inventory" role="tabpanel" aria-labelledby="tab-inventory" hidden={!active}>
      <div className="inv-head">
        <h2 className="misreg">{theme.name}</h2>
        <p className="num">{found(theme)}<i> / {theme.cards.length} collected</i></p>
      </div>
      <SubTabs base="bn" label="Binder sections" value={sec} onChange={setSec} tabs={[['cards', 'Cards'], ['sets', 'Rewards', r.binder], ['forge', 'Forge']]} />
      <div className="index" ref={row} role="group" aria-label="Binder">
        {T.map((t) => (
          <button key={t.id} type="button" className={S.claimed[`ms:${t.id}:100`] ? 'gold' : undefined} aria-pressed={t === theme} style={{ '--ta': t.a, '--tb': t.b }} onClick={() => setTheme(t)}>{t.name}</button>
        ))}
      </div>
      <div role="tabpanel" id="bn-cards" aria-labelledby="bn-t-cards" hidden={sec !== 'cards'}><Binder key={'binder:' + theme.id} theme={theme} showCard={showCard} /></div>
      <div role="tabpanel" id="bn-sets" aria-labelledby="bn-t-sets" hidden={sec !== 'sets'}>
        {r.theme && r.theme !== theme.id && <p className="elsewhere">A reward is waiting in {T.find((t) => t.id === r.theme).name}. <button type="button" className="btn" onClick={() => setTheme(T.find((t) => t.id === r.theme))}>Show it</button></p>}
        <CollectionSets key={'sets:' + theme.id} theme={theme} />
      </div>
      <div role="tabpanel" id="bn-forge" aria-labelledby="bn-t-forge" hidden={sec !== 'forge'}><Forge key={'forge:' + theme.id} theme={theme} onForged={onForged} /></div>
    </section>
  )
}
