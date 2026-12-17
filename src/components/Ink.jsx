import { useGame } from '../state/game.js'

const fmt = (n) => n.toLocaleString('en-US')

// The Ink balance, its own price-board number next to the coins. Earned by shredding duplicates and
// by opening cards (1 each); spent crafting cards you do not own.
export default function Ink() {
  const S = useGame()
  return (
    <div className="inkpot">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C8.5 8 5.5 11 5.5 15a6.5 6.5 0 0 0 13 0c0-4-3-7-6.5-12.5z" /><path className="gl" d="M9 15a3 3 0 0 0 2.2 2.9" /></svg>
      <div>
        <span className="num"><span className="vh">Ink: </span>{fmt(S.ink || 0)}</span>
        <small>Ink</small>
      </div>
    </div>
  )
}
