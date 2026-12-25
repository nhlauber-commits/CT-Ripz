import { T } from '../data/game.js'
import { TIERS } from '../data/economy.js'
import { useGame, found, unlocked, hot, canTen, newChance } from '../state/game.js'
import Pack from './Pack.jsx'
import PackOffer from './PackOffer.jsx'
import OddsTip from './OddsTip.jsx'
import HypeMeters from './HypeMeters.jsx'
import HotDrop from './HotDrop.jsx'
import FreePack from './FreePack.jsx'
import ChasePick from './ChasePick.jsx'

export default function Store({ active, theme, setTheme, onBuy, onTen, onClaim }) {
  const S = useGame()
  const hd = hot().theme
  return (
    <section className="view" id="store" role="tabpanel" aria-labelledby="tab-store" hidden={!active}>
      <div className="rule"><h2>Pick a theme</h2></div>
      <div className="themes" role="group" aria-label="Theme">
        {T.map((t) => (
          <button key={t.id} type="button" aria-pressed={t === theme} style={{ '--ta': t.a, '--tb': t.b }} onClick={() => setTheme(t)}>
            {t === hd && <span className="hot-sticker">Hot Drop</span>}{t.name}<small>{found(t)}/{t.cards.length} · {Math.round(newChance(t) * 100)}% new</small>
          </button>
        ))}
      </div>
      <div className="sticker shelf" style={{ '--ta': theme.a, '--tb': theme.b }}>
        <div className="back">
          {TIERS.map((tier) => (
            <div className={'offer' + (unlocked(tier.lvl) ? '' : ' locked')} key={tier.name}>
              <OddsTip tier={tier} theme={theme} />
              <Pack t={theme} tier={tier} />
              {!unlocked(tier.lvl) && <span className="padlock" aria-hidden="true">Lvl {tier.lvl}</span>}
            </div>
          ))}
        </div>
        <div className="tags paper">
          {TIERS.map((tier, ti) => <PackOffer key={tier.name} tier={tier} coins={S.coins} locked={!unlocked(tier.lvl)} ten={canTen(ti)} onBuy={() => onBuy(ti)} onTen={() => onTen(ti)} />)}
        </div>
      </div>
      <p className="new-note">“% new” is the chance that one card at the base odds is not in your Binder yet.</p>
      <ChasePick theme={theme} />
      <div className="duo">
        <HypeMeters />
        <FreePack theme={theme} onClaim={onClaim} />
      </div>
      <HotDrop />
    </section>
  )
}
