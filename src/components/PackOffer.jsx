// The price tag under one pack: name, what is inside, price, and the buy button.
// A tier above the player's level shows its unlock level instead of a buy button.
export default function PackOffer({ tier, coins, locked, onBuy }) {
  const ok = !locked && coins >= tier.cost
  return (
    <div className={'tag' + (locked ? ' locked' : '')}>
      <h3>{tier.name}</h3>
      <p>{tier.note}</p>
      <div className="price"><b className="num">{tier.cost.toLocaleString('en-US')}</b><span>coins</span></div>
      <button type="button" className="btn" disabled={!ok} onClick={onBuy}>{locked ? 'Locked' : `Rip ${tier.name.toLowerCase()}`}</button>
      <span className="short">{locked ? `Unlocks at level ${tier.lvl}` : ok ? '' : `${(tier.cost - coins).toLocaleString('en-US')} coins short`}</span>
    </div>
  )
}
