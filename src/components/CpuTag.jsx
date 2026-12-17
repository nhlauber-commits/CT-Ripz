// A CPU player's made-up handle with its "CPU" tag: the one way every CPU player is shown (Arcade, feed, league).
export default function CpuTag({ handle }) {
  return <span className="cpu"><i className="cpu-tag">CPU</i><b>{handle}</b></span>
}
