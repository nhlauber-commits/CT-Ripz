// The Upgrader's dial. The lime zone is the win zone and is sized to the chance shown; the needle turns to `angle`
// (degrees clockwise from the top, 0 to 360 for the landing, plus whole turns for the spin). Result is already decided.
export default function Dial({ chance, angle = 0, ms = 0, label }) {
  return (
    <div className="dial" role="img" aria-label={label} style={{ '--win': chance * 360 + 'deg', '--ang': angle + 'deg', '--spin': ms + 'ms' }}>
      <span className="dial-ticks" />
      <span className="dial-win">Win</span>
      <span className="dial-lose">Lose</span>
      <span className="needle" />
      <span className="hub" />
    </div>
  )
}
