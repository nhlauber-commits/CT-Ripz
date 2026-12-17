import { OPEN } from '../data/economy.js'

const fmt = (n) => n.toLocaleString('en-US')

// The price tag under one pack: name, what is inside, price, and the buy button.
// A tier above the player's level shows its unlock level instead of a buy button.
// "Open x10" shows only when the player can pay for all ten (`ten`).
export default function PackOffer({ tier, coins, locked, ten, onBuy, onTen }) {
  const ok = !locked && coins >= tier.cost
  return (
    <div className={'tag' + (locked ? ' locked' : '')}>
      <h3>{tier.name}</h3>
      <p>{tier.note}</p>
      <div className="price"><b className="num">{fmt(tier.cost)}</b><span>coins</span></div>
      <button type="button" className="btn" disabled={!ok} onClick={onBuy}>{locked ? 'Locked' : `Rip ${tier.name.toLowerCase()}`}</button>
      {ten && <button type="button" className="btn ten-btn" aria-label={`Open ${OPEN.ten} ${tier.name} packs for ${fmt(tier.cost * OPEN.ten)} coins`} onClick={onTen}>Open ×{OPEN.ten} <small>{fmt(tier.cost * OPEN.ten)}</small></button>}
      <span className="short">{locked ? `Unlocks at level ${tier.lvl}` : ok ? '' : `${fmt(tier.cost - coins)} coins short`}</span>
    </div>
  )
}
