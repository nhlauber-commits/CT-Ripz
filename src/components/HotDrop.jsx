import { HOT } from '../data/economy.js'
import { useGame, hot } from '../state/game.js'
import Card from './Card.jsx'

// Today's Hot Drop: the theme and its featured Legendary. `poster` is the Home version (links to the Store);
// otherwise it is the Store banner with the featured card shown big.
export default function HotDrop({ poster = false, onGo }) {
  useGame() // re-read at local midnight: the game's tick emits when the day changes
  const h = hot(), t = h.theme
  const share = Math.round(HOT.share * 100)
  return (
    <div className={'sticker hotdrop' + (poster ? ' poster-hot' : '')} style={{ '--ta': t.a, '--tb': t.b }}>
      <div className="hd-rays" aria-hidden="true" />
      <div className="ht" aria-hidden="true" />
      <div className="hd-text">
        <span className="hd-stamp">Hot Drop</span>
        <h3 className="misreg">{t.name}</h3>
        <p>Pull a Legendary from {t.name} today and it is <b>{h.card.n}</b> {share}% of the time.</p>
        {poster && <button type="button" className="btn" onClick={() => onGo(t)}>Rip {t.name} now</button>}
      </div>
      <div className="hd-card" aria-hidden={poster ? 'true' : undefined}><Card c={h.card} /></div>
    </div>
  )
}
