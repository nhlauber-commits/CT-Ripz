// A CPU player's made-up handle with its "CPU" tag. Every CPU player in the Arcade is shown through this.
export default function CpuTag({ handle }) {
  return <span className="cpu"><b>{handle}</b><i>CPU</i></span>
}
